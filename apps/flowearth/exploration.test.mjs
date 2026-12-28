import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {CityEconomy} from './economy.mjs';
import {createCitizen,DAY} from './game.mjs';
import {walkable,BUILDINGS,DEFAULT_AVATAR,explorationMarket,parseExplorationAction,OUTFITS} from './exploration.mjs';
import {streetPortal} from './street-portal.mjs';
const modules=Object.fromEntries(['work','rest','bank','raise','promotion','learning','pay','stat','benefits','assessment'].map(name=>[name,new WebAssembly.Module(readFileSync(new URL('./build/'+name+'.wasm',import.meta.url)))]));
const start=1700000000000,alice='a'.repeat(64),bob='b'.repeat(64);
function setup(){
 const db=new DatabaseSync(':memory:'),e=new CityEconomy({exec:(q,...a)=>db.prepare(q).all(...a)},modules);
 e.init(start);e.import(alice,createCitizen('Style Tester','brookfield',start),start);e.import(bob,createCitizen('Other Citizen','brookfield',start),start);
 const cmd=(a,t,request=crypto.randomUUID())=>e.execute(alice,e.settle(alice,e.load(alice),t),parseExplorationAction(a)??a,t,crypto.randomUUID(),request);
 return {e,cmd};
}
test('new citizens have private default character state, legacy citizens work without migration',()=>{
 const {e}=setup(),a=e.public(e.load(alice),alice,start);
 assert.deepEqual(a.extensions.exploration.avatar,DEFAULT_AVATAR);
 assert.deepEqual(a.extensions.exploration.wardrobe,['everyday']);
 assert.deepEqual(a.extensions.exploration.checkpoint,{city:'brookfield',district:'home',x:3,y:3});
 assert.equal(a.exploration,undefined);assert.equal(e.load(alice).exploration,undefined);
 assert.equal(e.market('brookfield',start).extensions.exploration.outfits.length,6);
});
test('wardrobe purchase transfers exact cash with duplicate protection and cannot equip unowned outfits',()=>{
 const {e,cmd}=setup(),r=crypto.randomUUID(),cost=OUTFITS.find(o=>o.id==='denim').price;
 assert.equal(cmd({action:'avatar-equip',outfit:'denim'},start+1000).status,409);
 let result=cmd({action:'avatar-buy',outfit:'denim'},start+2000,r);
 assert.equal(result.status,200,result.error);assert.equal(result.citizen.cash,25000-cost);
 assert.equal(e.balance('wardrobe-retailer'),cost);
 assert.equal(result.citizen.extensions.exploration.avatar.outfit,'denim');
 assert.deepEqual(result.citizen.extensions.exploration.wardrobe,['everyday','denim']);
 result=cmd({action:'avatar-buy',outfit:'denim'},start+3000,r);
 assert.equal(result.replayed,true);assert.equal(result.citizen.cash,25000-cost);
 assert.equal(cmd({action:'avatar-buy',outfit:'denim'},start+4000).status,409);
 assert.equal(cmd({action:'avatar-equip',outfit:'everyday'},start+5000).status,200);
 assert.equal(e.balance('wallet:'+alice),25000-cost);
 assert.equal(e.one('SELECT SUM(balance) AS n FROM accounts').n,100000000000);
 assert.deepEqual(e.public(e.load(bob),bob,start+5000).extensions.exploration.wardrobe,['everyday']);
});
test('outfit purchase rejects insufficient funds without changing ownership or ledger',()=>{
 const {e,cmd}=setup(),c=e.load(alice);
 e.transfer('wallet:'+alice,'service-provider',c.cash-100,start+1000,'test service');c.cash=100;e.save(alice,c,start+1000);
 assert.equal(cmd({action:'avatar-buy',outfit:'formal'},start+2000).status,409);
 assert.deepEqual(e.public(e.load(alice),alice,start+2000).extensions.exploration.wardrobe,['everyday']);
 assert.equal(e.balance('wardrobe-retailer'),0);
});
test('validate appearance and checkpoint; district transition invalidates stale visual coordinates',()=>{
 const {e,cmd}=setup();
 assert.throws(()=>parseExplorationAction({action:'avatar-style',skin:'unknown',hair:'short',hairColor:'brown'}),TypeError);
 assert.throws(()=>parseExplorationAction({action:'street-save',district:'home',x:0,y:0}),TypeError);
 assert.throws(()=>parseExplorationAction({action:'street-save',district:'home',x:3.2,y:3}),TypeError);
 assert.equal(cmd({action:'street-save',district:'work',x:3,y:3},start+1000).status,409);
 let r=cmd({action:'avatar-style',skin:'bronze',hair:'long',hairColor:'silver'},start+2000);
 assert.equal(r.citizen.extensions.exploration.avatar.hair,'long');
 r=cmd({action:'street-save',district:'home',x:3,y:2},start+3000);
 assert.equal(r.citizen.extensions.exploration.checkpoint.y,2);
 const before=e.load(alice).cash;
 r=cmd({action:'local-trip',destination:'market',mode:'walk'},start+4000);
 assert.equal(r.status,200,r.error);assert.equal(r.citizen.cash,before);assert.equal(r.citizen.extensions.exploration.checkpoint.district,'market');
 assert.equal(r.citizen.extensions.exploration.checkpoint.y,3);
 assert.equal(r.citizen.extensions.exploration.avatar.hair,'long');
 const migrated={...e.load(alice),cityId:'millhaven'};
 assert.equal(e.public(migrated,alice,start+4000).extensions.exploration.checkpoint.city,'millhaven');
 assert.equal(e.public(e.load(bob),bob,start+4000).extensions.exploration.avatar.hair,'short');
});
test('client pathfinding agrees with server walkability across the entire 8×8 grid',()=>{
 const ctx=vm.createContext({streetFootprints:BUILDINGS,streetDefaultAvatar:DEFAULT_AVATAR,streetDefaultCatalog:explorationMarket()});
 vm.runInContext(streetPortal,ctx);
 const clientPath=vm.runInContext('streetFindPath',ctx),clientWalk=vm.runInContext('streetWalkable',ctx);
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){
  assert.equal(clientWalk(x,y),walkable(x,y));
  const route=clientPath({x:3,y:3},{x,y});if(!walkable(x,y)){assert.equal(route,null);continue;}
  assert.ok(Array.isArray(route));let prev={x:3,y:3};
  for(const p of route){assert.ok(walkable(p.x,p.y));assert.equal(Math.abs(prev.x-p.x)+Math.abs(prev.y-p.y),1);prev=p;}
  assert.equal(prev.x,x);assert.equal(prev.y,y);
 }
});
