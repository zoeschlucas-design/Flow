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
const expectedHealth={ok:true,app:'FlowEarth',engine:'FlowEngine',engineVersion:'0.2.0'};
let health;
for(let i=0;i<30;i++){
 try{
  const response=await req('/health');
  if(response.ok){const payload=await response.json();if(payload.engineVersion===expectedHealth.engineVersion){health=payload;break;}}
 }catch{}
 await sleep(2000);
}
assert.deepEqual(health,expectedHealth,'Expected new engine version did not become available');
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
async function action(action,extra={}){
 await sleep(1100);
 const response=await req('/api/action','POST',{action,...extra});
 const payload=await response.json();
 assert.equal(response.status,200,`Action ${action} failed: ${payload.error||response.status}`);
 return payload.citizen;
}
const noJob=await req('/api/action','POST',{action:'work'});
assert.equal(noJob.status,409);
let state=await action('choose-job',{jobId:'retail'});
assert.equal(state.employment.title,'Retail associate');assert.equal(state.employment.hourly,1350);
console.log('PASS entry-level job selection');
state=await action('work');assert.equal(state.cash,34720);assert.equal(state.energy,75);assert.equal(state.reputation,1);
console.log('PASS FlowEngine work transaction');
state=await action('work');state=await action('work');
state=await action('raise');assert.equal(state.employment.hourly,1395);assert.equal(state.employment.raises,1);
console.log('PASS FlowEngine raise and new hourly wage');
state=await action('train');assert.equal(state.employment.training,1);assert.equal(state.cash,56671);
console.log('PASS paid on-the-job training');
state=await action('rest');assert.equal(state.energy,65);assert.equal(state.cash,55771);
state=await action('work');state=await action('promotion');
assert.equal(state.employment.title,'Shift supervisor');assert.equal(state.employment.hourly,1755);
console.log('PASS FlowEngine promotion');
state=await action('study');assert.equal(state.employment.education,1);assert.equal(state.cash,63615);
console.log('PASS school and education progress');
state=await action('deposit',{amount:5000});assert.equal(state.cash,58615);assert.equal(state.bank,5000);
console.log('PASS FlowEngine bank transaction');
const loaded=await req('/api/citizen');assert.deepEqual((await loaded.json()).citizen,state);
const isolated=await req('/api/citizen','GET',undefined,false);assert.equal((await isolated.json()).citizen,null);
console.log('PASS saved citizen reload and guest isolation');
