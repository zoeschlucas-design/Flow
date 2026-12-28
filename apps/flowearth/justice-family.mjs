// Fictional local justice and family systems. No rule represents actual law,
// insurance, financial advice, child welfare or medical advice. All ledger
// writes participate in the city Durable Object's synchronous transaction.
import {DAY,MAX_BALANCE} from './game.mjs';
import {pendingMove} from './life.mjs';
const WEEK=7*DAY,MONTH=30*DAY,YEAR=30*DAY, wallet=id=>'wallet:'+id;
const TREASURY='treasury', FAMILY_PROVIDER='family-service-provider', LIFE_INSURER='life-insurance-provider';
const money=x=>'$'+(x/100).toFixed(2);
const date=x=>new Date(x).toISOString().slice(0,10);
const validId=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/i.test(x);
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const person=(e,id)=>e.one('SELECT handle,name FROM people WHERE id=?',id);
const byHandle=(e,h)=>e.one("SELECT p.id,p.handle,p.name FROM people p JOIN citizens c ON c.id=p.id WHERE p.handle=? AND NOT EXISTS (SELECT 1 FROM outgoing_moves m WHERE m.citizen=p.id AND m.status='prepared')",h);
const available=(e,id)=>pendingMove(e,id)?null:e.load(id);
const settled=(e,id,now)=>{const c=available(e,id);return c?e.settle(id,c,now):null;};
const assess=(e,amount,bps)=>typeof e.assess==='function'?e.assess(amount,bps):Math.floor(amount*bps/10000);
const estateEscrow=id=>'legacy-escrow:'+id;
const plans=Object.freeze([{id:'basic',name:'Basic legacy life policy',premium:500,benefit:50000},{id:'extended',name:'Extended legacy life policy',premium:1500,benefit:150000}]);
const base=c=>({enteredAt:c?.activity?.find(x=>x.kind==='arrival')?.at??c?.life?.residenceSince??null,dependents:[],childArrears:0,weeklyBudget:0,retiredAt:null,lastWithdrawalAt:null,policy:null,estateCompleted:false});
const editable=(c,now)=>{const n=structuredClone(c);n.justiceFamily=n.justiceFamily??base(c);n.justiceFamily.enteredAt??=now;return n;};
const adultAge=(j,now)=>18+Math.max(0,Math.floor((now-(j.enteredAt??now))/YEAR));
const childAge=(child,now)=>Math.max(0,Math.floor((now-child.adoptedAt)/YEAR));
const note=(c,kind,text,now)=>{c.activity=[{at:now,kind,text},...c.activity].slice(0,12);};
const debit=(e,id,c,to,amount,now,reason)=>{
 if(c.cash<amount||!e.canTransfer(wallet(id),to,amount))return false;
 e.transfer(wallet(id),to,amount,now,reason);c.cash-=amount;return true;
};
const activeCaseStatuses="'hearing','decision','appeal','judgment'";
const activeContractStatuses="'signed','litigation','judgment'";
const contractKinds=['service fee','settlement agreement','family support'];
const reportKinds=['property concern','conduct concern','commercial concern'];
const actions=new Set([
 'jf-offer-contract','jf-answer-contract','jf-withdraw-contract','jf-pay-contract','jf-release-contract','jf-file-contract-case','jf-file-civil-case',
 'jf-answer-case','jf-submit-records','jf-hold-hearing','jf-appeal-case','jf-finalize-case','jf-pay-judgment','jf-enforce-case',
 'jf-register-counsel','jf-close-practice','jf-hire-counsel','jf-release-counsel','jf-counsel-contest','jf-file-report','jf-review-report',
 'jf-adopt','jf-childcare','jf-school-enroll','jf-pay-childcare','jf-set-budget','jf-family-support','jf-retire','jf-retirement-withdraw',
 'jf-life-policy','jf-pay-policy','jf-cancel-policy','jf-prepare-estate','jf-answer-estate','jf-cancel-estate'
]);
export function isJusticeFamilyAction(a){return actions.has(a?.action);}
export function parseJusticeFamilyAction(input){
 if(!isJusticeFamilyAction(input))return null;
 const {action}=input, a={action};
 const id=key=>{if(!validId(input[key]))throw new TypeError('Choose a valid '+key+'.');a[key]=input[key];};
 const number=(key,lo,hi)=>{if(!int(input[key],lo,hi))throw new TypeError('Enter a valid '+key+'.');a[key]=input[key];};
 const pick=(key,values)=>{if(!values.includes(input[key]))throw new TypeError('Choose a valid '+key+'.');a[key]=input[key];};
 if(['jf-offer-contract','jf-family-support','jf-life-policy','jf-hire-counsel'].includes(action))id('person');
 if(['jf-offer-contract','jf-family-support','jf-pay-contract','jf-pay-judgment','jf-retirement-withdraw','jf-pay-childcare','jf-prepare-estate'].includes(action))number('amount',['jf-pay-contract','jf-pay-judgment','jf-retirement-withdraw','jf-pay-childcare'].includes(action)?1:100,1_000_000);
 if(action==='jf-offer-contract'){pick('kind',contractKinds);number('days',1,30);}
 if(['jf-answer-contract','jf-withdraw-contract','jf-pay-contract','jf-release-contract','jf-file-contract-case'].includes(action))id('contractId');
 if(action==='jf-answer-contract')pick('choice',['accept','decline']);
 if(action==='jf-file-civil-case')id('claimId');
 if(['jf-answer-case','jf-submit-records','jf-hold-hearing','jf-appeal-case','jf-finalize-case','jf-pay-judgment','jf-enforce-case','jf-hire-counsel','jf-release-counsel','jf-counsel-contest'].includes(action))id('caseId');
 if(action==='jf-answer-case')pick('choice',['contest','admit']);
 if(action==='jf-file-report')pick('kind',reportKinds);
 if(action==='jf-review-report')id('reportId');
 if(action==='jf-adopt'){if(typeof input.name!=='string'||!/^\p{L}[\p{L}\p{M}\p{N} .'-]{1,31}$/u.test(input.name.trim()))throw new TypeError('Use a fictional dependent name, 2–32 characters.');a.name=input.name.trim();}
 if(['jf-childcare','jf-school-enroll'].includes(action))id('childId');
 if(action==='jf-set-budget')number('amount',0,1_000_000);
 if(action==='jf-life-policy')pick('plan',plans.map(p=>p.id));
 if(action==='jf-prepare-estate'){pick('confirmation',['allocate']);pick('insurance',['include','exclude']);}
 if(action==='jf-answer-estate'){id('estateId');pick('choice',['accept','decline']);}
 if(action==='jf-cancel-estate')id('estateId');
 return a;
}
export function initJusticeFamily(e,now){
 const sql=[
  "CREATE TABLE IF NOT EXISTS jf_contracts (id TEXT PRIMARY KEY, creditor TEXT NOT NULL, debtor TEXT NOT NULL, kind TEXT NOT NULL, amount INTEGER NOT NULL, remaining INTEGER NOT NULL, term INTEGER NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL, due INTEGER, status TEXT NOT NULL)",
  "CREATE INDEX IF NOT EXISTS jf_contracts_creditor ON jf_contracts(creditor,status)",
  "CREATE INDEX IF NOT EXISTS jf_contracts_debtor ON jf_contracts(debtor,status)",
  "CREATE TABLE IF NOT EXISTS jf_cases (id TEXT PRIMARY KEY, kind TEXT NOT NULL, source TEXT NOT NULL, claimant TEXT NOT NULL, respondent TEXT NOT NULL, claimed INTEGER NOT NULL, started INTEGER NOT NULL, hearing INTEGER NOT NULL, status TEXT NOT NULL, response TEXT, claimant_records INTEGER NOT NULL DEFAULT 0, respondent_records INTEGER NOT NULL DEFAULT 0, award INTEGER NOT NULL DEFAULT 0, remaining INTEGER NOT NULL DEFAULT 0, rationale TEXT, appeal_until INTEGER, appeal_ready INTEGER, appealed_by TEXT, enforce_at INTEGER, claimant_counsel TEXT, respondent_counsel TEXT, UNIQUE(kind,source))",
  "CREATE INDEX IF NOT EXISTS jf_cases_claimant ON jf_cases(claimant,status)",
  "CREATE INDEX IF NOT EXISTS jf_cases_respondent ON jf_cases(respondent,status)",
  "CREATE INDEX IF NOT EXISTS jf_cases_claimant_counsel ON jf_cases(claimant_counsel,status)",
  "CREATE INDEX IF NOT EXISTS jf_cases_respondent_counsel ON jf_cases(respondent_counsel,status)",
  "CREATE TABLE IF NOT EXISTS jf_counsel (citizen TEXT PRIMARY KEY, registered INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS jf_reports (id TEXT PRIMARY KEY, citizen TEXT NOT NULL, kind TEXT NOT NULL, filed INTEGER NOT NULL, review_at INTEGER NOT NULL, status TEXT NOT NULL)",
  "CREATE INDEX IF NOT EXISTS jf_reports_citizen ON jf_reports(citizen,filed)",
  "CREATE TABLE IF NOT EXISTS jf_policy_roles (owner TEXT PRIMARY KEY, beneficiary TEXT NOT NULL)",
  "CREATE INDEX IF NOT EXISTS jf_policy_beneficiary ON jf_policy_roles(beneficiary)",
  "CREATE TABLE IF NOT EXISTS jf_estates (id TEXT PRIMARY KEY, donor TEXT NOT NULL, beneficiary TEXT NOT NULL, amount INTEGER NOT NULL, insurance INTEGER NOT NULL, created INTEGER NOT NULL, status TEXT NOT NULL)",
  "CREATE INDEX IF NOT EXISTS jf_estate_donor ON jf_estates(donor,status)",
  "CREATE INDEX IF NOT EXISTS jf_estate_beneficiary ON jf_estates(beneficiary,status)"
 ];
 for(const q of sql)e.exec(q);
 e.account(FAMILY_PROVIDER);
 if(!e.one('SELECT id FROM accounts WHERE id=?',LIFE_INSURER)){e.account(LIFE_INSURER);e.transfer('opening-reserve',LIFE_INSURER,Math.min(10_000_000,e.balance('opening-reserve')),now,'initial life policy provider capital');}
}
export function nextJusticeFamilyDue(c){
 const j=c.justiceFamily;if(!j)return null;
 const dates=j.dependents.filter(x=>!x.adult).map(x=>Math.min(x.nextDue,x.adoptedAt+18*YEAR));
 if(j.policy?.active&&!j.policy.reservation)dates.push(j.policy.nextDue);
 return dates.length?Math.min(...dates):null;
}
export function settleJusticeFamily(e,id,c,now){
 if(!c.justiceFamily)return editable(c,now);
 const n=editable(c,now),j=n.justiceFamily;let changed=false;
 for(const child of j.dependents){
  if(child.adult)continue;
  const maturity=child.adoptedAt+18*YEAR;
  for(let i=0;i<52&&child.nextDue<=now&&child.nextDue<maturity;i++){
   const cost=1500+(child.school?500:0),at=child.nextDue;
   if(debit(e,id,n,FAMILY_PROVIDER,cost,at,'dependent weekly care')){child.care=Math.min(100,child.care+5);if(child.school)child.schoolWeeks++;}
   else{j.childArrears=Math.min(1_000_000,j.childArrears+cost);child.care=Math.max(0,child.care-10);}
   child.nextDue+=WEEK;changed=true;
  }
  if(maturity<=now&&child.nextDue>=maturity){child.adult=true;changed=true;note(n,'family',child.name+' reached adult age in the simulation.',now);}
 }
 const p=j.policy;
 if(p?.active&&!p.reservation){
  for(let i=0;i<24&&p.nextDue<=now&&p.active;i++){
   const at=p.nextDue;p.nextDue+=MONTH;
   if(debit(e,id,n,LIFE_INSURER,p.premium,at,'monthly life policy premium')){p.paid++;p.missed=0;}
   else{p.missed++;if(p.missed>=2){p.active=false;p.lapsedAt=at;e.exec('DELETE FROM jf_policy_roles WHERE owner=?',id);note(n,'insurance','Legacy life policy lapsed after two consecutive unpaid premiums.',at);}}
   changed=true;
  }
 }
 return changed?n:c;
}
const contractRow=(e,id)=>e.one('SELECT * FROM jf_contracts WHERE id=?',id);
const caseRow=(e,id)=>e.one('SELECT * FROM jf_cases WHERE id=?',id);
const estateRow=(e,id)=>e.one('SELECT * FROM jf_estates WHERE id=?',id);
function party(r,id){return !!r&&(r.claimant===id||r.respondent===id);}
function activeCounsel(e,id){
 const c=available(e,id);return c?.jobId==='law'&&!!c.college?.law?.graduatedAt&&!!e.one('SELECT citizen FROM jf_counsel WHERE citizen=?',id);
}
function contractView(e,r,id,now){
 const creditor=person(e,r.creditor),debtor=person(e,r.debtor),status=r.status==='offered'&&r.expires<=now?'expired':r.status;
 return {id:r.id,name:r.kind+' · '+money(r.remaining)+' outstanding · '+status,kind:r.kind,creditor,debtor,incoming:r.debtor===id,amount:r.amount,remaining:r.remaining,status,due:r.due,expires:r.expires};
}
function caseView(e,r,id){
 return {id:r.id,name:r.kind+' · '+money(r.remaining||r.claimed)+' · '+r.status,kind:r.kind,claimant:person(e,r.claimant),respondent:person(e,r.respondent),incoming:r.respondent===id,role:r.claimant_counsel===id||r.respondent_counsel===id?'counsel':'party',
  claimed:r.claimed,hearing:r.hearing,status:r.status,response:r.response,claimantRecords:!!r.claimant_records,respondentRecords:!!r.respondent_records,award:r.award,remaining:r.remaining,rationale:r.rationale,
  appealUntil:r.appeal_until,appealReady:r.appeal_ready,enforceAt:r.enforce_at,claimantCounsel:person(e,r.claimant_counsel),respondentCounsel:person(e,r.respondent_counsel)};
}
function estateView(e,r,id){return {id:r.id,name:'Legacy allocation · '+money(r.amount+r.insurance)+' · '+r.status,donor:person(e,r.donor),beneficiary:person(e,r.beneficiary),incoming:r.beneficiary===id,amount:r.amount,insurance:r.insurance,status:r.status};}
export function justiceFamilyMarket(e,cityId,now){
 const directory=e.rows("SELECT p.handle,p.name FROM people p JOIN citizens c ON c.id=p.id WHERE NOT EXISTS (SELECT 1 FROM outgoing_moves m WHERE m.citizen=p.id AND m.status='prepared') ORDER BY p.name,p.handle LIMIT 100");
 const attorneys=e.rows('SELECT p.id,p.handle,p.name FROM jf_counsel l JOIN people p ON p.id=l.citizen JOIN citizens c ON c.id=l.citizen ORDER BY p.name,p.handle LIMIT 100')
  .filter(x=>activeCounsel(e,x.id)).map(({handle,name})=>({handle,name}));
 return {directory,attorneys,plans,justiceSummary:['City legal practice: '+attorneys.length+' registered active attorneys.','Neutral court adjudicates only verified payment obligations or explicit admissions.'],familySummary:['A simulated year is 30 days. NPC dependents age to adulthood; all care and legacy policy costs are fictional.']};
}
export function justiceFamilyPublic(e,id,c,now){
 const j=c.justiceFamily??base(c),age=adultAge(j,now);
 const contracts=e.rows('SELECT * FROM jf_contracts WHERE creditor=? OR debtor=? ORDER BY created DESC LIMIT 30',id,id).map(r=>contractView(e,r,id,now));
 const cases=e.rows('SELECT * FROM jf_cases WHERE claimant=? OR respondent=? OR claimant_counsel=? OR respondent_counsel=? ORDER BY started DESC LIMIT 30',id,id,id,id).map(r=>caseView(e,r,id));
 const reports=e.rows('SELECT id,kind,filed,review_at,status FROM jf_reports WHERE citizen=? ORDER BY filed DESC LIMIT 10',id).map(r=>({...r,name:r.kind+' · '+r.status}));
 const estates=e.rows('SELECT * FROM jf_estates WHERE donor=? OR beneficiary=? ORDER BY created DESC LIMIT 15',id,id).map(r=>estateView(e,r,id));
 const children=j.dependents.map(ch=>({...ch,open:!ch.adult,age:childAge(ch,now),name:ch.name}));
 const p=j.policy;
 const policy=p?{...p,benefit:plans.find(x=>x.id===p.plan)?.benefit,eligible:!!p.active&&p.paid>=12&&age>=65}:null;
 const w=e.one('SELECT beneficiary,percent FROM wills WHERE citizen=?',id);
 const spouse=e.one('SELECT a,b FROM marriages WHERE (a=? OR b=?) AND ended IS NULL',id,id);
 const weekly=children.filter(x=>x.open).reduce((s,x)=>s+1500+(x.school?500:0),0);
 return {age,children,childArrears:j.childArrears,weeklyBudget:j.weeklyBudget,weeklyCareCost:weekly,policy,retiredAt:j.retiredAt,lastWithdrawalAt:j.lastWithdrawalAt,estateCompleted:j.estateCompleted,
  spouse:spouse?person(e,spouse.a===id?spouse.b:spouse.a):null,spouseOptions:spouse?[person(e,spouse.a===id?spouse.b:spouse.a)].filter(Boolean):[],attorney:activeCounsel(e,id),contracts,cases,reports,estates,
  civilClaims:e.rows("SELECT id,amount,kind FROM claims WHERE claimant=? AND status IN ('filed','contested') ORDER BY created DESC LIMIT 10",id).map(r=>({...r,name:r.kind+' · '+money(r.amount)})),
  incomingOffers:contracts.filter(r=>r.incoming&&r.status==='offered'),outgoingOffers:contracts.filter(r=>!r.incoming&&r.status==='offered'),
  owedContracts:contracts.filter(r=>r.incoming&&['signed','litigation','judgment'].includes(r.status)),creditorContracts:contracts.filter(r=>!r.incoming&&r.status==='signed'),
  hearingCases:cases.filter(r=>r.status==='hearing'&&r.role==='party'),decisionCases:cases.filter(r=>['decision','appeal'].includes(r.status)&&r.role==='party'),
  judgmentCases:cases.filter(r=>r.status==='judgment'&&r.role==='party'),openCases:cases.filter(r=>!['closed'].includes(r.status)&&r.role==='party'),counselCases:cases.filter(r=>r.status==='hearing'&&r.role==='counsel'),
  openReports:reports.filter(r=>r.status==='pending'),activeChildren:children.filter(r=>r.open),schoolChildren:children.filter(r=>r.open&&r.age>=5&&r.age<18&&!r.school),incomingEstates:estates.filter(r=>r.incoming&&r.status==='pending'),outgoingEstates:estates.filter(r=>!r.incoming&&r.status==='pending'),
  practiceSummary:[(activeCounsel(e,id)?'Registered legal counsel.':'Not in legal practice.'),...reports.map(r=>r.kind+' · '+r.status)],
  justiceSummary:[...(contracts.length?contracts.map(r=>r.name+(r.due?' · due '+date(r.due):'')):['No payment contracts.']),...(cases.length?cases.map(r=>r.name+(r.status==='hearing'?' · hearing '+date(r.hearing):r.status==='decision'?' · appeal by '+date(r.appealUntil):r.status==='appeal'?' · review '+date(r.appealReady):r.status==='judgment'?' · enforcement '+date(r.enforceAt):'')+(r.rationale?' · '+r.rationale:'')):['No court cases.'])],
  familySummary:['Age '+age, 'Weekly care '+money(weekly)+' · budget '+money(j.weeklyBudget)+' · arrears '+money(j.childArrears),...children.map(r=>r.name+' · age '+r.age+(r.adult?' · adult':' · care '+r.care+'/100'+(r.school?' · '+r.schoolWeeks+' school weeks':'')))],
  legacySummary:['Age '+age+' · '+(j.retiredAt?'retirement access active':'retirement access at age 65'),policy?(policy.active?'Legacy life policy · '+money(policy.premium)+'/month · '+policy.paid+'/12 qualifying premiums · next '+date(policy.nextDue)+(policy.eligible?' · matured':'')+(policy.reservation?' · payout reserved':''):'Legacy life policy inactive'):'No life policy.',w?'Registered will: '+w.percent+'% to '+(person(e,w.beneficiary)?.name??'unknown'):'No registered will.',...estates.map(r=>r.name)]};
}
export function justiceFamilyMoveBlock(e,id,c,now=Date.now()){
 const j=c.justiceFamily;
 if(e.one("SELECT id FROM jf_contracts WHERE (creditor=? OR debtor=?) AND (status IN ("+activeContractStatuses+") OR (status='offered' AND expires>?))",id,id,now))return 'Resolve local payment contracts and offers before moving.';
 if(e.one("SELECT id FROM jf_cases WHERE (claimant=? OR respondent=? OR claimant_counsel=? OR respondent_counsel=?) AND status IN ("+activeCaseStatuses+")",id,id,id,id))return 'Resolve local court cases or legal representation before moving.';
 if(e.one('SELECT citizen FROM jf_counsel WHERE citizen=?',id))return 'Close your local legal practice before moving.';
 if(e.one('SELECT owner FROM jf_policy_roles WHERE owner=? OR beneficiary=?',id,id))return 'Resolve the local life policy before moving.';
 if(e.one("SELECT id FROM jf_estates WHERE (donor=? OR beneficiary=?) AND status='pending'",id,id))return 'Resolve the pending legacy allocation before moving.';
 if(j?.childArrears)return 'Pay dependent care arrears before relocating.';
 return null;
}
// The court never treats a report or a one-sided claim as proof of debt.
function decision(e,r){
 if(r.kind==='contract'){
  const t=contractRow(e,r.source);
  if(t&&t.creditor===r.claimant&&t.debtor===r.respondent&&t.due!=null&&t.due<=r.started)return {award:Math.min(t.remaining,r.claimed),rationale:'Verified signed payment obligation and unpaid balance.'};
 }else if(r.kind==='civil'&&r.response==='admit')return {award:r.claimed,rationale:'Respondent explicitly admitted this payment obligation.'};
 return {award:0,rationale:'Dismissed: no verified payment obligation or explicit admission.'};
}
function postPayment(e,r,amount){
 const remaining=r.remaining-amount;
 e.exec('UPDATE jf_cases SET remaining=?,status=? WHERE id=?',remaining,remaining?'judgment':'closed',r.id);
 if(r.kind==='contract')e.exec('UPDATE jf_contracts SET remaining=?,status=? WHERE id=?',remaining,remaining?'judgment':'paid',r.source);
 if(r.kind==='civil'&&!remaining)e.exec("UPDATE claims SET status='adjudicated-paid' WHERE id=?",r.source);
}
function finalizeDecision(e,r,now){
 let award=r.award;
 if(r.kind==='contract')award=Math.min(award,contractRow(e,r.source)?.remaining??0);
 e.exec('UPDATE jf_cases SET remaining=?,status=?,enforce_at=? WHERE id=?',award,award?'judgment':'closed',now+WEEK,r.id);
 if(r.kind==='contract'){
  const t=contractRow(e,r.source);
  if(t)e.exec('UPDATE jf_contracts SET status=? WHERE id=?',award?'judgment':t.remaining?'signed':'paid',t.id);
 }else e.exec('UPDATE claims SET status=? WHERE id=?',award?'adjudicated':'dismissed',r.source);
 return award;
}
export function estateObligations(e,id,c,now){
 const j=c.justiceFamily;
 return !!(c.jobId||c.pendingPayroll?.length||c.payroll||c.life?.home||c.life?.arrears||c.life?.bonds?.length||c.finance?.loans?.length||j?.childArrears||j?.dependents?.some(x=>!x.adult)||e.businessList(id).length||
  c.propertyWorld?.properties?.length||c.propertyWorld?.vehicles?.length||c.life?.unemployment?.active||
  (e.one("SELECT name FROM sqlite_schema WHERE name='mg_holdings'")&&(e.one('SELECT security FROM mg_holdings WHERE citizen=? LIMIT 1',id)||e.one('SELECT id FROM mg_securities WHERE owner=? LIMIT 1',id)||e.one("SELECT id FROM mg_offers WHERE (owner=? OR buyer=?) AND status='offered' AND expires>? LIMIT 1",id,id,now)))||
  e.one("SELECT id FROM jf_contracts WHERE (creditor=? OR debtor=?) AND (status IN ("+activeContractStatuses+") OR (status='offered' AND expires>?))",id,id,now)||
  e.one("SELECT id FROM jf_cases WHERE (claimant=? OR respondent=?) AND status IN ("+activeCaseStatuses+")",id,id)||
  e.one("SELECT id FROM claims WHERE (claimant=? OR respondent=?) AND status IN ('filed','contested')",id,id));
}
export function justiceFamilyAction(e,id,c,a,now,newId){
 const fail=error=>({status:409,error,citizen:e.public(c,id,now)});
 const n=editable(c,now),j=n.justiceFamily,{action}=a;let message='';
 const getTarget=()=>byHandle(e,a.person);
 const getContract=()=>contractRow(e,a.contractId);
 const getCase=()=>caseRow(e,a.caseId);
 // All participant transfers check current active location. SQL rows never
 // expose an authentication id; handles are public directory references only.
 const send=(from,dest,receiver,amount,reason)=>{
  if(from.cash<amount||receiver.cash+amount>MAX_BALANCE||!e.canTransfer(wallet(id),wallet(dest),amount))return false;
  e.transfer(wallet(id),wallet(dest),amount,now,reason);from.cash-=amount;receiver.cash+=amount;return true;
 };
 if(action==='jf-offer-contract'){
  const other=getTarget();if(!other||other.id===id)return fail('Choose another active citizen.');
  if(e.one("SELECT COUNT(*) AS n FROM jf_contracts WHERE creditor=? AND (status IN ("+activeContractStatuses+") OR (status='offered' AND expires>?))",id,now).n>=5||
   e.one("SELECT id FROM jf_contracts WHERE creditor=? AND debtor=? AND (status IN ("+activeContractStatuses+") OR (status='offered' AND expires>?))",id,other.id,now))return fail('Resolve existing contract offers with this citizen or the active contract limit.');
  e.exec("INSERT INTO jf_contracts VALUES (?,?,?,?,?,?,?,?,?,NULL,'offered')",newId,id,other.id,a.kind,a.amount,a.amount,a.days,now,now+3*DAY);message='Payment agreement offered. No obligation until the recipient accepts.';
 }else if(action==='jf-answer-contract'||action==='jf-withdraw-contract'){
  const r=getContract();
  if(!r||r.status!=='offered'||r.expires<=now||!available(e,r.creditor)||!available(e,r.debtor))return fail('The offer is unavailable or expired.');
  if(action==='jf-withdraw-contract'){
   if(r.creditor!==id)return fail('Only the offer creator may withdraw.');
   e.exec("UPDATE jf_contracts SET status='withdrawn' WHERE id=?",r.id);message='Contract offer withdrawn.';
  }else{
   if(r.debtor!==id)return fail('Only the receiving citizen can answer.');
   if(a.choice==='accept'){e.exec("UPDATE jf_contracts SET status='signed',due=? WHERE id=?",now+r.term*DAY,r.id);message='The payment agreement is now mutually signed and due on its scheduled date.';}
   else{e.exec("UPDATE jf_contracts SET status='declined' WHERE id=?",r.id);message='Contract declined; no obligation exists.';}
  }
 }else if(action==='jf-release-contract'){
  const r=getContract();if(!r||r.creditor!==id||r.status!=='signed'||!available(e,r.debtor))return fail('Only the creditor may release a signed, unlitigated agreement.');
  e.exec("UPDATE jf_contracts SET status='released',remaining=0 WHERE id=?",r.id);message='Remaining payment obligation voluntarily released.';
 }else if(action==='jf-pay-contract'){
  const r=getContract();if(!r||r.debtor!==id||!['signed','litigation','judgment'].includes(r.status)||a.amount>r.remaining)return fail('Choose your outstanding signed payment agreement and a valid amount.');
  const other=settled(e,r.creditor,now);if(!other||!send(n,r.creditor,other,a.amount,'signed contract payment'))return fail('Transfer cannot be funded or the recipient is unavailable.');
  note(other,'legal','Received '+money(a.amount)+' in signed contract payment.',now);e.save(r.creditor,other,now);
  const linked=e.one("SELECT * FROM jf_cases WHERE kind='contract' AND source=? AND status='judgment'",r.id);
  if(linked)postPayment(e,linked,a.amount);
  else e.exec('UPDATE jf_contracts SET remaining=?,status=? WHERE id=?',r.remaining-a.amount,r.remaining===a.amount?'paid':r.status,r.id);
  message='Signed contract payment recorded.';
 }else if(action==='jf-file-contract-case'||action==='jf-file-civil-case'){
  const kind=action==='jf-file-contract-case'?'contract':'civil';
  const r=kind==='contract'?getContract():e.one('SELECT * FROM claims WHERE id=?',a.claimId);
  if(!r||e.one('SELECT id FROM jf_cases WHERE kind=? AND source=?',kind,r.id))return fail('No eligible unresolved claim or contract.');
  const claimant=kind==='contract'?r.creditor:r.claimant,respondent=kind==='contract'?r.debtor:r.respondent,claimed=kind==='contract'?r.remaining:r.amount;
  if(claimant!==id||!available(e,respondent)||(kind==='contract'?(r.status!=='signed'||r.due==null||r.due>now||!claimed):!['filed','contested'].includes(r.status)))return fail('Only the creditor of an overdue signed contract or claimant of an open civil claim can file.');
  if(e.one("SELECT COUNT(*) AS n FROM jf_cases WHERE claimant=? AND status IN ("+activeCaseStatuses+")",id).n>=3)return fail('At most three active cases per claimant.');
  if(!debit(e,id,n,TREASURY,500,now,'court filing fee'))return fail('The court filing fee is $5.');
  e.exec("INSERT INTO jf_cases(id,kind,source,claimant,respondent,claimed,started,hearing,status) VALUES (?,?,?,?,?,?,?,?,'hearing')",newId,kind,r.id,id,respondent,claimed,now,now+3*DAY);
  if(kind==='contract')e.exec("UPDATE jf_contracts SET status='litigation' WHERE id=?",r.id);
  else e.exec("UPDATE claims SET status='court-review' WHERE id=?",r.id);
  message='Court case opened. A three-day response and evidence period precedes the hearing.';
 }else if(['jf-answer-case','jf-submit-records','jf-hold-hearing','jf-appeal-case','jf-finalize-case','jf-pay-judgment','jf-enforce-case'].includes(action)){
  const r=getCase();if(!party(r,id)||!available(e,r.claimant)||!available(e,r.respondent))return fail('Only active case parties can perform this action.');
  if(['jf-answer-case','jf-submit-records'].includes(action)){
   if(r.status!=='hearing'||now>=r.hearing)return fail('The response and evidence period has ended.');
   if(action==='jf-answer-case'){
    if(r.respondent!==id)return fail('Only the respondent may answer the claim.');
    e.exec('UPDATE jf_cases SET response=? WHERE id=?',a.choice,r.id);message=a.choice==='admit'?'You explicitly admit the stated payment obligation.':'You contest the payment obligation.';
   }else{
    const col=r.claimant===id?'claimant_records':'respondent_records';
    e.exec('UPDATE jf_cases SET '+col+'=1 WHERE id=?',r.id);message='Submitted the signed agreement and payment records, or existing civil claim record, for review.';
   }
  }else if(action==='jf-hold-hearing'){
   if(r.status!=='hearing'||now<r.hearing)return fail('The hearing is not ready.');
   const d=decision(e,r);e.exec("UPDATE jf_cases SET status='decision',award=?,remaining=?,rationale=?,appeal_until=? WHERE id=?",d.award,d.award,d.rationale,now+2*DAY,r.id);message='Initial decision recorded. Both parties have two days to request review.';
  }else if(action==='jf-appeal-case'){
   if(r.status!=='decision'||now>=r.appeal_until||r.appealed_by)return fail('Appeal is unavailable or the review period expired.');
   e.exec("UPDATE jf_cases SET status='appeal',appealed_by=?,appeal_ready=? WHERE id=?",id,now+2*DAY,r.id);message='Appeal accepted. A second records review is scheduled in two days.';
  }else if(action==='jf-finalize-case'){
   if(r.status==='decision'&&now>=r.appeal_until){finalizeDecision(e,r,now);message='Decision finalized. Any remaining award becomes a judgment.';}
   else if(r.status==='appeal'&&now>=r.appeal_ready){
    const d=decision(e,r);e.exec("UPDATE jf_cases SET award=?,remaining=?,rationale=? WHERE id=?",d.award,d.award,'Appeal review: '+d.rationale,r.id);finalizeDecision(e,{...r,award:d.award},now);message='Appeal concluded with a final decision based on current verified records.';
   }else return fail('The appeal opportunity or review period is not complete.');
  }else if(action==='jf-pay-judgment'){
   if(r.status!=='judgment'||r.respondent!==id||a.amount>r.remaining)return fail('Only the debtor may pay an outstanding final judgment.');
   const other=settled(e,r.claimant,now);if(!other||!send(n,r.claimant,other,a.amount,'court judgment payment'))return fail('Judgment payment cannot be funded.');
   note(other,'legal','Received '+money(a.amount)+' toward the final court judgment.',now);e.save(r.claimant,other,now);
   postPayment(e,r,a.amount);message='Final judgment payment recorded.';
  }else{
   if(r.status!=='judgment'||r.claimant!==id||now<r.enforce_at)return fail('Only the claimant of a final judgment can request weekly enforcement.');
   const debtor=settled(e,r.respondent,now),limit=Math.min(10000,assess(e,Math.max(0,debtor.cash-5000),2500)),amount=Math.min(r.remaining,limit);
   if(!amount||n.cash+amount>MAX_BALANCE||!e.canTransfer(wallet(r.respondent),wallet(id),amount))return fail('No protected cash available to enforce this week.');
   e.transfer(wallet(r.respondent),wallet(id),amount,now,'limited court judgment enforcement');debtor.cash-=amount;n.cash+=amount;note(debtor,'legal','Court collected '+money(amount)+' on a final judgment; protected cash limit applied.',now);e.save(r.respondent,debtor,now);
   postPayment(e,r,amount);e.exec('UPDATE jf_cases SET enforce_at=? WHERE id=?',now+WEEK,r.id);message='Collected '+money(amount)+' under the bounded weekly enforcement rule.';
  }
 }else if(action==='jf-register-counsel'){
  if(n.jobId!=='law'||!n.college?.law?.graduatedAt)return fail('Complete a law degree and hold a law career to register as local counsel.');
  e.exec('INSERT OR IGNORE INTO jf_counsel VALUES (?,?)',id,now);message='Registered as available local legal counsel.';
 }else if(action==='jf-close-practice'){
  e.exec('DELETE FROM jf_counsel WHERE citizen=?',id);e.exec('UPDATE jf_cases SET claimant_counsel=NULL WHERE claimant_counsel=?',id);e.exec('UPDATE jf_cases SET respondent_counsel=NULL WHERE respondent_counsel=?',id);message='Local counsel registration and representation ended.';
 }else if(action==='jf-hire-counsel'||action==='jf-release-counsel'||action==='jf-counsel-contest'){
  const r=getCase();if(!r||r.status!=='hearing'||now>=r.hearing)return fail('Counsel changes and filings require an open hearing preparation period.');
  const col=r.claimant===id?'claimant_counsel':r.respondent===id?'respondent_counsel':null;
  if(action==='jf-counsel-contest'){
   if(r.respondent_counsel!==id||!activeCounsel(e,id))return fail('Only active authorized defence counsel may submit a contest for the represented respondent.');
   e.exec("UPDATE jf_cases SET response='contest',respondent_records=1 WHERE id=?",r.id);message='Counsel submitted a contest and requested review of payment records.';
  }else{
   if(!col)return fail('Only the represented party may choose or release counsel.');
   if(action==='jf-release-counsel'){e.exec('UPDATE jf_cases SET '+col+'=NULL WHERE id=?',r.id);message='Counsel authorization ended.';}
   else{
    const other=getTarget();
    if(!other||other.id===r.claimant||other.id===r.respondent||r.claimant_counsel===other.id||r.respondent_counsel===other.id||r[col]||!activeCounsel(e,other.id))return fail('Choose available independent registered counsel without a conflict.');
    const lawyer=settled(e,other.id,now);if(!lawyer||!send(n,other.id,lawyer,1000,'legal consultation fee'))return fail('The legal consultation costs $10.');
    note(lawyer,'legal','Received a consultation fee and case representation authorization.',now);e.save(other.id,lawyer,now);
    e.exec('UPDATE jf_cases SET '+col+'=? WHERE id=?',other.id,r.id);message='Legal counsel retained for a $10 consultation. Counsel may assist without admitting liability on your behalf.';
   }
  }
 }else if(action==='jf-file-report'){
  if(e.one("SELECT COUNT(*) AS n FROM jf_reports WHERE citizen=? AND status='pending'",id).n>=3)return fail('Resolve pending reports before filing a new one.');
  e.exec("INSERT INTO jf_reports VALUES (?,?,?,?,?,'pending')",newId,id,a.kind,now,now+2*DAY);message='Private fictional incident report filed. No citizen is accused or sanctioned.';
 }else if(action==='jf-review-report'){
  const r=e.one("SELECT * FROM jf_reports WHERE id=? AND citizen=? AND status='pending'",a.reportId,id);
  if(!r||now<r.review_at)return fail('The private report is not yet ready to review.');
  e.exec("UPDATE jf_reports SET status='reviewed; no verified offense' WHERE id=?",r.id);message='Intake review completed without verified offense evidence. No criminal sanction imposed.';
 }else if(action==='jf-adopt'){
  if(adultAge(j,now)>=65)return fail('This family preview does not open new dependent records at retirement age.');
  if(!n.life?.home&&!n.propertyWorld?.properties?.some(p=>p.residential))return fail('Secure simulated housing before creating a dependent record.');
  if(j.dependents.length>=4||j.childArrears||!debit(e,id,n,FAMILY_PROVIDER,2000,now,'dependent care registration'))return fail('Resolve care arrears and have $20 available; at most four lifetime NPC dependent records.');
  j.dependents.push({id:newId,name:a.name,adoptedAt:now,nextDue:now+WEEK,care:100,school:false,schoolWeeks:0,adult:false});message='Fictional NPC dependent registered. Weekly care costs $15; school adds $5.';
 }else if(action==='jf-childcare'||action==='jf-school-enroll'){
  const child=j.dependents.find(x=>x.id===a.childId&&!x.adult);if(!child)return fail('Choose an active NPC dependent.');
  if(action==='jf-school-enroll'){
   if(childAge(child,now)<5||childAge(child,now)>=18||child.school)return fail('School enrollment is available at simulated age 5 through 17.');
   child.school=true;message='Dependent enrolled in school; weekly tuition is included in care charges.';
  }else{
   if(child.care>=100)return fail('Dependent care is already fully funded.');
   if(!debit(e,id,n,FAMILY_PROVIDER,500,now,'additional dependent care'))return fail('Additional care costs $5.');
   child.care=Math.min(100,child.care+20);message='Additional care provided; care score improved.';
  }
 }else if(action==='jf-pay-childcare'){
  if(a.amount>j.childArrears||!debit(e,id,n,FAMILY_PROVIDER,a.amount,now,'dependent care arrears repayment'))return fail('Choose a valid amount within outstanding dependent care arrears and available cash.');
  j.childArrears-=a.amount;message='Dependent care arrears paid.';
 }else if(action==='jf-set-budget'){
  j.weeklyBudget=a.amount;message='Weekly family care budget target saved. Charges are still paid from available cash.';
 }else if(action==='jf-family-support'){
  const other=getTarget(),marriage=e.one('SELECT a,b FROM marriages WHERE (a=? OR b=?) AND ended IS NULL',id,id);
  if(!other||!marriage||(marriage.a===id?marriage.b:marriage.a)!==other.id)return fail('Family support is available only to your current mutually registered spouse.');
  const recipient=settled(e,other.id,now);if(!recipient||!send(n,other.id,recipient,a.amount,'voluntary family support'))return fail('Family support cannot be funded.');
  note(recipient,'family','Received '+money(a.amount)+' in voluntary spouse support.',now);e.save(other.id,recipient,now);message='Voluntary family support transferred.';
 }else if(action==='jf-retire'){
  if(adultAge(j,now)<65||n.jobId||n.pendingPayroll?.length||j.retiredAt)return fail('Retirement access requires simulated age 65, no job and no outstanding payroll.');
  j.retiredAt=now;message='Retirement age reached; monthly withdrawals from the existing vested retirement ledger are enabled.';
 }else if(action==='jf-retirement-withdraw'){
  if(!j.retiredAt||(j.lastWithdrawalAt!=null&&j.lastWithdrawalAt+MONTH>now)||a.amount>100000||a.amount>(n.retirement??0)||n.cash+a.amount>MAX_BALANCE||!e.canTransfer('retirement:'+id,wallet(id),a.amount))return fail('After retirement, withdraw at most $1,000 of vested retirement savings per simulated month.');
  e.transfer('retirement:'+id,wallet(id),a.amount,now,'retirement account distribution');n.retirement-=a.amount;n.cash+=a.amount;j.lastWithdrawalAt=now;message='Retirement distribution paid from your vested account.';
 }else if(action==='jf-life-policy'){
  const other=getTarget(),plan=plans.find(x=>x.id===a.plan);
  if(!other||other.id===id||j.policy?.active||j.estateCompleted||!plan)return fail('Choose another active citizen as beneficiary and a valid plan. An allocation cannot be repeated.');
  if(!debit(e,id,n,LIFE_INSURER,plan.premium,now,'initial life policy premium'))return fail('Insufficient cash for initial premium.');
  j.policy={plan:plan.id,beneficiary:other.handle,premium:plan.premium,paid:1,missed:0,active:true,nextDue:now+MONTH};e.exec('INSERT OR REPLACE INTO jf_policy_roles VALUES (?,?)',id,other.id);message='Legacy life policy opened. Benefit can be allocated only after 12 paid premiums and simulated age 65.';
 }else if(action==='jf-pay-policy'){
  const p=j.policy;if(!p?.active||p.missed!==1||!debit(e,id,n,LIFE_INSURER,p.premium,now,'missed life policy premium repayment'))return fail('There must be one missed premium and enough available cash to catch up.');
  p.missed=0;p.paid++;message='Missed premium caught up; policy remains active.';
 }else if(action==='jf-cancel-policy'){
  if(!j.policy?.active||e.one("SELECT id FROM jf_estates WHERE donor=? AND status='pending'",id))return fail('Resolve any pending legacy allocation before cancelling an active policy.');
  j.policy.active=false;e.exec('DELETE FROM jf_policy_roles WHERE owner=?',id);message='Legacy life policy cancelled; paid premiums are nonrefundable.';
 }else if(action==='jf-prepare-estate'){
  const w=e.one('SELECT beneficiary,percent FROM wills WHERE citizen=?',id);
  if(!w||!available(e,w.beneficiary)||adultAge(j,now)<65||j.estateCompleted||e.one("SELECT id FROM probate_cases WHERE donor=? AND status IN ('review','distribution','completed')",id)||e.one("SELECT id FROM jf_estates WHERE donor=? AND status='pending'",id))return fail('Legacy allocation requires age 65, a registered active beneficiary and no prior completed or pending allocation.');
  if(estateObligations(e,id,n,now))return fail('Resolve all local estate obligations and dependent care before allocating a legacy cash pool.');
  const amount=assess(e,a.amount,w.percent*100),p=j.policy,role=e.one('SELECT beneficiary FROM jf_policy_roles WHERE owner=?',id);
  const insurance=a.insurance==='include'?(p?.active&&p.paid>=12&&role?.beneficiary===w.beneficiary?plans.find(x=>x.id===p.plan).benefit:null):0;
  if(insurance==null)return fail('The legacy policy must be active, paid for at least 12 periods, and share the will beneficiary.');
  if(amount<100||a.amount>n.cash||n.cash-amount<10000||!e.canTransfer(wallet(id),estateEscrow(newId),amount)||!e.canTransfer(LIFE_INSURER,estateEscrow(newId),insurance)||amount+insurance>MAX_BALANCE)return fail('Preserve at least $100 cash and choose a funded cash pool and policy benefit.');
  debit(e,id,n,estateEscrow(newId),amount,now,'consensual legacy cash escrow');e.transfer(LIFE_INSURER,estateEscrow(newId),insurance,now,'matured legacy life benefit escrow');
  if(insurance)p.reservation=newId;
  e.exec("INSERT INTO jf_estates VALUES (?,?,?,?,?,?,'pending')",newId,id,w.beneficiary,amount,insurance,now);message='Voluntary cash allocation reserved under your will, pending beneficiary acceptance. This does not end your character or distribute other assets.';
 }else if(action==='jf-answer-estate'||action==='jf-cancel-estate'){
  const r=estateRow(e,a.estateId);if(!r||r.status!=='pending'||!available(e,r.donor)||!available(e,r.beneficiary))return fail('Legacy allocation is unavailable.');
  if(action==='jf-cancel-estate'?r.donor!==id:r.beneficiary!==id)return fail('Only the donor may cancel or beneficiary may answer.');
  const accept=action==='jf-answer-estate'&&a.choice==='accept';
  const donor=r.donor===id?n:editable(settled(e,r.donor,now),now),dj=donor.justiceFamily;
  if(accept){
   if(estateObligations(e,r.donor,donor,now)||n.cash+r.amount+r.insurance>MAX_BALANCE||!e.canTransfer(estateEscrow(r.id),wallet(id),r.amount+r.insurance))return fail('Resolve donor obligations and available balance before accepting this allocation.');
   e.transfer(estateEscrow(r.id),wallet(id),r.amount+r.insurance,now,'consensual legacy distribution');n.cash+=r.amount+r.insurance;dj.estateCompleted=true;
   if(dj.policy?.active){dj.policy.active=false;delete dj.policy.reservation;e.exec('DELETE FROM jf_policy_roles WHERE owner=?',r.donor);}
   note(donor,'estate','Beneficiary accepted voluntary legacy allocation.',now);e.save(r.donor,donor,now);e.exec("UPDATE jf_estates SET status='accepted' WHERE id=?",r.id);message='Voluntary legacy distribution accepted and paid. No citizen was terminated.';
  }else{
   if(donor.cash+r.amount>MAX_BALANCE||!e.canTransfer(estateEscrow(r.id),wallet(r.donor),r.amount)||!e.canTransfer(estateEscrow(r.id),LIFE_INSURER,r.insurance))return fail('Escrow refund is temporarily unavailable.');
   e.transfer(estateEscrow(r.id),wallet(r.donor),r.amount,now,'cancelled legacy cash refund');donor.cash+=r.amount;e.transfer(estateEscrow(r.id),LIFE_INSURER,r.insurance,now,'cancelled legacy policy refund');
   if(dj.policy?.reservation===r.id){delete dj.policy.reservation;dj.policy.nextDue=now+MONTH;}
   if(r.donor!==id){note(donor,'estate','Legacy beneficiary declined; cash reserved for allocation was returned.',now);e.save(r.donor,donor,now);}
   e.exec('UPDATE jf_estates SET status=? WHERE id=?',action==='jf-cancel-estate'?'cancelled':'declined',r.id);message='Legacy allocation ended; all reserved funds were returned.';
  }
 }else return fail('Unsupported justice or family action.');
 n.lastActionAt=now;note(n,action,message,now);e.save(id,n,now);
 return {status:200,citizen:e.public(n,id,now)};
}

const options=values=>values.map(value=>({value,label:value[0].toUpperCase()+value.slice(1)}));
const select=(key,label,source,valueKey='id',labelKey='name')=>({key,label,type:'select',source,valueKey,labelKey});
const choice=(key,label,values)=>({key,label,type:'select',options:options(values)});
const amount=(label='Amount ($)',min=0.01,max=10000)=>({key:'amount',label,type:'money',min,max});
const action=(action,label,fields=[])=>({action,label,fields});
export const justiceFamilyUI=[
 {area:'family',title:'Contracts and formal civil justice',description:'Signed obligations, hearings, response and appeal periods. One-sided claims alone cannot create payment debt.',summaryKey:'justiceSummary',marketSummaryKey:'justiceSummary',actions:[
  action('jf-offer-contract','Offer payment contract',[select('person','Recipient','market.directory','handle'),choice('kind','Payment obligation',contractKinds),amount(),{key:'days',label:'Days to pay',type:'number',min:1,max:30,default:7}]),
  action('jf-answer-contract','Answer contract offer',[select('contractId','Incoming offer','state.incomingOffers'),choice('choice','Answer',['accept','decline'])]),
  action('jf-withdraw-contract','Withdraw contract offer',[select('contractId','Your offer','state.outgoingOffers')]),
  action('jf-pay-contract','Pay signed agreement',[select('contractId','Agreement you owe','state.owedContracts'),amount()]),
  action('jf-release-contract','Release outstanding agreement',[select('contractId','Agreement owed to you','state.creditorContracts')]),
  action('jf-file-contract-case','File overdue contract case',[select('contractId','Overdue agreement','state.creditorContracts')]),
  action('jf-file-civil-case','Escalate an existing civil claim',[select('claimId','Existing claim','state.civilClaims')]),
  action('jf-answer-case','Answer hearing notice',[select('caseId','Case','state.hearingCases'),choice('choice','Answer (admit acknowledges stated debt)',['contest','admit'])]),
  action('jf-submit-records','Submit recorded payment evidence',[select('caseId','Case','state.hearingCases')]),
  action('jf-hold-hearing','Hold scheduled hearing',[select('caseId','Case','state.hearingCases')]),
  action('jf-appeal-case','Request appeal review',[select('caseId','Decision','state.decisionCases')]),
  action('jf-finalize-case','Finalize after appeal period',[select('caseId','Decision','state.decisionCases')]),
  action('jf-pay-judgment','Make final judgment payment',[select('caseId','Judgment','state.judgmentCases'),amount()]),
  action('jf-enforce-case','Request limited weekly enforcement',[select('caseId','Judgment','state.judgmentCases')])
 ]},
 {area:'family',title:'Legal practice and private incident intake',description:'Registered attorneys can assist with a response. Reports are private and cannot create unverified criminal sanctions.',summaryKey:'practiceSummary',marketSummaryKey:'justiceSummary',actions:[
  action('jf-register-counsel','Register as local counsel'),action('jf-close-practice','Close legal practice'),
  action('jf-hire-counsel','Retain available counsel ($10)',[select('caseId','Case','state.hearingCases'),select('person','Attorney','market.attorneys','handle')]),
  action('jf-release-counsel','Release counsel',[select('caseId','Case','state.hearingCases')]),
  action('jf-counsel-contest','Defence counsel: contest on behalf of client',[select('caseId','Authorized case','state.counselCases')]),
  action('jf-file-report','File private incident intake',[choice('kind','Concern',reportKinds)]),
  action('jf-review-report','Review completed intake',[select('reportId','Report','state.openReports')])
 ]},
 {area:'family',title:'Households, dependents and care',description:'NPC dependent adoption, education, care costs and voluntary spouse support. No obligations are imposed on another player without consent.',summaryKey:'familySummary',marketSummaryKey:'familySummary',actions:[
  action('jf-adopt','Register NPC dependent ($20)',[{key:'name',label:'Fictional dependent name',type:'text'}]),
  action('jf-childcare','Additional dependent care ($5)',[select('childId','Dependent','state.activeChildren')]),
  action('jf-school-enroll','Enroll dependent in school age 5–17',[select('childId','School-age dependent','state.schoolChildren')]),
  action('jf-pay-childcare','Repay care arrears',[amount()]),
  action('jf-set-budget','Set weekly care budget target',[amount('Weekly target ($)',0)]),
  action('jf-family-support','Send voluntary spouse support',[select('person','Spouse','state.spouseOptions','handle'),amount()])
 ]},
 {area:'family',title:'Retirement, life policy and legacy allocation',description:'Age 65 unlocks vested retirement distributions. A matured policy and registered will can fund a single consent-only cash legacy allocation; the character remains playable.',summaryKey:'legacySummary',actions:[
  action('jf-retire','Activate retirement access at age 65'),action('jf-retirement-withdraw','Monthly retirement withdrawal',[amount('Withdrawal ($)',0.01,1000)]),
  action('jf-life-policy','Open legacy life policy',[select('person','Beneficiary','market.directory','handle'),{key:'plan',label:'Life plan',type:'select',options:plans.map(p=>({value:p.id,label:p.name+' · '+money(p.premium)+'/month · '+money(p.benefit)+' benefit'}))}]),
  action('jf-pay-policy','Catch up one missed life premium'),action('jf-cancel-policy','Cancel life policy'),
  action('jf-prepare-estate','Reserve cash allocation under registered will',[amount('Cash pool before will percentage ($)',1),choice('insurance','Matured policy payout',['exclude','include']),choice('confirmation','Explicit consent to reserve allocation',['allocate'])]),
  action('jf-answer-estate','Answer beneficiary request',[select('estateId','Incoming allocation','state.incomingEstates'),choice('choice','Answer',['accept','decline'])]),
  action('jf-cancel-estate','Cancel pending allocation',[select('estateId','Outgoing allocation','state.outgoingEstates')])
 ]}
];
