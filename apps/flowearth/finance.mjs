// Fictional lending and savings products backed by finite city bank capital.
// No credit scoring or rates in this module represent an actual lender.
import {DAY,MAX_BALANCE} from './game.mjs';
const MONTH=30*DAY, wallet=id=>'wallet:'+id, bank=id=>'bank-provider:'+id, RESERVE='opening-reserve';
export const LENDERS=Object.freeze([
 {id:'foundation',name:'Foundation Bank',minScore:600,annualRate:15,max:500000,savingsBps:250},
 {id:'northland',name:'Northland Credit Union',minScore:580,annualRate:12,max:400000,savingsBps:325},
 {id:'meridian',name:'Meridian Bank',minScore:660,annualRate:10,max:750000,savingsBps:400}
]);
const actions=new Set(['apply-loan','repay-loan']);
const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const lenderFor=account=>LENDERS.find(b=>b.name===account.bank);
const finance=c=>c.finance??{score:600,loans:[],closed:[]};
const uuid=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/i.test(x);
export function initFinance(e,now){
 for(const b of LENDERS){const id=bank(b.id);if(!e.one('SELECT id FROM accounts WHERE id=?',id)){e.account(id);e.transfer(RESERVE,id,Math.min(100_000_000,e.balance(RESERVE)),now,'initial bank working capital');}}
 e.account('insurance-provider');
 if(!e.one('SELECT id FROM accounts WHERE id=?','insurance-capitalized')){e.account('insurance-capitalized');e.transfer(RESERVE,'insurance-provider',Math.min(10_000_000,e.balance(RESERVE)),now,'initial mutual health plan capital');}
}
export function parseFinanceAction(input){
 const {action}=input;if(!actions.has(action))return null;
 if(!int(input.amount,action==='apply-loan'?10000:1,7500000))throw new TypeError('Choose a valid loan amount.');
 if(action==='apply-loan'){
  if(!LENDERS.some(b=>b.id===input.bankId)||![3,6,12].includes(input.months))throw new TypeError('Choose a lender and a 3, 6 or 12 month term.');
  return {action,bankId:input.bankId,months:input.months,amount:input.amount};
 }
 if(!uuid(input.loanId))throw new TypeError('Choose an outstanding loan.');return {action,loanId:input.loanId,amount:input.amount};
}
export function nextFinanceDue(c){
 const times=finance(c).loans.map(l=>l.nextPaymentAt);
 for(const a of Object.values(c.accounts))if(a.type==='Savings'&&a.lastInterestAt!=null&&lenderFor(a))times.push(Math.max(a.lastInterestAt+MONTH,a.interestRetryAt??0));
 return times.length?Math.min(...times):null;
}
function note(c,kind,text,now){c.activity=[{at:now,kind,text},...c.activity].slice(0,12);}
function closePaid(f,now){
 const paid=f.loans.filter(l=>l.remaining===0);
 f.closed=[...paid.map(l=>({...l,closedAt:now})),...f.closed].slice(0,10);f.loans=f.loans.filter(l=>l.remaining>0);
}
export function settleFinance(e,id,c,now){
 const next=structuredClone(c),f=structuredClone(finance(c));next.finance=f;
 let changed=!c.finance;
 for(const a of Object.values(next.accounts)){
  const lender=lenderFor(a);if(a.type!=='Savings'||!lender)continue;
  if(a.lastInterestAt==null){a.lastInterestAt=now;changed=true;}
  for(let i=0;i<12&&a.lastInterestAt+MONTH<=now&&(a.interestRetryAt??0)<=now;i++){
   const interest=Math.floor(a.balance*lender.savingsBps/120000);
   if(interest>0&&(!e.canTransfer(bank(lender.id),wallet(id),interest)||a.balance+interest>MAX_BALANCE)){a.interestRetryAt=now+DAY;changed=true;break;}
   if(interest){e.transfer(bank(lender.id),wallet(id),interest,a.lastInterestAt+MONTH,'monthly savings interest');a.balance+=interest;next.bank+=interest;note(next,'bank','Savings interest credited.',a.lastInterestAt+MONTH);}
   a.lastInterestAt+=MONTH;delete a.interestRetryAt;changed=true;
  }
 }
 for(const l of f.loans){
  for(let i=0;i<12&&l.nextPaymentAt<=now&&l.remaining>0;i++){
   const due=Math.min(l.installment,l.remaining),at=l.nextPaymentAt;
   if(next.cash>=due&&e.canTransfer(wallet(id),bank(l.bankId),due)){
    e.transfer(wallet(id),bank(l.bankId),due,at,'scheduled loan installment');next.cash-=due;l.remaining-=due;
    l.arrears=Math.min(l.remaining,l.arrears);if(!l.arrears)f.score=Math.min(850,f.score+8);
    note(next,'credit','Scheduled loan installment paid.',at);
   }else{
    l.arrears=Math.min(l.remaining,l.arrears+due);f.score=Math.max(300,f.score-25);l.missed++;
    note(next,'credit','Loan installment missed. Credit score decreased.',at);
   }
   l.nextPaymentAt+=MONTH;changed=true;
  }
 }
 closePaid(f,now);
 return changed?next:c;
}
export function financePublic(c){return finance(c);}
export function isFinanceAction(a){return actions.has(a.action);}
export function financeAction(e,id,c,a,now,newId){
 const reject=error=>({status:409,error,citizen:e.public(c,id,now)});
 const next=structuredClone(c),f=structuredClone(finance(c));next.finance=f;
 if(a.action==='apply-loan'){
  const lender=LENDERS.find(b=>b.id===a.bankId),job=c.jobId&&c.careerProfiles[c.jobId];
  if(!Object.values(c.accounts).some(x=>x.bank===lender.name))return reject('Open an account with this lender first.');
  if(!job||job.totalDays<7)return reject('At least seven completed employment days are required.');
  if(f.score<lender.minScore||f.loans.some(l=>l.arrears>0)||f.loans.length>=2||f.loans.some(l=>l.bankId===lender.id))return reject('Credit requirements or outstanding loan limits not met.');
  const max=Math.min(lender.max,e.weeklyGross(c)*3);
  if(a.amount>max||!e.canTransfer(bank(lender.id),wallet(id),a.amount)||next.cash+a.amount>MAX_BALANCE)return reject('Loan exceeds employment-based limit or lender funding.');
  const financeCharge=Math.floor(a.amount*lender.annualRate*a.months/1200),remaining=a.amount+financeCharge;
  e.transfer(bank(lender.id),wallet(id),a.amount,now,'bank loan principal issued');next.cash+=a.amount;
  f.loans.push({id:newId,bankId:lender.id,lender:lender.name,principal:a.amount,financeCharge,remaining,months:a.months,installment:Math.ceil(remaining/a.months),nextPaymentAt:now+MONTH,arrears:0,missed:0});
  note(next,'credit','Approved a '+a.months+'-month simulated personal loan.',now);
 }else{
  const l=f.loans.find(x=>x.id===a.loanId);
  if(!l||a.amount>l.remaining||next.cash<a.amount||!e.canTransfer(wallet(id),bank(l.bankId),a.amount))return reject('Outstanding loan or available cash is insufficient.');
  e.transfer(wallet(id),bank(l.bankId),a.amount,now,'manual loan repayment');next.cash-=a.amount;l.remaining-=a.amount;l.arrears=Math.min(l.remaining,Math.max(0,l.arrears-a.amount));
  closePaid(f,now);note(next,'credit','Manual loan payment recorded.',now);
 }
 next.lastActionAt=now;e.save(id,next,now);return {status:200,citizen:e.public(next,id,now)};
}
