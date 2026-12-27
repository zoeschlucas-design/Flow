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
const expectedHealth={ok:true,app:'FlowEarth',engine:'FlowEngine',engineVersion:'0.3.0'};
let health;
for(let i=0;i<30;i++){
 try{
  const response=await req('/health');
  if(response.ok){const payload=await response.json();if(payload.engineVersion===expectedHealth.engineVersion){const catalog=await (await req('/api/world')).json();if(catalog.jobs?.length===14&&catalog.bankProducts?.length===6&&catalog.college?.length===5){health=payload;break;}}}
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
const world=await (await req('/api/world')).json();
assert.equal(world.jobs.length,14);assert.equal(world.bankProducts.length,6);assert.equal(world.college.length,5);
console.log('PASS realistic career and bank catalog');
async function reject(action,extra={}){
 await sleep(1100);
 const result=await req('/api/action','POST',{action,...extra});
 assert.equal(result.status,409,action);
}
await reject('work');
await reject('choose-job',{jobId:'engineering',payMethod:'card'});
console.log('PASS old daily payment removed and college prerequisite enforced');
let state=await action('open-account',{productId:'northland-checking'});
assert.equal(state.cash,24500);assert.equal(state.accounts['northland-checking'].balance,500);
state=await action('choose-job',{jobId:'logistics',payMethod:'bank:northland-checking'});
assert.equal(state.employment.payDays,7);assert.equal(state.payroll.nextPayAt-state.payroll.lastAccruedAt,7*86400000);
assert.equal(state.accounts['northland-checking'].balance,5500);assert.equal(state.payroll.net,0);
console.log('PASS weekly employment, one-time bonus, direct deposit and payroll alarm setup');
await reject('advance-pay',{amount:1});await reject('raise');
console.log('PASS no unearned advances or premature raise');
state=await action('set-availability',{availability:[0,8,8,8,8,8,0]});assert.deepEqual(state.availability,[0,8,8,8,8,8,0]);
state=await action('train');assert.equal(state.careerProfiles.logistics.training,1);
assert.equal(state.accounts['northland-checking'].balance,5500);
console.log('PASS availability and training without immediate wage payment');
state=await action('college-enroll',{programId:'engineering'});state=await action('college-study');
assert.equal(state.college.engineering.credits,1);
console.log('PASS college enrollment and study');
state=await action('deposit',{accountId:'northland-checking',amount:1000});
assert.equal(state.accounts['northland-checking'].balance,6500);
state=await action('choose-job',{jobId:'retail',payMethod:'check'});
assert.equal(state.employment.payDays,14);assert.equal(state.payMethod.kind,'check');
assert.equal(state.payroll.nextPayAt-state.payroll.lastAccruedAt,14*86400000);
assert.equal(state.checks.balance,0);assert.equal(state.accounts['northland-checking'].balance,6500);
console.log('PASS biweekly pay, paper check option and preserved savings');
state=await action('resign');assert.equal(state.employment,null);
const loaded=await req('/api/citizen');
const {serverNow:ignored,...saved}=(await loaded.json()).citizen;
const {serverNow:ignored2,...expected}=state;assert.deepEqual(saved,expected);
const isolated=await req('/api/citizen','GET',undefined,false);assert.equal((await isolated.json()).citizen,null);
console.log('PASS saved citizen reload, alarm cancellation and guest isolation');
