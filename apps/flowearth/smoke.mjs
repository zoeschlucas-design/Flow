import assert from 'node:assert/strict';
const base=new URL(process.argv[2]);
const origin=base.origin;
let cookie='';
async function req(path,method='GET',data,includeCookie=true,customHeaders={}){
 const response=await fetch(new URL(path,base),{
   method,headers:{...(method==='POST'?{'Content-Type':'application/json',Origin:origin}:{}),
     ...(includeCookie&&cookie?{Cookie:cookie}:{}),...customHeaders},
   body:data===undefined?undefined:JSON.stringify(data),redirect:'error',
 });
 return response;
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// New deployments may take a moment to propagate.
let health;
for(let i=0;i<15;i++){
 try{health=await req('/health');if(health.ok)break;}catch{}
 await sleep(2000);
}
assert.equal(health?.status,200,'Health route did not become available');
assert.deepEqual(await health.json(),{ok:true,app:'FlowEarth',engine:'FlowEngine',engineVersion:'0.1.0'});
console.log('PASS health endpoint');
const page=await req('/');assert.equal(page.status,200);assert.match(await page.text(),/Citizen registration/);
console.log('PASS game homepage');
const unauth=await req('/api/citizen');assert.deepEqual(await unauth.json(),{citizen:null});
const forbidden=await req('/api/citizen','POST',{name:'Preview Tester',cityId:'brookfield'},false,{Origin:'https://invalid.example'});
assert.equal(forbidden.status,403);
console.log('PASS session isolation and cross-origin rejection');
const register=await req('/api/citizen','POST',{name:'Preview Tester',cityId:'brookfield'});
assert.equal(register.status,201);
cookie=register.headers.get('set-cookie')?.split(';')[0]||'';
assert.match(cookie,/^__Host-flowearth=[a-f\d-]{36}$/);
const created=(await register.json()).citizen;assert.equal(created.cash,25000);assert.equal(created.energy,100);
console.log('PASS create an isolated persistent citizen');
const work=await req('/api/action','POST',{action:'work'});assert.equal(work.status,200);
let state=(await work.json()).citizen;assert.equal(state.cash,33550);assert.equal(state.energy,75);assert.equal(state.reputation,1);
console.log('PASS FlowEngine work transaction');
await sleep(1100);
const deposit=await req('/api/action','POST',{action:'deposit',amount:5000});assert.equal(deposit.status,200);
state=(await deposit.json()).citizen;assert.equal(state.cash,28550);assert.equal(state.bank,5000);
console.log('PASS FlowEngine bank transaction');
await sleep(1100);
const rest=await req('/api/action','POST',{action:'rest'});assert.equal(rest.status,200);
state=(await rest.json()).citizen;assert.equal(state.energy,100);assert.equal(state.cash,27650);
console.log('PASS FlowEngine rest transaction');
const loaded=await req('/api/citizen');assert.deepEqual((await loaded.json()).citizen,state);
const isolated=await req('/api/citizen','GET',undefined,false);assert.equal((await isolated.json()).citizen,null);
console.log('PASS saved citizen reload and guest isolation');
