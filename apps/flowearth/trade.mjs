// Cross-city retail commerce. Each participant commits only to its own
// SQLite transaction; a durable citizen router retries the immutable receipt.
import {CITIES,JOBS,MAX_BALANCE,DAY} from './game.mjs';
import {businessMarket,pendingMove} from './life.mjs';
import {districtPolicy} from './markets-governance.mjs';
const city=id=>CITIES.find(x=>x.id===id);
const wallet=id=>'wallet:'+id,company=id=>'business:'+id,escrow=(id,order)=>'trade-escrow:'+id+':'+order;
const reserve='opening-reserve',treasury='treasury',carrier='intercity-carrier';
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(x);
const id64=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const money=x=>'$'+(x/100).toFixed(2);
export function parseTradeAction(input){
 if(input?.action!=='order-intercity')return null;
 if(!city(input.supplierCity)||!uuid(input.businessId)||!JOBS.some(j=>j.id===input.industry)||!int(input.price,1,1000000)||!int(input.quantity,1,20)||!int(input.total,1,MAX_BALANCE))throw new TypeError('Choose an available supplier, quantity and current quoted total.');
 return {action:'order-intercity',supplierCity:input.supplierCity,businessId:input.businessId.toLowerCase(),industry:input.industry,price:input.price,quantity:input.quantity,total:input.total};
}
export function routeTerms(buyerCity,supplierCity,quantity,rate){
 const a=city(buyerCity),b=city(supplierCity);
 if(!a||!b||a.id===b.id||!int(quantity,1,20)||!int(rate,0,10000))throw new TypeError('Choose two distinct cities and a valid quantity.');
 const foreign=a.country!==b.country,interstate=a.state!==b.state;
 return {foreign,fee:(foreign?1200:interstate?600:250)+quantity*50,tariffBps:foreign?Math.min(1500,500+rate):0,duration:foreign?DAY:interstate?8*3600000:2*3600000};
}
export function quoteTrade(buyerCity,supplierCity,price,quantity,rate,assess=(a,b)=>Math.floor(a*b/10000)){
 if(!int(price,1,1000000))throw new TypeError('Invalid listing price.');
 const terms=routeTerms(buyerCity,supplierCity,quantity,rate),subtotal=price*quantity,tariff=assess(subtotal,terms.tariffBps);
 return {...terms,subtotal,tariff,total:subtotal+tariff+terms.fee};
}
export function initTrade(e){
 e.exec("CREATE TABLE IF NOT EXISTS trade_orders (buyer TEXT NOT NULL, id TEXT NOT NULL, buyer_city TEXT NOT NULL, supplier_city TEXT NOT NULL, business TEXT NOT NULL, industry TEXT NOT NULL, price INTEGER NOT NULL, quantity INTEGER NOT NULL, subtotal INTEGER NOT NULL, fee INTEGER NOT NULL, tariff INTEGER NOT NULL, total INTEGER NOT NULL, duration INTEGER NOT NULL, placed INTEGER NOT NULL, status TEXT NOT NULL, name TEXT, due INTEGER, error TEXT, PRIMARY KEY(buyer,id))");
 e.exec('CREATE UNIQUE INDEX IF NOT EXISTS trade_one_pending ON trade_orders(buyer) WHERE status=\'reserved\'');
 e.exec('CREATE INDEX IF NOT EXISTS trade_orders_buyer ON trade_orders(buyer,placed)');
 e.exec("CREATE TABLE IF NOT EXISTS trade_dispatches (buyer TEXT NOT NULL, id TEXT NOT NULL, buyer_city TEXT NOT NULL, supplier_city TEXT NOT NULL, business TEXT NOT NULL, industry TEXT NOT NULL, price INTEGER NOT NULL, quantity INTEGER NOT NULL, subtotal INTEGER NOT NULL, status TEXT NOT NULL, name TEXT, error TEXT, at INTEGER NOT NULL, PRIMARY KEY(buyer,id))");
 e.exec('CREATE INDEX IF NOT EXISTS trade_dispatches_business ON trade_dispatches(business,at)');
 e.account(carrier);
}
const row=(e,id,order)=>e.one('SELECT * FROM trade_orders WHERE buyer=? AND id=?',id,order);
const dispatch=(e,id,order)=>e.one('SELECT * FROM trade_dispatches WHERE buyer=? AND id=?',id,order);
const same=(r,a)=>r.supplier_city===a.supplierCity&&r.business===a.businessId&&r.industry===a.industry&&r.price===a.price&&r.quantity===a.quantity&&r.total===a.total;
const sameDispatch=(r,a)=>r.buyer_city===a.buyerCity&&r.supplier_city===a.supplierCity&&r.business===a.businessId&&r.industry===a.industry&&r.price===a.price&&r.quantity===a.quantity&&r.subtotal===a.subtotal;
const active=c=>c.tradeShipments??[];
const note=(c,at,text)=>{c.activity=[{at,kind:'intercity-trade',text},...c.activity].slice(0,12);};
export const nextTradeDue=c=>active(c).length?Math.min(...active(c).map(x=>x.due)):null;
export function tradeMoveBlock(e,id,c){
 if(active(c).length||e.one("SELECT id FROM trade_orders WHERE buyer=? AND status='reserved' LIMIT 1",id))return 'Wait for your inter-city orders to finish and arrive before relocating.';
 return null;
}
const orderView=r=>({id:r.id,supplierCity:r.supplier_city,business:r.business,name:r.name??'Supplier',industry:r.industry,price:r.price,quantity:r.quantity,subtotal:r.subtotal,fee:r.fee,tariff:r.tariff,total:r.total,placed:r.placed,status:r.status,due:r.due,error:r.error});
export function tradePublic(e,id,c,now){
 return {orders:e.rows('SELECT * FROM trade_orders WHERE buyer=? ORDER BY placed DESC,id DESC LIMIT 20',id).map(orderView),shipments:active(c).map(x=>({...x,status:x.due<=now?'awaiting delivery':'in transit'})),sales:e.rows("SELECT d.id,d.buyer_city AS buyerCity,d.name,d.industry,d.quantity,d.subtotal,d.at FROM trade_dispatches d JOIN businesses b ON b.id=d.business WHERE b.owner=? AND d.status='accepted' ORDER BY d.at DESC LIMIT 20",id)};
}
export function tradeListings(e){
 return e.rows('SELECT b.id,b.name,b.industry,b.founded,b.positions FROM businesses b JOIN storefronts s ON s.business=b.id WHERE s.stock>0 ORDER BY b.name,b.id LIMIT 100').map(b=>businessMarket(e,b)).map(b=>({id:b.id,name:b.name,industry:b.industry,product:b.product,stock:b.stock,price:b.price}));
}
export function tradePolicy(e,now){return districtPolicy(e,now).tariffBps;}
function prepared(r){return {status:200,phase:'reserved',dispatch:{buyerCity:r.buyer_city,supplierCity:r.supplier_city,businessId:r.business,industry:r.industry,price:r.price,quantity:r.quantity,subtotal:r.subtotal}};}
export function prepareTrade(e,id,order,a,now){
 if(!uuid(order)||!id64(id))return {status:400,error:'Invalid order identity.'};
 const existing=row(e,id,order);
 if(existing){
  if(!same(existing,a))return {status:409,error:'Order identifier already used for different terms.'};
  if(existing.status==='reserved')return prepared(existing);
  return existing.status==='cancelled'?{status:409,phase:'cancelled',error:existing.error??'Order cancelled.'}:{status:200,phase:'completed'};
 }
 let c=e.load(id);if(!c||pendingMove(e,id))return {status:409,error:'Citizen unavailable or relocating.'};
 if(c.cityId===a.supplierCity)return {status:409,error:'Use the local marketplace for local purchases.'};
 c=e.settle(id,c,now);
 if(now-c.lastActionAt<1000)return {status:429,error:'Wait a moment before placing an order.'};
 if(e.one("SELECT id FROM trade_orders WHERE buyer=? AND status='reserved'",id))return {status:409,error:'Another order is processing.'};
 if(active(c).length>=12)return {status:409,error:'Wait for current shipments to arrive (maximum 12 in transit).'};
 const reserved=active(c).filter(x=>x.industry===a.industry).reduce((s,x)=>s+x.quantity,0);
 if((c.life?.inventory?.[a.industry]??0)+reserved+a.quantity>10000)return {status:409,error:'Not enough inventory capacity.'};
 const q=quoteTrade(c.cityId,a.supplierCity,a.price,a.quantity,tradePolicy(e,now),(x,b)=>e.assess(x,b));
 if(q.total!==a.total)return {status:409,error:'Shipping or tariff quote changed. Refresh the supplier catalog.'};
 if(c.cash<q.total||!e.canTransfer(wallet(id),escrow(id,order),q.total))return {status:409,error:'Insufficient available cash for order, delivery and tariffs.'};
 e.transfer(wallet(id),escrow(id,order),q.total,now,'inter-city order escrow '+order);
 e.exec('INSERT INTO trade_orders (buyer,id,buyer_city,supplier_city,business,industry,price,quantity,subtotal,fee,tariff,total,duration,placed,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,order,c.cityId,a.supplierCity,a.businessId,a.industry,a.price,a.quantity,q.subtotal,q.fee,q.tariff,q.total,q.duration,now,'reserved');
 const n=structuredClone(c);n.cash-=q.total;n.lastActionAt=now;note(n,now,'Reserved '+money(q.total)+' for an inter-city order.');e.save(id,n,now);
 return prepared(row(e,id,order));
}
export function fulfillTrade(e,id,order,a,now){
 if(!uuid(order)||!id64(id)||!city(a.buyerCity)||!city(a.supplierCity)||a.buyerCity===a.supplierCity||!uuid(a.businessId)||!JOBS.some(j=>j.id===a.industry)||!int(a.price,1,1000000)||!int(a.quantity,1,20)||a.subtotal!==a.price*a.quantity)return {status:400,error:'Invalid dispatch terms.'};
 const old=dispatch(e,id,order);
 if(old){
  if(!sameDispatch(old,a))return {status:409,error:'Dispatch identity conflict.'};
  return old.status==='accepted'?{status:200,phase:'accepted',name:old.name,subtotal:old.subtotal}:{status:409,phase:'rejected',error:old.error};
 }
 const b=e.one('SELECT b.id,b.owner,b.name,b.industry,s.stock,s.price FROM businesses b JOIN storefronts s ON s.business=b.id WHERE b.id=?',a.businessId);
 let reason=null;
 if(!b||b.industry!==a.industry||b.owner===id)reason='Supplier is unavailable.';
 else if(b.price!==a.price)reason='Supplier changed its price.';
 else if(b.stock<a.quantity)reason='Supplier no longer has enough stock.';
 else if(!e.canTransfer(reserve,company(b.id),a.subtotal))reason='Supplier city cannot settle the order.';
 const status=reason?'rejected':'accepted';
 if(!reason){
  e.transfer(reserve,company(b.id),a.subtotal,now,'inter-city sale '+order);
  e.exec('UPDATE storefronts SET stock=stock-? WHERE business=?',a.quantity,b.id);
 }
 e.exec('INSERT INTO trade_dispatches VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',id,order,a.buyerCity,a.supplierCity,a.businessId,a.industry,a.price,a.quantity,a.subtotal,status,b?.name??null,reason,now);
 return reason?{status:409,phase:'rejected',error:reason}:{status:200,phase:'accepted',name:b.name,subtotal:a.subtotal};
}
export function finishTrade(e,id,order,receipt,now){
 const r=row(e,id,order);
 if(!r||r.status==='cancelled')return {status:409,error:'Order cannot be completed.'};
 if(r.status!=='reserved')return {status:200,phase:'completed'};
 if(receipt.phase!=='accepted'||receipt.subtotal!==r.subtotal||typeof receipt.name!=='string'||!receipt.name.length||receipt.name.length>40)return {status:409,error:'Invalid dispatch receipt.'};
 let c=e.load(id);if(!c||pendingMove(e,id))return {status:409,error:'Buyer unavailable.'};
 c=e.settle(id,c,now);
 if(e.balance(escrow(id,order))!==r.total)throw Error('Order escrow is unbalanced');
 e.transfer(escrow(id,order),reserve,r.subtotal,now,'inter-city settlement '+order);
 e.transfer(escrow(id,order),carrier,r.fee,now,'inter-city freight '+order);
 e.transfer(escrow(id,order),treasury,r.tariff,now,'inter-city import duty '+order);
 const n=structuredClone(c),due=now+r.duration;
 n.tradeShipments=[...active(n),{id:order,supplierCity:r.supplier_city,industry:r.industry,quantity:r.quantity,due,name:receipt.name}];
 e.exec("UPDATE trade_orders SET status='in-transit',name=?,due=? WHERE buyer=? AND id=?",receipt.name,due,id,order);
 note(n,now,'Order dispatched from '+city(r.supplier_city).name+'; arrives after '+(r.duration/3600000)+' hours.');e.save(id,n,now);
 return {status:200,phase:'completed'};
}
export function cancelTrade(e,id,order,reason,now){
 const r=row(e,id,order);
 if(!r)return {status:409,error:'Order not found.'};
 if(r.status==='cancelled')return {status:200,phase:'cancelled'};
 if(r.status!=='reserved')return {status:409,error:'A dispatched order cannot be cancelled.'};
 const c=e.load(id);if(!c||pendingMove(e,id))return {status:409,error:'Buyer unavailable.'};
 if(e.balance(escrow(id,order))!==r.total||c.cash+r.total>MAX_BALANCE)throw Error('Refund escrow is unbalanced');
 const n=structuredClone(c);e.transfer(escrow(id,order),wallet(id),r.total,now,'inter-city order refund '+order);n.cash+=r.total;
 const error=String(reason??'Supplier rejected the order.').slice(0,150);
 e.exec("UPDATE trade_orders SET status='cancelled',error=? WHERE buyer=? AND id=?",error,id,order);
 note(n,now,'Order cancelled and '+money(r.total)+' refunded. '+error);e.save(id,n,now);
 return {status:200,phase:'cancelled'};
}
export function settleTrade(e,id,c,now){
 if(!active(c).some(x=>x.due<=now))return c;
 const n=structuredClone(c);n.tradeShipments=[];n.life??={home:null,arrears:0,bonds:[],inventory:{}};n.life.inventory??={};
 for(const x of active(c)){
  if(x.due>now){n.tradeShipments.push(x);continue;}
  if((n.life.inventory[x.industry]??0)+x.quantity>10000){
   const due=now+DAY;n.tradeShipments.push({...x,due});
   e.exec('UPDATE trade_orders SET due=? WHERE buyer=? AND id=?',due,id,x.id);
   note(n,now,'Shipment held at depot; make space in your inventory.');continue;
  }
  n.life.inventory[x.industry]=(n.life.inventory[x.industry]??0)+x.quantity;
  e.exec("UPDATE trade_orders SET status='delivered' WHERE buyer=? AND id=? AND status='in-transit'",id,x.id);
  note(n,now,'Received '+x.quantity+' goods from '+x.name+' in '+city(x.supplierCity).name+'.');
 }
 return n;
}
