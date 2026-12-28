// Phones and prepaid subscriptions are citizen assets. All purchases and
// recurring charges execute inside the existing city ledger transaction.
import {DAY} from './game.mjs';
export const MONTH=30*DAY;
export const PHONES=Object.freeze([
 {id:'basic',name:'Cedar One',price:6900,description:'Entry-level smartphone'},
 {id:'standard',name:'Cedar Plus',price:17900,description:'Midrange smartphone'},
 {id:'premium',name:'Cedar Pro',price:44900,description:'Premium smartphone'}
]);
export const PLANS=Object.freeze([
 {id:'starter',name:'Pioneer Mobile Starter',price:1200,messages:60,posts:15,calls:10},
 {id:'everyday',name:'Horizon Wireless Everyday',price:3000,messages:250,posts:100,calls:50},
 {id:'unlimited',name:'Summit Connect Max',price:5500,messages:1000,posts:400,calls:200}
]);
const wallet=id=>'wallet:'+id,retail='mobile-device-retailer',carrier='mobile-service-carrier';
const actions=new Set(['mobile-buy-phone','mobile-start-plan','mobile-auto-renew']);
const plans=id=>PLANS.find(p=>p.id===id);
const model=id=>PHONES.find(p=>p.id===id);
const money=c=>'$'+(c/100).toFixed(2);
const date=at=>new Date(at).toISOString().slice(0,10);
export const phoneNumber=x=>typeof x==='string'&&/^FE-[A-F0-9]{6}-[A-F0-9]{6}-[A-F0-9]{6}$/.test(x);
const number=uuid=>'FE-'+uuid.replaceAll('-','').slice(0,18).toUpperCase().match(/.{6}/g).join('-');
export function initMobile(e){e.account(retail);e.account(carrier);}
export function isMobileAction(a){return actions.has(a.action);}
export function parseMobileAction(a){
 if(!isMobileAction(a))return null;
 if(a.action==='mobile-buy-phone'){if(!model(a.model))throw new TypeError('Choose a phone model.');return {action:a.action,model:a.model};}
 if(a.action==='mobile-start-plan'){if(!plans(a.plan))throw new TypeError('Choose a mobile service plan.');return {action:a.action,plan:a.plan};}
 if(typeof a.enabled!=='boolean')throw new TypeError('Choose whether to renew automatically.');
 return {action:a.action,enabled:a.enabled};
}
export function nextMobileDue(c){const p=c.mobile?.plan;return p?.autoRenew&&p.status==='active'?p.paidThrough:null;}
function charge(e,id,c,to,amount,now,reason){if(c.cash<amount||!e.canTransfer(wallet(id),to,amount))return false;e.transfer(wallet(id),to,amount,now,reason);c.cash-=amount;return true;}
const note=(c,at,kind,text)=>{c.activity=[{at,kind,text},...c.activity].slice(0,12);};
export function settleMobile(e,id,c,now){
 const p=c.mobile?.plan;if(!p||p.status!=='active'||p.paidThrough>now)return c;
 const n=structuredClone(c),p2=n.mobile.plan;
 // Prepaid service never incurs arrears. One current renewal only: a dormant
 // citizen is not charged for dozens of historical unused mobile periods.
 if(p.autoRenew&&charge(e,id,n,carrier,plans(p.id).price,now,'mobile prepaid renewal')){
  p2.cycleStart=now;p2.paidThrough=now+MONTH;p2.status='active';
  note(n,now,'mobile-billing','Mobile service renewed for 30 days.');
 }else{
  p2.status=p.autoRenew?'suspended':'expired';
  note(n,now,'mobile-billing',p2.status==='suspended'?'Mobile service suspended: insufficient cash.':'Your prepaid mobile plan expired.');
 }
 return n;
}
export function mobileAction(e,id,c,a,now,newId){
 const fail=error=>({status:409,error,citizen:e.public(c,id,now)}),n=structuredClone(c);
 n.mobile??={device:null,number:null,plan:null};
 const m=n.mobile;
 if(a.action==='mobile-buy-phone'){
  const t=model(a.model),prior=model(m.device?.model);if(prior?.id===t.id)return fail('You already own this model.');
  const discount=prior?Math.min(t.price-1,Math.floor(prior.price*0.25)):0;
  if(!charge(e,id,n,retail,t.price-discount,now,'mobile phone purchase / trade-in'))return fail('Insufficient available cash for this phone.');
  m.device={model:t.id,boughtAt:now,paid:t.price-discount};m.number??=number(newId);
  note(n,now,a.action,'Purchased '+t.name+(discount?' with '+money(discount)+' trade-in credit.':'.'));
 }else if(a.action==='mobile-start-plan'){
  if(!m.device)return fail('Buy a phone before activating service.');
  if(m.plan?.status==='active'&&m.plan.paidThrough>now)return fail('Your prepaid plan remains active. Turn off auto-renew to change plans at expiry.');
  const p=plans(a.plan);if(!charge(e,id,n,carrier,p.price,now,'prepaid mobile activation'))return fail('Insufficient available cash for this plan.');
  m.plan={id:p.id,status:'active',autoRenew:true,cycleStart:now,paidThrough:now+MONTH};
  note(n,now,a.action,'Activated '+p.name+' for 30 days.');
 }else{
  if(!m.plan||m.plan.status!=='active'||m.plan.paidThrough<=now)return fail('Activate a prepaid plan first.');
  m.plan.autoRenew=a.enabled;note(n,now,a.action,a.enabled?'Mobile auto-renew enabled.':'Mobile auto-renew disabled; paid service remains available until expiry.');
 }
 n.lastActionAt=now;e.save(id,n,now);return {status:200,citizen:e.public(n,id,now)};
}
export function mobilePublic(e,id,c,now){
 const m=c.mobile??{},p=m.plan,active=!!(p?.status==='active'&&p.paidThrough>now);
 const device=m.device?{...m.device,name:model(m.device.model).name}:null;
 return {device,number:m.number??null,plan:p?{...p,name:plans(p.id).name,price:plans(p.id).price,messages:plans(p.id).messages,posts:plans(p.id).posts,calls:plans(p.id).calls}:null,active,summary:device?[device.name+' · '+m.number,p?(plans(p.id).name+' · '+(active?'Active through '+date(p.paidThrough):p.status)+' · '+(p.autoRenew?'Auto-renew on':'Auto-renew off')):'No mobile service.']:['No phone owned. Visit the phone shop.']};
}
export function mobileMarket(){return {phones:PHONES,plans:PLANS,summary:[...PHONES.map(p=>p.name+' · '+money(p.price)+' · '+p.description),...PLANS.map(p=>p.name+' · '+money(p.price)+'/30 days · '+p.messages+' messages · '+p.posts+' posts · '+p.calls+' call requests')]};}
export function mobileMoveBlock(){return null;}
const select=(key,label,options)=>({key,label,type:'select',options:options.map(([value,label])=>({value,label}))});
export const mobileUI=[{area:'phone',title:'Phone shop & mobile service',description:'Buy a smartphone, trade in your current model, and activate prepaid monthly service using simulated cash. Service follows your citizen when you move.',summaryKey:'summary',marketSummaryKey:'summary',actions:[
 {action:'mobile-buy-phone',label:'Buy or upgrade phone',fields:[select('model','Phone',PHONES.map(p=>[p.id,p.name+' · '+money(p.price)]))],confirm:'Buy this phone at the shown price, less any trade-in credit?'},
 {action:'mobile-start-plan',label:'Activate prepaid plan',fields:[select('plan','Service plan',PLANS.map(p=>[p.id,p.name+' · '+money(p.price)]))],confirm:'Pay for 30 days of mobile service from your cash?'},
 {action:'mobile-auto-renew',label:'Manage automatic renewal',fields:[select('enabled','Auto-renew',[[true,'Enable'],[false,'Disable']])]}
]}];
