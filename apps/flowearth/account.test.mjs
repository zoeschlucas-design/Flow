import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseSession,parseRecoveryCode,authorizeAccount,prepareAccount,activateAccount,recoverAccount,logoutAccount,SESSION_MS,FAIL_MS,SETUP_MS} from './account.mjs';
const now=1700000000000,route='12345678-1234-4123-8123-123456789abc';
function store(){const m=new Map([['citizen',{name:'Existing citizen'}]]);const s={get:async k=>structuredClone(m.get(k)),put:async(k,v)=>m.set(k,structuredClone(v)),delete:async k=>m.delete(k),transaction:async f=>f(s)};return {s,m};}
test('guest progress remains usable until recovery code is saved and explicitly activated; old cookie then rejected',async()=>{
 const {s,m}=store();assert.equal(await authorizeAccount(s,null,now),true);
 const setup=await prepareAccount(s,route,null,now);assert.equal(setup.status,200);const parsed=parseRecoveryCode(setup.code);assert.equal(parsed.route,route);
 assert.equal(await authorizeAccount(s,null,now),true);assert.equal(m.has('auth'),false);
 assert.equal((await activateAccount(s,setup.code.replace(/.$/,'z'),null,now+1)).status,400);
 assert.equal(await authorizeAccount(s,null,now),true);
 const result=await activateAccount(s,setup.code,null,now+2);assert.equal(result.status,200);assert.equal(await authorizeAccount(s,null,now+2),false);assert.equal(await authorizeAccount(s,result.sessionToken,now+2),true);
 assert.equal(await authorizeAccount(s,result.sessionToken,now+2+SESSION_MS),false);assert.equal(m.has('auth_pending'),false);
 assert.ok(!JSON.stringify([...m]).includes(parsed.secret));assert.ok(!JSON.stringify([...m]).includes(result.sessionToken));assert.equal(m.get('citizen').name,'Existing citizen');
});
test('recovering same citizen rotates session, rejects prior session and logout revokes token',async()=>{
 const {s}=store(),p=await prepareAccount(s,route,null,now),first=await activateAccount(s,p.code,null,now+1);
 const second=await recoverAccount(s,p.code,now+2);assert.equal(second.status,200);assert.notEqual(second.sessionToken,first.sessionToken);
 assert.equal(await authorizeAccount(s,first.sessionToken,now+3),false);
 assert.equal(await authorizeAccount(s,second.sessionToken,now+3),true);
 assert.equal((await logoutAccount(s,second.sessionToken,now+4)).status,200);assert.equal(await authorizeAccount(s,second.sessionToken,now+5),false);
 assert.equal((await recoverAccount(s,p.code,now+6)).status,200);
});
test('two-phase rotation keeps previous recovery code until new code is activated; expired setup leaves account intact',async()=>{
 const {s}=store(),p=await prepareAccount(s,route,null,now),first=await activateAccount(s,p.code,null,now+1);
 const next=await prepareAccount(s,route,first.sessionToken,now+2);
 assert.equal((await activateAccount(s,next.code,first.sessionToken,now+2+SETUP_MS)).status,409);
 const third=await prepareAccount(s,route,first.sessionToken,now+3);assert.equal((await activateAccount(s,third.code,first.sessionToken,now+4)).status,200);
 assert.equal((await recoverAccount(s,p.code,now+5)).status,401);assert.equal((await recoverAccount(s,third.code,now+6)).status,200);
});
test('recovery limits incorrect attempts and strict parser rejects malformed credentials',async()=>{
 const {s}=store(),p=await prepareAccount(s,route,null,now);await activateAccount(s,p.code,null,now+1);
 const invalid='FE1.'+route+'.'+'0'.repeat(64);
 for(let i=0;i<5;i++)assert.equal((await recoverAccount(s,invalid,now+2+i)).status,401);
 assert.equal((await recoverAccount(s,p.code,now+8)).status,429);
 assert.equal((await recoverAccount(s,p.code,now+2+FAIL_MS)).status,200);
 assert.equal(parseSession(route).token,null);assert.ok(parseSession(route+'.'+'a'.repeat(64)).token);
 for(const x of [route+'.abc','bad',route+'.'+'a'.repeat(64)+'.evil'])assert.equal(parseSession(x),null);
 assert.equal(parseRecoveryCode('FE1.'+route+'.123'),null);
});
