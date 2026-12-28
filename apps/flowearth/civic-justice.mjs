// Verified fictional offenses and voluntary, supervised succession. City SQL
// and the Flow ledger remain the authority; no player accusation creates a charge.
import {DAY,MAX_BALANCE} from './game.mjs';
import {estateObligations} from './justice-family.mjs';
import {pendingMove} from './life.mjs';
const wallet=id=>'wallet:'+id, escrow=id=>'probate:'+id;
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const money=n=>'$'+(n/100).toFixed(2);
const kinds={fare:{name:'Unpaid municipal transit fare',provider:'pw-transit',severity:'Municipal violation'},property:{name:'Unauthorized taking of city goods',provider:'pw-supply',severity:'Minor property offense'}};
const names=['cj-answer','cj-hearing','cj-appeal','cj-finalize','cj-pay','cj-service','probate-designate','probate-remove','probate-open','probate-cancel','probate-finalize','probate-claim','probate-decline'];
const note=(c,now,kind,text)=>{c.activity=[{at:now,kind,text},...c.activity].slice(0,12);};
const person=(e,id)=>e.one('SELECT handle,name FROM people WHERE id=?',id);
const byHandle=(e,h)=>e.one("SELECT p.id,p.handle,p.name FROM people p JOIN citizens c ON c.id=p.id WHERE p.handle=? AND NOT EXISTS (SELECT 1 FROM outgoing_moves m WHERE m.citizen=p.id AND m.status='prepared')",h);
const active=(e,id)=>e.one("SELECT * FROM cj_cases WHERE citizen=? AND status NOT IN ('closed','dismissed')",id);
const pending=(e,id)=>e.one("SELECT * FROM probate_cases WHERE donor=? AND status IN ('review','distribution')",id);
export function initCivicJustice(e){
 for(const q of [
  "CREATE TABLE IF NOT EXISTS cj_cases(id TEXT PRIMARY KEY,citizen TEXT NOT NULL,kind TEXT NOT NULL,details TEXT NOT NULL,value INTEGER NOT NULL,created INTEGER NOT NULL,hearing INTEGER NOT NULL,status TEXT NOT NULL,response TEXT,decision INTEGER,restitution INTEGER NOT NULL,fine INTEGER NOT NULL DEFAULT 0,appeal_until INTEGER,review_at INTEGER,service_at INTEGER,service_count INTEGER NOT NULL DEFAULT 0,reason TEXT)",
  "CREATE INDEX IF NOT EXISTS cj_person ON cj_cases(citizen,status,created DESC)",
  "CREATE TABLE IF NOT EXISTS probate_designations(donor TEXT NOT NULL,heir TEXT NOT NULL,percent INTEGER NOT NULL CHECK(percent BETWEEN 1 AND 100),PRIMARY KEY(donor,heir))",
  "CREATE INDEX IF NOT EXISTS probate_designations_heir ON probate_designations(heir)",
  "CREATE TABLE IF NOT EXISTS probate_cases(id TEXT PRIMARY KEY,donor TEXT NOT NULL,created INTEGER NOT NULL,ready INTEGER NOT NULL,pool INTEGER NOT NULL,status TEXT NOT NULL)",
  "CREATE INDEX IF NOT EXISTS probate_cases_donor ON probate_cases(donor,status)",
  "CREATE TABLE IF NOT EXISTS probate_shares(estate TEXT NOT NULL,heir TEXT NOT NULL,amount INTEGER NOT NULL,status TEXT NOT NULL,PRIMARY KEY(estate,heir))",
  "CREATE INDEX IF NOT EXISTS probate_shares_heir ON probate_shares(heir,status)"
 ])e.exec(q);
}
export function isCivicJusticeAction(a){return names.includes(a?.action);}
export function parseCivicJusticeAction(a){
 if(!isCivicJusticeAction(a))return null;
 const out={action:a.action};
 if(a.action.startsWith('cj-')){if(!uuid(a.caseId))throw TypeError('Choose a court case.');out.caseId=a.caseId;}
 if(a.action==='cj-answer'){if(!['admit','contest'].includes(a.choice))throw TypeError('Choose admit or contest.');out.choice=a.choice;}
 if(a.action==='cj-pay'){if(!int(a.amount,1,100000))throw TypeError('Choose a valid court payment.');out.amount=a.amount;}
 if(['probate-designate','probate-remove'].includes(a.action)){if(!uuid(a.person))throw TypeError('Choose a local heir.');out.person=a.person;}
 if(a.action==='probate-designate'){if(!int(a.percent,1,100))throw TypeError('Choose 1–100 percent.');out.percent=a.percent;}
 if(a.action==='probate-open'){if(a.confirmation!=='voluntary-succession')throw TypeError('Explicit voluntary succession consent is required.');out.confirmation=a.confirmation;}
 if(['probate-cancel','probate-finalize','probate-claim','probate-decline'].includes(a.action)){if(!uuid(a.estateId))throw TypeError('Choose a probate case.');out.estateId=a.estateId;}
 return out;
}
export function offenseBlock(e,id){return active(e,id)?'Resolve your existing verified offense before creating another.':null;}
export function recordOffense(e,id,c,kind,value,details,now,newId){
 if(!kinds[kind]||!int(value,1,100000)||active(e,id))throw Error('Invalid verified offense');
 e.exec("INSERT INTO cj_cases(id,citizen,kind,details,value,created,hearing,status,restitution) VALUES (?,?,?,?,?,?,?,'hearing',?)",newId,id,kind,details,value,now,now+2*DAY,value);
 c.civicJustice={...(c.civicJustice??{}),next:now+2*DAY};
}
const toggleDue=(c,time)=>{c.civicJustice={...(c.civicJustice??{}),next:time};};
export function nextCivicJusticeDue(c){return c.civicJustice?.next??null;}
export function settleCivicJustice(e,id,c,now){
 if(!c.civicJustice?.next||c.civicJustice.next>now)return c;
 const row=active(e,id);if(!row)return c;
 const n=structuredClone(c);
 if(row.status==='hearing'&&row.hearing<=now){
  const repeat=e.one("SELECT COUNT(*) AS n FROM cj_cases WHERE citizen=? AND status='closed' AND id<>?",id,row.id).n;
  const fine=Math.min(10000,Math.max(500,row.value*(row.kind==='property'?4:2))*(repeat?2:1));
  e.exec("UPDATE cj_cases SET status='decision',decision=?,fine=?,appeal_until=?,reason=? WHERE id=?",row.hearing,fine,row.hearing+2*DAY,'Verified server-recorded game action and actual municipal loss.',row.id);
  toggleDue(n,row.hearing+2*DAY);note(n,now,'court','Initial court ruling issued; a two-day appeal period applies.');
 }else if(row.status==='decision'&&row.appeal_until<=now||row.status==='appeal'&&row.review_at<=now){
  const reviewed=row.status==='appeal',prior=row.fine;
  // A first-offense admission is mitigating. An appeal is never punished.
  const fine=reviewed&&row.response==='admit'?Math.floor(prior*3/4):prior;
  e.exec("UPDATE cj_cases SET status='sentence',fine=?,reason=? WHERE id=?",fine,reviewed?'Appeal reviewed against verified records; admission mitigation applied where eligible.':'Appeal period completed; ruling final.',row.id);
  toggleDue(n,null);note(n,now,'court','Final court ruling: restitution '+money(row.restitution)+' and penalty '+money(fine)+'.');
 }else return c;
 return n;
}
function caseView(r){return {id:r.id,name:kinds[r.kind].name+' · '+r.status,kind:r.kind,severity:kinds[r.kind].severity,details:r.details,value:r.value,created:r.created,hearing:r.hearing,status:r.status,response:r.response,restitution:r.restitution,fine:r.fine,appealUntil:r.appeal_until,reviewAt:r.review_at,serviceCount:r.service_count,reason:r.reason};}
function estateView(e,r,id){
 const shares=e.rows('SELECT heir,amount,status FROM probate_shares WHERE estate=? ORDER BY heir',r.id);
 return {id:r.id,name:'Estate of '+(person(e,r.donor)?.name??'citizen')+' · '+r.status,status:r.status,created:r.created,ready:r.ready,pool:r.pool,donor:person(e,r.donor),incoming:r.donor!==id,shares:(r.donor===id?shares:shares.filter(s=>s.heir===id)).map(s=>({...person(e,s.heir),amount:s.amount,status:s.status}))};
}
export function civicJusticePublic(e,id,c,now){
 const cases=e.rows('SELECT * FROM cj_cases WHERE citizen=? ORDER BY created DESC LIMIT 20',id).map(caseView);
 const designations=e.rows('SELECT heir,percent FROM probate_designations WHERE donor=? ORDER BY heir',id).map(r=>({...person(e,r.heir),percent:r.percent}));
 const estates=e.rows("SELECT DISTINCT p.* FROM probate_cases p LEFT JOIN probate_shares s ON p.id=s.estate WHERE p.donor=? OR s.heir=? ORDER BY p.created DESC LIMIT 20",id,id).map(r=>estateView(e,r,id));
 return {cases,designations,estates,hearingCases:cases.filter(x=>x.status==='hearing'),decisionCases:cases.filter(x=>x.status==='decision'),sentences:cases.filter(x=>x.status==='sentence'),outgoingEstates:estates.filter(x=>!x.incoming&&['review','distribution'].includes(x.status)),incomingEstates:estates.filter(x=>x.incoming&&['review','distribution'].includes(x.status)&&x.shares.some(s=>s.status==='pending')),
  criminalSummary:cases.length?cases.map(x=>x.name+' · '+x.severity+' · restitution '+money(x.restitution)+' · penalty '+money(x.fine)+(x.status==='hearing'?' · hearing '+new Date(x.hearing).toISOString().slice(0,10):x.status==='decision'?' · appeal by '+new Date(x.appealUntil).toISOString().slice(0,10):'')+(x.reason?' · '+x.reason:'')):['No verified offenses or court records.'],
  probateSummary:[...(designations.length?designations.map(h=>h.name+' · '+h.percent+'%'):['No multi-heir estate designations. Existing registered will may be used.']),...estates.flatMap(x=>[x.name+' · review date '+new Date(x.ready).toISOString().slice(0,10),...x.shares.map(s=>s.name+' · '+money(s.amount)+' · '+s.status)])]};
}
export function civicJusticeMarket(e){return {directory:e.rows("SELECT p.handle,p.name FROM people p JOIN citizens c ON c.id=p.id WHERE NOT EXISTS (SELECT 1 FROM outgoing_moves m WHERE m.citizen=p.id AND m.status='prepared') ORDER BY p.name,p.handle LIMIT 100")};}
export function civicJusticeMoveBlock(e,id){
 if(active(e,id))return 'Resolve verified criminal or municipal proceedings before relocating.';
 if(pending(e,id)||e.one("SELECT p.id FROM probate_shares s JOIN probate_cases p ON p.id=s.estate WHERE s.heir=? AND s.status='pending' AND p.status IN ('review','distribution')",id))return 'Resolve pending probate distributions before relocating.';
 if(e.one('SELECT donor FROM probate_designations WHERE donor=? OR heir=?',id,id))return 'Remove local multi-heir designations before relocating.';
 return null;
}
function finalizeEstate(e,r,now){
 if(r.status==='review'&&r.ready<=now){e.exec("UPDATE probate_cases SET status='distribution' WHERE id=?",r.id);r.status='distribution';}
}
function completeEstate(e,r,now){
 if(!e.one("SELECT heir FROM probate_shares WHERE estate=? AND status='pending'",r.id)){
  if(e.balance(escrow(r.id))!==0)throw Error('Estate escrow balance not distributed');
  e.exec("UPDATE probate_cases SET status='completed' WHERE id=?",r.id);
 }
}
export function civicJusticeAction(e,id,c,a,now,newId){
 const fail=error=>({status:409,error,citizen:e.public(c,id,now)}),n=structuredClone(c);let message;
 if(a.action.startsWith('cj-')){
  const r=e.one('SELECT * FROM cj_cases WHERE id=? AND citizen=?',a.caseId,id);if(!r)return fail('Court record unavailable.');
  if(a.action==='cj-answer'){
   if(r.status!=='hearing'||now>=r.hearing)return fail('The response period is closed.');
   e.exec('UPDATE cj_cases SET response=? WHERE id=?',a.choice,r.id);message='Court response recorded.';
  }else if(a.action==='cj-hearing'||a.action==='cj-finalize'){
   if(a.action==='cj-hearing'&&r.status==='hearing'||a.action==='cj-finalize'&&['decision','appeal'].includes(r.status))return fail('The scheduled court deadline has not elapsed.');
   message='The scheduled court review was processed.';
  }else if(a.action==='cj-appeal'){
   if(r.status!=='decision'||now>=r.appeal_until)return fail('Appeal is unavailable.');
   e.exec("UPDATE cj_cases SET status='appeal',review_at=? WHERE id=?",now+2*DAY,r.id);toggleDue(n,now+2*DAY);message='Appeal filed; review in two days.';
  }else if(a.action==='cj-pay'){
   if(r.status!=='sentence'||a.amount>r.restitution+r.fine||n.cash<a.amount)return fail('Only a final sentence can be paid from your cash.');
   const restitution=Math.min(r.restitution,a.amount),fine=a.amount-restitution;
   if(!e.canTransfer(wallet(id),kinds[r.kind].provider,restitution)||!e.canTransfer(wallet(id),'treasury',fine))return fail('Court settlement temporarily unavailable.');
   e.transfer(wallet(id),kinds[r.kind].provider,restitution,now,'court restitution');e.transfer(wallet(id),'treasury',fine,now,'court fine');n.cash-=a.amount;
   e.exec("UPDATE cj_cases SET restitution=?,fine=?,status=? WHERE id=?",r.restitution-restitution,r.fine-fine,a.amount===r.restitution+r.fine?'closed':'sentence',r.id);message='Court payment recorded; restitution is paid first.';
  }else{
   if(r.status!=='sentence'||r.fine<=0||r.service_count>=4||r.service_at!=null&&now-r.service_at<DAY||n.energy<15)return fail('Community service requires a final unpaid fine, 15 energy and one session per day (maximum four).');
   const reduced=Math.min(500,r.fine);n.energy-=15;
   e.exec('UPDATE cj_cases SET fine=?,service_at=?,service_count=service_count+1,status=? WHERE id=?',r.fine-reduced,now,!r.restitution&&r.fine===reduced?'closed':'sentence',r.id);message='Completed community service; fine reduced by '+money(reduced)+'. Restitution remains payable.';
  }
 }else if(['probate-designate','probate-remove'].includes(a.action)){
  if(pending(e,id))return fail('An open estate cannot be amended.');
  const h=byHandle(e,a.person);
  if(!h||h.id===id)return fail('Choose another local citizen.');
  if(a.action==='probate-remove'){e.exec('DELETE FROM probate_designations WHERE donor=? AND heir=?',id,h.id);message='Designation removed.';}
  else{
   const rows=e.rows('SELECT heir,percent FROM probate_designations WHERE donor=?',id).filter(x=>x.heir!==h.id);
   if(rows.length>=5||rows.reduce((sum,x)=>sum+x.percent,0)+a.percent>100)return fail('Designate up to five heirs totaling at most 100%.');
   e.exec('INSERT INTO probate_designations VALUES (?,?,?) ON CONFLICT(donor,heir) DO UPDATE SET percent=excluded.percent',id,h.id,a.percent);message='Recorded multi-heir testamentary designation.';
  }
 }else if(a.action==='probate-open'){
  const j=n.justiceFamily,age=18+Math.floor((now-(j?.enteredAt??now))/(30*DAY));
  if(age<65||j?.estateCompleted||e.one("SELECT id FROM probate_cases WHERE donor=? AND status IN ('review','distribution','completed')",id)||active(e,id)||j?.policy?.active||estateObligations(e,id,n,now)||e.one("SELECT id FROM jf_estates WHERE donor=? AND status='pending'",id))return fail('Voluntary succession requires age 65, resolved debts and local obligations, no active life policy, and no prior completed legacy.');
  let heirs=e.rows('SELECT heir,percent FROM probate_designations WHERE donor=? ORDER BY heir',id);
  if(!heirs.length){const will=e.one('SELECT beneficiary AS heir,percent FROM wills WHERE citizen=?',id);if(will)heirs=[will];}
  if(!heirs.length){const spouse=e.one('SELECT a,b FROM marriages WHERE (a=? OR b=?) AND ended IS NULL',id,id);if(spouse)heirs=[{heir:spouse.a===id?spouse.b:spouse.a,percent:100}];}
  if(!heirs.length||heirs.some(h=>!e.load(h.heir)||pendingMove(e,h.heir)))return fail('Register available local heirs, a valid will or an active spouse.');
  const liquid=n.cash+n.bank+n.payCard+n.checks.balance,pool=liquid-10000;
  if(pool<100)return fail('Keep at least $100 for your continuing citizen. A funded liquid estate of at least $1 is required.');
  const shares=heirs.map(h=>({...h,amount:e.assess(pool,h.percent*100)})).filter(h=>h.amount>0),total=shares.reduce((s,h)=>s+h.amount,0);
  if(total<100||!e.canTransfer(wallet(id),escrow(newId),total))return fail('The designated estate cannot be funded.');
  // Only liquid wallet assets are marshalled. Existing vested retirement,
  // physical assets, debts and policy claims are not silently appropriated.
  e.transfer(wallet(id),escrow(newId),total,now,'voluntary probate escrow');
  n.justiceFamily.estateCompleted=true;n.cash=liquid-total;n.bank=0;n.payCard=0;n.checks={balance:0,count:0};for(const account of Object.values(n.accounts))account.balance=0;
  e.exec("INSERT INTO probate_cases VALUES (?,?,?,?,?,'review')",newId,id,now,now+3*DAY,total);
  for(const h of shares)e.exec("INSERT INTO probate_shares VALUES (?,?,?,'pending')",newId,h.heir,h.amount);
  message='Voluntary estate opened. Liquid accounts consolidated, designated shares escrowed, and a three-day court review began. Your citizen remains playable.';
 }else{
  const r=e.one('SELECT * FROM probate_cases WHERE id=?',a.estateId);if(!r||!['review','distribution'].includes(r.status))return fail('Probate case unavailable.');
  if(a.action==='probate-cancel'){
   if(r.donor!==id||r.status!=='review'||now>=r.ready||n.cash+r.pool>MAX_BALANCE||!e.canTransfer(escrow(r.id),wallet(id),r.pool))return fail('Only the donor may cancel before review concludes.');
   e.transfer(escrow(r.id),wallet(id),r.pool,now,'cancelled probate refund');n.cash+=r.pool;n.justiceFamily.estateCompleted=false;
   e.exec("UPDATE probate_cases SET status='cancelled' WHERE id=?",r.id);e.exec("UPDATE probate_shares SET status='cancelled' WHERE estate=?",r.id);message='Probate cancelled; all escrowed cash returned.';
  }else{
   const share=e.one("SELECT * FROM probate_shares WHERE estate=? AND heir=? AND status='pending'",r.id,id);
   if(a.action==='probate-finalize'){if(r.donor!==id&&!share)return fail('Only participants may finalize the review.');if(now<r.ready)return fail('The court review period is still open.');finalizeEstate(e,r,now);message='Court review concluded. Beneficiaries may now claim their reserved distributions.';}
   else{
    if(!share||now<r.ready)return fail('Only a designated heir may answer after court review.');
    const recipient=a.action==='probate-claim'?id:r.donor;
    if(!e.load(recipient)||pendingMove(e,recipient))return fail('Distribution recipient unavailable.');
    const other=recipient===id?n:e.settle(recipient,e.load(recipient),now);
    if(other.cash+share.amount>MAX_BALANCE||!e.canTransfer(escrow(r.id),wallet(recipient),share.amount))return fail('Distribution cannot be funded.');
    finalizeEstate(e,r,now);e.transfer(escrow(r.id),wallet(recipient),share.amount,now,a.action==='probate-claim'?'probate inheritance distribution':'declined probate distribution refunded');other.cash+=share.amount;
    if(recipient!==id){note(other,now,'probate','A beneficiary declined their share; cash returned.');e.save(recipient,other,now);}
    e.exec('UPDATE probate_shares SET status=? WHERE estate=? AND heir=?',a.action==='probate-claim'?'claimed':'declined',r.id,id);
    completeEstate(e,r,now);message=a.action==='probate-claim'?'Inheritance paid from verified escrow.':'Inheritance declined and returned to the donor.';
   }
  }
 }
 n.lastActionAt=now;note(n,now,a.action,message);e.save(id,n,now);return {status:200,citizen:e.public(n,id,now)};
}
const select=(key,label,source,valueKey='id')=>({key,label,type:'select',source,valueKey});
const choice=(key,label,options)=>({key,label,type:'select',options:options.map(value=>({value,label:value}))});
const act=(action,label,fields=[],confirm)=>({action,label,fields,...(confirm?{confirm}:{})});
export const civicJusticeUI=[
 {area:'family',title:'Criminal and municipal court',description:'Verified in-game violations produce private cases with evidence, hearing dates, appeals, restitution and fines. Community service can reduce penalties, never restitution.',summaryKey:'criminalSummary',actions:[
 act('cj-answer','Answer charge',[select('caseId','Case','state.hearingCases'),choice('choice','Response',['contest','admit'])]),
 act('cj-appeal','File appeal',[select('caseId','Decision','state.decisionCases')]),
 act('cj-pay','Pay final restitution or fine',[select('caseId','Sentence','state.sentences'),{key:'amount',label:'Payment ($)',type:'money',min:.01,max:1000}]),
 act('cj-service','Perform community service',[select('caseId','Sentence','state.sentences')])
 ]},
 {area:'family',title:'Probate & inheritance',description:'Designate multiple local heirs. At simulated age 65, optionally open a supervised liquid estate after resolving debts and obligations. The citizen remains playable; no automatic death or character deletion.',summaryKey:'probateSummary',actions:[
 act('probate-designate','Add or update heir',[select('person','Heir','market.directory','handle'),{key:'percent',label:'Share (%)',type:'number',min:1,max:100,default:25}]),
 act('probate-remove','Remove heir',[select('person','Designated heir','state.designations','handle')]),
 act('probate-open','Open voluntary estate',[choice('confirmation','Consent',['voluntary-succession'])],'Consolidate liquid accounts and reserve designated shares in court escrow? At least $100 remains; retirement savings are excluded. Cancel during the three-day review only.'),
 act('probate-cancel','Cancel during review',[select('estateId','Your estate','state.outgoingEstates')]),
 act('probate-finalize','Finalize reviewed estate',[select('estateId','Estate','state.outgoingEstates')]),
 act('probate-claim','Claim inheritance',[select('estateId','Incoming estate','state.incomingEstates')]),
 act('probate-decline','Decline inheritance',[select('estateId','Incoming estate','state.incomingEstates')])
 ]}
];
