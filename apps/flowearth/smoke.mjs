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
const expectedHealth={ok:true,app:'FlowEarth',engine:'FlowEngine',engineVersion:'0.13.0'};
let health;
for(let i=0;i<30;i++){
 try{
  const response=await req('/health');
  if(response.ok){const payload=await response.json();if(payload.engineVersion===expectedHealth.engineVersion){const catalog=await (await req('/api/world')).json();if(catalog.jobs?.length===14&&catalog.bankProducts?.length===6&&catalog.college?.length===5&&catalog.minStartup===10000&&catalog.rentals?.length===4&&catalog.cities?.length===7&&catalog.lenders?.length===3&&catalog.extensions?.length===3){health=payload;break;}}}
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
state=await action('set-benefits',{retirementRate:4,healthPlan:true});assert.deepEqual(state.employment.benefits,{retirementRate:4,healthPlan:true});assert.equal(state.retirement??0,0);
console.log('PASS optional payroll benefits enrollment without unearned contributions');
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
assert.equal(state.employment.payDays,14);assert.equal(state.payMethod.kind,'check');assert.deepEqual(state.employment.benefits,{retirementRate:0,healthPlan:false});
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
state=await action('stock-business',{businessId:b.id,quantity:1});state=await action('price-business',{businessId:b.id,price:900});assert.equal(state.businesses[0].stock,1);
const market=await (await req('/api/market?city=brookfield')).json();assert.ok(market.businesses.some(x=>x.id===b.id&&x.positions===2));assert.ok(market.employers.some(x=>x.industry==='retail'));
console.log('PASS founder-funded company and shared public job positions');
const firstCookie=cookie,firstHandle=state.life.person.handle;
const second=await req('/api/citizen','POST',{name:'Second Preview Tester',cityId:'brookfield'},false);
assert.equal(second.status,201);cookie=second.headers.get('set-cookie').split(';')[0];
const other=(await second.json()).citizen;assert.equal(other.businesses.length,0);const secondHandle=other.life.person.handle;
await reject('business-draw',{businessId:b.id,amount:1});
await reject('choose-job',{jobId:'retail',employerId:b.id,payMethod:'card'});
console.log('PASS business ownership authorization and payroll funding requirement');
let buyer=await action('buy-goods',{businessId:b.id,quantity:1,price:900});assert.equal(buyer.life.inventory.retail,1);assert.equal(buyer.cash,24100);
buyer=await action('consume-goods',{industry:'retail'});assert.equal(buyer.life.inventory.retail,0);
console.log('PASS stock order, pricing, real customer purchase and inventory consumption');
buyer=await action('propose-marriage',{person:firstHandle});
const request=buyer.life.marriageRequests[0];
cookie=firstCookie;
state=await action('answer-marriage',{requestId:request.id,accept:true});assert.equal(state.life.spouse.handle,secondHandle);
state=await action('set-will',{person:secondHandle,percent:50});assert.equal(state.life.will.percent,50);
state=await action('revoke-will');state=await action('divorce');assert.equal(state.life.spouse,null);
console.log('PASS mutual marriage consent, will registration and divorce');
cookie=firstCookie;
state=await action('business-close',{businessId:b.id});assert.equal(state.businesses.length,0);assert.equal(state.cash,beforeCash+400);
console.log('PASS company dissolution returns available owner capital and trading profit');
cookie=second.headers.get('set-cookie').split(';')[0];
buyer=await action('rent-home',{home:'room'});assert.equal(buyer.life.home.id,'room');
buyer=await action('leave-home');assert.equal(buyer.life.home,null);assert.equal(buyer.cash,12100);
console.log('PASS rental deposit escrow and refund');
buyer=await action('apply-residency',{destination:'cedar-lake'});assert.equal(buyer.life.permit.destination,'cedar-lake');assert.equal(buyer.life.permit.foreign,false);
await reject('relocate',{destination:'cedar-lake'});
buyer=await action('cancel-residency');assert.equal(buyer.life.permit,null);assert.equal(buyer.cityId,'brookfield');
console.log('PASS domestic residency application, early move rejection and cancellation');
assert.equal(buyer.finance.score,600);
buyer=await action('open-account',{productId:'foundation-checking'});
await reject('apply-loan',{bankId:'foundation',amount:10000,months:3});
console.log('PASS lender catalog, credit profile and loan employment requirement');
await reject('claim-unemployment');
const previous=buyer.cash;
buyer=await action('medical-visit');assert.equal(buyer.cash,previous-6000);
await reject('medical-visit');
console.log('PASS simulated wellness visit, cash settlement, and eligibility guards');
const expanded=await (await req('/api/world')).json();
assert.deepEqual(expanded.extensions.map(x=>x.key).sort(),['justiceFamily','marketsGovernance','propertyWorld']);
assert.ok(expanded.extensions.every(x=>x.sections.length));
const extensionState=(await (await req('/api/citizen')).json()).citizen;
const extensionMarket=await (await req('/api/market?city=brookfield')).json();
for(const key of expanded.extensions.map(x=>x.key)){assert.ok(extensionState.extensions[key]);assert.ok(extensionMarket.extensions[key]);assert.equal(extensionState[key],undefined);}
console.log('PASS six-system catalogs, private/public state boundaries and city-local market integration');




// New controls act on dedicated smoke accounts; no user-created ballot or title
// is touched. Longer court, mortgage, elections and dividend paths are covered
// by the clock-driven SQLite integration suite.
const buyerCookie=cookie;
const cityExpansion=extensionMarket.extensions;
buyer=await action('local-trip',{destination:'center',mode:'walk'});assert.equal(buyer.extensions.propertyWorld.location,'center');
assert.ok(buyer.extensions.propertyWorld.transportSummary.length);
await reject('purchase-property',{type:'land',payment:'cash',insurance:'none'});
const food=cityExpansion.propertyWorld.goods.find(x=>x.id==='food');
assert.ok(food?.stock>=0&&food.price>0);
const stateBeforeBudget=buyer.cash;
buyer=await action('jf-set-budget',{amount:1500});
assert.equal(buyer.extensions.justiceFamily.weeklyBudget,1500);assert.equal(buyer.cash,stateBeforeBudget);
await reject('mg-stabilize-trade',{amount:10000});
console.log('PASS local transportation, housing affordability, shared supply, family budget and district spending authorization');
cookie=firstCookie;
const offer=await action('jf-offer-contract',{person:secondHandle,kind:'service fee',amount:100,days:1});
const contract=offer.extensions.justiceFamily.outgoingOffers.find(x=>x.debtor.handle===secondHandle);
assert.ok(contract);
cookie=buyerCookie;
buyer=await action('jf-answer-contract',{contractId:contract.id,choice:'accept'});
const beforePayment=buyer.cash,requestId=crypto.randomUUID();
await sleep(1100);
const payment={action:'jf-pay-contract',contractId:contract.id,amount:100,requestId};
const paid=await req('/api/action','POST',payment);
assert.equal(paid.status,200);assert.equal((await paid.json()).citizen.cash,beforePayment-100);
const repeated=await req('/api/action','POST',payment);
assert.equal(repeated.status,200);const replay=await repeated.json();assert.equal(replay.replayed,true);assert.equal(replay.citizen.cash,beforePayment-100);
console.log('PASS signed two-citizen contract with exactly-once payment');
cookie=firstCookie;
let stockQuote=(await (await req('/api/market?city=brookfield')).json()).extensions.marketsGovernance.stocks.find(s=>s.kind==='institution'&&s.available>0);
assert.ok(stockQuote);
state=await action('mg-buy-share',{security:stockQuote.id,quantity:1,unitPrice:stockQuote.ask});assert.equal(state.extensions.marketsGovernance.portfolio.find(p=>p.id===stockQuote.id).quantity,1);
stockQuote=(await (await req('/api/market?city=brookfield')).json()).extensions.marketsGovernance.stocks.find(s=>s.id===stockQuote.id);
state=await action('mg-sell-share',{security:stockQuote.id,quantity:1,unitPrice:stockQuote.bid});assert.equal(state.extensions.marketsGovernance.portfolio.length,0);
console.log('PASS funded share purchase, portfolio registry and real sellback');
