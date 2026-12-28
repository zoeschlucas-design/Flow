// Local civic and personal-life rules. The host calls these inside CityEconomy's
// synchronous transaction. No public handle is an authentication credential.
import {DAY,JOBS,CITIES,MAX_BALANCE} from './game.mjs';
const wallet=id=>'wallet:'+id, company=id=>'business:'+id, deposit=id=>'housing-deposit:'+id;
const TREASURY='treasury',LANDLORD='housing-provider',WHOLESALE='wholesale-provider';
const MONTH=30*DAY, MIN_BOND=10000, MAX_BOND=10_000_000;
export const RENTALS=Object.freeze([
 {id:'room',name:'Shared room',rent:12000,deposit:10000,units:500},
 {id:'studio',name:'Studio apartment',rent:45000,deposit:30000,units:200},
 {id:'apartment',name:'Two-bedroom apartment',rent:75000,deposit:50000,units:150},
 {id:'house',name:'Small rental house',rent:110000,deposit:80000,units:80},
]);
const goods=Object.freeze({
 retail:{name:'Household supplies',cost:500},hospitality:{name:'Prepared meal',cost:350},logistics:{name:'Delivery voucher',cost:800},
 technology:{name:'Technology accessory',cost:1400},trades:{name:'Repair kit',cost:1200},'healthcare-admin':{name:'Personal care kit',cost:700},
 finance:{name:'Financial planning voucher',cost:1000},'public-service':{name:'Community service voucher',cost:500},manufacturing:{name:'Manufactured goods',cost:1200},
 engineering:{name:'Design service voucher',cost:2000},nursing:{name:'First-aid kit',cost:1000},law:{name:'Document review voucher',cost:2000},
 medicine:{name:'Wellness supplies',cost:1200},accounting:{name:'Bookkeeping voucher',cost:1600}
});
const validId=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/i.test(x);
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const actions=new Set(['stock-business','price-business','buy-goods','buy-essential','consume-goods','rent-home','pay-rent','leave-home','buy-bond','redeem-bond','propose-tax','start-election','join-election','vote-tax','vote-election','finalize-ballot','propose-marriage','answer-marriage','divorce','set-will','revoke-will','file-claim','answer-claim','withdraw-claim','apply-residency','cancel-residency','naturalize','medical-visit','claim-unemployment','cancel-unemployment']);
export function parseLifeAction(input){
 const {action}=input;if(!actions.has(action))return null;
 const a={action};
 const id=(key)=>{if(!validId(input[key]))throw new TypeError('Choose a valid '+key+'.');a[key]=input[key];};
 const amount=(key,min,max)=>{if(!int(input[key],min,max))throw new TypeError('Enter a valid '+key+'.');a[key]=input[key];};
 if(['stock-business','price-business','buy-goods'].includes(action))id('businessId');
 if(['stock-business','buy-goods'].includes(action))amount('quantity',1,100);
 if(action==='price-business'||action==='buy-goods')amount('price',1,1000000);
 if(action==='buy-essential'){if(!['retail','hospitality'].includes(input.industry))throw new TypeError('Choose an essential item.');a.industry=input.industry;amount('quantity',1,100);}
 if(action==='consume-goods'){if(!Object.hasOwn(goods,input.industry))throw new TypeError('Choose an owned good.');a.industry=input.industry;}
 if(action==='rent-home'){if(!RENTALS.some(x=>x.id===input.home))throw new TypeError('Choose a rental.');a.home=input.home;}
 if(action==='buy-bond')amount('amount',MIN_BOND,MAX_BOND);
 if(action==='redeem-bond')id('bondId');
 if(action==='propose-tax')amount('percent',5,25);
 if(['join-election','vote-tax','vote-election','finalize-ballot'].includes(action))id('ballotId');
 if(action==='vote-tax'){if(!['yes','no'].includes(input.choice))throw new TypeError('Choose yes or no.');a.choice=input.choice;}
 if(action==='vote-election')id('candidate');
 if(['propose-marriage','set-will','file-claim'].includes(action))id('person');
 if(action==='answer-marriage'){id('requestId');if(typeof input.accept!=='boolean')throw new TypeError('Choose an answer.');a.accept=input.accept;}
 if(action==='set-will')amount('percent',1,100);
 if(action==='file-claim'){amount('amount',100,10000000);if(!['debt','contract','property'].includes(input.claimType))throw new TypeError('Choose a claim type.');a.claimType=input.claimType;}
 if(['answer-claim','withdraw-claim'].includes(action))id('claimId');
 if(action==='apply-residency'){if(!CITIES.some(c=>c.id===input.destination))throw new TypeError('Choose a destination city.');a.destination=input.destination;}
 if(action==='answer-claim'){if(!['settle','contest'].includes(input.choice))throw new TypeError('Choose a response.');a.choice=input.choice;}
 return a;
}
export function initLife(e){
 const commands=[
 'CREATE TABLE IF NOT EXISTS people (id TEXT PRIMARY KEY, handle TEXT NOT NULL UNIQUE, name TEXT NOT NULL)',
 'CREATE TABLE IF NOT EXISTS storefronts (business TEXT PRIMARY KEY, stock INTEGER NOT NULL CHECK(stock>=0), price INTEGER NOT NULL CHECK(price>0))',
 'CREATE TABLE IF NOT EXISTS leases (citizen TEXT PRIMARY KEY, unit_type TEXT NOT NULL)',
 'CREATE INDEX IF NOT EXISTS leases_type ON leases(unit_type)',
 'CREATE TABLE IF NOT EXISTS ballots (id TEXT PRIMARY KEY, kind TEXT NOT NULL, proposer TEXT NOT NULL, value INTEGER, created INTEGER NOT NULL, closes INTEGER NOT NULL, result TEXT)',
 'CREATE TABLE IF NOT EXISTS candidates (ballot TEXT NOT NULL, citizen TEXT NOT NULL, PRIMARY KEY(ballot,citizen))',
 'CREATE TABLE IF NOT EXISTS votes (ballot TEXT NOT NULL,citizen TEXT NOT NULL,choice TEXT NOT NULL, PRIMARY KEY(ballot,citizen))',
 'CREATE TABLE IF NOT EXISTS tax_history (effective INTEGER PRIMARY KEY, percent INTEGER NOT NULL)',
 'CREATE TABLE IF NOT EXISTS mayor (singleton INTEGER PRIMARY KEY CHECK(singleton=1), citizen TEXT NOT NULL, term_ends INTEGER NOT NULL)',
 'CREATE TABLE IF NOT EXISTS marriage_requests (id TEXT PRIMARY KEY,sender TEXT NOT NULL,recipient TEXT NOT NULL,status TEXT NOT NULL,created INTEGER NOT NULL)',
 'CREATE INDEX IF NOT EXISTS marriage_sender ON marriage_requests(sender,status)',
 'CREATE INDEX IF NOT EXISTS marriage_recipient ON marriage_requests(recipient,status)',
 'CREATE TABLE IF NOT EXISTS marriages (id TEXT PRIMARY KEY,a TEXT NOT NULL,b TEXT NOT NULL,started INTEGER NOT NULL,ended INTEGER)',
 'CREATE INDEX IF NOT EXISTS marriage_a ON marriages(a,ended)',
 'CREATE INDEX IF NOT EXISTS marriage_b ON marriages(b,ended)',
 'CREATE TABLE IF NOT EXISTS wills (citizen TEXT PRIMARY KEY, beneficiary TEXT NOT NULL, percent INTEGER NOT NULL, modified INTEGER NOT NULL)',
 'CREATE TABLE IF NOT EXISTS outgoing_moves (move_id TEXT PRIMARY KEY,citizen TEXT NOT NULL,destination TEXT NOT NULL,snapshot TEXT NOT NULL,handle TEXT NOT NULL,status TEXT NOT NULL)',
 'CREATE INDEX IF NOT EXISTS outgoing_by_citizen ON outgoing_moves(citizen,status)',
 'CREATE TABLE IF NOT EXISTS arrivals (move_id TEXT PRIMARY KEY,citizen TEXT NOT NULL,arrived INTEGER NOT NULL)',
 'CREATE TABLE IF NOT EXISTS claims (id TEXT PRIMARY KEY,claimant TEXT NOT NULL,respondent TEXT NOT NULL,amount INTEGER NOT NULL,kind TEXT NOT NULL,status TEXT NOT NULL,created INTEGER NOT NULL)',
 'CREATE INDEX IF NOT EXISTS claim_a ON claims(claimant,status)',
 'CREATE INDEX IF NOT EXISTS claim_b ON claims(respondent,status)'
 ];
 for(const q of commands)e.exec(q);
 for(const id of [LANDLORD,WHOLESALE,'clinic-provider'])e.account(id);
}
export function ensurePerson(e,id,c){if(!e.one('SELECT id FROM people WHERE id=?',id))e.exec('INSERT INTO people VALUES (?,?,?)',id,crypto.randomUUID(),c.name);}
const personByHandle=(e,handle)=>e.one("SELECT p.id,p.handle,p.name FROM people p JOIN citizens c ON c.id=p.id WHERE p.handle=? AND NOT EXISTS (SELECT 1 FROM outgoing_moves m WHERE m.citizen=p.id AND m.status='prepared')",handle);
const person=(e,id)=>e.one('SELECT handle,name FROM people WHERE id=?',id);
const marriage=(e,id)=>e.one('SELECT * FROM marriages WHERE (a=? OR b=?) AND ended IS NULL',id,id);
const life=c=>c.life??{home:null,arrears:0,bonds:[],inventory:{},hunger:0,hygiene:100,lastNeedsAt:null};
function editable(c){const next=structuredClone(c);next.life=structuredClone(life(c));return next;}
function journal(c,kind,message,now){c.activity=[{at:now,kind,text:message},...c.activity].slice(0,12);}
function transferCash(e,id,c,to,amount,now,reason){if(c.cash<amount||!e.canTransfer(wallet(id),to,amount))return false;e.transfer(wallet(id),to,amount,now,reason);c.cash-=amount;return true;}
export function nextLifeDue(c){const l=life(c),dates=[l.home?.nextRentAt,l.unemployment?.active?l.unemployment.nextDue:null].filter(x=>x!=null);return dates.length?Math.min(...dates):null;}
export function taxAt(e,defaultTax,at){return e.one('SELECT percent FROM tax_history WHERE effective<=? ORDER BY effective DESC LIMIT 1',at)?.percent??defaultTax;}
export function settleLife(e,id,c,now){
 const current=life(c),next=editable(c),l=next.life;
 if(l.health==null)l.health=100;
 if(!l.citizenship){l.citizenship=CITIES.find(city=>city.id===c.cityId).country;l.residenceSince=now;}
 if(l.lastNeedsAt===null){l.lastNeedsAt=now;}
 else{
  const days=Math.floor((now-l.lastNeedsAt)/DAY);
  if(days>0){l.hunger=Math.min(100,l.hunger+days*15);l.hygiene=Math.max(0,l.hygiene-days*10);l.lastNeedsAt+=days*DAY;if(l.hunger>=70||l.hygiene<=30){next.energy=Math.max(0,next.energy-Math.min(40,days*5));l.health=Math.max(0,l.health-Math.min(40,days*3));}}
 }
 // Each missed monthly charge becomes a recorded liability. The preview
 // does not perform evictions; arrears survive vacating a rental.
 if(l.home){
  for(let i=0;i<12&&l.home.nextRentAt<=now;i++){
   const due=l.home.nextRentAt;
   if(!transferCash(e,id,next,LANDLORD,l.home.rent,due,'monthly rent'))l.arrears+=l.home.rent;
   journal(next,'housing',l.arrears?'Monthly rent processed; outstanding arrears $'+(l.arrears/100).toFixed(2)+'.':'Monthly rent paid.',due);
   l.home.nextRentAt+=MONTH;
  }
 }
 if(l.unemployment?.active){
  const u=l.unemployment;
  if(next.jobId){u.active=false;}
  else for(let i=0;i<4&&u.active&&u.nextDue<=now;i++){
   if(!e.canTransfer(TREASURY,wallet(id),u.weekly)||next.cash+u.weekly>MAX_BALANCE){u.nextDue=now+DAY;break;}
   e.transfer(TREASURY,wallet(id),u.weekly,u.nextDue,'unemployment benefit');next.cash+=u.weekly;u.remaining--;u.nextDue+=7*DAY;
   if(!u.remaining)u.active=false;
   journal(next,'unemployment','Weekly unemployment benefit paid.',now);
  }
 }
 if(JSON.stringify(current)===JSON.stringify(l)&&c.life)return c;
 return next;
}
export function businessMarket(e,b){
 const product=goods[b.industry],s=e.one('SELECT stock,price FROM storefronts WHERE business=?',b.id);
 return {...b,product:product.name,wholesaleCost:product.cost,stock:s?.stock??0,price:s?.price??product.cost*2};
}
export function localMarket(e,now=Date.now()){
 const active=e.rows('SELECT * FROM ballots ORDER BY created DESC LIMIT 20').map(b=>{
  const votes=e.rows('SELECT choice,COUNT(*) AS n FROM votes WHERE ballot=? GROUP BY choice',b.id);
  const candidates=b.kind==='election'?e.rows('SELECT p.handle,p.name FROM candidates c JOIN people p ON p.id=c.citizen WHERE c.ballot=?',b.id):[];
  return {id:b.id,kind:b.kind,value:b.value,created:b.created,closes:b.closes,result:b.result,proposer:person(e,b.proposer)?.name,candidates,votes:b.kind==='tax'?votes:undefined,totalVotes:votes.reduce((n,v)=>n+v.n,0)};
 });
 const mayor=e.one('SELECT citizen,term_ends FROM mayor WHERE singleton=1 AND term_ends>?',now);
 return {directory:e.rows("SELECT p.handle,p.name FROM people p JOIN citizens c ON c.id=p.id WHERE NOT EXISTS (SELECT 1 FROM outgoing_moves m WHERE m.citizen=p.id AND m.status='prepared') ORDER BY p.name,p.handle LIMIT 100"),ballots:active,mayor:mayor?{...person(e,mayor.citizen),termEnds:mayor.term_ends}:null,
 rentals:RENTALS.map(x=>({...x,available:x.units-e.one('SELECT COUNT(*) AS n FROM leases WHERE unit_type=?',x.id).n}))};
}
export function lifePublic(e,id,c,now){
 const l=life(c),m=marriage(e,id),w=e.one('SELECT beneficiary,percent,modified FROM wills WHERE citizen=?',id);
 const requests=e.rows('SELECT * FROM marriage_requests WHERE (sender=? OR recipient=?) AND status=? ORDER BY created DESC LIMIT 10',id,id,'pending').map(r=>({id:r.id,from:person(e,r.sender),to:person(e,r.recipient),incoming:r.recipient===id}));
 const claims=e.rows('SELECT * FROM claims WHERE claimant=? OR respondent=? ORDER BY created DESC LIMIT 20',id,id).map(r=>({id:r.id,claimant:person(e,r.claimant),respondent:person(e,r.respondent),amount:r.amount,kind:r.kind,status:r.status,incoming:r.respondent===id}));
 return {...l,person:person(e,id),spouse:m?person(e,m.a===id?m.b:m.a):null,marriageRequests:requests,will:w?{beneficiary:person(e,w.beneficiary),percent:w.percent,modified:w.modified}:null,claims};
}
export function isLifeAction(a){return actions.has(a.action);}
export function lifeAction(e,id,c,a,now,newId){
 const fail=error=>({status:409,error,citizen:e.public(c,id,now)});
 const next=editable(c),l=next.life,action=a.action;
 let message='';
 const target=key=>personByHandle(e,a[key]);
 if(['stock-business','price-business','buy-goods'].includes(action)){
  const b=e.one('SELECT * FROM businesses WHERE id=?',a.businessId);
  if(!b)return fail('This business is not registered.');
  const product=goods[b.industry],listing=businessMarket(e,b);
  if(action==='buy-goods'){
   if(b.owner===id)return fail('Use a company stock order rather than purchasing your own stock.');
   if(listing.price!==a.price)return fail('The price has changed. Refresh the marketplace.');
   if(listing.stock<a.quantity||!int((l.inventory[b.industry]??0)+a.quantity,0,10000))return fail('Insufficient stock or inventory capacity.');
   const cost=a.price*a.quantity;
   if(!transferCash(e,id,next,company(b.id),cost,now,'customer purchase'))return fail('Insufficient available cash.');
   e.exec('UPDATE storefronts SET stock=stock-? WHERE business=?',a.quantity,b.id);
   l.inventory[b.industry]=(l.inventory[b.industry]??0)+a.quantity;message='Purchased '+a.quantity+' '+product.name+' from '+b.name+'.';
  }else{
   if(b.owner!==id)return fail('Only the company owner can manage stock and prices.');
   if(action==='stock-business'){
    const cost=product.cost*a.quantity;
    if(listing.stock+a.quantity>10000||!e.canTransfer(company(b.id),WHOLESALE,cost)||e.balance(company(b.id))-cost<e.payrollBuffer(b.id))return fail('Insufficient available company funds after payroll protection, or stock limit reached.');
    e.transfer(company(b.id),WHOLESALE,cost,now,'wholesale inventory purchase');
    e.exec('INSERT INTO storefronts VALUES (?,?,?) ON CONFLICT(business) DO UPDATE SET stock=stock+excluded.stock',b.id,a.quantity,listing.price);
    message='Stocked '+a.quantity+' '+product.name+'.';
   }else{
    e.exec('INSERT INTO storefronts VALUES (?,?,?) ON CONFLICT(business) DO UPDATE SET price=excluded.price',b.id,0,a.price);message='Updated the storefront price.';
   }
  }
 }else if(action==='buy-essential'){
  const price=a.industry==='hospitality'?1000:1500;
  if(!int((l.inventory[a.industry]??0)+a.quantity,0,10000)||!transferCash(e,id,next,WHOLESALE,price*a.quantity,now,'essential goods purchase'))return fail('Insufficient cash or inventory capacity.');
  l.inventory[a.industry]=(l.inventory[a.industry]??0)+a.quantity;message='Purchased essential goods from the city supplier.';
 }else if(action==='consume-goods'){
  if(!l.inventory[a.industry])return fail('You do not have that item.');
  l.inventory[a.industry]--;
  if(a.industry==='hospitality'){l.hunger=Math.max(0,l.hunger-40);next.energy=Math.min(100,next.energy+10);}
  else if(['retail','healthcare-admin','medicine'].includes(a.industry))l.hygiene=Math.min(100,l.hygiene+35);
  message='Used '+goods[a.industry].name+'.';
 }else if(action==='claim-unemployment'){
  const last=c.lastTermination;
  if(c.jobId||!last||last.reemployed||last.reason!=='layoff'||now-last.at>30*DAY||(c.careerProfiles[last.jobId]?.totalDays??0)<7)return fail('Eligibility requires a recent simulated layoff and seven completed employment days.');
  if(l.unemployment?.terminationAt===last.at)return fail('A claim has already been made for this layoff.');
  const weekly=Math.min(20000,Math.floor((last.previousWeeklyGross??0)*35/100));
  if(weekly<=0)return fail('No qualifying scheduled earnings.');
  l.unemployment={terminationAt:last.at,active:true,weekly,remaining:4,nextDue:now+7*DAY};message='Unemployment claim approved; four weekly funded benefit payments while eligible.';
 }else if(action==='cancel-unemployment'){
  if(!l.unemployment?.active)return fail('No active unemployment claim.');
  l.unemployment.active=false;message='Unemployment claim ended.';
 }else if(action==='medical-visit'){
  if(l.lastClinicAt!=null&&now-l.lastClinicAt<DAY)return fail('Only one simulated wellness appointment per day.');
  const covered=(c.healthCoverageUntil??0)>=now,fee=covered?2000:6000,subsidy=covered?4000:0;
  if(next.cash<fee||!e.canTransfer(wallet(id),'clinic-provider',fee)||!e.canTransfer('insurance-provider','clinic-provider',subsidy))return fail('Insufficient personal funds or health plan capital.');
  transferCash(e,id,next,'clinic-provider',fee,now,'wellness appointment');
  e.transfer('insurance-provider','clinic-provider',subsidy,now,'insured wellness reimbursement');
  l.lastClinicAt=now;l.health=Math.min(100,(l.health??100)+15);next.energy=Math.min(100,next.energy+20);
  message='Completed a simulated wellness appointment'+(covered?' with health plan coverage.':'.');
 }else if(action==='rent-home'){
  const home=RENTALS.find(x=>x.id===a.home);
  if(l.home||l.arrears>0)return fail('End your current lease and resolve rent arrears first.');
  if(e.one('SELECT COUNT(*) AS n FROM leases WHERE unit_type=?',home.id).n>=home.units)return fail('No rental units available.');
  if(next.cash<home.rent+home.deposit||!e.canTransfer(wallet(id),LANDLORD,home.rent)||!e.canTransfer(wallet(id),deposit(id),home.deposit))return fail('Insufficient cash for the first month and security deposit.');
  transferCash(e,id,next,LANDLORD,home.rent,now,'first month rent');transferCash(e,id,next,deposit(id),home.deposit,now,'security deposit');
  e.exec('INSERT INTO leases VALUES (?,?)',id,home.id);l.home={id:home.id,name:home.name,rent:home.rent,deposit:home.deposit,nextRentAt:now+MONTH};message='Signed a monthly lease for '+home.name+'.';
 }else if(action==='pay-rent'){
  if(!l.arrears)return fail('There is no outstanding rent.');
  const amount=Math.min(l.arrears,next.cash);
  if(!amount||!transferCash(e,id,next,LANDLORD,amount,now,'rent arrears payment'))return fail('Insufficient cash.');
  l.arrears-=amount;message='Paid outstanding rent.';
 }else if(action==='leave-home'){
  if(!l.home)return fail('You do not have a lease.');
  const held=e.balance(deposit(id)),applied=Math.min(held,l.arrears),refund=held-applied;
  if(!e.canTransfer(deposit(id),LANDLORD,applied)||!e.canTransfer(deposit(id),wallet(id),refund)||next.cash+refund>MAX_BALANCE)return fail('Refund cannot be processed.');
  e.transfer(deposit(id),LANDLORD,applied,now,'deposit applied to rent arrears');e.transfer(deposit(id),wallet(id),refund,now,'rental deposit returned');
  next.cash+=refund;l.arrears-=applied;l.home=null;e.exec('DELETE FROM leases WHERE citizen=?',id);message='Lease ended; remaining security deposit returned.';
 }else if(action==='buy-bond'){
  if(l.bonds.length>=10)return fail('Maximum ten outstanding city bonds.');
  if(!transferCash(e,id,next,TREASURY,a.amount,now,'municipal bond subscription'))return fail('Insufficient cash.');
  l.bonds.push({id:newId,principal:a.amount,returnAmount:a.amount+Math.floor(a.amount*3/100),maturesAt:now+MONTH});message='Purchased a simulated 30-day city bond.';
 }else if(action==='redeem-bond'){
  const bond=l.bonds.find(b=>b.id===a.bondId);
  if(!bond||now<bond.maturesAt)return fail('Bond not found or has not matured.');
  if(!e.canTransfer(TREASURY,wallet(id),bond.returnAmount)||next.cash+bond.returnAmount>MAX_BALANCE)return fail('City treasury cannot fund redemption yet.');
  e.transfer(TREASURY,wallet(id),bond.returnAmount,now,'municipal bond redemption');next.cash+=bond.returnAmount;l.bonds=l.bonds.filter(b=>b.id!==bond.id);message='City bond redeemed.';
 }else if(['propose-tax','start-election'].includes(action)){
  const kind=action==='propose-tax'?'tax':'election';
  if(e.one('SELECT id FROM ballots WHERE kind=? AND result IS NULL',kind))return fail('Finalize the current ballot first.');
  if(kind==='election'&&e.one('SELECT citizen FROM mayor WHERE singleton=1 AND term_ends>?',now))return fail('The current mayoral term has not ended.');
  e.exec('INSERT INTO ballots VALUES (?,?,?,?,?,?,NULL)',newId,kind,id,kind==='tax'?a.percent:null,now,now+3*DAY);
  if(kind==='election')e.exec('INSERT INTO candidates VALUES (?,?)',newId,id);
  message=kind==='tax'?'Opened a 72-hour payroll tax referendum.':'Started a 72-hour mayoral election and declared candidacy.';
 }else if(['join-election','vote-tax','vote-election','finalize-ballot'].includes(action)){
  const b=e.one('SELECT * FROM ballots WHERE id=?',a.ballotId);
  if(!b||b.result!==null)return fail('Ballot is not active.');
  if(action==='finalize-ballot'){
   if(now<b.closes)return fail('Voting is still open.');
   const tally=e.rows('SELECT choice,COUNT(*) AS n FROM votes WHERE ballot=? GROUP BY choice ORDER BY n DESC,choice',b.id),total=tally.reduce((n,x)=>n+x.n,0);
   let result='No quorum (at least two votes required).';
   if(total>=2){
    if(b.kind==='tax'){
     const yes=tally.find(x=>x.choice==='yes')?.n??0;
     if(yes>total/2){e.exec('INSERT INTO tax_history VALUES (?,?) ON CONFLICT(effective) DO UPDATE SET percent=excluded.percent',now,b.value);result='Passed: '+b.value+'% payroll tax.';}else result='Rejected.';
    }else if(tally.length&&tally[0].n>(tally[1]?.n??0)){
     const winner=personByHandle(e,tally[0].choice);
     if(winner){e.exec('INSERT INTO mayor VALUES (1,?,?) ON CONFLICT(singleton) DO UPDATE SET citizen=excluded.citizen,term_ends=excluded.term_ends',winner.id,now+MONTH);result=winner.name+' elected mayor.';}
    }else result='Election tied; no mayor elected.';
   }
   e.exec('UPDATE ballots SET result=? WHERE id=?',result,b.id);message=result;
  }else{
   if(now>=b.closes)return fail('Voting has ended. Finalize the ballot.');
   if(action==='join-election'){
    if(b.kind!=='election')return fail('Choose an election.');
    e.exec('INSERT OR IGNORE INTO candidates VALUES (?,?)',b.id,id);message='Declared candidacy.';
   }else{
    const choice=action==='vote-tax'?a.choice:a.candidate;
    if((action==='vote-tax')!==(b.kind==='tax'))return fail('Wrong ballot type.');
    if(b.kind==='election'&&!e.one('SELECT c.citizen FROM candidates c JOIN people p ON p.id=c.citizen WHERE c.ballot=? AND p.handle=?',b.id,choice))return fail('Select a declared candidate.');
    e.exec('INSERT INTO votes VALUES (?,?,?) ON CONFLICT(ballot,citizen) DO UPDATE SET choice=excluded.choice',b.id,id,choice);message='Ballot recorded; you may update it before the deadline.';
   }
  }
 }else if(action==='propose-marriage'){
  const other=target('person');if(!other||other.id===id||marriage(e,id)||marriage(e,other.id))return fail('Both citizens must be unmarried and distinct.');
  if(e.one('SELECT id FROM marriage_requests WHERE sender=? AND status=?',id,'pending'))return fail('Resolve your existing marriage proposal first.');
  e.exec('INSERT INTO marriage_requests VALUES (?,?,?,?,?)',newId,id,other.id,'pending',now);message='Sent a consensual marriage proposal.';
 }else if(action==='answer-marriage'){
  const r=e.one('SELECT * FROM marriage_requests WHERE id=? AND status=?',a.requestId,'pending');
  if(!r||r.recipient!==id)return fail('Only the recipient can accept or decline.');
  if(a.accept){
   if(marriage(e,id)||marriage(e,r.sender))return fail('Both citizens must be unmarried.');
   e.exec('INSERT INTO marriages VALUES (?,?,?,?,NULL)',newId,r.sender,id,now);
   e.exec('UPDATE marriage_requests SET status=? WHERE status=? AND (sender IN (?,?) OR recipient IN (?,?))','closed','pending',id,r.sender,id,r.sender);
  }else e.exec('UPDATE marriage_requests SET status=? WHERE id=?','declined',r.id);
  message=a.accept?'Marriage registered by mutual consent.':'Proposal declined.';
 }else if(action==='divorce'){
  const m=marriage(e,id);if(!m)return fail('You are not married.');
  e.exec('UPDATE marriages SET ended=? WHERE id=?',now,m.id);message='Civil marriage ended. Separate balances remain separate.';
 }else if(action==='set-will'){
  if(e.one("SELECT id FROM jf_estates WHERE donor=? AND status='pending'",id))return fail('Resolve the pending legacy allocation before changing your will.');
  const other=target('person');if(!other||other.id===id)return fail('Choose another citizen as beneficiary.');
  e.exec('INSERT INTO wills VALUES (?,?,?,?) ON CONFLICT(citizen) DO UPDATE SET beneficiary=excluded.beneficiary,percent=excluded.percent,modified=excluded.modified',id,other.id,a.percent,now);message='Will registered. Eligible older citizens may prepare a voluntary, beneficiary-consented legacy cash allocation.';
 }else if(action==='revoke-will'){
  if(e.one("SELECT id FROM jf_estates WHERE donor=? AND status='pending'",id))return fail('Resolve the pending legacy allocation before revoking your will.');
  e.exec('DELETE FROM wills WHERE citizen=?',id);message='Will revoked.';
 }else if(action==='apply-residency'){
  const origin=CITIES.find(x=>x.id===c.cityId),dest=CITIES.find(x=>x.id===a.destination);
  if(!dest||dest.id===origin.id||l.permit)return fail('Choose another city and resolve your existing application.');
  const foreign=origin.country!==dest.country,terms=a.residencyTerms;
  if(terms&&(terms.from!==origin.id||terms.to!==dest.id||terms.foreign!==foreign||!int(terms.fee,0,12500)||!int(terms.days,1,5)))return fail('Residency terms changed. Refresh and try again.');
  const fee=terms?.fee??(foreign?7500:2500),days=terms?.days??(foreign?3:1);
  if(!transferCash(e,id,next,TREASURY,fee,now,'residency application fee'))return fail('Insufficient cash for the residency application fee.');
  l.permit={destination:dest.id,appliedAt:now,readyAt:now+days*DAY,foreign,fee,policy:terms?.policy??'standard',treaty:terms?.treaty??false};message='Residency application submitted. Eligibility becomes available after the processing period.';
 }else if(action==='cancel-residency'){
  if(!l.permit)return fail('No residency application exists.');
  l.permit=null;message='Residency application cancelled; the filing fee is nonrefundable.';
 }else if(action==='naturalize'){
  const origin=CITIES.find(x=>x.id===c.cityId);
  if(l.citizenship===origin.country||now-(l.residenceSince??now)<MONTH)return fail('Naturalization requires 30 days of continuous foreign residency.');
  if(!transferCash(e,id,next,TREASURY,10000,now,'naturalization filing fee'))return fail('Insufficient cash for the naturalization filing fee.');
  l.citizenship=origin.country;message='Simulated citizenship granted.';
 }else if(action==='file-claim'){
  const other=target('person');if(!other||other.id===id)return fail('Choose a different citizen.');
  if(e.one('SELECT COUNT(*) AS n FROM claims WHERE claimant=? AND status IN (?,?)',id,'filed','contested').n>=3||e.one('SELECT id FROM claims WHERE claimant=? AND respondent=? AND status IN (?,?)',id,other.id,'filed','contested'))return fail('Too many open claims or duplicate claim.');
  if(!transferCash(e,id,next,TREASURY,500,now,'civil filing fee'))return fail('The civil filing fee is $5.');
  e.exec('INSERT INTO claims VALUES (?,?,?,?,?,?,?)',newId,id,other.id,a.amount,a.claimType,'filed',now);message='Civil claim filed; no debt is imposed without resolution.';
 }else if(action==='answer-claim'||action==='withdraw-claim'){
  const r=e.one('SELECT * FROM claims WHERE id=? AND status IN (?,?)',a.claimId,'filed','contested');
  if(!r)return fail('Claim is not open.');
  if(action==='withdraw-claim'){
   if(r.claimant!==id)return fail('Only the claimant may withdraw.');
   e.exec('UPDATE claims SET status=? WHERE id=?','withdrawn',r.id);message='Claim withdrawn.';
  }else{
   if(r.respondent!==id)return fail('Only the respondent can answer.');
   if(a.choice==='contest'){e.exec('UPDATE claims SET status=? WHERE id=?','contested',r.id);message='Claim contested; court adjudication is not active yet.';}
   else{
    const other=e.load(r.claimant);if(!other||other.cash+r.amount>MAX_BALANCE||!transferCash(e,id,next,wallet(r.claimant),r.amount,now,'voluntary civil settlement'))return fail('Settlement cannot be funded.');
    other.cash+=r.amount;journal(other,'legal','Received voluntary civil settlement.',now);e.save(r.claimant,other,now);
    e.exec('UPDATE claims SET status=? WHERE id=?','settled',r.id);message='Civil claim settled by voluntary payment.';
   }
  }
 }else return fail('Unsupported life action.');
 next.lastActionAt=now;journal(next,action,message,now);e.save(id,next,now);
 return {status:200,citizen:e.public(next,id,now)};
}

