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
const expectedHealth={ok:true,app:'FlowEarth',engine:'FlowEngine',engineVersion:'0.19.0'};
let health;
for(let i=0;i<30;i++){
 try{
  const response=await req('/health');
  if(response.ok){const payload=await response.json();if(payload.engineVersion===expectedHealth.engineVersion){const catalog=await (await req('/api/world')).json();if(catalog.jobs?.length===14&&catalog.bankProducts?.length===6&&catalog.college?.length===5&&catalog.minStartup===10000&&catalog.rentals?.length===4&&catalog.cities?.length===7&&catalog.lenders?.length===3&&catalog.extensions?.length===8){const auth=await req('/api/account/status');if(auth.ok&&(await auth.json()).signedIn===false){const probe=await req('/api/account/register','POST',{},false,{Origin:'https://invalid.example'});if(probe.status===403){health=payload;break;}}}}}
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
// Synthetic addresses only; do not print passwords, recovery codes or cookies.
const authEmail='smoke-'+crypto.randomUUID()+'@example.invalid',authPassword=crypto.randomUUID()+'-private-preview';
const credentials={email:authEmail,password:authPassword};
assert.equal((await req('/api/account/register','POST',credentials,false,{Origin:'https://invalid.example'})).status,403);
const emailRegister=await req('/api/account/register','POST',credentials,false);
assert.equal(emailRegister.status,200);
assert.deepEqual(await emailRegister.json(),{signedIn:true,email:authEmail,verified:false});
const emailCookie=emailRegister.headers.get('set-cookie')?.split(';')[0];assert.match(emailCookie,/^__Host-flowearth=[a-f0-9-]{36}\.[a-f0-9]{64}$/);
cookie=emailCookie;
const emptyAccount=await (await req('/api/citizen')).json();assert.equal(emptyAccount.citizen,null);assert.equal(emptyAccount.account.email,authEmail);
assert.equal((await req('/api/account/register','POST',credentials,false)).status,409);
assert.equal((await req('/api/account/login','POST',{...credentials,password:authPassword+'x'},false)).status,401);
const emailCitizen=await req('/api/citizen','POST',{name:'Email Preview Citizen',cityId:'brookfield'});
assert.equal(emailCitizen.status,201);const emailState=(await emailCitizen.json()).citizen;
assert.equal(emailState.accountProtected,true);
const emailLogin=await req('/api/account/login','POST',{...credentials,email:authEmail.toUpperCase()},false);
assert.equal(emailLogin.status,200);const loginCookie=emailLogin.headers.get('set-cookie')?.split(';')[0];assert.ok(loginCookie!==emailCookie);
assert.equal((await (await req('/api/citizen')).json()).accountLocked,true);
cookie=loginCookie;
assert.equal((await (await req('/api/citizen')).json()).citizen.life.person.handle,emailState.life.person.handle);
const emailRecovery=await req('/api/account/prepare','POST',{});assert.equal(emailRecovery.status,200);
const emailCode=(await emailRecovery.json()).code;
const emailActivate=await req('/api/account/activate','POST',{code:emailCode});assert.equal(emailActivate.status,200);cookie=emailActivate.headers.get('set-cookie').split(';')[0];
const linkedStatus=await (await req('/api/account/status')).json();assert.equal(linkedStatus.email,authEmail);assert.equal(linkedStatus.hasRecovery,true);
assert.equal((await req('/api/account/logout','POST',{})).status,200);
assert.equal((await (await req('/api/citizen')).json()).accountLocked,true);
cookie='';
const guestLink=await req('/api/citizen','POST',{name:'Existing Guest Email Link',cityId:'brookfield'});assert.equal(guestLink.status,201);cookie=guestLink.headers.get('set-cookie').split(';')[0];
const priorGuest=cookie,priorState=(await guestLink.json()).citizen;
const linkEmail='link-'+crypto.randomUUID()+'@example.invalid';
const link=await req('/api/account/register','POST',{email:linkEmail,password:authPassword});assert.equal(link.status,200);
const guestLinkedCookie=link.headers.get('set-cookie').split(';')[0];
assert.equal((await (await req('/api/citizen')).json()).accountLocked,true);
cookie=guestLinkedCookie;
assert.equal((await (await req('/api/citizen')).json()).citizen.life.person.handle,priorState.life.person.handle);
assert.equal((await req('/api/account/login','POST',credentials)).status,409);
assert.equal((await req('/api/account/logout','POST',{})).status,200);
cookie='';
console.log('PASS email registration before citizen creation, private normalized login, duplicate and wrong password rejection, session rotation, backup recovery, guest linking and account separation');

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
state=await action('answer-marriage',{requestId:request.id,commandId:crypto.randomUUID(),accept:true});assert.equal(state.life.spouse.handle,secondHandle);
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
assert.deepEqual(expanded.extensions.map(x=>x.key).sort(),['civicJustice','exploration','justiceFamily','marketsGovernance','mobile','planner','production','propertyWorld']);
assert.ok(expanded.extensions.every(x=>['planner','exploration'].includes(x.key)?x.sections.length===0:x.sections.length>0));
const extensionState=(await (await req('/api/citizen')).json()).citizen;
const extensionMarket=await (await req('/api/market?city=brookfield')).json();
for(const key of expanded.extensions.map(x=>x.key)){assert.ok(extensionState.extensions[key]);assert.ok(extensionMarket.extensions[key]);assert.equal(extensionState[key],undefined);}
console.log('PASS eight-system catalogs, private/public state boundaries and city-local market integration');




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

 // Isolated remote supplier and buyer; no existing player is charged.
const remote=await req('/api/citizen','POST',{name:'Trade Preview Supplier',cityId:'fairview'},false);
assert.equal(remote.status,201);const remoteCookie=remote.headers.get('set-cookie').split(';')[0];cookie=remoteCookie;
const company=await action('found-business',{name:'Trade Smoke '+crypto.randomUUID().slice(0,8),industry:'retail',amount:10000});
const remoteBusiness=company.businesses[0].id;
await action('stock-business',{businessId:remoteBusiness,quantity:1});
await action('price-business',{businessId:remoteBusiness,price:900});
const newBuyer=await req('/api/citizen','POST',{name:'Trade Preview Buyer',cityId:'brookfield'},false);
assert.equal(newBuyer.status,201);const guestCookie=newBuyer.headers.get('set-cookie').split(';')[0];cookie=guestCookie;
const marketPath='/api/trade/catalog?buyerCity=brookfield&supplierCity=fairview&quantity=1';
const readQuote=async()=>{const result=await req(marketPath);assert.equal(result.status,200);const listing=(await result.json()).listings.find(x=>x.id===remoteBusiness);assert.ok(listing);return listing;};
const oldListing=await readQuote();
assert.equal(oldListing.quote.duration,86400000);assert.ok(oldListing.quote.tariff>0);
const purchase=listing=>({action:'order-intercity',supplierCity:'fairview',businessId:remoteBusiness,industry:'retail',price:listing.price,quantity:1,total:listing.quote.total,commandId:crypto.randomUUID()});
cookie=remoteCookie;const repriced=await action('price-business',{businessId:remoteBusiness,price:950});const companyCash=repriced.businesses[0].balance;
cookie=guestCookie;await sleep(1100);
const stale=await req('/api/action','POST',purchase(oldListing));assert.equal(stale.status,409);
let tradeBuyer=(await (await req('/api/citizen')).json()).citizen;assert.equal(tradeBuyer.cash,25000);
const currentListing=await readQuote(),order=purchase(currentListing);await sleep(1100);
const paidOrder=await req('/api/action','POST',order);assert.equal(paidOrder.status,200);
tradeBuyer=(await paidOrder.json()).citizen;assert.equal(tradeBuyer.cash,25000-currentListing.quote.total);
assert.equal(tradeBuyer.trade.orders.find(x=>x.id===order.commandId).status,'in-transit');
assert.equal(tradeBuyer.trade.shipments.length,1);
const duplicate=await req('/api/action','POST',order);assert.equal(duplicate.status,200);
const repeatedOrder=await duplicate.json();assert.equal(repeatedOrder.replayed,true);assert.equal(repeatedOrder.citizen.cash,tradeBuyer.cash);assert.equal(repeatedOrder.citizen.trade.shipments.length,1);
cookie=remoteCookie;const fulfilled=(await (await req('/api/citizen')).json()).citizen;
assert.equal(fulfilled.businesses[0].stock,0);assert.equal(fulfilled.businesses[0].balance,companyCash+950);
assert.equal(fulfilled.trade.sales.find(x=>x.id===order.commandId).subtotal,950);
await action('business-close',{businessId:remoteBusiness});console.log('PASS cross-border purchases, tariff and freight quote, stale order refund, exactly-once inventory and supplier settlement');
// Account setup is opt-in. Do not log recovery secrets or session cookies.
cookie=guestCookie;
const setup=await req('/api/account/prepare','POST',{});assert.equal(setup.status,200);
const code=(await setup.json()).code;assert.ok(typeof code==='string'&&code.startsWith('FE1.'));
assert.equal((await (await req('/api/citizen')).json()).citizen.accountProtected,false);
const activation=await req('/api/account/activate','POST',{code});assert.equal(activation.status,200);
const activationPayload=await activation.json();assert.equal(activationPayload.protected,true);assert.equal(activationPayload.sessionToken,undefined);
const protectedCookie=activation.headers.get('set-cookie')?.split(';')[0];assert.ok(protectedCookie&&protectedCookie!==guestCookie);
assert.equal((await (await req('/api/citizen')).json()).accountLocked,true);
cookie=protectedCookie;
const protectedState=(await (await req('/api/citizen')).json()).citizen;assert.equal(protectedState.accountProtected,true);assert.equal(protectedState.cash,tradeBuyer.cash);
const recovery=await req('/api/account/recover','POST',{code},false);assert.equal(recovery.status,200);
const recoveredCookie=recovery.headers.get('set-cookie')?.split(';')[0];assert.ok(recoveredCookie&&recoveredCookie!==protectedCookie);
assert.equal((await recovery.json()).sessionToken,undefined);
assert.equal((await (await req('/api/citizen')).json()).accountLocked,true);
cookie=recoveredCookie;const recovered=(await (await req('/api/citizen')).json()).citizen;assert.equal(recovered.life.person.handle,protectedState.life.person.handle);assert.equal(recovered.trade.shipments.length,1);
const logout=await req('/api/account/logout','POST',{});assert.equal(logout.status,200);assert.ok(logout.headers.get('set-cookie')?.includes('Max-Age=0'));assert.equal((await (await req('/api/citizen')).json()).accountLocked,true);
console.log('PASS optional recovery activation, existing progress preserved, session rotation, logout and stale session rejection');
// Live and local integration: isolated citizens in different countries use
// prepaid phones, private messages and a fictional social account.
const receiver=await req('/api/citizen','POST',{name:'Mobile Preview Receiver',cityId:'brookfield'},false);
assert.equal(receiver.status,201);const receiverCookie=receiver.headers.get('set-cookie').split(';')[0];cookie=receiverCookie;
assert.equal((await req('/api/communications')).status,403);
let phoneCitizen=await action('mobile-buy-phone',{model:'basic'});
assert.equal(phoneCitizen.cash,18100);
phoneCitizen=await action('mobile-start-plan',{plan:'starter'});assert.equal(phoneCitizen.cash,16900);assert.equal(phoneCitizen.extensions.mobile.active,true);
const receiverNumber=phoneCitizen.extensions.mobile.number;
cookie=remoteCookie;
phoneCitizen=await action('mobile-buy-phone',{model:'basic'});phoneCitizen=await action('mobile-start-plan',{plan:'starter'});
const senderNumber=phoneCitizen.extensions.mobile.number;
assert.ok(senderNumber!==receiverNumber);
const readComms=async()=>{const r=await req('/api/communications');assert.equal(r.status,200);return (await r.json()).communications;};
const communicate=async(action,extra={},requestId=crypto.randomUUID(),expected=200)=>{
 await sleep(1100);
 const result=await req('/api/communications','POST',{action,...extra,commandId:requestId});
 const payload=await result.json();assert.equal(result.status,expected,action+': '+(payload.error??'unexpected status'));return payload;
};
assert.equal((await readComms()).number,senderNumber);
const sms={number:receiverNumber,text:'FlowEarth preview connectivity check'},smsId=crypto.randomUUID();
const sentSMS=await communicate('send-message',sms,smsId);assert.equal(sentSMS.communications.remainingMessages,59);
const messageId=sentSMS.communications.messages[0].id;
const duplicateSMS=await communicate('send-message',sms,smsId);assert.equal(duplicateSMS.replayed,true);assert.equal(duplicateSMS.communications.remainingMessages,59);
assert.equal(duplicateSMS.communications.messages.length,1);
cookie=receiverCookie;const incoming=await readComms();assert.equal(incoming.messages[0].id,messageId);assert.equal(incoming.unread,1);assert.equal(incoming.messages[0].sender,senderNumber);
await communicate('read-message',{target:messageId});
await communicate('save-contact',{number:senderNumber,alias:'Preview contact'});
await communicate('message-privacy',{policy:'contacts'});
cookie=remoteCookie;assert.ok((await readComms()).messages[0].readAt);
assert.equal((await req('/api/communications','POST',{action:'send-message',...sms,commandId:crypto.randomUUID()},false)).status,401);
assert.equal((await req('/api/communications','POST',{action:'send-message',...sms,commandId:crypto.randomUUID()},true,{Origin:'https://invalid.example'})).status,403);
console.log('PASS ledger-funded smartphones, prepaid service, cross-country private messaging, read receipts, deduplication and auth');
const call=await communicate('call-start',{number:receiverNumber});const callId=call.communications.calls[0].id;
assert.equal(call.communications.calls[0].status,'ringing');assert.equal(call.communications.remainingCalls,9);
cookie=receiverCookie;assert.equal((await readComms()).calls[0].id,callId);
assert.equal((await communicate('call-answer',{target:callId,choice:'accept'})).communications.calls[0].status,'connected');
cookie=remoteCookie;assert.equal((await communicate('call-end',{target:callId})).communications.calls[0].status,'ended');
// Synthetic small JPEG-signature fixture tests the private byte transport; the
// browser independently re-encodes actual photos with its image decoder.
const samplePhoto=Buffer.from([255,216,255,224,0,2,0,0,255,217]).toString('base64');
await sleep(5000);
const photo=await communicate('send-message',{number:receiverNumber,text:'Synthetic photo',image:samplePhoto});const photoId=photo.communications.messages[0].id;
assert.equal(photo.communications.messages[0].hasImage,true);assert.ok(!JSON.stringify(photo).includes(samplePhoto));
cookie=receiverCookie;assert.equal((await communicate('media-read',{target:photoId})).media.data,samplePhoto);
cookie=remoteCookie;const appointment=await action('planner-add',{title:'Synthetic appointment',at:Date.now()+86400000});const apptId=appointment.extensions.planner.appointments[0].id;
assert.equal((await (await req('/api/citizen')).json()).citizen.extensions.planner.appointments[0].id,apptId);
await action('planner-dismiss',{target:'appointment-'+apptId+':'+appointment.extensions.planner.appointments[0].at});
await action('planner-cancel',{target:apptId});
console.log('PASS consent-based call lifecycle, authorized photo retrieval and persistent private appointment controls');
const suffix=crypto.randomUUID().slice(0,8),senderUser='smokea_'+suffix,receiverUser='smokeb_'+suffix;
await communicate('create-profile',{username:senderUser,bio:'Synthetic preview account'});
const posted=await communicate('publish-post',{text:'Synthetic preview post',visibility:'followers'});
const postId=posted.communications.feed.find(p=>p.username===senderUser).id;
cookie=receiverCookie;await communicate('create-profile',{username:receiverUser});
assert.ok(!(await readComms()).feed.some(p=>p.id===postId));
let follow=await communicate('follow',{username:senderUser});assert.ok(follow.communications.feed.some(p=>p.id===postId));
const comment=await communicate('comment-post',{target:postId,text:'Synthetic preview comment'});
assert.ok(comment.communications.feed.find(p=>p.id===postId).comments.some(c=>c.text==='Synthetic preview comment'));
await communicate('like-post',{target:postId});
await communicate('block-user',{username:senderUser});assert.ok(!(await readComms()).feed.some(p=>p.id===postId));
cookie=remoteCookie;await communicate('send-message',sms,crypto.randomUUID(),409);
await communicate('delete-post',{target:postId});
console.log('PASS social accounts, followers-only posts, comments, likes, blocking and author deletion');
// The cross-city government is shared by real players. Live checks only read
// registries and reject unauthorized writes. Local checks can open test ballots.
cookie=remoteCookie;
const civicResponse=await req('/api/government');assert.equal(civicResponse.status,200);
const gov=(await civicResponse.json()).government;
assert.equal(gov.jurisdictions.length,6);assert.ok(gov.jurisdictions.find(j=>j.id==='country:Southland').eligible);assert.ok(!gov.jurisdictions.find(j=>j.id==='country:Northland').eligible);
const residency=await req('/api/residency-terms?from=brookfield&to=fairview');assert.equal(residency.status,200);assert.ok((await residency.json()).terms.fee>=0);
assert.equal((await req('/api/government','GET',undefined,false)).status,401);
const unauthorizedCivic={action:'wg-call-election',scope:'country:Northland',commandId:crypto.randomUUID()};
assert.equal((await req('/api/government','POST',unauthorizedCivic)).status,409);
assert.equal((await req('/api/government','POST',unauthorizedCivic,true,{Origin:'https://invalid.example'})).status,403);
if(['localhost','127.0.0.1'].includes(base.hostname)){
 cookie=firstCookie;
 const election=await req('/api/government','POST',{action:'wg-call-election',scope:'state:Northland:Westridge',commandId:crypto.randomUUID()});
 assert.equal(election.status,200);const ballot=(await election.json()).government.ballots.find(b=>b.scope==='state:Northland:Westridge'&&b.kind==='election');assert.ok(ballot);
 const newVoter=await req('/api/citizen','POST',{name:'Regional Preview Voter',cityId:'millhaven'},false);assert.equal(newVoter.status,201);cookie=newVoter.headers.get('set-cookie').split(';')[0];
 const shared=(await (await req('/api/government')).json()).government.ballots.find(b=>b.id===ballot.id);assert.ok(shared?.eligible);
 const nomination=await req('/api/government','POST',{action:'wg-nominate',ballot:ballot.id,commandId:crypto.randomUUID()});assert.equal(nomination.status,200);
 cookie=firstCookie;const candidates=(await (await req('/api/government')).json()).government.ballots.find(b=>b.id===ballot.id).candidates;
 assert.equal(candidates[0].name,'Regional Preview Voter');await sleep(1100);assert.equal((await req('/api/government','POST',{action:'wg-vote',ballot:ballot.id,choice:candidates[0].handle,commandId:crypto.randomUUID()})).status,409);
 console.log('PASS actual cross-city election registry and nominations; voting-window enforcement');
}
console.log('PASS national/state jurisdiction registry, residency terms and authenticated electorate boundaries');
if(['localhost','127.0.0.1'].includes(base.hostname)){
 const offender=await req('/api/citizen','POST',{name:'Court Preview Tester',cityId:'oakridge'},false);assert.equal(offender.status,201);cookie=offender.headers.get('set-cookie').split(';')[0];
 const offense=await action('world-take-supply',{product:'food'});const caseId=offense.extensions.civicJustice.cases[0].id;assert.equal(offense.extensions.civicJustice.cases[0].status,'hearing');assert.equal(offense.life.inventory.hospitality,1);
 await action('cj-answer',{caseId,choice:'contest'});await reject('cj-pay',{caseId,amount:1});
 console.log('PASS verified game offense, court response and pre-judgment payment rejection');
}

// Two synthetic companies share a local B2B component sale, then close cleanly.
const factoryRegistration=await req('/api/citizen','POST',{name:'Factory Preview Owner',cityId:'millhaven'},false);assert.equal(factoryRegistration.status,201);
const factoryCookie=factoryRegistration.headers.get('set-cookie').split(';')[0];cookie=factoryCookie;
const factoryState=await action('found-business',{name:'Factory Smoke '+crypto.randomUUID().slice(0,8),industry:'manufacturing',amount:10000});
const factoryId=factoryState.businesses[0].id;
let raw=await action('production-buy-materials',{businessId:factoryId,quantity:1});
assert.equal(raw.extensions.production.companies[0].raw,1);assert.ok(raw.businesses[0].balance<10000);
if(['localhost','127.0.0.1'].includes(base.hostname)){
 const queued=await action('production-start',{businessId:factoryId,quantity:1});assert.equal(queued.extensions.production.batches[0].status,'queued');assert.equal(queued.businesses[0].stock,0);
}else await action('production-discard-inputs',{businessId:factoryId});
await action('stock-business',{businessId:factoryId,quantity:1});
const offerCompany=await action('production-set-wholesale',{businessId:factoryId,price:1200});const factoryBalance=offerCompany.businesses[0].balance;
const shopRegistration=await req('/api/citizen','POST',{name:'Assembly Preview Owner',cityId:'millhaven'},false);assert.equal(shopRegistration.status,201);cookie=shopRegistration.headers.get('set-cookie').split(';')[0];
const shopState=await action('found-business',{name:'Assembly Smoke '+crypto.randomUUID().slice(0,8),industry:'retail',amount:10000});const shopId=shopState.businesses[0].id;
const wholesale=(await (await req('/api/market?city=millhaven')).json()).extensions.production.wholesale.find(x=>x.id===factoryId);assert.equal(wholesale.price,1200);
await reject('production-buy-components',{businessId:shopId,supplierId:factoryId,quantity:1,price:1100});
const assembly=await action('production-buy-components',{businessId:shopId,supplierId:factoryId,quantity:1,price:1200});assert.equal(assembly.extensions.production.companies[0].components,1);assert.equal(assembly.businesses[0].balance,8800);
await action('production-discard-inputs',{businessId:shopId});await action('business-close',{businessId:shopId});
cookie=factoryCookie;
const sold=(await (await req('/api/citizen')).json()).citizen;assert.equal(sold.businesses[0].balance,factoryBalance+1200);assert.equal(sold.businesses[0].stock,0);
if(!['localhost','127.0.0.1'].includes(base.hostname))await action('business-close',{businessId:factoryId});
console.log('PASS finite factory material procurement, quoted business-to-business sale, inventory and company-ledger settlement');

// Character customization and position checkpoints use authoritative state.
const wardrobeBefore=(await (await req('/api/citizen')).json()).citizen;
const dressed=await action('avatar-style',{skin:'olive',hair:'wave',hairColor:'black'});
assert.deepEqual(dressed.extensions.exploration.avatar,{skin:'olive',hair:'wave',hairColor:'black',outfit:wardrobeBefore.extensions.exploration.avatar.outfit});
const purchased=await action('avatar-buy',{outfit:'weekend'});assert.equal(purchased.cash,dressed.cash-2400);assert.equal(purchased.extensions.exploration.avatar.outfit,'weekend');
const district=dressed.extensions.propertyWorld.location;
const checkpoint=await action('street-save',{district,x:3,y:2});
assert.deepEqual(checkpoint.extensions.exploration.checkpoint,{city:checkpoint.cityId,district,x:3,y:2});
await reject('avatar-equip',{outfit:'formal'});
const persisted=(await (await req('/api/citizen')).json()).citizen;
assert.equal(persisted.extensions.exploration.avatar.hair,'wave');assert.ok(persisted.extensions.exploration.wardrobe.includes('weekend'));
assert.equal(persisted.extensions.exploration.checkpoint.y,2);
console.log('PASS persistent character style and authoritative district checkpoint');
