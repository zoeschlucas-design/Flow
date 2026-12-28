// Player-owned factories and business-to-business procurement. All stock and
// funds change in a single city transaction; completed batches become real
// storefront goods available for local and inter-city customers.
import {DAY} from './game.mjs';
import {businessMarket} from './life.mjs';
import {materialQuote,procureMaterials} from './property-world.mjs';
const company=id=>'business:'+id,utility='factory-utilities';
const recipes=Object.freeze([
 {industry:'manufacturing',name:'Manufacture standardized components',input:'raw',output:4,utility:150},
 {industry:'retail',name:'Assemble household supply packs',input:'components',output:4,utility:50},
 {industry:'technology',name:'Assemble technology accessories',input:'components',output:2,utility:220},
 {industry:'trades',name:'Assemble repair kits',input:'components',output:2,utility:200}
]);
const recipe=industry=>recipes.find(r=>r.industry===industry);
const actions=new Set(['production-buy-materials','production-set-wholesale','production-buy-components','production-start','production-discard-inputs']);
const id=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const money=v=>'$'+(v/100).toFixed(2);
const inventory=(e,b)=>e.one('SELECT raw,components,wholesale_price AS wholesalePrice FROM production_inputs WHERE business=?',b)??{raw:0,components:0,wholesalePrice:null};
const batches=c=>c.production??[];
export function initProduction(e){
 e.account(utility);
 e.exec('CREATE TABLE IF NOT EXISTS production_inputs(business TEXT PRIMARY KEY,raw INTEGER NOT NULL DEFAULT 0 CHECK(raw>=0),components INTEGER NOT NULL DEFAULT 0 CHECK(components>=0),wholesale_price INTEGER)');
 e.exec('CREATE TABLE IF NOT EXISTS production_batches(id TEXT PRIMARY KEY,business TEXT NOT NULL,owner TEXT NOT NULL,quantity INTEGER NOT NULL,started INTEGER NOT NULL,due INTEGER NOT NULL,status TEXT NOT NULL)');
 e.exec('CREATE INDEX IF NOT EXISTS production_business ON production_batches(business,status,due)');
 e.exec('CREATE INDEX IF NOT EXISTS production_owner ON production_batches(owner,started DESC)');
}
export const isProductionAction=a=>actions.has(a.action);
export function parseProductionAction(a){
 if(!isProductionAction(a))return null;
 if(!id(a.businessId))throw new TypeError('Choose a valid company.');
 const out={action:a.action,businessId:a.businessId};
 if(['production-buy-materials','production-buy-components','production-start'].includes(a.action)){
  if(!int(a.quantity,1,a.action==='production-start'?20:100))throw new TypeError('Choose a valid quantity.');out.quantity=a.quantity;
 }
 if(a.action==='production-set-wholesale'||a.action==='production-buy-components'){
  if(!int(a.price,1,1000000))throw new TypeError('Choose a valid unit price.');out.price=a.price;
 }
 if(a.action==='production-buy-components'){if(!id(a.supplierId))throw new TypeError('Choose a supplier.');out.supplierId=a.supplierId;}
 return out;
}
export const nextProductionDue=c=>batches(c).length?Math.min(...batches(c).map(b=>b.due)):null;
export function productionClosureBlock(e,businessId){
 const i=inventory(e,businessId);
 if(i.raw||i.components||e.one("SELECT id FROM production_batches WHERE business=? AND status='queued'",businessId))return 'Finish production and use or discard remaining factory inputs before closing this company.';
 return null;
}
export function productionMoveBlock(e,id,c){return batches(c).length?'Complete all manufacturing batches before relocating.':null;}
const record=(c,now,kind,text)=>{c.activity=[{at:now,kind,text},...c.activity].slice(0,12);};
export function settleProduction(e,id,c,now){
 if(!batches(c).some(b=>b.due<=now))return c;
 const n=structuredClone(c),remaining=[];
 for(const batch of batches(n)){
  if(batch.due>now){remaining.push(batch);continue;}
  const row=e.one('SELECT * FROM production_batches WHERE id=? AND owner=?',batch.id,id);
  if(!row||row.status==='completed')continue;
  const b=e.one('SELECT * FROM businesses WHERE id=? AND owner=?',row.business,id);if(!b)throw Error('Production batch has no active owner');
  const listing=businessMarket(e,b);
  if(listing.stock+row.quantity>10000){batch.due=now+DAY;remaining.push(batch);e.exec('UPDATE production_batches SET due=? WHERE id=?',batch.due,batch.id);continue;}
  e.exec('INSERT INTO storefronts VALUES (?,?,?) ON CONFLICT(business) DO UPDATE SET stock=stock+excluded.stock',b.id,row.quantity,listing.price);
  e.exec("UPDATE production_batches SET status='completed' WHERE id=?",batch.id);
  record(n,now,'production','Completed '+row.quantity+' finished units at '+b.name+'.');
 }
 n.production=remaining;return n;
}
export function productionAction(e,id,c,a,now,newId){
 const fail=error=>({status:409,error,citizen:e.public(c,id,now)}),b=e.one('SELECT * FROM businesses WHERE id=? AND owner=?',a.businessId,id);
 if(!b||!recipe(b.industry))return fail('Choose an eligible manufacturing, retail, tech or trades company you own.');
 const n=structuredClone(c),i=inventory(e,b.id),r=recipe(b.industry);let text;
 if(a.action==='production-buy-materials'){
  if(r.input!=='raw')return fail('Only manufacturers can purchase raw materials.');
  if(i.raw+a.quantity>10000)return fail('Raw material capacity reached.');
  const cost=procureMaterials(e,c.cityId,b.id,a.quantity,now);if(cost===null)return fail('Insufficient company funds after payroll protection, or city material stock unavailable.');
  e.exec('INSERT INTO production_inputs(business,raw) VALUES (?,?) ON CONFLICT(business) DO UPDATE SET raw=raw+excluded.raw',b.id,a.quantity);text='Company purchased '+a.quantity+' raw materials for '+money(cost)+'.';
 }else if(a.action==='production-set-wholesale'){
  if(b.industry!=='manufacturing')return fail('Only manufacturers offer wholesale components.');
  e.exec('INSERT INTO production_inputs(business,wholesale_price) VALUES (?,?) ON CONFLICT(business) DO UPDATE SET wholesale_price=excluded.wholesale_price',b.id,a.price);text='Set company wholesale price to '+money(a.price)+' per component.';
 }else if(a.action==='production-buy-components'){
  if(r.input!=='components')return fail('Only eligible assembly companies use components.');
  const supplier=e.one("SELECT * FROM businesses WHERE id=? AND industry='manufacturing'",a.supplierId);
  if(!supplier||supplier.id===b.id)return fail('Choose an active manufacturer.');
  const offer=inventory(e,supplier.id),listing=businessMarket(e,supplier),total=a.price*a.quantity;
  if(offer.wholesalePrice!==a.price||listing.stock<a.quantity)return fail('Supplier stock or wholesale price changed. Refresh the market.');
  if(i.components+a.quantity>10000||!e.canTransfer(company(b.id),company(supplier.id),total)||e.balance(company(b.id))-total<e.payrollBuffer(b.id))return fail('Insufficient company working capital after payroll protection or component capacity.');
  e.transfer(company(b.id),company(supplier.id),total,now,'B2B component purchase');
  e.exec('UPDATE storefronts SET stock=stock-? WHERE business=?',a.quantity,supplier.id);
  e.exec('INSERT INTO production_inputs(business,components) VALUES (?,?) ON CONFLICT(business) DO UPDATE SET components=components+excluded.components',b.id,a.quantity);
  text='Company purchased '+a.quantity+' components from '+supplier.name+' for '+money(total)+'.';
 }else if(a.action==='production-start'){
  if(e.one("SELECT id FROM production_batches WHERE business=? AND status='queued'",b.id))return fail('Wait for your existing batch to complete.');
  const cap=Math.min(20,1+e.employees(b.id)*3);
  if(a.quantity>cap)return fail('Production capacity is '+cap+' input units per batch. Hire more employees to increase capacity.');
  if(i[r.input]<a.quantity)return fail('Insufficient production inputs.');
  const output=r.output*a.quantity,cost=output*r.utility;
  if(businessMarket(e,b).stock+output>10000||!e.canTransfer(company(b.id),utility,cost)||e.balance(company(b.id))-cost<e.payrollBuffer(b.id))return fail('Insufficient space or working capital after payroll protection.');
  e.transfer(company(b.id),utility,cost,now,'manufacturing batch utilities');e.exec('UPDATE production_inputs SET '+r.input+'='+r.input+'-? WHERE business=?',a.quantity,b.id);
  const due=now+(4+a.quantity)*3600000;
  e.exec('INSERT INTO production_batches VALUES (?,?,?,?,?,?,?)',newId,b.id,id,output,now,due,'queued');
  n.production=[...batches(n),{id:newId,businessId:b.id,due}];text='Started a '+output+'-unit production run at '+b.name+'.';
 }else{
  if(e.one("SELECT id FROM production_batches WHERE business=? AND status='queued'",b.id))return fail('Wait for the active batch to complete.');
  e.exec('UPDATE production_inputs SET raw=0,components=0 WHERE business=?',b.id);text='Disposed of unused company production inputs without compensation.';
 }
 n.lastActionAt=now;record(n,now,a.action,text);e.save(id,n,now);return {status:200,citizen:e.public(n,id,now)};
}
export function productionPublic(e,id,c,now){
 const owned=e.rows('SELECT * FROM businesses WHERE owner=? ORDER BY name',id).filter(b=>recipe(b.industry)).map(b=>({...inventory(e,b.id),id:b.id,name:b.name,industry:b.industry,capacity:Math.min(20,1+e.employees(b.id)*3),recipe:recipe(b.industry).name}));
 const pending=e.rows('SELECT p.id,b.name,p.quantity,p.due,p.status FROM production_batches p JOIN businesses b ON b.id=p.business WHERE p.owner=? ORDER BY p.started DESC LIMIT 20',id);
 return {companies:owned,batches:pending,summary:[...owned.map(b=>b.name+' · Raw '+b.raw+' · Components '+b.components+' · Capacity '+b.capacity+' input units'+(b.wholesalePrice?' · Wholesale '+money(b.wholesalePrice):'')),...pending.map(p=>p.name+' · '+p.quantity+' finished units · '+p.status+(p.status==='queued'?' · Due '+new Date(p.due).toISOString():'') )]};
}
export function productionMarket(e,cityId,now){
 const raw=materialQuote(e,cityId,now),wholesale=e.rows("SELECT b.id,b.name,s.stock,p.wholesale_price AS price FROM businesses b JOIN production_inputs p ON p.business=b.id JOIN storefronts s ON s.business=b.id WHERE b.industry='manufacturing' AND p.wholesale_price IS NOT NULL AND s.stock>0 ORDER BY b.name,b.id LIMIT 100").map(x=>({...x,label:x.name+' · '+x.stock+' units · '+money(x.price)+' ea.'}));
 return {raw:{stock:raw.stock,price:raw.price},wholesale,summary:['Raw materials: '+raw.stock+' available · '+money(raw.price)+' per unit',...wholesale.slice(0,10).map(x=>x.label),...(wholesale.length>10?['More suppliers available in the order selector.']:[]),...recipes.map(r=>r.name+' · 1 '+r.input+' → '+r.output+' sellable goods')]};
}
const owned={key:'businessId',label:'Owned production company',type:'select',source:'state.companies'},quantity=(max)=>({key:'quantity',label:'Input units',type:'number',min:1,max,default:1});
const price={key:'price',label:'Unit price ($)',type:'money',min:1,default:12};
export const productionUI=[{area:'business',title:'Manufacturing & wholesale supply chain',description:'Manufacturers buy finite raw materials and convert them into sellable components. Retailers, technology firms and trades buy those components from actual player manufacturers and assemble products. Production takes real time and uses funded company utilities; hiring increases capacity.',summaryKey:'summary',marketSummaryKey:'summary',actions:[
 {action:'production-buy-materials',label:'Procure raw materials',fields:[owned,quantity(100)],confirm:'Buy these materials at the current city supply price using company funds?'},
 {action:'production-set-wholesale',label:'Set manufacturer wholesale price',fields:[owned,price]},
 {action:'production-buy-components',label:'Buy wholesale components',fields:[owned,{key:'supplierId',label:'Supplier',type:'select',source:'market.wholesale',labelKey:'label'},quantity(100),price],confirm:'Pay for these wholesale components from the selected company’s working capital?'},
 {action:'production-start',label:'Start production batch',fields:[owned,quantity(20)],confirm:'Consume these inputs and company utility fees to begin production?'},
 {action:'production-discard-inputs',label:'Discard unused inputs',fields:[owned],confirm:'Discard unused raw materials and components? No refund is provided.'}
]}];
