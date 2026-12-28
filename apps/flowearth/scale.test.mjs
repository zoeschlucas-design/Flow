// Synthetic workload; not a throughput claim for Cloudflare or proof of
// Internet concurrency. Uses the same SQLite schemas and Flow WASM rules.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {CityEconomy} from './economy.mjs';
import {CommunicationStore,communicationDigest,parseCommunication} from './communications.mjs';
import {createCitizen,DAY,CITIES,MAX_BALANCE} from './game.mjs';
const mods=Object.fromEntries(['work','rest','bank','raise','promotion','learning','pay','stat','benefits','assessment'].map(n=>[n,new WebAssembly.Module(readFileSync(new URL('./build/'+n+'.wasm',import.meta.url)))]));
const at=1700000000000,identity=i=>i.toString(16).padStart(64,'0');
function dbFor(Class){const db=new DatabaseSync(':memory:'),e=new Class({exec:(q,...a)=>db.prepare(q).all(...a)},mods);e.init(at);return {db,e};}
test('seven independent city ledgers: 1,400 residents, 350 jobs, bounded alarm processing and balance conservation',()=>{
 const begin=performance.now();let processed=0;
 for(const [shard,city] of CITIES.entries()){
  const {db,e}=dbFor(CityEconomy);db.exec('BEGIN');
  for(let i=0;i<200;i++){
   const id=identity(1+shard*200+i);let c=e.import(id,createCitizen('Resident '+(i+1),city.id,at),at);
   if(i<50){const r=e.action(id,e.settle(id,c,at+1000),{action:'choose-job',jobId:'retail',payMethod:'check'},at+1000,crypto.randomUUID());assert.equal(r.status,200,r.error);}
  }
  db.exec('COMMIT');
  const horizon=at+15*DAY;let batches=0;
  while(e.nextDue()!==null&&e.nextDue()<=horizon){
   const due=e.due(horizon,20);assert.ok(due.length&&due.length<=20);db.exec('BEGIN');
   for(const {id} of due){e.settle(id,e.load(id),horizon);processed++;}db.exec('COMMIT');
   assert.ok(++batches<200,'alarms must make bounded forward progress');
  }
  assert.equal(e.one('SELECT COUNT(*) AS n FROM citizens').n,200);assert.equal(e.count('retail'),50);assert.equal(e.one('SELECT SUM(balance) AS n FROM accounts').n,MAX_BALANCE);
  const id=identity(1+shard*200),c=e.load(id);assert.ok(c.checks.balance>0);assert.equal(e.balance('wallet:'+id),c.cash+c.bank+c.payCard+c.checks.balance);
  db.close();
 }
 console.log('Synthetic workload: 1400 residents, 350 paid employment records, '+processed+' alarm settlements in '+Math.round(performance.now()-begin)+' ms.');
});
test('5,000 connected subscribers with bounded feed, private message and calls projection',async()=>{
 const {db,e}=dbFor(CommunicationStore),begin=performance.now(),now=at+1000;
 const actor=i=>({id:identity(i),number:'FE-'+i.toString(16).toUpperCase().padStart(18,'0').match(/.{6}/g).join('-'),cycle:at,paidUntil:at+30*DAY,plan:'starter'});
 db.exec('BEGIN');
 for(let i=1;i<=5000;i++){assert.equal(e.command(actor(i),{action:'sync'},null,null,now,crypto.randomUUID()).status,200);}
 // Simulate an already populated network; the production projection uses
 // the same real indexes and queries, not a mock.
 for(let i=1;i<=250;i++){e.exec('INSERT INTO profiles VALUES (?,?,?,?)',identity(i),'player_'+i,'',now);e.exec('INSERT INTO posts VALUES (?,?,?,?,?,0)',crypto.randomUUID(),identity(i),'Synthetic public post','public',now+i);}
 db.exec('COMMIT');
 const call=parseCommunication({action:'call-start',number:actor(2).number});
 const r=e.command(actor(1),call,crypto.randomUUID(),await communicationDigest(call),now+1000,crypto.randomUUID());assert.equal(r.status,200);assert.equal(r.communications.feed.length,50);assert.equal(r.communications.calls.length,1);
 const privateMessage=parseCommunication({action:'send-message',number:actor(2).number,text:'Private synthetic test'});
 assert.equal(e.command(actor(1),privateMessage,crypto.randomUUID(),await communicationDigest(privateMessage),now+8000,crypto.randomUUID()).status,200);
 for(const i of [2,3,100,250,1000,2500,5000]){
  const r=e.command(actor(i),{action:'state'},null,null,now+9000,crypto.randomUUID());assert.equal(r.status,200);assert.ok(r.communications.feed.length<=50);assert.equal(r.communications.messages.length,i===2?1:0);assert.equal(r.communications.calls.length,i===2?1:0);
 }
 assert.equal(e.one('SELECT COUNT(*) AS n FROM subscribers').n,5000);db.close();
 console.log('Synthetic workload: 5000 subscribers, 250 posts, protected views in '+Math.round(performance.now()-begin)+' ms.');
});
