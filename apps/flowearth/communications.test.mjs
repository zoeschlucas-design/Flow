import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {CommunicationStore,parseCommunication,communicationDigest} from './communications.mjs';
import {CityEconomy} from './economy.mjs';
import {createCitizen,DAY,MAX_BALANCE} from './game.mjs';
import {prepareMove,acceptMove,finishMove} from './life.mjs';
import {phoneNumber,MONTH,PLANS} from './mobile.mjs';
const modules=Object.fromEntries(['work','rest','bank','raise','promotion','learning','pay','stat','benefits','assessment'].map(n=>[n,new WebAssembly.Module(readFileSync(new URL('./build/'+n+'.wasm',import.meta.url)))]));
const start=1700000000000,a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64);
const ids=[a,b,c],nums=['FE-111111-111111-111111','FE-222222-222222-222222','FE-333333-333333-333333'];
const actor=(id,time=start,plan='starter')=>({id,number:nums[ids.indexOf(id)],cycle:time,paidUntil:time+MONTH,plan});
const dbStore=Class=>{
 const db=new DatabaseSync(':memory:'),e=new Class({exec:(q,...p)=>db.prepare(q).all(...p)},modules);
 const txn=f=>{db.exec('BEGIN');try{const out=f();db.exec('COMMIT');return out;}catch(err){db.exec('ROLLBACK');throw err;}};
 txn(()=>e.init(start));return {e,txn};
};
const city=(id,location='brookfield')=>{
 const s=dbStore(CityEconomy);if(id)s.txn(()=>{s.e.import(id,createCitizen('Mobile Tester',location,start),start);s.e.settle(id,s.e.load(id),start);});return s;
};
const action=(s,id,a,t)=>s.txn(()=>s.e.action(id,s.e.settle(id,s.e.load(id),t),a,t,crypto.randomUUID()));
const settle=(s,id,t)=>s.txn(()=>s.e.settle(id,s.e.load(id),t));
const conservation=s=>assert.equal(s.e.one('SELECT SUM(balance) AS n FROM accounts').n,MAX_BALANCE);
test('phone asset, upgrade credit, prepaid service, renewal, expiry and ledger conservation',()=>{
 const s=city(a);
 assert.equal(action(s,a,{action:'mobile-start-plan',plan:'starter'},start+1000).status,409);
 let r=action(s,a,{action:'mobile-buy-phone',model:'basic'},start+2000);assert.equal(r.status,200);assert.equal(r.citizen.cash,18100);
 const n=r.citizen.extensions.mobile.number;assert.ok(phoneNumber(n));assert.equal(s.e.balance('mobile-device-retailer'),6900);
 r=action(s,a,{action:'mobile-start-plan',plan:'starter'},start+3000);assert.equal(r.citizen.cash,16900);assert.equal(r.citizen.extensions.mobile.active,true);assert.equal(s.e.balance('mobile-service-carrier'),1200);
 const due=r.citizen.extensions.mobile.plan.paidThrough;
 assert.equal(s.e.nextDue(),due);
 assert.equal(action(s,a,{action:'mobile-start-plan',plan:'everyday'},start+4000).status,409);
 settle(s,a,due-1);assert.equal(s.e.load(a).cash,16900);
 settle(s,a,due);settle(s,a,due);assert.equal(s.e.load(a).cash,15700);assert.equal(s.e.balance('mobile-service-carrier'),2400);
 const second=s.e.load(a).mobile.plan.paidThrough;
 assert.equal(action(s,a,{action:'mobile-auto-renew',enabled:false},due+2000).status,200);
 settle(s,a,second);assert.equal(s.e.load(a).mobile.plan.status,'expired');assert.equal(s.e.load(a).cash,15700);
 // Basic => Standard costs $179 less $17.25 trade-in credit. Not affordable.
 assert.equal(action(s,a,{action:'mobile-buy-phone',model:'standard'},second+1000).status,409);
 assert.equal(s.e.load(a).mobile.number,n);conservation(s);
});
test('billing suspension has no debt, restart and trade-in preserve number, relocation preserves mobile service',()=>{
 const s=city(a),d=city(null);
 let r=action(s,a,{action:'mobile-buy-phone',model:'basic'},start+1000);
 const n=r.citizen.extensions.mobile.number;
 r=action(s,a,{action:'mobile-buy-phone',model:'standard'},start+2000);assert.equal(r.status,200);assert.equal(r.citizen.cash,1925);assert.equal(r.citizen.extensions.mobile.number,n);
 r=action(s,a,{action:'mobile-start-plan',plan:'starter'},start+3000);assert.equal(r.citizen.cash,725);
 const due=r.citizen.extensions.mobile.plan.paidThrough;
 settle(s,a,due);assert.equal(s.e.load(a).mobile.plan.status,'suspended');assert.equal(s.e.load(a).cash,725);assert.equal(s.e.balance('mobile-service-carrier'),1200);
 // Fund relocation from a finite reserve in this test, then actually apply.
 s.txn(()=>{const old=s.e.load(a);s.e.transfer('opening-reserve','wallet:'+a,15000,due,'test relocation funding');old.cash+=15000;s.e.save(a,old,due);});
 const permit=action(s,a,{action:'apply-residency',destination:'cedar-lake'},due+1000);assert.equal(permit.status,200,permit.error);
 const at=permit.citizen.life.permit.readyAt+1000,balance=s.e.load(a).cash;
 const move=crypto.randomUUID(),pre=s.txn(()=>prepareMove(s.e,a,move,'cedar-lake',at));assert.equal(pre.status,200,pre.error);
 assert.equal(d.txn(()=>acceptMove(d.e,a,move,pre.snapshot,pre.handle,at)).status,200);
 assert.equal(s.txn(()=>finishMove(s.e,a,move,at+1)).status,200);
 assert.equal(d.e.load(a).mobile.number,n);assert.equal(d.e.load(a).mobile.plan.status,'suspended');assert.equal(d.e.load(a).cash,balance);conservation(s);conservation(d);
});
function network(){const s=dbStore(CommunicationStore);let now=start+1000;
 const register=(id,act=actor(id))=>s.txn(()=>s.e.command(act,{action:'state'},null,null,now,crypto.randomUUID()));
 const cmd=async(id,input,{act=actor(id),request=crypto.randomUUID(),step=1000}={})=>{
  now+=step;const parsed=parseCommunication(input),digest=await communicationDigest(parsed);
  return s.txn(()=>s.e.command(act,parsed,request,digest,now,crypto.randomUUID()));
 };
 return {...s,register,cmd,setTime:t=>{now=t;}};
}
test('private messages, cross-citizen isolation, exactly-once delivery and read receipt',async()=>{
 const n=network();for(const id of ids)assert.equal(n.register(id).status,200);
 const request=crypto.randomUUID(),input={action:'send-message',number:nums[1],text:'Hello from another city'};
 const r=await n.cmd(a,input,{request});assert.equal(r.status,200);assert.equal(r.communications.remainingMessages,59);
 const msg=r.communications.messages[0];assert.ok(msg.outgoing);assert.equal(msg.recipient,nums[1]);
 const again=await n.cmd(a,input,{request});assert.equal(again.replayed,true);assert.equal(again.communications.messages.length,1);
 assert.equal((await n.cmd(a,{...input,text:'Changed'},{request})).status,409);
 const inbox=n.register(b).communications;assert.equal(inbox.unread,1);assert.equal(inbox.messages[0].text,input.text);assert.equal(inbox.messages[0].outgoing,false);
 assert.equal(n.register(c).communications.messages.length,0);
 assert.equal((await n.cmd(c,{action:'read-message',target:msg.id})).status,409);
 assert.equal((await n.cmd(b,{action:'read-message',target:msg.id})).communications.unread,0);
 assert.ok(n.register(a).communications.messages[0].readAt);
 assert.equal((await n.cmd(b,{action:'report-message',target:msg.id,reason:'other'})).status,200);
 assert.equal(n.e.one('SELECT COUNT(*) AS n FROM reports').n,1);
 assert.equal((await n.cmd(c,{action:'report-message',target:msg.id,reason:'other'})).status,409);
 assert.equal((await n.cmd(b,{action:'save-contact',number:nums[0],alias:'Friend'})).communications.contacts[0].alias,'Friend');
 assert.equal((await n.cmd(b,{action:'block-number',number:nums[0]})).status,200);
 assert.equal((await n.cmd(a,{...input,text:'Blocked'},{step:5000})).status,409);
 assert.equal((await n.cmd(b,{action:'unblock-number',number:nums[0]})).status,200);
 assert.equal((await n.cmd(a,{...input,text:'Unblocked'},{step:5000})).status,200);
 assert.equal(n.register(c).communications.messages.length,0);
});
test('social username uniqueness, follower visibility, likes, ownership, reports and social blocks do not reveal phone numbers',async()=>{
 const n=network();for(const id of ids)n.register(id);
 assert.equal((await n.cmd(a,{action:'create-profile',username:'Town_One',bio:'Fictional resident'})).status,200);
 assert.equal((await n.cmd(b,{action:'create-profile',username:'town_one'})).status,409);
 assert.equal((await n.cmd(b,{action:'create-profile',username:'Town_Two'})).status,200);
 assert.equal((await n.cmd(c,{action:'create-profile',username:'Town_Three'})).status,200);
 const r=await n.cmd(a,{action:'publish-post',text:'Followers only',visibility:'followers'});assert.equal(r.status,200);const post=r.communications.feed[0];
 assert.equal(n.register(b).communications.feed.length,0);
 assert.equal((await n.cmd(b,{action:'like-post',target:post.id})).status,409);
 assert.equal((await n.cmd(b,{action:'follow',username:'town_one'})).communications.feed.length,1);
 assert.equal(n.register(c).communications.feed.length,0);
 assert.equal((await n.cmd(b,{action:'like-post',target:post.id})).communications.feed[0].likes,1);
 assert.equal((await n.cmd(b,{action:'delete-post',target:post.id})).status,409);
 assert.equal((await n.cmd(b,{action:'report-post',target:post.id,reason:'other'})).status,200);
 const blocked=await n.cmd(b,{action:'block-user',username:'town_one'});assert.equal(blocked.status,200);assert.deepEqual(blocked.communications.blocks.map(x=>({...x})),[{number:null,username:'town_one'}]);assert.equal(blocked.communications.feed.length,0);
 assert.equal(n.register(a).communications.profile.followers,0);
 assert.equal((await n.cmd(b,{action:'unblock-user',username:'town_one'})).status,200);
 assert.equal((await n.cmd(a,{action:'publish-post',text:'Public news',visibility:'public'},{step:15000})).status,200);
 const feed=n.register(c).communications.feed;assert.equal(feed.length,1);assert.equal(feed[0].text,'Public news');assert.ok(!JSON.stringify(feed).includes(nums[0]));assert.ok(!JSON.stringify(feed).includes(a));
 assert.equal((await n.cmd(a,{action:'delete-post',target:feed[0].id})).status,200);assert.equal(n.register(c).communications.feed.length,0);
});
test('plan allowances, throttling, current-service verification and cycle reset',async()=>{
 const n=network();n.register(a);n.register(b);
 const input={action:'send-message',number:nums[1],text:'Test'};
 assert.equal((await n.cmd(a,input)).status,200);
 assert.equal((await n.cmd(a,input)).status,429);
 n.txn(()=>n.e.exec('UPDATE usage SET messages=? WHERE owner=?',PLANS[0].messages,a));
 assert.equal((await n.cmd(a,input,{step:6000})).status,409);
 n.setTime(start+MONTH+1000);
 assert.equal(n.register(a).status,403);
 const renewed=actor(a,start+MONTH);
 assert.equal(n.register(a,renewed).communications.remainingMessages,60);
 assert.equal((await n.cmd(a,input,{act:renewed,step:6000})).communications.remainingMessages,59);
 assert.equal(n.register(a).status,403);
 assert.throws(()=>parseCommunication({...input,text:'x'.repeat(501)}),TypeError);
 assert.throws(()=>parseCommunication({...input,number:'913-555-0123'}),TypeError);
});
test('comments inherit post audience, spend posting allowance, and honor ownership, blocking and reporting',async()=>{
 const n=network();for(const id of ids){n.register(id);await n.cmd(id,{action:'create-profile',username:'citizen_'+id[0]});}
 const p=(await n.cmd(a,{action:'publish-post',text:'Friends update',visibility:'followers'})).communications.feed[0];
 assert.equal((await n.cmd(b,{action:'comment-post',target:p.id,text:'Not yet allowed'})).status,409);
 await n.cmd(b,{action:'follow',username:'citizen_a'});
 const comment=await n.cmd(b,{action:'comment-post',target:p.id,text:'Nice to see you!'});assert.equal(comment.status,200);assert.equal(comment.communications.remainingPosts,14);
 const cid=comment.communications.feed[0].comments[0].id;assert.equal(n.register(a).communications.feed[0].comments[0].text,'Nice to see you!');
 assert.equal(n.register(c).communications.feed.length,0);
 assert.equal((await n.cmd(c,{action:'report-comment',target:cid,reason:'other'})).status,409);
 assert.equal((await n.cmd(a,{action:'delete-comment',target:cid})).status,409);
 assert.equal((await n.cmd(a,{action:'report-comment',target:cid,reason:'other'})).status,200);
 assert.equal((await n.cmd(b,{action:'delete-comment',target:cid})).status,200);assert.equal(n.register(a).communications.feed[0].comments.length,0);
});
test('contact-only messaging privacy, queued delivery and mark-all-read are enforced by network',async()=>{
 const n=network();n.register(a);n.register(b);
 await n.cmd(b,{action:'message-privacy',policy:'contacts'});
 const send={action:'send-message',number:nums[1],text:'Hello'};
 assert.equal((await n.cmd(a,send)).status,409);
 await n.cmd(b,{action:'save-contact',number:nums[0],alias:'Friend'});
 assert.equal((await n.cmd(a,send,{step:5000})).status,200);
 assert.equal((await n.cmd(a,send,{step:5000})).status,200);
 assert.equal(n.register(b).communications.unread,2);
 assert.equal((await n.cmd(b,{action:'mark-all-read'})).communications.unread,0);
 assert.ok(n.register(a).communications.messages.every(x=>x.readAt));
});
test('bounded network projection under 1,000 subscribers and 120 public posts',async()=>{
 const s=dbStore(CommunicationStore),at=start+1000;
 const make=i=>({id:i.toString(16).padStart(64,'0'),number:'FE-'+i.toString(16).toUpperCase().padStart(18,'0').match(/.{6}/g).join('-'),cycle:start,paidUntil:start+MONTH,plan:'starter'});
 for(let i=1;i<=1000;i++){const actor=make(i);assert.equal(s.txn(()=>s.e.command(actor,{action:'sync'},null,null,at,crypto.randomUUID())).status,200);}
 for(let i=1;i<=120;i++){
  const actor=make(i),create=parseCommunication({action:'create-profile',username:'citizen'+i}),digest=await communicationDigest(create);
  assert.equal(s.txn(()=>s.e.command(actor,create,crypto.randomUUID(),digest,at,crypto.randomUUID())).status,200);
  const post=parseCommunication({action:'publish-post',visibility:'public',text:'Synthetic public status '+i}),d=await communicationDigest(post);
  assert.equal(s.txn(()=>s.e.command(actor,post,crypto.randomUUID(),d,at+2000+i,crypto.randomUUID())).status,200);
 }
 const view=s.txn(()=>s.e.command(make(120),{action:'state'},null,null,at+5000,crypto.randomUUID())).communications;
 assert.equal(view.feed.length,50);assert.equal(view.messages.length,0);assert.equal(s.e.one('SELECT COUNT(*) AS n FROM subscribers').n,1000);assert.equal(s.e.one('SELECT COUNT(*) AS n FROM posts').n,120);
});
test('call invitations honor privacy and service, require recipient consent, expire and consume plan allowance exactly once',async()=>{
 const n=network();for(const id of ids)n.register(id);
 const request=crypto.randomUUID(),input={action:'call-start',number:nums[1]};
 let r=await n.cmd(a,input,{request});assert.equal(r.status,200);assert.equal(r.communications.remainingCalls,9);
 const call=r.communications.calls[0];assert.equal(call.status,'ringing');
 assert.equal((await n.cmd(a,input,{request})).replayed,true);
 assert.equal((await n.cmd(c,{action:'call-answer',target:call.id,choice:'accept'})).status,409);
 assert.equal((await n.cmd(a,{action:'call-answer',target:call.id,choice:'accept'})).status,409);
 assert.equal((await n.cmd(b,{action:'call-answer',target:call.id,choice:'accept'})).communications.calls[0].status,'connected');
 assert.equal((await n.cmd(a,{action:'call-end',target:call.id})).communications.calls[0].status,'ended');
 r=await n.cmd(a,input);assert.equal(r.status,200);
 n.setTime(start+DAY);assert.equal(n.register(b).communications.calls[0].status,'missed');
 await n.cmd(b,{action:'block-number',number:nums[0]});assert.equal((await n.cmd(a,input)).status,409);
});
test('image data is fetched separately by authorized participants and follows social audience rules',async()=>{
 const n=network();for(const id of ids)n.register(id);
 // A minimal JPEG-signature fixture exercises transport and authorization;
 // real UI encoding uses a browser-decoded, resized JPEG.
 const image=Buffer.from([255,216,255,224,0,2,0,0,255,217]).toString('base64');
 assert.throws(()=>parseCommunication({action:'send-message',number:nums[1],text:'bad',image:'AAAAAA==' }));
 let r=await n.cmd(a,{action:'send-message',number:nums[1],text:'Picture',image});
 assert.equal(r.status,200);const m=r.communications.messages[0];assert.equal(m.hasImage,true);assert.ok(!JSON.stringify(r).includes(image));
 assert.equal((await n.cmd(c,{action:'media-read',target:m.id})).status,409);
 assert.equal((await n.cmd(b,{action:'media-read',target:m.id})).media.data,image);
 await n.cmd(a,{action:'create-profile',username:'photo_a'});await n.cmd(b,{action:'create-profile',username:'photo_b'});
 r=await n.cmd(a,{action:'publish-post',text:'Photo',visibility:'followers',image});assert.equal(r.status,200);
 const p=r.communications.feed[0];assert.equal(p.hasImage,true);
 assert.equal((await n.cmd(b,{action:'media-read',target:p.id})).status,409);
 await n.cmd(b,{action:'follow',username:'photo_a'});
 assert.equal((await n.cmd(b,{action:'media-read',target:p.id})).media.data,image);
 await n.cmd(a,{action:'delete-post',target:p.id});
 assert.equal((await n.cmd(b,{action:'media-read',target:p.id})).status,409);
});
