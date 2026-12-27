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
const expectedHealth={ok:true,app:'FlowEarth',engine:'FlowEngine',engineVersion:'0.4.0'};
let health;
for(let i=0;i<30;i++){
 try{
  const response=await req('/health');
  if(response.ok){const payload=await response.json();if(payload.engineVersion===expectedHealth.engineVersion){const catalog=await (await req('/api/world')).json();if(catalog.jobs?.length===14&&catalog.bankProducts?.length===6&&catalog.college?.length===5&&catalog.minStartup===10000){health=payload;break;}}}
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
const beforeCash=state.cash,companyName='Preview Test '+crypto.randomUUID().slice(0,8);
state=await action('found-business',{name:companyName,industry:'retail',amount:10000});
const b=state.businesses[0];assert.equal(b.balance,10000);assert.equal(state.cash,beforeCash-10000);
state=await action('business-hiring',{businessId:b.id,positions:2});assert.equal(state.businesses[0].positions,2);
const market=await (await req('/api/market?city=brookfield')).json();assert.ok(market.businesses.some(x=>x.id===b.id&&x.positions===2));assert.ok(market.employers.some(x=>x.industry==='retail'));
console.log('PASS founder-funded company and shared public job positions');
const firstCookie=cookie;
const second=await req('/api/citizen','POST',{name:'Second Preview Tester',cityId:'brookfield'},false);
assert.equal(second.status,201);cookie=second.headers.get('set-cookie').split(';')[0];
assert.equal((await second.json()).citizen.businesses.length,0);
await reject('business-draw',{businessId:b.id,amount:1});
await reject('choose-job',{jobId:'retail',employerId:b.id,payMethod:'card'});
console.log('PASS business ownership authorization and payroll funding requirement');
cookie=firstCookie;
state=await action('business-close',{businessId:b.id});assert.equal(state.businesses.length,0);assert.equal(state.cash,beforeCash);
console.log('PASS company dissolution returns available owner capital');

