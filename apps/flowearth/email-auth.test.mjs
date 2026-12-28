import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseCredentials,hashPassword,verifyPassword,privateKey,emailCommand,takeAttempt,LIMIT_MS} from './email-auth.mjs';
import {attachEmail,loginEmail,accountStatus,authorizeAccount,prepareAccount,activateAccount,recoverAccount,logoutAccount} from './account.mjs';
const now=1700000000000,email='citizen@example.invalid',password='A preview passphrase 2026';
function store(entries=[]){const map=new Map(entries);const storage={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v)),delete:async k=>map.delete(k),transaction:async f=>f(storage)};return {storage,map};}
function network(){
 const citizens=new Map();
 const get=route=>{if(!citizens.has(route))citizens.set(route,store());return citizens.get(route);};
 const call=(route,act,data,token)=>act==='email-login'?loginEmail(get(route).storage,data,now):attachEmail(get(route).storage,data,token??null,now);
 return {get,call};
}
test('email credentials normalize only address; minimum password, maximum bounds, salted memory-hard hashes',()=>{
 assert.deepEqual(parseCredentials({email:'  CITIZEN@Example.Invalid ',password}),{email,password});
 for(const bad of ['bad','a..b@example.invalid','a@bad','x@y..example','a@-bad.com'])assert.throws(()=>parseCredentials({email:bad,password}));
 for(const bad of ['too short','x'.repeat(129),'a'.repeat(15)+'\u0000'])assert.throws(()=>parseCredentials({email,password:bad}));
 const one=hashPassword(password),two=hashPassword(password);
 assert.notEqual(one.salt,two.salt);assert.notEqual(one.hash,two.hash);assert.equal(verifyPassword(password,one),true);assert.equal(verifyPassword(password+'!',one),false);assert.equal(verifyPassword(password,null),false);assert.equal(JSON.stringify(one).includes(password),false);
});
test('email registration before citizen creation, uniqueness, private account status and stale-session invalidation',async()=>{
 const directory=store(),{get,call}=network(),key=await privateKey('email',email),input={email,password,key,operation:'register'};
 const registered=await emailCommand(directory.storage,input,call,now);assert.equal(registered.status,200);
 const citizen=get(registered.route);assert.equal(await citizen.storage.get('citizen'),undefined);
 assert.equal(await authorizeAccount(citizen.storage,null,now),false);
 assert.deepEqual((await accountStatus(citizen.storage,registered.sessionToken,now)).email,email);
 assert.equal((await accountStatus(citizen.storage,null,now)).email,null);
 assert.equal((await emailCommand(directory.storage,input,call,now)).status,409);
 assert.equal((await emailCommand(directory.storage,{...input,operation:'login',password:password+'x'},call,now)).status,401);
 await citizen.storage.put('citizen',{name:'Citizen',cash:25000});
 const next=await emailCommand(directory.storage,{...input,operation:'login'},call,now);
 assert.equal(next.route,registered.route);assert.notEqual(next.sessionToken,registered.sessionToken);
 assert.equal(await authorizeAccount(citizen.storage,registered.sessionToken,now),false);
 assert.equal(await authorizeAccount(citizen.storage,next.sessionToken,now),true);
 assert.deepEqual(await citizen.storage.get('citizen'),{name:'Citizen',cash:25000});
 assert.equal(JSON.stringify([...directory.map]).includes(password),false);
 assert.equal(JSON.stringify([...citizen.map]).includes(next.sessionToken),false);
 assert.equal((await logoutAccount(citizen.storage,next.sessionToken,now)).status,200);
 assert.equal(await authorizeAccount(citizen.storage,next.sessionToken,now),false);
});
test('link legacy guest and protected citizen, recovery code survives and protects against a second email',async()=>{
 const directory=store(),{get,call}=network(),route=crypto.randomUUID(),citizen=get(route).storage;
 await citizen.put('citizen',{name:'Existing progress',cash:87309});
 const setup=await prepareAccount(citizen,route,null,now),protectedAccount=await activateAccount(citizen,setup.code,null,now);
 const input={email,password,key:await privateKey('email',email),operation:'register',session:{route,token:protectedAccount.sessionToken}};
 const linked=await emailCommand(directory.storage,input,call,now);assert.equal(linked.status,200);assert.equal(linked.route,route);
 const second={...input,email:'other@example.invalid',key:await privateKey('email','other@example.invalid'),session:{route,token:linked.sessionToken}};
 assert.equal((await emailCommand(store().storage,second,call,now)).status,409);
 assert.equal((await emailCommand(directory.storage,{...input,operation:'login',session:{route:crypto.randomUUID(),token:null}},call,now)).status,409);
 const recovery=await recoverAccount(citizen,setup.code,now);assert.equal(recovery.status,200);
 const next=await prepareAccount(citizen,route,recovery.sessionToken,now),rotated=await activateAccount(citizen,next.code,recovery.sessionToken,now);
 assert.equal((await accountStatus(citizen,rotated.sessionToken,now)).email,email);
 assert.equal((await emailCommand(directory.storage,{...input,operation:'login',session:null},call,now)).status,200);
 assert.equal((await citizen.get('citizen')).cash,87309);
});
test('lost response after attach can be retried without duplicate identity; a pending guest cannot be taken over on another device',async()=>{
 const directory=store(),{get,call}=network(),key=await privateKey('email',email),route=crypto.randomUUID(),input={email,password,key,operation:'register',session:{route,token:null}};
 await get(route).storage.put('citizen',{cash:99});
 await assert.rejects(()=>emailCommand(directory.storage,input,async()=>{throw new Error('transport');},now));
 assert.equal((await emailCommand(directory.storage,{...input,session:null,operation:'login'},call,now)).status,409);
 await assert.rejects(()=>emailCommand(directory.storage,input,async(...args)=>{const r=await call(...args);if(args[1]==='email-attach'){assert.equal(r.status,200);throw new Error('response lost');}return r;},now));
 const recovered=await emailCommand(directory.storage,{...input,session:null,operation:'login'},call,now);assert.equal(recovered.status,200);assert.equal(recovered.route,route);assert.equal((await get(route).storage.get('citizen')).cash,99);
});
test('request limits expire and nonexistent account login is limited',async()=>{
 const {storage}=store();for(let i=0;i<3;i++)assert.equal(await takeAttempt(storage,now,3),true);
 assert.equal(await takeAttempt(storage,now,3),false);assert.equal(await takeAttempt(storage,now+LIMIT_MS,3),true);
});
