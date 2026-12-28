import {productionClosureBlock} from './production.mjs';
import {initTrade,settleTrade,nextTradeDue,tradePublic,tradeMoveBlock} from './trade.mjs';
import {extensions} from './extensions.mjs';
import {initFinance,settleFinance,nextFinanceDue,financePublic,isFinanceAction,financeAction,LENDERS} from './finance.mjs';
import {initLife,ensurePerson,settleLife,nextLifeDue,taxAt,businessMarket,localMarket,lifePublic,isLifeAction,lifeAction,pendingMove} from './life.mjs';
// City-local canonical ledger and citizen state. All methods which mutate
// storage must run in a single synchronous SQLite transaction (host-provided).
import {runFlow} from '../../sdk/cloudflare/runtime.mjs';
import {jobById,dayEarnings,employmentDetails,makeSchedule,weeklyHours,scorePerformance} from './jobs.mjs';
import {JOBS,CITIES,MAX_BALANCE,normalizeCitizen,settleEmployment,transition,terminateEmployment,nextAlarm,publicCitizen,ERRORS} from './game.mjs';

export const EMPLOYER_CAPITAL=200_000_000, EMPLOYER_CAPACITY=500, MIN_STARTUP=10_000;
const RESERVE='opening-reserve', TREASURY='treasury', SCHOOL='education-provider', SERVICES='service-provider';
const wallet=id=>'wallet:'+id, escrow=id=>'payroll-escrow:'+id, retirement=id=>'retirement:'+id, employer=id=>'employer:'+id, company=id=>'business:'+id;
const totalLiquid=c=>c.cash+c.bank+c.payCard+c.checks.balance;
const totalEscrow=c=>(c.payroll?c.payroll.net-c.payroll.advanced:0)+c.pendingPayroll.reduce((x,p)=>x+p.net-p.advanced,0);
const int=(n,lo=0,hi=MAX_BALANCE)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
const textName=v=>typeof v==='string'&&/^\p{L}[\p{L}\p{M}\p{N} .&'-]{1,39}$/u.test(v.trim());
const businessActions=new Set(['found-business','business-contribute','business-draw','business-hiring','business-close','business-terminate']);
export function parseBusinessAction(input){
 const action=input.action;
 if(!businessActions.has(action))return null;
 if(!['business-hiring','business-close','business-terminate'].includes(action)&&!int(input.amount,action==='found-business'?MIN_STARTUP:1))throw new TypeError('Enter a valid capital amount in whole cents.');
 if(action==='found-business'){
   if(!textName(input.name)||!JOBS.some(j=>j.id===input.industry))throw new TypeError('Choose a valid business name and industry.');
   return {action,amount:input.amount,name:input.name.trim(),industry:input.industry};
 }
 if(typeof input.businessId!=='string'||!/^[a-f0-9-]{36}$/i.test(input.businessId))throw new TypeError('Choose your business.');
 if(action==='business-hiring'&&!int(input.positions,0,20))throw new TypeError('Choose between 0 and 20 total positions.');
 if(action==='business-terminate'&&(!/^[a-f0-9-]{36}$/i.test(input.person??'')||!['layoff','performance','attendance','other'].includes(input.reason)))throw new TypeError('Choose a valid employee and termination reason.');
 return {action,amount:input.amount,businessId:input.businessId,positions:input.positions,person:input.person,reason:input.reason};
}
export class CityEconomy{
 constructor(sql,modules){this.sql=sql;this.modules=modules;}
 rows(query,...args){return Array.from(this.sql.exec(query,...args));}
 one(query,...args){return this.rows(query,...args)[0]??null;}
 exec(query,...args){this.sql.exec(query,...args);}
 init(now){
  this.exec('CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, balance INTEGER NOT NULL CHECK(balance >= 0))');
  this.exec('CREATE TABLE IF NOT EXISTS journal (seq INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, debit TEXT NOT NULL, credit TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount>0), reason TEXT NOT NULL)');
  this.exec('CREATE TABLE IF NOT EXISTS citizens (id TEXT PRIMARY KEY, job TEXT, employer TEXT, due INTEGER, state TEXT NOT NULL)');
  this.exec('CREATE INDEX IF NOT EXISTS citizens_due ON citizens(due)');
  this.exec('CREATE INDEX IF NOT EXISTS citizens_job ON citizens(job,employer)');
  this.exec('CREATE INDEX IF NOT EXISTS citizens_employer ON citizens(employer)');
  this.exec('CREATE TABLE IF NOT EXISTS businesses (id TEXT PRIMARY KEY, owner TEXT NOT NULL, name TEXT NOT NULL COLLATE NOCASE UNIQUE, industry TEXT NOT NULL, founded INTEGER NOT NULL, positions INTEGER NOT NULL DEFAULT 0 CHECK(positions BETWEEN 0 AND 20))');
  this.exec('CREATE INDEX IF NOT EXISTS businesses_owner ON businesses(owner)');
  this.exec('CREATE TABLE IF NOT EXISTS roster_approvals (manager TEXT NOT NULL,at INTEGER NOT NULL,week_start INTEGER NOT NULL,employer TEXT NOT NULL,staff TEXT NOT NULL,PRIMARY KEY(manager,week_start))');
  this.exec('CREATE TABLE IF NOT EXISTS command_receipts (citizen TEXT NOT NULL,request TEXT NOT NULL,command TEXT NOT NULL,status INTEGER NOT NULL,error TEXT,created INTEGER NOT NULL,PRIMARY KEY(citizen,request))');
  this.exec('CREATE INDEX IF NOT EXISTS receipts_created ON command_receipts(citizen,created)');
  initLife(this);
  initTrade(this);
  if(this.one('SELECT id FROM accounts WHERE id=?',RESERVE)){initFinance(this,now);for(const extension of extensions)extension.init(this,now);return;}
  // Explicit finite genesis issuance for this fictional city; no automatic minting.
  this.exec('INSERT INTO accounts VALUES (?,?)',RESERVE,MAX_BALANCE);
  this.exec('INSERT INTO journal(at,debit,credit,amount,reason) VALUES (?,?,?,?,?)',now,'genesis',RESERVE,MAX_BALANCE,'initial city reserve issuance');
  for(const key of [TREASURY,SCHOOL,SERVICES])this.account(key);
  for(const job of JOBS)this.transfer(RESERVE,employer(job.id),EMPLOYER_CAPITAL,now,'initial employer working capital');
  initFinance(this,now);
  for(const extension of extensions)extension.init(this,now);
 }
 assess(amount,bps){
  if(!int(amount)||!int(bps,0,10000))throw new TypeError('Invalid assessment parameters');
  const [status,out]=runFlow(this.modules.assessment,[amount,bps]).trimEnd().split('\n');
  const assessed=Number(out);
  if(status!=='ok'||!int(assessed)||assessed!==Math.floor(amount*bps/10000))throw new Error('FlowEngine assessment invariant failed');
  return assessed;
 }
 extensionMoveBlock(id,c,now=Date.now()){const tradeBlock=tradeMoveBlock(this,id,c);if(tradeBlock)return tradeBlock;for(const extension of extensions){const block=extension.moveBlock(this,id,c,now);if(block)return block;}return null;}
 account(id){this.exec('INSERT OR IGNORE INTO accounts(id,balance) VALUES (?,0)',id);}
 balance(id){return this.one('SELECT balance FROM accounts WHERE id=?',id)?.balance??0;}
 canTransfer(from,to,amount){return int(amount)&&this.balance(from)>=amount&&this.balance(to)+amount<=MAX_BALANCE;}
 transfer(from,to,amount,now,reason){
  if(!amount)return;
  if(from===to||!this.canTransfer(from,to,amount))throw new Error('Ledger transfer rejected: '+reason);
  this.account(from);this.account(to);
  const [status,a,b]=runFlow(this.modules.bank,[this.balance(from),this.balance(to),amount]).trimEnd().split('\n');
  if(status!=='ok'||!int(Number(a))||!int(Number(b))||Number(a)!==this.balance(from)-amount||Number(b)!==this.balance(to)+amount)throw new Error('FlowEngine ledger invariant failed');
  this.exec('UPDATE accounts SET balance=? WHERE id=?',Number(a),from);
  this.exec('UPDATE accounts SET balance=? WHERE id=?',Number(b),to);
  this.exec('INSERT INTO journal(at,debit,credit,amount,reason) VALUES (?,?,?,?,?)',now,from,to,amount,reason);
 }
 load(id){const row=this.one('SELECT state FROM citizens WHERE id=?',id);return row?JSON.parse(row.state):null;}
 save(id,c,now){
  if(this.balance(wallet(id))!==totalLiquid(c)||this.balance(escrow(id))!==totalEscrow(c)||this.balance(retirement(id))!==(c.retirement??0))throw new Error('Citizen ledger reconciliation failed');
  const due=[nextAlarm(c,now),nextLifeDue(c),nextFinanceDue(c),nextTradeDue(c),...extensions.map(extension=>extension.nextDue(c))].filter(x=>Number.isFinite(x));
  this.exec('INSERT INTO citizens(id,job,employer,due,state) VALUES (?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET job=excluded.job,employer=excluded.employer,due=excluded.due,state=excluded.state',id,c.jobId,c.employerId??null,due.length?Math.max(now+1000,Math.min(...due)):null,JSON.stringify(c));
 }
 import(id,original,now){
  const existing=this.load(id);if(existing)return existing;
  if(!original)return null;
  const c=normalizeCitizen(original,now);
  this.account(wallet(id));this.account(escrow(id));
  this.transfer(RESERVE,wallet(id),totalLiquid(c),now,'citizen opening balance / legacy migration');
  this.transfer(RESERVE,escrow(id),totalEscrow(c),now,'legacy earned wages reserved');
  this.transfer(RESERVE,retirement(id),c.retirement??0,now,'legacy retirement assets');
  ensurePerson(this,id,c);this.save(id,c,now);return c;
 }
 settle(id,c,now){
  const payer=job=>c.employerId?company(c.employerId):employer(job);
  if(pendingMove(this,id))return c;
  ensurePerson(this,id,c);
  const account={
    taxPercent:at=>taxAt(this,CITIES.find(x=>x.id===c.cityId).taxPercent,at),
    canAccrue:(job,e)=>this.balance(payer(job))>=e.gross+(e.employerMatch??0)&&this.canTransfer(payer(job),escrow(id),e.net)&&this.canTransfer(payer(job),TREASURY,e.tax)&&this.canTransfer(payer(job),retirement(id),(e.employeeRetirement??0)+(e.employerMatch??0))&&this.canTransfer(payer(job),'insurance-provider',e.healthPremium??0),
    accrue:(job,e,at)=>{this.transfer(payer(job),escrow(id),e.net,at,'wages reserved');this.transfer(payer(job),TREASURY,e.tax,at,'payroll withholding');this.transfer(payer(job),retirement(id),e.employeeRetirement??0,at,'employee retirement contribution');this.transfer(payer(job),retirement(id),e.employerMatch??0,at,'employer retirement match');this.transfer(payer(job),'insurance-provider',e.healthPremium??0,at,'health insurance premium');},
    payday:(amount,at,reason)=>this.transfer(escrow(id),wallet(id),amount,at,reason)
  };
  let updated=settleFinance(this,id,settleLife(this,id,settleEmployment(this.modules,c,now,account),now),now);
  for(const extension of extensions)updated=extension.settle(this,id,updated,now);
  updated=settleTrade(this,id,updated,now);
  if(updated!==c)this.save(id,updated,now);
  return updated;
 }
 count(job){return this.one('SELECT COUNT(*) AS n FROM citizens WHERE job=? AND employer IS NULL',job).n;}
 employees(id){return this.one('SELECT COUNT(*) AS n FROM citizens WHERE employer=?',id).n;}
 weeklyGross(c,includeMatch=true){
  const job=jobById(c.jobId),career=c.careerProfiles[c.jobId],city=CITIES.find(x=>x.id===c.cityId);
  const p={...c.payroll,hoursWorked:0};let gross=0;
  for(let i=0;i<7;i++){const e=dayEarnings(job,career,city,{...p,weekDay:i});gross+=e.gross;p.hoursWorked+=e.hours;}
  return gross+(includeMatch?Math.floor(gross*Math.min(3,c.payroll.benefits?.retirementRate??0)/100):0);
 }
 payrollBuffer(id){return this.rows('SELECT state FROM citizens WHERE employer=?',id).reduce((sum,x)=>sum+this.weeklyGross(JSON.parse(x.state)),0);}

 roster(jobId,companyId,weekStart,exclude=null){
  const rows=companyId?this.rows('SELECT c.id,c.state,p.name,p.handle FROM citizens c JOIN people p ON p.id=c.id WHERE c.employer=? ORDER BY p.name,p.handle LIMIT 50',companyId):this.rows('SELECT c.id,c.state,p.name,p.handle FROM citizens c JOIN people p ON p.id=c.id WHERE c.job=? AND c.employer IS NULL ORDER BY p.name,p.handle LIMIT 50',jobId);
  return rows.filter(row=>row.id!==exclude).map(row=>{
    const c=JSON.parse(row.state),job=jobById(c.jobId),profile=c.careerProfiles[c.jobId],e=employmentDetails(c,CITIES.find(x=>x.id===c.cityId),weekStart);
    return {name:row.name,handle:row.handle,title:e.title,performance:e.performance,attendanceWarnings:e.attendance.warnings,hours:makeSchedule(weekStart,c.availability,weeklyHours(scorePerformance(job,profile,c.stats),job.basis))};
  });
 }
 businessList(owner){
  return this.rows('SELECT id,name,industry,founded,positions FROM businesses WHERE owner=? ORDER BY founded,id',owner).map(b=>businessMarket(this,{...b,balance:this.balance(company(b.id)),employees:this.employees(b.id),payrollBuffer:this.payrollBuffer(b.id),staff:this.roster(b.industry,b.id,Math.floor(Date.now()/86400000)*86400000)}));
 }
 public(c,id,now){
  const result=publicCitizen(c,now);
  // Never expose internal extension state or raw cross-citizen identifiers.
  for(const extension of extensions)delete result[extension.key];
  delete result.tradeShipments;
  if(result.employment?.manager){const manager=result.employment.manager;manager.roster=this.roster(c.jobId,c.employerId,manager.deadline,id);manager.actualEmployees=manager.roster.length;manager.previewRosterLimit=50;}
  return {...result,employerName:c.employerId?this.one('SELECT name FROM businesses WHERE id=?',c.employerId)?.name:null,businesses:this.businessList(id),life:lifePublic(this,id,c,now),finance:financePublic(c),trade:tradePublic(this,id,c,now),extensions:Object.fromEntries(extensions.map(extension=>[extension.key,extension.public(this,id,c,now)]))};
 }
 market(cityId=null,now=Date.now()){
  return {...localMarket(this,now),extensions:Object.fromEntries(extensions.map(extension=>[extension.key,extension.market(this,cityId,now)])),lenders:LENDERS.map(b=>({...b,capital:this.balance('bank-provider:'+b.id)})),taxPercent:taxAt(this,CITIES.find(c=>c.id===cityId)?.taxPercent??15,now),treasury:this.balance(TREASURY),citizens:this.one('SELECT COUNT(*) AS n FROM citizens').n,
   employers:JOBS.map(j=>({industry:j.id,name:j.name,budget:this.balance(employer(j.id)),employees:this.count(j.id),capacity:EMPLOYER_CAPACITY})),
   businesses:this.rows('SELECT id,name,industry,founded,positions FROM businesses ORDER BY founded DESC LIMIT 50').map(b=>businessMarket(this,{...b,employees:this.employees(b.id)}))};
 }
 due(now,limit=20){return this.rows('SELECT id FROM citizens WHERE due IS NOT NULL AND due<=? ORDER BY due,id LIMIT ?',now,limit);}
 nextDue(){return this.one('SELECT due FROM citizens WHERE due IS NOT NULL ORDER BY due LIMIT 1')?.due??null;}
 businessAction(id,c,a,now,newId){
  const fail=error=>({status:409,error,citizen:this.public(c,id,now)});
  let result=structuredClone(c);
  if(a.action==='found-business'){
   if(this.businessList(id).length>=5)return fail('You can own at most five businesses in this preview.');
   if(this.one('SELECT id FROM businesses WHERE name=? COLLATE NOCASE',a.name))return fail('That business name is already registered in this city.');
   if(c.cash<a.amount)return fail('You need the startup capital in your cash balance.');
   this.exec('INSERT INTO businesses(id,owner,name,industry,founded) VALUES (?,?,?,?,?)',newId,id,a.name,a.industry,now);
   this.transfer(wallet(id),company(newId),a.amount,now,'founder startup capital');
   result.cash-=a.amount;
  }else{
   const b=this.one('SELECT id,owner FROM businesses WHERE id=?',a.businessId);
   if(!b||b.owner!==id)return fail('You do not own that business.');
   if(a.action==='business-terminate'){
    const row=this.one('SELECT p.id FROM people p JOIN citizens c ON c.id=p.id WHERE p.handle=? AND c.employer=?',a.person,b.id);
    if(!row)return fail('This citizen is not employed by your company.');
    const employee=this.settle(row.id,this.load(row.id),now),terminated=terminateEmployment(employee,now,a.reason);
    if(!terminated)return fail('Finish funding the employee’s earned payroll before termination.');
    terminated.lastTermination.previousWeeklyGross=this.weeklyGross(employee,false);
    this.save(row.id,terminated,now);
   }else if(a.action==='business-close'){
    const productionBlock=productionClosureBlock(this,b.id);if(productionBlock)return fail(productionBlock);
    if(this.employees(b.id)>0)return fail('All employment must end before closing a company.');
    if((this.one('SELECT stock FROM storefronts WHERE business=?',b.id)?.stock??0)>0)return fail('Sell your remaining stock before closing the company.');
    const remaining=this.balance(company(b.id));
    if(c.cash+remaining>MAX_BALANCE||!this.canTransfer(company(b.id),wallet(id),remaining))return fail('Personal balance limit reached.');
    this.transfer(company(b.id),wallet(id),remaining,now,'business dissolution');result.cash+=remaining;
    this.exec('DELETE FROM storefronts WHERE business=?',b.id);this.exec('DELETE FROM production_inputs WHERE business=?',b.id);this.exec('DELETE FROM businesses WHERE id=?',b.id);
   }else if(a.action==='business-hiring'){
    if(a.positions<this.employees(b.id))return fail('Total positions cannot be less than current employees.');
    this.exec('UPDATE businesses SET positions=? WHERE id=?',a.positions,b.id);
   }else if(a.action==='business-contribute'){
    if(c.cash<a.amount||!this.canTransfer(wallet(id),company(b.id),a.amount))return fail('Insufficient available cash or capital limit.');
    this.transfer(wallet(id),company(b.id),a.amount,now,'owner capital contribution');result.cash-=a.amount;
   }else{
    if(result.cash+a.amount>MAX_BALANCE||!this.canTransfer(company(b.id),wallet(id),a.amount)||this.balance(company(b.id))-a.amount<this.payrollBuffer(b.id))return fail('Insufficient company funds after protecting one week of scheduled payroll.');
    this.transfer(company(b.id),wallet(id),a.amount,now,'owner draw');result.cash+=a.amount;
   }
  }
  result.lastActionAt=now;
  result.activity=[{at:now,kind:a.action,text:a.action==='found-business'?'Registered '+a.name+' with $'+(a.amount/100).toFixed(2)+' of founder capital.':a.action==='business-contribute'?'Contributed capital to your company.':a.action==='business-hiring'?'Updated available positions.':a.action==='business-close'?'Dissolved the company and returned its remaining capital.':a.action==='business-terminate'?'Ended an employee’s employment; final wages remain reserved.':'Drew available company funds.'},...result.activity].slice(0,12);
  this.save(id,result,now);return {status:200,citizen:this.public(result,id,now)};
 }
 execute(id,c,a,now,newId,requestId=null){
  if(!requestId)return this.action(id,c,a,now,newId);
  const command=JSON.stringify(a.action==='apply-residency'?{...a,residencyTerms:undefined}:a);
  const receipt=this.one('SELECT command,status,error FROM command_receipts WHERE citizen=? AND request=?',id,requestId);
  if(receipt){
   if(receipt.command!==command)return {status:409,error:'This request identifier was already used for another command.',citizen:this.public(c,id,now)};
   return {status:receipt.status,...(receipt.error?{error:receipt.error}:{}),citizen:this.public(this.load(id)??c,id,now),replayed:true};
  }
  const result=this.action(id,c,a,now,newId);
  // A throttled command has not run and is safe to retry once the limit ends.
  if(result.status!==429){
   this.exec('INSERT INTO command_receipts(citizen,request,command,status,error,created) VALUES (?,?,?,?,?,?)',id,requestId,command,result.status,result.error??null,now);
   this.exec('DELETE FROM command_receipts WHERE citizen=? AND request NOT IN (SELECT request FROM command_receipts WHERE citizen=? ORDER BY created DESC,request DESC LIMIT 128)',id,id);
  }
  return result;
 }
 action(id,c,a,now,newId){
  if(pendingMove(this,id))return {status:409,error:'Relocation in progress; this citizen is temporarily frozen.'};
  if(now-c.lastActionAt<1000)return {status:429,error:'Wait a moment before your next action.',citizen:this.public(c,id,now)};
  if(businessActions.has(a.action))return this.businessAction(id,c,a,now,newId);
  if(isLifeAction(a))return lifeAction(this,id,c,a,now,newId);
  if(isFinanceAction(a))return financeAction(this,id,c,a,now,newId);
  for(const extension of extensions)if(extension.has(a))return extension.action(this,id,c,a,now,newId);
  const reject=error=>({status:409,error,citizen:this.public(c,id,now)});
  let hiring=null;
  if(a.action==='choose-job'){
   if(a.employerId){
    hiring=this.one('SELECT id,owner,industry,positions FROM businesses WHERE id=?',a.employerId);
    if(!hiring||hiring.industry!==a.jobId)return reject('This company does not offer that occupation.');
    if(hiring.owner===id)return reject('Owners cannot hire themselves as employees in this preview.');
    if(c.employerId!==hiring.id&&this.employees(hiring.id)>=hiring.positions)return reject('This company has no open positions.');
   }else if((c.jobId!==a.jobId||c.employerId)&&this.count(a.jobId)>=EMPLOYER_CAPACITY)return reject('This employer has no open positions.');
  }
  const result=transition(this.modules,c,a,now,true);
  if(result.status!=='ok')return reject(ERRORS[result.status]);
  const next=result.citizen,delta=totalLiquid(next)-totalLiquid(c);
  if(hiring&&this.balance(company(hiring.id))<this.payrollBuffer(hiring.id)+this.weeklyGross(next)+delta)return reject('Company does not have enough working capital for one week of payroll and the sign-on bonus.');
  if(delta>0){
   if(a.action==='choose-job'){
    const payer=hiring?company(hiring.id):employer(a.jobId);
    if(!this.canTransfer(payer,wallet(id),delta))return reject('Employer cannot fund this sign-on bonus.');
    this.transfer(payer,wallet(id),delta,now,'sign-on bonus');
   }else if(a.action==='advance-pay')this.transfer(escrow(id),wallet(id),delta,now,'earned wage advance');
   else throw new Error('Unexpected unbalanced citizen credit');
  }else if(delta<0){
   const destination=['study','college-study'].includes(a.action)?SCHOOL:a.action==='rest'?SERVICES:null;
   if(!destination)throw new Error('Unexpected unbalanced citizen debit');
   if(!this.canTransfer(wallet(id),destination,-delta))return reject('Service account is temporarily unavailable.');
   this.transfer(wallet(id),destination,-delta,now,a.action);
  }
  if(a.action==='approve-schedule'){const d=employmentDetails(next,CITIES.find(x=>x.id===next.cityId),now).manager;this.exec('INSERT OR IGNORE INTO roster_approvals VALUES (?,?,?,?,?)',id,now,d.deadline,next.employerId??next.jobId,JSON.stringify(this.roster(next.jobId,next.employerId,d.deadline,id)));}
  this.save(id,next,now);return {status:200,citizen:this.public(next,id,now)};
 }
}
