// City-local asset registry, secured credit, transport and living-world supply.
// All amounts are fictional integer cents; all cash movements use CityEconomy's
// shared ledger. GET projections are read-only, and state mutations run in the
// host's existing synchronous transaction.
import { DAY,MAX_BALANCE,CITIES } from './game.mjs';
import { districtPolicy } from './markets-governance.mjs';
import {offenseBlock,recordOffense} from './civic-justice.mjs';

const MONTH=30*DAY, YEAR=12*MONTH;
const RESERVE='opening-reserve', TREASURY='treasury';
const PROPERTY='pw-property-dealer', CARS='pw-vehicle-dealer', MORTGAGE='pw-mortgage-lender', CARLOAN='pw-auto-lender', UTILITIES='pw-utilities', INSURER='pw-insurer', GARAGE='pw-garage', TRANSIT='pw-transit', SUPPLY='pw-supply', CONSTRUCTION='pw-construction';
const wallet=id=>'wallet:'+id, company=id=>'business:'+id;
const money=c=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(c/100);
const asDate=t=>new Date(t).toISOString().slice(0,10);
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const str=id=>typeof id==='string'&&id.length>0&&id.length<=48&&/^[\w-]+$/.test(id);
const bps=(e,value,rate)=>e.assess(value,rate);
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const season=day=>['Winter','Spring','Summer','Autumn'][Math.floor(((day%360+360)%360)/90)];
// Small starter homes and used vehicles are attainable over a period of
// employment; general property and vehicle stock remains finite by city.
export const PROPERTY_TYPES=Object.freeze([
 {id:'land',name:'Undeveloped residential lot',price:450000,units:30,residential:false,utility:0,insurance:0},
 {id:'tiny',name:'Starter cottage',price:1200000,units:25,residential:true,utility:5500,insurance:1200},
 {id:'condo',name:'Two-bedroom condominium',price:3100000,units:30,residential:true,utility:8500,insurance:1900},
 {id:'house',name:'Three-bedroom house',price:7800000,units:20,residential:true,utility:14500,insurance:3900},
 {id:'estate',name:'Large residential property',price:22000000,units:8,residential:true,utility:25000,insurance:8000}
]);
export const VEHICLE_TYPES=Object.freeze([
 {id:'compact',name:'Used compact hatchback',price:275000,tank:36,registration:4500,insurance:2800,wear:3,fuelTrip:3,units:50},
 {id:'sedan',name:'Family sedan',price:1150000,tank:48,registration:7500,insurance:4800,wear:2,fuelTrip:4,units:35},
 {id:'truck',name:'Utility pickup',price:2400000,tank:70,registration:12500,insurance:7600,wear:2,fuelTrip:6,units:20},
 {id:'premium',name:'Premium crossover',price:4200000,tank:60,registration:15000,insurance:10400,wear:1,fuelTrip:4,units:10}
]);
const PRODUCTS=Object.freeze([
 {id:'fuel',name:'Fuel (litre)',base:115,capacity:1000,replenish:170,industry:null},
 {id:'food',name:'Prepared meals',base:780,capacity:500,replenish:65,industry:'hospitality'},
 {id:'supplies',name:'Household supplies',base:1120,capacity:350,replenish:45,industry:'retail'},
 {id:'materials',name:'Maintenance materials',base:2400,capacity:250,replenish:30,industry:null},
 {id:'raw-materials',name:'Industrial raw materials',base:2400,capacity:300,replenish:40,industry:null}
]);
const PROJECTS=Object.freeze([
 {id:'transit',name:'Public transport routes',cost:140000},
 {id:'utilities',name:'Utility network upgrades',cost:175000},
 {id:'logistics',name:'Freight and supply infrastructure',cost:200000}
]);
const DESTINATIONS=Object.freeze([
 {id:'home',name:'Home',distance:0},
 {id:'center',name:'Town center',distance:4},
 {id:'market',name:'Market district',distance:8},
 {id:'work',name:'Commercial and industrial district',distance:16},
 {id:'park',name:'Park and recreation district',distance:7}
]);
const ACTIONS=new Set(['purchase-property','sell-property','pay-property-debt','pay-property-bills','repair-property','property-insurance','purchase-vehicle','sell-vehicle','pay-auto-debt','renew-vehicle-registration','renew-vehicle-insurance','refuel-vehicle','service-vehicle','local-trip','world-take-supply','world-buy-supply','world-sell-stock','world-fund-project']);
const assets=c=>c.propertyWorld??{properties:[],vehicles:[],location:'home',lastTripAt:null,history:[]};
export const hasPropertyHousing=c=>assets(c).properties.some(p=>p.residential);
const model=(kind,id)=> (kind==='property'?PROPERTY_TYPES:VEHICLE_TYPES).find(p=>p.id===id);
const debt=l=>l?l.principal+l.interestDue:0;
const sumBills=p=>(p.bills?.tax??0)+(p.bills?.utility??0);
function hash(s){
 let h=2166136261;
 for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}
 return h>>>0;
}
function dayOf(now){return Math.floor(now/DAY);}
function conditions(cityId,day){
 const roll=hash(cityId+':weather:'+day)%100, s=season(day);
 const weather=roll<7?'Storm':roll<26?'Rain':s==='Winter'&&roll<48?'Snow':roll<50?'Cloudy':'Clear';
 const supplyShock=hash(cityId+':supply:'+day)%100<12;
 const cyclical=(hash(cityId+':market:'+Math.floor(day/7))%21)-10;
 return {day,season:s,weather,supplyShock,propertyIndex:100+cyclical,event:weather==='Storm'?'Severe weather: local repairs and slower deliveries.':supplyShock?'Regional supply disruption: restocking slows.':weather==='Snow'?'Snowfall: public transport operational with additional costs.':'Normal city operations.'};
}
function levels(e,now){
 const result={};
 for(const p of PROJECTS)result[p.id]=e.one('SELECT COUNT(*) AS n FROM pw_projects WHERE kind=? AND completes<=?',p.id,now)?.n??0;
 return result;
}
function policyLevel(e,now){return clamp(districtPolicy(e,now)?.publicWorksLevel??0,0,3);}
function valuation(e,cityId,kind,type,now){
 const city=CITIES.find(x=>x.id===cityId), w=conditions(cityId,dayOf(now));
 const wage=city?.wageIndex??100;
 return Math.round(type.price*w.propertyIndex*(kind==='property'?wage:100)/10000);
}
function utilityPrice(e,cityId,p,now){
 const t=model('property',p.type),w=conditions(cityId,dayOf(now)),lv=levels(e,now).utilities,policy=policyLevel(e,now);
 return Math.ceil(t.utility*(w.season==='Winter'||w.season==='Summer'?120:100)*(100-5*lv-3*policy)/10000);
}
function propertyTax(e,p,now,cityId){return bps(e,valuation(e,cityId,'property',model('property',p.type),now),10);}
function projectedSupply(e,cityId,p,now){
 const row=e.one('SELECT stock,day FROM pw_supply WHERE product=?',p.id),today=dayOf(now);
 let stock=row?.stock??p.capacity,last=row?.day??today;
 // Bounded reconstruction: after enough inactive days the store reaches full.
 // If dates go backwards in a test, never erase a newer purchase.
 const start=Math.max(last+1,today-30);
 for(let d=start;d<=today&&stock<p.capacity;d++){
  const w=conditions(cityId,d),bonus=(e.one("SELECT COUNT(*) AS n FROM pw_projects WHERE kind='logistics' AND completes<=?",d*DAY)?.n??0)*5;
  const amount=Math.max(1,Math.floor((p.replenish+bonus)*(w.supplyShock||w.weather==='Storm'?25:100)/100));
  stock=Math.min(p.capacity,stock+amount);
 }
 const weather=conditions(cityId,today), scarcity=stock<p.capacity/5?150:stock<p.capacity/2?120:100;
 const price=Math.ceil(p.base*scarcity*(weather.supplyShock?115:100)/10000);
 return {id:p.id,name:p.name,stock,lastDay:Math.max(last,today),capacity:p.capacity,price,bid:Math.floor(price*65/100)};
}
function stockWrite(e,p,stock){e.exec('INSERT INTO pw_supply(product,stock,day) VALUES (?,?,?) ON CONFLICT(product) DO UPDATE SET stock=excluded.stock,day=excluded.day',p.id,stock,p.lastDay);}
// Company procurement shares the same finite material stock and supplier
// ledger as housing, city restocking and other commerce.
export function materialQuote(e,cityId,now){return projectedSupply(e,cityId,PRODUCTS.find(p=>p.id==='raw-materials'),now);}
export function procureMaterials(e,cityId,businessId,quantity,now){
 const q=materialQuote(e,cityId,now),cost=q.price*quantity,from=company(businessId);
 if(q.stock<quantity||!e.canTransfer(from,SUPPLY,cost)||e.balance(from)-cost<e.payrollBuffer(businessId))return null;
 e.transfer(from,SUPPLY,cost,now,'factory raw material procurement');stockWrite(e,q,q.stock-quantity);return cost;
}
export function initPropertyWorld(e,now){
 e.exec("CREATE TABLE IF NOT EXISTS pw_assets(id TEXT PRIMARY KEY,kind TEXT NOT NULL CHECK(kind IN ('property','vehicle')),type TEXT NOT NULL,owner TEXT NOT NULL,acquired INTEGER NOT NULL)");
 e.exec('CREATE INDEX IF NOT EXISTS pw_assets_kind ON pw_assets(kind,type)');
 e.exec('CREATE INDEX IF NOT EXISTS pw_assets_owner ON pw_assets(owner)');
 e.exec('CREATE TABLE IF NOT EXISTS pw_supply(product TEXT PRIMARY KEY,stock INTEGER NOT NULL CHECK(stock>=0),day INTEGER NOT NULL)');
 e.exec('CREATE TABLE IF NOT EXISTS pw_projects(id TEXT PRIMARY KEY,kind TEXT NOT NULL,started INTEGER NOT NULL,completes INTEGER NOT NULL,cost INTEGER NOT NULL)');
 for(const [provider,capital] of [[PROPERTY,400000000],[CARS,120000000],[MORTGAGE,400000000],[CARLOAN,100000000],[UTILITIES,0],[INSURER,30000000],[GARAGE,0],[TRANSIT,0],[SUPPLY,30000000],[CONSTRUCTION,0]]){
  if(!e.one('SELECT id FROM accounts WHERE id=?',provider)){e.account(provider);e.transfer(RESERVE,provider,Math.min(capital,e.balance(RESERVE)),now,'initial property and infrastructure working capital');}
 }
 for(const p of PRODUCTS)e.exec('INSERT OR IGNORE INTO pw_supply VALUES (?,?,?)',p.id,p.capacity,dayOf(now));
}
function requireChoice(input,key,choices,out){const v=input[key];if(!choices.includes(v))throw new TypeError('Choose a valid '+key+'.');out[key]=v;}
function number(input,key,min,max,out){if(!int(input[key],min,max))throw new TypeError('Enter a valid '+key+'.');out[key]=input[key];}
function assetId(input,out){if(!str(input.assetId))throw new TypeError('Choose an asset.');out.assetId=input.assetId;}
export function parsePropertyWorldAction(input){
 const {action}=input;if(!ACTIONS.has(action))return null;
 const a={action};
 if(['purchase-property','purchase-vehicle'].includes(action)){
  requireChoice(input,'type',(action==='purchase-property'?PROPERTY_TYPES:VEHICLE_TYPES).map(x=>x.id),a);
  requireChoice(input,'payment',['cash','finance'],a);
  if(a.payment==='finance')requireChoice(input,'months',action==='purchase-property'?[60,120,180,360]:[12,24,36,60],a);
  if(action==='purchase-property')requireChoice(input,'insurance',['basic','none'],a);
 }else if(['sell-property','pay-property-debt','pay-property-bills','repair-property','property-insurance','sell-vehicle','pay-auto-debt','renew-vehicle-registration','renew-vehicle-insurance','refuel-vehicle','service-vehicle'].includes(action)){
  assetId(input,a);
  if(['pay-property-debt','pay-property-bills','pay-auto-debt'].includes(action))number(input,'amount',1,MAX_BALANCE,a);
  if(action==='refuel-vehicle')number(input,'quantity',1,70,a);
  if(action==='repair-property')requireChoice(input,'coverage',['insurance','cash'],a);
  if(action==='property-insurance')requireChoice(input,'insurance',['basic','none'],a);
 }else if(action==='local-trip'){
  requireChoice(input,'destination',DESTINATIONS.map(x=>x.id),a);
  requireChoice(input,'mode',['walk','bus','ride','vehicle','bus-unpaid'],a);
  if(a.mode==='vehicle')assetId(input,a);
 }else if(action==='world-take-supply'){
  requireChoice(input,'product',['food','supplies'],a);
 }else if(action==='world-buy-supply'){
  requireChoice(input,'product',['food','supplies'],a);number(input,'quantity',1,100,a);
 }else if(action==='world-sell-stock'){
  if(!str(input.businessId))throw new TypeError('Choose a company.');a.businessId=input.businessId;
  requireChoice(input,'product',['food','supplies','materials'],a);number(input,'quantity',1,100,a);
 }else if(action==='world-fund-project')requireChoice(input,'kind',PROJECTS.map(x=>x.id),a);
 return a;
}
export function isPropertyWorldAction(a){return ACTIONS.has(a?.action);}
function registryOwns(e,id,kind,asset){return e.one('SELECT id FROM pw_assets WHERE id=? AND owner=? AND kind=?',asset.id,id,kind)!=null;}
function saleValue(e,c,kind,p,now){
 const base=valuation(e,c.cityId,kind,model(kind,p.type),now);
 return kind==='property'?Math.max(0,bps(e,base,9500)-p.damage):Math.floor(base*p.condition*(p.mileage>1500?65:75)/10000);
}
function note(c,text,now){
 c.activity=[{at:now,kind:'property-world',text},...c.activity].slice(0,12);
 c.propertyWorld.history=[{at:now,text},...c.propertyWorld.history].slice(0,20);
}
function transferCash(e,id,c,to,amount,now,reason){
 if(!int(amount,0,MAX_BALANCE)||c.cash<amount||!e.canTransfer(wallet(id),to,amount))return false;
 if(amount)e.transfer(wallet(id),to,amount,now,reason);c.cash-=amount;return true;
}
function addCash(e,id,c,from,amount,now,reason){
 if(!int(amount,0,MAX_BALANCE)||c.cash+amount>MAX_BALANCE||!e.canTransfer(from,wallet(id),amount))return false;
 if(amount)e.transfer(from,wallet(id),amount,now,reason);c.cash+=amount;return true;
}
function credit(c,change){if(c.finance)c.finance.score=clamp(c.finance.score+change,300,850);}
function finish(e,id,next,now,text){
 if(text)note(next,text,now);
 next.lastActionAt=now;e.save(id,next,now);return {status:200,citizen:e.public(next,id,now)};
}
function applyPayment(e,id,c,l,amount,kind,at){
 const provider=kind==='property'?MORTGAGE:CARLOAN;
 const pay=Math.min(amount,debt(l));
 if(!pay||!transferCash(e,id,c,provider,pay,at,'secured debt payment'))return false;
 const interest=Math.min(l.interestDue,pay);l.interestDue-=interest;l.principal-=pay-interest;
 l.arrears=Math.min(debt(l),Math.max(0,l.arrears-pay));if(!l.arrears)l.delinquent=0;
 return true;
}
function loanQuote(c,e,kind,type,price,months,now){
 const down=bps(e,price,kind==='property'?2000:1500),principal=price-down,score=c.finance?.score??600;
 const job=c.jobId&&c.careerProfiles[c.jobId];
 const rate=kind==='property'?(score>=720?480:score>=660?600:720):(score>=700?960:1200);
 // The payment is amortizing. Monthly interest is rounded to whole cents by
 // the compiled assessment rule; final payments shrink to the actual balance.
 const r=rate/120000, installment=Math.ceil(principal*r/(1-Math.pow(1+r,-months)));
 const newOperating=kind==='property'?utilityPrice(e,c.cityId,{type:type.id},now)+propertyTax(e,{type:type.id},now,c.cityId)+type.insurance:type.insurance;
 const totalExisting=(c.life?.home?.rent??0)+assets(c).properties.reduce((n,p)=>n+(p.loan?.installment??0)+utilityPrice(e,c.cityId,p,now)+propertyTax(e,p,now,c.cityId),0)+assets(c).vehicles.reduce((n,v)=>n+(v.loan?.installment??0)+model('vehicle',v.type).insurance,0)+(c.finance?.loans??[]).reduce((n,l)=>n+l.installment,0);
 const monthlyGross=job?Math.floor(e.weeklyGross(c,false)*30/7):0;
 const minimumScore=kind==='property'?620:600;
 const loan={principal,interestDue:0,arrears:0,delinquent:0,rateBps:rate,installment,termMonths:months,nextDue:now+MONTH,paidMonths:0};
 return {down,loan,eligible:!!job&&(job.totalDays??0)>=14&&score>=minimumScore&&!(c.finance?.loans??[]).some(l=>l.arrears>0)&&!assets(c).properties.some(p=>p.loan?.arrears||sumBills(p))&&!assets(c).vehicles.some(v=>v.loan?.arrears)&&totalExisting+installment+newOperating<=bps(e,monthlyGross,3500)};
}
function sellAsset(e,id,c,p,kind,now,forced){
 const provider=kind==='property'?PROPERTY:CARS,lender=kind==='property'?MORTGAGE:CARLOAN;
 const value=saleValue(e,c,kind,p,now),owed=debt(p.loan);
 const tax=kind==='property'?p.bills.tax:0,util=kind==='property'?p.bills.utility:0;
 const total=owed+tax+util,shortfall=Math.max(0,total-value),surplus=Math.max(0,value-total);
 if(!registryOwns(e,id,kind,p)||e.balance(provider)<value)return false;
 // Voluntary sale requires enough funds to pay the full debt and utility/tax
 // balances. Foreclosure is nonrecourse: the lender gets liquidation value,
 // then accrued liens; any unpaid residual is written off in this preview.
 if(!forced&&(c.cash<shortfall||!e.canTransfer(wallet(id),provider,shortfall)))return false;
 let budget=value+(forced?0:shortfall);
 const toLender=Math.min(owed,budget);budget-=toLender;
 const toTreasury=Math.min(tax,budget);budget-=toTreasury;
 const toUtilities=Math.min(util,budget);budget-=toUtilities;
 if(!e.canTransfer(provider,lender,toLender)||!e.canTransfer(provider,TREASURY,toTreasury)||!e.canTransfer(provider,UTILITIES,toUtilities)||!e.canTransfer(provider,wallet(id),surplus)||c.cash+surplus>MAX_BALANCE)return false;
 if(!forced&&shortfall&&!transferCash(e,id,c,provider,shortfall,now,'asset sale negative equity settlement'))throw new Error('prevalidated negative equity changed');
 e.transfer(provider,lender,toLender,now,forced?'secured asset liquidation recovery':'asset sale debt settlement');
 e.transfer(provider,TREASURY,toTreasury,now,'property tax paid on asset disposal');
 e.transfer(provider,UTILITIES,toUtilities,now,'utility balance paid on asset disposal');
 if(surplus&&!addCash(e,id,c,provider,surplus,now,'asset sale equity return'))throw new Error('prevalidated equity changed');
 const key=kind==='property'?'properties':'vehicles';
 c.propertyWorld[key]=c.propertyWorld[key].filter(x=>x.id!==p.id);
 e.exec('DELETE FROM pw_assets WHERE id=? AND owner=?',p.id,id);
 if(forced){credit(c,-80);note(c,p.name+' was repossessed after repeated missed payments; net equity returned when available.',now);}
 return true;
}
function processLoan(e,id,c,p,kind,now){
 let changed=false,l=p.loan;
 if(!l)return false;
 for(let i=0;i<12&&l.nextDue<=now;i++){
  const at=l.nextDue;
  l.nextDue+=MONTH;l.paidMonths++;
  if(!debt(l))break;
  l.interestDue=Math.min(MAX_BALANCE-l.principal,l.interestDue+bps(e,l.principal,l.rateBps/12));
  l.arrears=Math.min(debt(l),l.arrears+l.installment);
  const amount=Math.min(l.arrears,c.cash);if(amount)applyPayment(e,id,c,l,amount,kind,at);
  if(l.arrears){l.delinquent++;credit(c,-15);}else{l.delinquent=0;credit(c,3);}
  changed=true;
  if(!debt(l)){p.loan=null;note(c,p.name+' secured financing was paid in full.',at);break;}
  if(l.delinquent>=(kind==='property'?3:2)){
   if(sellAsset(e,id,c,p,kind,at,true))break;
   // Lender or dealer cannot currently fund liquidation; retry next period.
   note(c,p.name+' liquidation pending dealer funding.',at);
  }
 }
 return changed;
}
function payBills(e,id,c,p,max,now){
 let spent=0;
 for(const [key,to] of [['tax',TREASURY],['utility',UTILITIES]]){
  const pay=Math.min(p.bills[key],Math.max(0,max-spent),c.cash);
  if(pay&&transferCash(e,id,c,to,pay,now,'property '+key+' payment')){p.bills[key]-=pay;spent+=pay;}
 }
 return spent;
}
export function nextPropertyWorldDue(c){
 const s=assets(c),times=[];
 for(const p of s.properties){times.push(p.nextBillAt);if(p.residential)times.push(p.lastWeatherDay*DAY+DAY);if(p.insurance==='basic')times.push(p.nextInsuranceAt??p.nextBillAt);if(p.loan)times.push(p.loan.nextDue);}
 for(const v of s.vehicles){times.push(v.nextInsuranceAt);if(v.loan)times.push(v.loan.nextDue);}
 return times.length?Math.min(...times):null;
}
export function settlePropertyWorld(e,id,c,now){
 if(!c.propertyWorld)return c;
 const due=nextPropertyWorldDue(c);if(due===null||due>now)return c;
 const next=structuredClone(c),s=next.propertyWorld;
 let changed=false;
 for(const p of [...s.properties]){
  if(!registryOwns(e,id,'property',p))throw new Error('Property ownership registry mismatch');
  if(p.insurance==='basic'&&p.nextInsuranceAt==null)p.nextInsuranceAt=p.nextBillAt;
  // Process bill, weather and finance boundaries in time order for each asset.
  // Bound replay per alarm; the next due cursor remains exact for catch-up.
  for(let i=0;i<45;i++){
   const weatherAt=p.residential?(p.lastWeatherDay+1)*DAY:Infinity;
   const loanAt=p.loan?.nextDue??Infinity,insuranceAt=p.insurance==='basic'?(p.nextInsuranceAt??p.nextBillAt):Infinity;
   const at=Math.min(weatherAt,p.nextBillAt,loanAt,insuranceAt);
   if(at>now)break;
   changed=true;
   if(at===p.nextBillAt){
    p.nextBillAt+=MONTH;
    const tax=propertyTax(e,p,at,c.cityId),utility=utilityPrice(e,c.cityId,p,at);
    p.bills.tax=Math.min(MAX_BALANCE,p.bills.tax+tax);
    p.bills.utility=Math.min(MAX_BALANCE,p.bills.utility+utility);
    payBills(e,id,next,p,next.cash,at);
    const disconnected=utility>0&&p.bills.utility>=utility*2;
    if(disconnected&&!p.disconnected){next.energy=Math.max(0,next.energy-10);if(next.life)next.life.hygiene=Math.max(0,next.life.hygiene-10);note(next,'Utility service disconnected at '+p.name+' for unpaid bills.',at);}
    p.disconnected=disconnected;
    }else if(at===insuranceAt){
    p.nextInsuranceAt=at+MONTH;
    const premium=model('property',p.type).insurance;
    if(transferCash(e,id,next,INSURER,premium,at,'monthly homeowners insurance'))p.insuredThrough=at+MONTH;
   }else if(at===weatherAt){
    p.lastWeatherDay++;const w=conditions(c.cityId,p.lastWeatherDay);
    // Deterministic city conditions with separate building exposure. A storm
    // does not damage all homes; the same event is never applied twice.
    if(w.weather==='Storm'&&hash(p.id+':damage:'+w.day)%3===0){
     const add=Math.min(Math.max(0,bps(e,p.purchasePrice,4000)-p.damage),Math.min(180000,Math.max(1500,bps(e,p.purchasePrice,75))));
     if(add){p.damage+=add;if(p.insurance==='basic'&&p.insuredThrough>=at)p.coveredDamage+=Math.max(0,add-5000);note(next,'Storm-related damage recorded at '+p.name+'.',at);}
    }
   }else{
    processLoan(e,id,next,p,'property',at);
    if(!s.properties.some(x=>x.id===p.id))break;
   }
  }
 }
 for(const v of [...s.vehicles]){
  if(!registryOwns(e,id,'vehicle',v))throw new Error('Vehicle ownership registry mismatch');
  for(let i=0;i<24;i++){
   const at=Math.min(v.nextInsuranceAt,v.loan?.nextDue??Infinity);if(at>now)break;
   changed=true;
   if(at===v.nextInsuranceAt){
    v.nextInsuranceAt+=MONTH;
    if(transferCash(e,id,next,INSURER,model('vehicle',v.type).insurance,at,'monthly vehicle insurance'))v.insuredThrough=at+MONTH;
   }else{
    processLoan(e,id,next,v,'vehicle',at);
    if(!s.vehicles.some(x=>x.id===v.id))break;
   }
  }
 }
 return changed?next:c;
}
export function propertyWorldMoveBlock(e,id,c){
 if(assets(c).properties.length||assets(c).vehicles.length||e.one('SELECT id FROM pw_assets WHERE owner=? LIMIT 1',id))return 'Sell locally registered property and vehicles and resolve associated debt before relocating.';
 return null;
}
export function propertyWorldAction(e,id,c,a,now,newId){
 const reject=error=>({status:409,error,citizen:e.public(c,id,now)});
 if((nextPropertyWorldDue(c)??Infinity)<=now)return reject('Previous asset billing is still processing. Refresh shortly before taking a new property or transport action.');
 const next=structuredClone(c);next.propertyWorld=structuredClone(assets(c));const s=next.propertyWorld;
 const own=(kind,assetId)=>{
  const item=s[kind==='property'?'properties':'vehicles'].find(x=>x.id===assetId);
  return item&&registryOwns(e,id,kind,item)?item:null;
 };
 const action=a.action;
 if(['purchase-property','purchase-vehicle'].includes(action)){
  const kind=action==='purchase-property'?'property':'vehicle',type=model(kind,a.type),key=kind==='property'?'properties':'vehicles',provider=kind==='property'?PROPERTY:CARS,lender=kind==='property'?MORTGAGE:CARLOAN;
  if(s[key].length>=(kind==='property'?3:2))return reject(kind==='property'?'Own up to three registered properties in this preview.':'Own up to two vehicles in this preview.');
  const occupied=e.one('SELECT COUNT(*) AS n FROM pw_assets WHERE kind=? AND type=?',kind,type.id).n;
  if(occupied>=type.units)return reject('No units of that type remain in the city.');
  const price=valuation(e,c.cityId,kind,type,now),quote=a.payment==='finance'?loanQuote(c,e,kind,type,price,a.months,now):null;
  if(quote&&!quote.eligible)return reject('Financing requires 14 completed employment days, credit eligibility (620 mortgage / 600 vehicle), no arrears and a 35% gross-income debt-service cap.');
  const down=quote?.down??price,principal=quote?.loan.principal??0;
  const premium=kind==='property'?(a.insurance==='basic'?type.insurance:0):type.insurance;
  const fee=kind==='vehicle'?type.registration:bps(e,price,100);
  const initial=down+premium+fee;
  if(next.cash<initial||e.balance(lender)<principal||e.balance(provider)+price>MAX_BALANCE||!e.canTransfer(wallet(id),provider,down)||!e.canTransfer(wallet(id),INSURER,premium)||!e.canTransfer(wallet(id),TREASURY,fee))return reject('Insufficient cash, financing capital, or provider capacity for this initial payment.');
  e.exec('INSERT INTO pw_assets(id,kind,type,owner,acquired) VALUES (?,?,?,?,?)',newId,kind,type.id,id,now);
  transferCash(e,id,next,provider,down,now,kind+' purchase down payment');
  e.transfer(lender,provider,principal,now,'funded secured '+kind+' purchase principal');
  transferCash(e,id,next,TREASURY,fee,now,kind==='property'?'real property recording fee':'vehicle registration');
  transferCash(e,id,next,INSURER,premium,now,'initial asset insurance premium');
  const p={id:newId,type:type.id,name:type.name,purchasePrice:price,acquiredAt:now,loan:quote?.loan??null};
  if(kind==='property')Object.assign(p,{residential:type.residential,bills:{tax:0,utility:0},damage:0,coveredDamage:0,insurance:type.residential?a.insurance:'none',insuredThrough:premium?now+MONTH:0,nextInsuranceAt:premium?now+MONTH:null,nextBillAt:now+MONTH,lastWeatherDay:dayOf(now),disconnected:false});
  else Object.assign(p,{fuel:Math.floor(type.tank/2),condition:100,mileage:0,registrationUntil:now+YEAR,insuredThrough:now+MONTH,nextInsuranceAt:now+MONTH});
  s[key].push(p);return finish(e,id,next,now,'Purchased '+type.name+' for '+money(price)+(quote?' using secured financing.':'.'));
 }
 if(['sell-property','sell-vehicle'].includes(action)){
  const kind=action==='sell-property'?'property':'vehicle',p=own(kind,a.assetId);
  if(!p||!sellAsset(e,id,next,p,kind,now,false))return reject('Asset unavailable, not owned by you, or there is insufficient funded liquidity/negative-equity settlement cash.');
  return finish(e,id,next,now,'Sold '+p.name+'; associated mortgage or auto balance and liens were paid.');
 }
 if(['pay-property-debt','pay-auto-debt'].includes(action)){
  const kind=action==='pay-property-debt'?'property':'vehicle',p=own(kind,a.assetId);
  if(!p?.loan||a.amount>debt(p.loan)||!applyPayment(e,id,next,p.loan,a.amount,kind,now))return reject('Choose an active debt and available cash up to its outstanding balance.');
  if(!debt(p.loan))p.loan=null;
  return finish(e,id,next,now,'Paid '+money(a.amount)+' toward secured debt.');
 }
 if(action==='pay-property-bills'){
  const p=own('property',a.assetId);if(!p||!sumBills(p)||a.amount>sumBills(p)||next.cash<a.amount)return reject('Choose a property and amount within its outstanding billed balance and your cash.');
  const spent=payBills(e,id,next,p,a.amount,now);if(!spent)return reject('The service provider cannot accept payment.');
  if(p.bills.utility<utilityPrice(e,c.cityId,p,now)*2||p.bills.utility===0)p.disconnected=false;
  return finish(e,id,next,now,'Paid '+money(spent)+' in outstanding property bills.');
 }
 if(action==='repair-property'){
  const p=own('property',a.assetId);if(!p?.damage)return reject('Choose an owned property with damage.');
  const covered=a.coverage==='insurance'?Math.min(p.damage,p.coveredDamage):0,cost=p.damage-covered;
  if(next.cash<cost||!e.canTransfer(wallet(id),GARAGE,cost)||!e.canTransfer(INSURER,GARAGE,covered)||e.balance(GARAGE)+p.damage>MAX_BALANCE)return reject('Insufficient repair cash, insurer resources, or contractor capacity.');
  transferCash(e,id,next,GARAGE,cost,now,'home repair owner contribution');e.transfer(INSURER,GARAGE,covered,now,'funded insured home repair');
  p.damage=0;p.coveredDamage=0;return finish(e,id,next,now,'Property repairs completed'+(covered?' with '+money(covered)+' in insurance coverage.':'.'));
 }
 if(action==='property-insurance'){
  const p=own('property',a.assetId);if(!p?.residential)return reject('Select an owned residence.');
  if(a.insurance==='none'){p.insurance='none';p.insuredThrough=0;p.nextInsuranceAt=null;return finish(e,id,next,now,'Canceled future homeowners insurance coverage.');}
  if(p.insurance==='basic'&&p.insuredThrough>now)return reject('This property already has active basic coverage.');
  const premium=model('property',p.type).insurance;
  if(!transferCash(e,id,next,INSURER,premium,now,'homeowners insurance activation'))return reject('Insufficient insurance premium cash.');
  p.insurance='basic';p.insuredThrough=now+MONTH;p.nextInsuranceAt=now+MONTH;
  return finish(e,id,next,now,'Activated homeowners insurance; future qualifying storm damage can be covered.');
 }
 if(action==='renew-vehicle-registration'){
  const v=own('vehicle',a.assetId);if(!v)return reject('Select an owned vehicle.');
  if(v.registrationUntil>now+MONTH)return reject('Renewal opens during the final month of registration.');
  const fee=model('vehicle',v.type).registration;if(!transferCash(e,id,next,TREASURY,fee,now,'vehicle registration renewal'))return reject('Insufficient cash for yearly registration.');
  v.registrationUntil=Math.max(now,v.registrationUntil)+YEAR;return finish(e,id,next,now,'Vehicle registration renewed.');
 }
 if(action==='renew-vehicle-insurance'){
  const v=own('vehicle',a.assetId);if(!v)return reject('Select an owned vehicle.');
  if(v.insuredThrough>now)return reject('Insurance is already active.');
  if(!transferCash(e,id,next,INSURER,model('vehicle',v.type).insurance,now,'vehicle insurance reinstatement'))return reject('Insufficient premium cash.');
  v.insuredThrough=now+MONTH;v.nextInsuranceAt=v.insuredThrough;return finish(e,id,next,now,'Vehicle insurance reinstated for one month.');
 }
 if(action==='refuel-vehicle'){
  const v=own('vehicle',a.assetId),product=PRODUCTS.find(p=>p.id==='fuel'),fuel=projectedSupply(e,c.cityId,product,now);
  if(!v||v.fuel+a.quantity>model('vehicle',v.type).tank||a.quantity>fuel.stock)return reject('Fuel purchase exceeds tank capacity or local fuel stock.');
  const cost=fuel.price*a.quantity;if(!transferCash(e,id,next,SUPPLY,cost,now,'vehicle fuel purchase'))return reject('Insufficient cash for fuel.');
  v.fuel+=a.quantity;stockWrite(e,fuel,fuel.stock-a.quantity);return finish(e,id,next,now,'Purchased '+a.quantity+' litres of fuel at '+money(fuel.price)+' per litre.');
 }
 if(action==='service-vehicle'){
  const v=own('vehicle',a.assetId);if(!v||v.condition>=100)return reject('Choose a vehicle requiring maintenance.');
  const material=projectedSupply(e,c.cityId,PRODUCTS.find(p=>p.id==='materials'),now),quantity=Math.max(1,Math.ceil((100-v.condition)/20)),cost=1800+quantity*material.price;
  if(material.stock<quantity||!transferCash(e,id,next,GARAGE,cost,now,'vehicle service'))return reject('Insufficient repair materials or available cash.');
  stockWrite(e,material,material.stock-quantity);v.condition=100;return finish(e,id,next,now,'Performed maintenance and restored vehicle condition to 100%.');
 }
 if(action==='local-trip'){
  if(s.location===a.destination)return reject('You are already at this destination.');
  if(s.lastTripAt!==null&&now-s.lastTripAt<3600000)return reject('Travel again after one hour.');
  const d=DESTINATIONS.find(x=>x.id===a.destination),from=DESTINATIONS.find(x=>x.id===s.location)??DESTINATIONS[0],distance=Math.max(2,Math.abs(d.distance-from.distance));
  const lv=levels(e,now).transit,weather=conditions(c.cityId,dayOf(now)),policy=policyLevel(e,now);
  if(a.mode==='vehicle'){
   const v=own('vehicle',a.assetId),t=v&&model('vehicle',v.type);
   if(!v||v.registrationUntil<=now||v.insuredThrough<=now)return reject('A registered and insured vehicle is required to drive.');
   if(v.condition<25)return reject('Service this vehicle before driving.');
   const fuel=Math.max(1,Math.ceil(t.fuelTrip*distance/8));
   if(v.fuel<fuel)return reject('Not enough fuel for this trip.');
   if(next.energy<2)return reject('You need energy before traveling.');
   v.fuel-=fuel;v.mileage+=distance;v.condition=Math.max(0,v.condition-t.wear);next.energy-=2;
  }else if(a.mode==='walk'){
   const energy=Math.max(4,Math.ceil(distance*1.4)+(weather.weather==='Storm'?5:0));
   if(next.energy<energy)return reject('Not enough energy to walk this route.');
   next.energy-=energy;
  }else{
   const price=Math.ceil((['bus','bus-unpaid'].includes(a.mode)?220+distance*16:450+distance*85)*(100-5*lv-3*policy)*(weather.weather==='Storm'||weather.weather==='Snow'?125:100)/10000);
   if(next.energy<1)return reject('Insufficient energy for this trip.');
   if(a.mode==='bus-unpaid'){const block=offenseBlock(e,id);if(block)return reject(block);recordOffense(e,id,next,'fare',price,'Recorded unpaid simulated transit trip to '+d.name,now,newId);}
   else if(!transferCash(e,id,next,TRANSIT,price,now,'local '+a.mode+' trip'))return reject('Insufficient fare for this trip.');
   next.energy--;
  }
  s.location=a.destination;s.lastTripAt=now;return finish(e,id,next,now,'Traveled to '+d.name+' via '+a.mode+'.');
 }
 if(action==='world-take-supply'){
  const block=offenseBlock(e,id);if(block)return reject(block);
  const product=PRODUCTS.find(p=>p.id===a.product),q=projectedSupply(e,c.cityId,product,now);
  const existing=next.life?.inventory?.[product.industry]??0;if(q.stock<1||existing>=10000)return reject('No available city stock or inventory space.');
  stockWrite(e,q,q.stock-1);next.life??={home:null,arrears:0,bonds:[],inventory:{},hunger:0,hygiene:100,lastNeedsAt:now};next.life.inventory[product.industry]=existing+1;
  recordOffense(e,id,next,'property',q.price,'Server-recorded unauthorized taking of one municipal '+product.name,now,newId);
  return finish(e,id,next,now,'Took city goods without purchase; a verified offense and court case were recorded.');
 }
 if(action==='world-buy-supply'){
  const product=PRODUCTS.find(p=>p.id===a.product),q=projectedSupply(e,c.cityId,product,now);
  if(q.stock<a.quantity)return reject('Not enough supply remains in city inventory. Check back after restocking.');
  const existing=next.life?.inventory?.[product.industry]??0;
  if(existing+a.quantity>10000||!transferCash(e,id,next,SUPPLY,q.price*a.quantity,now,'city supplier goods purchase'))return reject('Insufficient cash or inventory capacity.');
  next.life??={home:null,arrears:0,bonds:[],inventory:{},hunger:0,hygiene:100,lastNeedsAt:now};
  next.life.inventory[product.industry]=existing+a.quantity;stockWrite(e,q,q.stock-a.quantity);
  return finish(e,id,next,now,'Bought '+a.quantity+' '+product.name+' from limited city stock.');
 }
 if(action==='world-sell-stock'){
  const b=e.one('SELECT * FROM businesses WHERE id=? AND owner=?',a.businessId,id),product=PRODUCTS.find(p=>p.id===a.product);
  if(!b||!(product.industry===b.industry||(product.id==='materials'&&['manufacturing','trades'].includes(b.industry))))return reject('Select a company you own whose industry matches this supply.');
  const store=e.one('SELECT stock FROM storefronts WHERE business=?',b.id),q=projectedSupply(e,c.cityId,product,now),total=q.bid*a.quantity;
  if(!store||store.stock<a.quantity||q.stock+a.quantity>q.capacity||!e.canTransfer(SUPPLY,company(b.id),total))return reject('Insufficient company stock, supplier funding, or available supplier storage.');
  e.transfer(SUPPLY,company(b.id),total,now,'city wholesale procurement');
  e.exec('UPDATE storefronts SET stock=stock-? WHERE business=?',a.quantity,b.id);stockWrite(e,q,q.stock+a.quantity);
  return finish(e,id,next,now,'Company sold '+a.quantity+' '+product.name+' to the city supplier for '+money(total)+'.');
 }
 if(action==='world-fund-project'){
  const p=PROJECTS.find(x=>x.id===a.kind),mayor=e.one('SELECT citizen FROM mayor WHERE singleton=1 AND term_ends>?',now);
  if(mayor?.citizen!==id)return reject('Only the current elected mayor may fund an infrastructure project.');
  if(levels(e,now)[p.id]>=4||e.one('SELECT id FROM pw_projects WHERE kind=? AND completes>?',p.id,now))return reject('This project is underway or the city has reached the infrastructure cap.');
  const cost=p.cost*(levels(e,now)[p.id]+1);if(!e.canTransfer(TREASURY,CONSTRUCTION,cost))return reject('The city treasury cannot fund this construction project.');
  e.transfer(TREASURY,CONSTRUCTION,cost,now,'municipal '+p.id+' infrastructure project');
  e.exec('INSERT INTO pw_projects VALUES (?,?,?,?,?)',newId,p.id,now,now+7*DAY,cost);
  return finish(e,id,next,now,'Funded '+p.name+'; scheduled completion after seven days.');
 }
 return reject('Unknown property or world action.');
}
export function propertyWorldPublic(e,id,c,now){
 const s=assets(c),propertyList=s.properties.map(p=>({...p,name:p.name+' · '+money(saleValue(e,c,'property',p,now))+' est. sale',marketValue:saleValue(e,c,'property',p,now),mortgageBalance:debt(p.loan),utilityEstimate:utilityPrice(e,c.cityId,p,now),propertyTaxEstimate:propertyTax(e,p,now,c.cityId)}));
 const vehicles=s.vehicles.map(v=>({...v,name:v.name+' · '+v.condition+'% condition',marketValue:saleValue(e,c,'vehicle',v,now),loanBalance:debt(v.loan),tank:model('vehicle',v.type).tank}));
 const housing=propertyList.length?propertyList.flatMap(p=>[p.name+' · Purchase '+money(p.purchasePrice)+' · Tax '+money(p.propertyTaxEstimate)+'/mo · Utility '+money(p.utilityEstimate)+'/mo', 'Mortgage '+money(p.mortgageBalance)+(p.loan?' · '+money(p.loan.installment)+'/mo due '+asDate(p.loan.nextDue)+' · Arrears '+money(p.loan.arrears):' · Owned outright'), 'Bills '+money(sumBills(p))+' · '+(p.disconnected?'Utilities disconnected':'Utilities current or active')+' · Damage '+money(p.damage)+' · '+(p.insurance==='basic'&&p.insuredThrough>now?'Insured through '+asDate(p.insuredThrough):'Uninsured')]):['No registered properties yet.'];
 const transport=vehicles.length?vehicles.flatMap(v=>[v.name+' · Value '+money(v.marketValue)+' · Debt '+money(v.loanBalance)+' · '+v.fuel+'/'+v.tank+' L fuel · '+v.mileage+' km', 'Registration through '+asDate(v.registrationUntil)+' · Insurance through '+asDate(v.insuredThrough)+(v.loan?' · '+money(v.loan.installment)+'/mo due '+asDate(v.loan.nextDue)+' · Arrears '+money(v.loan.arrears):'')]):['No vehicles registered.'];
 const travel=['Current location: '+(DESTINATIONS.find(x=>x.id===s.location)?.name??'Home')+'.', ...transport];
 return {...s,properties:propertyList,vehicles,summary:[...housing,...travel],housingSummary:housing,transportSummary:travel,worldSummary:s.history.slice(0,4).map(x=>asDate(x.at)+' · '+x.text)};
}
export function propertyWorldMarket(e,cityId,now){
 const city=CITIES.find(x=>x.id===cityId)??CITIES[0];cityId=city.id;
 const listing=(kind,types)=>types.map(t=>{
  const available=t.units-(e.one('SELECT COUNT(*) AS n FROM pw_assets WHERE kind=? AND type=?',kind,t.id)?.n??0),price=valuation(e,cityId,kind,t,now);
  return {...t,id:t.id,name:t.name+' · '+money(price)+' · '+available+' available',price,available};
 });
 const propertyTypes=listing('property',PROPERTY_TYPES), vehicleTypes=listing('vehicle',VEHICLE_TYPES);
 const goods=PRODUCTS.map(p=>{const q=projectedSupply(e,cityId,p,now);return {...q,name:p.name+' · '+money(q.price)+' · '+q.stock+' available'};});
 const w=conditions(cityId,dayOf(now)),infra=levels(e,now),projects=PROJECTS.map(p=>({...p,active:e.one('SELECT completes FROM pw_projects WHERE kind=? AND completes>? ORDER BY completes LIMIT 1',p.id,now)?.completes??null,level:infra[p.id],cost:p.cost*(infra[p.id]+1)}));
 const news=Array.from({length:3},(_,i)=>{const today=conditions(cityId,w.day-i);return {date:asDate(today.day*DAY),weather:today.weather,headline:today.event};});
 return {propertyTypes,vehicleTypes,goods,projects,news,weather:w.weather,season:w.season,marketIndex:w.propertyIndex,summary:[city.name+' · '+w.season+' · '+w.weather+' · Market index '+w.propertyIndex,w.event,...goods.map(g=>g.name),...projects.map(p=>p.name+' · Level '+p.level+(p.active?' · Completion '+asDate(p.active):' · Next project cost '+money(p.cost)))],housingSummary:propertyTypes.map(p=>p.name),transportSummary:vehicleTypes.map(v=>v.name),worldSummary:[city.name+' · '+w.season+' · '+w.weather+' · Market index '+w.propertyIndex,w.event,...goods.map(g=>g.name),...projects.map(p=>p.name+' · Level '+p.level+(p.active?' · Completion '+asDate(p.active):' · Next project cost '+money(p.cost))),...news.map(n=>n.date+' · '+n.headline)]};
}
const select=(key,label,options)=>({key,label,type:'select',options:options.map(([value,label])=>({value,label}))});
const source=(key,label,path)=>({key,label,type:'select',source:path});
const num=(key,label,min,max,def)=>({key,label,type:'number',min,max,default:def});
const currency=(key,label)=>({key,label,type:'money',min:1,default:50});
const action=(action,label,...fields)=>({action,label,fields,...(['purchase-property','purchase-vehicle','sell-property','sell-vehicle','world-fund-project'].includes(action)?{confirm:'Proceed with this simulated asset transaction or public expenditure at current market terms?'}:{})});
const payment=select('payment','Payment method',[['cash','Cash'],['finance','Secured financing']]);
const asset=(kind)=>source('assetId','Owned '+kind,'state.'+(kind==='property'?'properties':'vehicles'));
const policy=select('insurance','Homeowners coverage',[['basic','Basic homeowners insurance'],['none','No insurance']]);
export const propertyWorldUI=[
 {area:'home',title:'Real estate & mortgages',description:'Finite local titles. Cash purchases incur a 1% recording fee; mortgages require 20% down, qualifying employment and credit. Property tax, utility bills and optional insurance are recurring expenses. Repeated missed payments can result in foreclosure.',summaryKey:'housingSummary',marketSummaryKey:'housingSummary',actions:[
  action('purchase-property','Purchase real estate',source('type','Property type','market.propertyTypes'),payment,select('months','Mortgage term (months; ignored for cash)',[[60,'60'],[120,'120'],[180,'180'],[360,'360']]),policy),
  action('sell-property','Sell property',asset('property')),
  action('pay-property-debt','Pay mortgage balance',asset('property'),currency('amount','Amount ($)')),
  action('pay-property-bills','Pay property bills',asset('property'),currency('amount','Amount ($)')),
  action('repair-property','Repair storm damage',asset('property'),select('coverage','Funding',[['insurance','Claim covered damage'],['cash','Pay entirely in cash']])),
  action('property-insurance','Change property insurance',asset('property'),policy)
 ]},
 {area:'home',title:'Vehicles & local transportation',description:'Vehicles require registration, insurance, fuel and regular maintenance. Auto financing requires 15% down. Travel within the city by walking, transit, hired ride or private vehicle; trips use energy and, where applicable, money and fuel.',summaryKey:'transportSummary',marketSummaryKey:'transportSummary',actions:[
  action('purchase-vehicle','Purchase a vehicle',source('type','Vehicle type','market.vehicleTypes'),payment,select('months','Finance term (months; ignored for cash)',[[12,'12'],[24,'24'],[36,'36'],[60,'60']])),
  action('sell-vehicle','Sell vehicle',asset('vehicle')),
  action('pay-auto-debt','Pay auto financing',asset('vehicle'),currency('amount','Amount ($)')),
  action('renew-vehicle-registration','Renew registration',asset('vehicle')),
  action('renew-vehicle-insurance','Reinstate lapsed insurance',asset('vehicle')),
  action('refuel-vehicle','Buy fuel',asset('vehicle'),num('quantity','Litres',1,70,10)),
  action('service-vehicle','Service vehicle',asset('vehicle')),
  action('local-trip','Travel in city',select('destination','Destination',DESTINATIONS.map(p=>[p.id,p.name])),select('mode','Mode',[['walk','Walk'],['bus','Bus'],['bus-unpaid','Unpaid bus fare (court violation)'],['ride','Hired ride'],['vehicle','Owned vehicle']]),{...asset('vehicle'),label:'Owned vehicle (if driving)',required:false}),
  {...action('world-take-supply','Fictional property offense: take city goods',select('product','Goods',[['food','Prepared meal'],['supplies','Household supplies']])),confirm:'This simulated offense creates a verified criminal case and restitution obligation. Continue?'}
 ]},
 {area:'business',title:'Living world: supply and commerce',description:'City inventory replenishes daily, but severe weather and disruptions can reduce deliveries. Scarcity affects prices. Local companies can sell corresponding inventory to funded city suppliers.',summaryKey:'worldSummary',marketSummaryKey:'worldSummary',actions:[
  action('world-buy-supply','Buy essential goods',select('product','Goods',[['food','Prepared meals'],['supplies','Household supplies']]),num('quantity','Quantity',1,100,1)),
  action('world-sell-stock','Company wholesale procurement',{key:'businessId',label:'Owned company',type:'select',source:'citizen.businesses'},select('product','Goods',[['food','Prepared meals (hospitality)'],['supplies','Household supplies (retail)'],['materials','Maintenance materials (manufacturing or trades)']]),num('quantity','Quantity',1,100,1))
 ]},
 {area:'government',title:'Municipal infrastructure programs',description:'Mayors may allocate available treasury funds to transit, utility and freight infrastructure. Projects complete after 7 days and each completed level affects local costs or supply. The balance is conserved through the city ledger.',summaryKey:'worldSummary',marketSummaryKey:'worldSummary',actions:[action('world-fund-project','Fund an infrastructure project',select('kind','Project',PROJECTS.map(p=>[p.id,p.name]))) ]}
];