// A committed, resumable cross-city relocation protocol. The source freezes
// the citizen before destination funding. Destination acceptance is idempotent,
// and the source's liquid funds are released to its reserve only on finalization.
// No external action can spend the frozen source account.
export function pendingMove(e,id){return e.one("SELECT move_id,destination FROM outgoing_moves WHERE citizen=? AND status='prepared'",id);}
function relocationEligibility(e,id,c,destination,now){
 const l=life(c),permit=l.permit;
 if(!permit||permit.destination!==destination||now<permit.readyAt)return 'Residency permit is missing or still processing.';
 if(c.jobId||c.pendingPayroll.length||c.payroll)return 'Resign and receive all final wages before relocating.';
 if(l.home||l.arrears||l.bonds.length||l.unemployment?.active||c.finance?.loans.length||e.businessList(id).length)return 'End local leases, settle rent, repay loans, redeem bonds and close local businesses before relocating.';
 if(marriage(e,id)||e.one("SELECT id FROM marriage_requests WHERE (sender=? OR recipient=?) AND status='pending'",id,id)||e.one('SELECT citizen FROM wills WHERE citizen=? OR beneficiary=?',id,id))return 'Resolve local marriage, open proposals and will designations before moving in this preview.';
 if(e.one("SELECT id FROM claims WHERE (claimant=? OR respondent=?) AND status IN ('filed','contested')",id,id))return 'Resolve outstanding civil claims before moving.';
 if(e.one('SELECT citizen FROM mayor WHERE citizen=? AND term_ends>?',id,now)||e.one('SELECT c.citizen FROM candidates c JOIN ballots b ON b.id=c.ballot WHERE c.citizen=? AND b.result IS NULL',id))return 'Resolve your elected office or active candidacy before relocating.';
 const extensionBlock=e.extensionMoveBlock?.(id,c,now);if(extensionBlock)return extensionBlock;
 const minimum=permit.foreign?25000:10000;
 if(e.balance(wallet(id))<minimum)return 'Insufficient personal funds for destination residency.';
 return null;
}
export function prepareMove(e,id,moveId,destination,now){
 const old=e.one('SELECT * FROM outgoing_moves WHERE move_id=?',moveId);
 if(old){
  if(old.citizen!==id||old.destination!==destination)return {status:409,error:'Relocation identity mismatch.'};
  if(old.status==='cancelled')return {status:409,error:'Relocation was cancelled.'};
  return {status:200,snapshot:JSON.parse(old.snapshot),handle:old.handle,destination};
 }
 if(pendingMove(e,id))return {status:409,error:'Another relocation is being processed.'};
 let c=e.load(id);if(!c)return {status:404,error:'Citizen is unavailable.'};
 c=e.settle(id,c,now);
 const error=relocationEligibility(e,id,c,destination,now);if(error)return {status:409,error};
 const snapshot=editable(c),source=CITIES.find(x=>x.id===c.cityId),dest=CITIES.find(x=>x.id===destination);
 snapshot.cityId=destination;snapshot.life.permit=null;
 if(source.country!==dest.country)snapshot.life.residenceSince=now;
 snapshot.life.lastRelocation={from:source.id,to:dest.id,at:now};
 journal(snapshot,'immigration','Relocated to '+dest.name+'.',now);
 const handle=person(e,id).handle;
 e.exec('INSERT INTO outgoing_moves VALUES (?,?,?,?,?,?)',moveId,id,destination,JSON.stringify(snapshot),handle,'prepared');
 e.exec('UPDATE citizens SET due=NULL WHERE id=?',id);
 return {status:200,snapshot,handle,destination};
}
export function acceptMove(e,id,moveId,snapshot,handle,now){
 const existing=e.one('SELECT citizen FROM arrivals WHERE move_id=?',moveId);
 if(existing)return existing.citizen===id?{status:200}:{status:409,error:'Arrival identity mismatch.'};
 if(e.load(id)||!snapshot||!validId(handle))return {status:409,error:'Destination already has an active citizen or invalid arrival.'};
 const prior=e.one('SELECT id,handle FROM people WHERE id=? OR handle=?',id,handle);
 if(prior&&(prior.id!==id||prior.handle!==handle))return {status:409,error:'Destination identity conflict.'};
 const amount=snapshot.cash+snapshot.bank+snapshot.payCard+snapshot.checks.balance,retirement=snapshot.retirement??0;
 if(e.balance('opening-reserve')<amount+retirement||!e.canTransfer('opening-reserve',wallet(id),amount)||!e.canTransfer('opening-reserve','retirement:'+id,retirement))return {status:409,error:'Destination cannot fund relocation at this time.'};
 // Source wallet remains frozen until the destination has committed.
 e.account(wallet(id));e.account('payroll-escrow:'+id);
 e.transfer('opening-reserve',wallet(id),amount,now,'incoming relocation '+moveId);
 e.transfer('opening-reserve','retirement:'+id,retirement,now,'incoming retirement relocation '+moveId);
 if(!prior)e.exec('INSERT INTO people VALUES (?,?,?)',id,handle,snapshot.name);
 e.exec('INSERT INTO arrivals VALUES (?,?,?)',moveId,id,now);
 e.save(id,snapshot,now);return {status:200};
}
export function finishMove(e,id,moveId,now){
 const move=e.one('SELECT * FROM outgoing_moves WHERE move_id=? AND citizen=?',moveId,id);
 if(!move||move.status==='cancelled')return {status:409,error:'No prepared relocation.'};
 if(move.status==='completed')return {status:200};
 const c=e.load(id);if(!c)return {status:409,error:'Source state unavailable.'};
 const amount=e.balance(wallet(id));
 e.transfer(wallet(id),'opening-reserve',amount,now,'outgoing relocation '+moveId);
 e.transfer('retirement:'+id,'opening-reserve',e.balance('retirement:'+id),now,'outgoing retirement relocation '+moveId);
 e.exec('DELETE FROM citizens WHERE id=?',id);
 e.exec("UPDATE outgoing_moves SET status='completed' WHERE move_id=?",moveId);
 return {status:200};
}
export function cancelMove(e,id,moveId,now=Date.now()){
 const move=e.one('SELECT * FROM outgoing_moves WHERE move_id=? AND citizen=?',moveId,id);
 if(!move||move.status==='completed')return {status:409,error:'Relocation cannot be cancelled.'};
 e.exec("UPDATE outgoing_moves SET status='cancelled' WHERE move_id=?",moveId);
 const c=e.load(id);if(c)e.save(id,c,now);return {status:200};
}
