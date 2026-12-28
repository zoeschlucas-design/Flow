import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {CityEconomy} from './economy.mjs';
import {createCitizen,DAY,MAX_BALANCE} from './game.mjs';
import {parseTradeAction,quoteTrade,prepareTrade,fulfillTrade,finishTrade,cancelTrade,tradeListings,tradeMoveBlock} from './trade.mjs';
const modules=Object.fromEntries(['work','rest','bank','raise','promotion','learning','pay','stat','benefits','assessment'].map(name=>[name,new WebAssembly.Module(readFileSync(new URL('./build/'+name+'.wasm',import.meta.url)))]));
const start=1700000000000,a='a'.repeat(64),b='b'.repeat(64);
function store(cityId,id){
 const db=new DatabaseSync(':memory:'),e=new CityEconomy({exec:(q,...p)=>db.prepare(q).all(...p)},modules);
 const txn=fn=>{db.exec('BEGIN');try{const result=fn();db.exec('COMMIT');return result;}catch(err){db.exec('ROLLBACK');throw err;}};
 txn(()=>{e.init(start);e.import(id,createCitizen(id===a?'Buyer Citizen':'Seller Citizen',cityId,start),start);e.settle(id,e.load(id),start);});return {e,txn};
}
function setup(supplierCity='millhaven'){
 const source=store('brookfield',a),dest=store(supplierCity,b),{e,txn}=dest,businessId=crypto.randomUUID();
 const act=(action,fields,at)=>txn(()=>e.action(b,e.settle(b,e.load(b),at),{action,...fields},at,businessId));
 assert.equal(act('found-business',{name:'Remote Supply',industry:'retail',amount:10000},start+1000).status,200);
 assert.equal(act('stock-business',{businessId,quantity:6},start+2000).status,200);
 assert.equal(act('price-business',{businessId,price:900},start+3000).status,200);
 const command=(qty=2,price=900,rate=0)=>parseTradeAction({action:'order-intercity',supplierCity,businessId,industry:'retail',price,quantity:qty,total:quoteTrade('brookfield',supplierCity,price,qty,rate).total});
 return {source,dest,businessId,act,command};
}
const conserved=e=>assert.equal(e.one('SELECT SUM(balance) as n FROM accounts').n,MAX_BALANCE);
const settleAt=(s,id,t)=>s.txn(()=>s.e.settle(id,s.e.load(id),t));
function complete(x,order,cmd,now){
 const {source:s,dest:d}=x,reserved=s.txn(()=>prepareTrade(s.e,a,order,cmd,now));assert.equal(reserved.phase,'reserved');
 const receipt=d.txn(()=>fulfillTrade(d.e,a,order,reserved.dispatch,now+1000));assert.equal(receipt.phase,'accepted');
 assert.equal(s.txn(()=>finishTrade(s.e,a,order,receipt,now+2000)).status,200);return receipt;
}
test('domestic cross-city commerce conserves both city ledgers; retries cannot pay twice or duplicate delivery',()=>{
 const x=setup(),s=x.source,d=x.dest,order=crypto.randomUUID(),cmd=x.command(),now=start+4000,price=cmd.price*cmd.quantity;
 const stock=tradeListings(d.e)[0].stock,sellerBefore=d.e.balance('business:'+x.businessId),buyerBefore=s.e.load(a).cash;
 const reservation=s.txn(()=>prepareTrade(s.e,a,order,cmd,now));assert.equal(reservation.phase,'reserved');
 assert.equal(s.e.load(a).cash,buyerBefore-cmd.total);assert.equal(s.e.balance('trade-escrow:'+a+':'+order),cmd.total);
 assert.deepEqual(s.txn(()=>prepareTrade(s.e,a,order,cmd,now+1000)),reservation);
 assert.match(tradeMoveBlock(s.e,a,s.e.load(a)),/Wait/);
 const sent=d.txn(()=>fulfillTrade(d.e,a,order,reservation.dispatch,now+1000));assert.equal(sent.phase,'accepted');
 assert.deepEqual(d.txn(()=>fulfillTrade(d.e,a,order,reservation.dispatch,now+2000)),sent);
 assert.equal(d.e.balance('business:'+x.businessId),sellerBefore+price);assert.equal(tradeListings(d.e)[0].stock,stock-cmd.quantity);
 assert.equal(s.txn(()=>finishTrade(s.e,a,order,sent,now+2000)).phase,'completed');
 assert.equal(s.txn(()=>finishTrade(s.e,a,order,sent,now+3000)).phase,'completed');
 assert.equal(s.e.balance('trade-escrow:'+a+':'+order),0);assert.equal(s.e.balance('intercity-carrier'),cmd.total-price);
 let c=s.e.load(a),arrival=c.tradeShipments[0].due;assert.equal(c.tradeShipments.length,1);assert.equal(arrival,now+2000+2*3600000);
 assert.equal(c.life.inventory.retail??0,0);assert.match(tradeMoveBlock(s.e,a,c),/Wait/);
 assert.equal(s.e.nextDue(),arrival);
 settleAt(s,a,arrival-1);assert.equal(s.e.load(a).life.inventory.retail??0,0);
 settleAt(s,a,arrival);settleAt(s,a,arrival+1000);
 c=s.e.load(a);assert.equal(c.life.inventory.retail,2);assert.equal(c.tradeShipments.length,0);assert.equal(tradeMoveBlock(s.e,a,c),null);
 assert.equal(s.e.public(c,a,arrival).trade.orders[0].status,'delivered');assert.equal(d.e.public(d.e.load(b),b,arrival).trade.sales[0].subtotal,price);
 assert.equal(s.txn(()=>prepareTrade(s.e,a,order,cmd,arrival+1000)).phase,'completed');conserved(s.e);conserved(d.e);
});
test('foreign order uses enacted local tariff plus base duty and longer shipping',()=>{
 const x=setup('fairview'),s=x.source,d=x.dest,now=start+5000;
 // Equivalent effective policy record from the existing district referendum.
 s.txn(()=>s.e.exec('INSERT INTO mg_policy_history(scope,value,effective) VALUES (?,?,?)','country',500,start+1000));
 const cmd=x.command(3,900,500),q=quoteTrade('brookfield','fairview',900,3,500),order=crypto.randomUUID();
 assert.equal(q.tariff,270);assert.equal(q.fee,1350);assert.equal(q.duration,DAY);
 complete(x,order,cmd,now);
 assert.equal(s.e.balance('treasury'),q.tariff);assert.equal(s.e.balance('intercity-carrier'),q.fee);assert.equal(s.e.load(a).tradeShipments[0].due,now+2000+DAY);
 conserved(s.e);conserved(d.e);
});
test('stale supplier price causes durable rejection and full idempotent escrow refund',()=>{
 const x=setup(),s=x.source,d=x.dest,cmd=x.command(),order=crypto.randomUUID(),now=start+4000,before=s.e.load(a).cash;
 const r=s.txn(()=>prepareTrade(s.e,a,order,cmd,now));
 assert.equal(x.act('price-business',{businessId:x.businessId,price:950},now+1000).status,200);
 const rejected=d.txn(()=>fulfillTrade(d.e,a,order,r.dispatch,now+2000));assert.equal(rejected.phase,'rejected');
 assert.equal(x.act('price-business',{businessId:x.businessId,price:900},now+3000).status,200);
 assert.deepEqual(d.txn(()=>fulfillTrade(d.e,a,order,r.dispatch,now+4000)),rejected);
 s.txn(()=>cancelTrade(s.e,a,order,rejected.error,now+5000));s.txn(()=>cancelTrade(s.e,a,order,rejected.error,now+6000));
 assert.equal(s.e.load(a).cash,before);assert.equal(s.e.balance('trade-escrow:'+a+':'+order),0);assert.equal(tradeListings(d.e)[0].stock,6);
 assert.equal(s.txn(()=>prepareTrade(s.e,a,order,cmd,now+7000)).phase,'cancelled');assert.equal(tradeMoveBlock(s.e,a,s.e.load(a)),null);
 conserved(s.e);conserved(d.e);
});
test('malformed commands, insufficient cash, changed quote, duplicate active order, altered receipt rejected',()=>{
 const x=setup(),s=x.source,d=x.dest,now=start+4000,cmd=x.command(),order=crypto.randomUUID();
 assert.throws(()=>parseTradeAction({...cmd,quantity:21}),TypeError);
 assert.throws(()=>parseTradeAction({...cmd,price:1.5}),TypeError);
 assert.equal(s.txn(()=>prepareTrade(s.e,a,order,{...cmd,total:cmd.total+1},now)).status,409);
 assert.equal(s.txn(()=>prepareTrade(s.e,a,order,x.command(20,1000000),now)).status,409);
 const reserve=s.txn(()=>prepareTrade(s.e,a,order,cmd,now));assert.equal(reserve.phase,'reserved');
 assert.equal(s.txn(()=>prepareTrade(s.e,a,crypto.randomUUID(),cmd,now+1000)).status,409);
 assert.equal(s.txn(()=>prepareTrade(s.e,a,order,{...cmd,price:901},now+2000)).status,409);
 const sent=d.txn(()=>fulfillTrade(d.e,a,order,reserve.dispatch,now+1000));
 assert.equal(d.txn(()=>fulfillTrade(d.e,a,order,{...reserve.dispatch,quantity:3,subtotal:2700},now+2000)).status,409);
 assert.equal(s.txn(()=>finishTrade(s.e,a,order,{...sent,subtotal:1},now+3000)).status,409);
 assert.equal(s.txn(()=>finishTrade(s.e,a,order,sent,now+4000)).status,200);conserved(s.e);conserved(d.e);
});
test('shipment waits at depot if inventory fills while in transit; no lost or duplicated products',()=>{
 const x=setup(),s=x.source,order=crypto.randomUUID();complete(x,order,x.command(),start+4000);
 let c=s.e.load(a);c.life.inventory.retail=10000;s.txn(()=>s.e.save(a,c,start+9000));
 const due=c.tradeShipments[0].due;settleAt(s,a,due);
 c=s.e.load(a);assert.equal(c.life.inventory.retail,10000);assert.equal(c.tradeShipments[0].due,due+DAY);
 c.life.inventory.retail=9998;s.txn(()=>s.e.save(a,c,due+1000));settleAt(s,a,due+DAY);
 assert.equal(s.e.load(a).life.inventory.retail,10000);assert.equal(s.e.load(a).tradeShipments.length,0);conserved(s.e);conserved(x.dest.e);
});
