import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCitizen, parseAction, transition, settleEmployment, normalizeCitizen, publicCitizen, nextAlarm, CITIES, JOBS, COLLEGE, BANK_PRODUCTS, DAY } from './game.mjs';
import { makeSchedule, dayEarnings, weeklyHours, initialCareer, jobById } from './jobs.mjs';
import { renderPage } from './ui.mjs';
const modules=Object.fromEntries(['work','rest','bank','raise','promotion','learning','pay','stat','benefits','assessment'].map(name=>[name,new WebAssembly.Module(readFileSync(new URL('./build/'+name+'.wasm',import.meta.url)))]));
const start=1700000000000;
const citizen=()=>createCitizen('Test Citizen','brookfield',start);
const act=(c,action,extra={},day=0)=>transition(modules,c,{action,...extra},start+day*DAY);
const hire=(c,id='retail',method='card',day=0)=>act(c,'choose-job',{jobId:id,payMethod:method},day).citizen;
const settle=(c,days)=>settleEmployment(modules,c,start+days*DAY);
const view=(c,days=0)=>publicCitizen(c,start+days*DAY);
test('registration begins unemployed with no bank account or wages',()=>{
 const c=citizen();assert.equal(c.cash,25000);assert.equal(c.bank,0);assert.deepEqual(c.accounts,{});assert.equal(c.jobId,null);assert.equal(view(c).employment,null);
 assert.equal(act(c,'work').status,'daily pay');assert.throws(()=>createCitizen('<script>','brookfield'),TypeError);
});
test('realistic sample occupations, weekly/biweekly, and distinct wages',()=>{
 assert.equal(JOBS.length,14);assert.equal(JOBS.reduce((s,j)=>s+j.roles.length,0),56);assert.equal(COLLEGE.length,5);
 assert.equal(view(hire(citizen(),'retail')).employment.hourly,1350);
 assert.equal(view(hire(citizen(),'technology')).employment.hourly,1800);
 assert.equal(view(hire(citizen(),'logistics')).employment.payDays,7);
 assert.equal(view(hire(citizen(),'retail')).employment.payDays,14);
 assert.equal(view(hire(citizen(),'retail')).employment.nextPayAt,start+14*DAY);
});
test('no regular paycheck before payday, daily accumulation and stats are idempotent',()=>{
 const hired=hire(citizen());assert.equal(nextAlarm(hired,start),start+DAY);
 const before=settleEmployment(modules,hired,start+DAY-1);assert.equal(before.payroll.net,0);
 let c=settle(hired,1);assert.equal(c.payroll.net,9720);assert.equal(c.payCard,0);assert.deepEqual(c.stats,{service:3,communication:2,sales:1});
 assert.deepEqual(settle(c,1),c);c=settle(c,7);assert.equal(c.payCard,0);assert.equal(c.payroll.net,29160);
 c=settle(c,14);assert.ok(c.payCard>29160);assert.equal(c.payroll.net,0);assert.equal(c.payroll.nextPayAt,start+28*DAY);assert.deepEqual(settle(c,14),c);
});
test('weekly pay, one-time sign-on bonus, earned wage advance deducted exactly',()=>{
 let c=hire(citizen(),'logistics','card');assert.equal(c.payCard,5000);
 c=settle(c,1);const available=Math.floor(c.payroll.net*.4);
 assert.equal(act(c,'advance-pay',{amount:available+1},1).status,'advance limit');
 c=act(c,'advance-pay',{amount:available},1).citizen;assert.equal(c.payCard,5000+available);
 assert.equal(act(c,'advance-pay',{amount:1},1).status,'advance limit');
 const noAdvance=settle(hire(citizen(),'logistics','card'),7);
 c=settle(c,7);assert.equal(c.payCard,noAdvance.payCard);assert.equal(c.payroll.advanced,0);
 c=act(c,'resign',{},7).citizen;c=hire(c,'logistics','card',7);assert.equal(c.payCard,noAdvance.payCard);
});
test('bank products and direct deposit preserve opening money and separate accounts',()=>{
 assert.equal(BANK_PRODUCTS.length,6);
 let c=act(citizen(),'open-account',{productId:'northland-checking'}).citizen;
 assert.equal(c.cash,24500);assert.equal(c.bank,500);
 c=act(c,'open-account',{productId:'foundation-savings'}).citizen;assert.equal(c.bank,3000);assert.equal(c.cash,22000);
 assert.equal(act(c,'choose-job',{jobId:'logistics',payMethod:'bank:foundation-savings'}).status,'pay method');
 c=hire(c,'logistics','bank:northland-checking');assert.equal(c.accounts['northland-checking'].balance,5500);
 c=settle(c,7);assert.ok(c.accounts['northland-checking'].balance>5500);assert.equal(c.payCard,0);
 const balance=c.accounts['northland-checking'].balance;c=act(c,'withdraw',{accountId:'northland-checking',amount:1000},7).citizen;assert.equal(c.accounts['northland-checking'].balance,balance-1000);assert.equal(c.cash,23000);
});
test('paper check payout and cashing, paycard withdrawal',()=>{
 let c=hire(citizen(),'logistics','check');assert.equal(c.checks.balance,5000);c=settle(c,7);
 const previous=c.cash,checks=c.checks.balance;assert.ok(checks>5000);c=act(c,'cash-check',{},7).citizen;assert.equal(c.cash,previous+checks);assert.equal(c.checks.count,0);assert.equal(act(c,'cash-check',{},7).status,'no checks');
});
test('retiring job preserves earned unpaid wages until previous regular payday',()=>{
 let c=settle(hire(citizen(),'logistics','card'),1),owed=c.payroll.net;
 c=hire(c,'retail','check',1);assert.equal(c.pendingPayroll.length,1);assert.equal(c.pendingPayroll[0].dueAt,start+7*DAY);assert.equal(c.pendingPayroll[0].net,owed);
 c=settle(c,7);assert.equal(c.pendingPayroll.length,0);assert.equal(c.payCard,5000+owed);assert.equal(c.checks.balance,0);
});
test('job-specific stats and performance drive scheduled max 56, availability restricts future weekly schedule',()=>{
 let c=hire(citizen(),'retail');assert.equal(c.payroll.weeklyHours,24);
 let tech=settle(hire(citizen(),'technology'),1);assert.equal(tech.stats.technical,3);assert.equal(tech.stats.service,undefined);
 c=act(c,'set-availability',{availability:[0,8,8,8,8,8,0]},1).citizen;assert.equal(c.payroll.schedule.reduce((a,b)=>a+b),24);
 c=settle(c,7);assert.equal(c.payroll.weeklyHours,56);assert.equal(c.payroll.schedule.reduce((a,b)=>a+b),40);
 assert.equal(weeklyHours(100,'hourly'),56);assert.equal(makeSchedule(start,[0,0,0,0,0,0,0],56).reduce((a,b)=>a+b),0);
});
test('hourly overtime at 1.5x over 40-hour workweek; salaried weekly pay fixed',()=>{
 const job=jobById('retail'),city=CITIES[1],profile=initialCareer();
 assert.deepEqual(dayEarnings(job,profile,city,{weekDay:5,schedule:[8,8,8,8,8,8,8],hoursWorked:40}),{gross:18000,tax:2700,net:15300,hours:8});
 const salaried=jobById('engineering');
 let gross=0;for(let i=0;i<7;i++)gross+=dayEarnings(salaried,profile,city,{weekDay:i,schedule:[8,8,8,8,8,0,0],hoursWorked:0}).gross;assert.equal(gross,3200*40);
});
test('72-hour review gate, stats and training determine raises and promotions',()=>{
 let c=hire(citizen(),'retail');
 assert.equal(act(c,'raise',{},2).status,'review time');c=act(c,'raise',{},3).citizen;assert.equal(view(c,3).employment.hourly,1395);
 assert.equal(act(c,'promotion',{},4).status,'review time');
 c=act(c,'train',{},3).citizen;assert.equal(c.careerProfiles.retail.training,1);assert.equal(act(c,'train',{},3).status,'learning time');
 c=act(c,'promotion',{},6).citizen;assert.equal(view(c,6).employment.title,'Shift supervisor');assert.equal(c.nextReviewAt,start+9*DAY);
});
test('college gates professional jobs, daily study credits and tuition',()=>{
 let c=citizen();assert.equal(act(c,'choose-job',{jobId:'engineering',payMethod:'card'}).status,'degree');
 c=act(c,'college-enroll',{programId:'engineering'}).citizen;c=act(c,'college-study',{},0).citizen;assert.equal(c.college.engineering.credits,1);assert.equal(c.cash,20500);assert.equal(act(c,'college-study',{},0).status,'learning time');
 // Test a valid persisted education record at the final credit, without waiting real days.
 c={...c,cash:100000,energy:100,college:{engineering:{credits:11,graduatedAt:null}}};
 c=act(c,'college-study',{},1).citizen;assert.ok(c.college.engineering.graduatedAt);
 c=hire(c,'engineering','card',1);assert.equal(view(c,1).employment.basis,'salary');assert.equal(view(c,1).employment.title,'Junior engineer');
});
test('management schedule approval and missed deadline penalty affect performance',()=>{
 let c=hire(citizen(),'hospitality');
 c.careerProfiles.hospitality.level=2;c.stats.service=90;c.stats.organization=90;c.stats.leadership=90;
 assert.ok(view(c).employment.manager);
 const approved=act(c,'approve-schedule',{},0).citizen;
 assert.equal(view(approved).employment.manager.approved,true);
 assert.equal(settle(approved,7).careerProfiles.hospitality.managerPenalty,0);
 const missed=settle(c,7);assert.equal(missed.careerProfiles.hospitality.managerPenalty,15);assert.equal(view(missed,7).employment.performance,85);
});
test('previous citizens preserve balances, training, achievements, and start timed payroll on migration',()=>{
 const old={name:'Legacy',cityId:'brookfield',cash:98765,bank:2500,energy:65,reputation:12,jobId:'retail',careerProfiles:{retail:{level:1,raises:1,shiftsAtLevel:3,shiftsSinceRaise:1,totalShifts:7,training:1,education:2}},lastActionAt:0,activity:[]};
 const c=normalizeCitizen(old,start);assert.equal(c.cash,98765);assert.equal(c.bank,2500);assert.equal(c.accounts['legacy-savings'].balance,2500);assert.equal(c.reputation,12);assert.equal(c.careerProfiles.retail.totalDays,7);assert.equal(c.careerProfiles.retail.education,2);assert.equal(c.payroll.lastAccruedAt,start);assert.equal(c.payroll.net,0);assert.equal(view(c).employment.title,'Shift supervisor');assert.equal(c.payMethod.kind,'check');
 assert.deepEqual(normalizeCitizen(c,start+DAY),c);
});
test('time catchup is bounded and preserves cursors for large gaps',()=>{
 let c=hire(citizen(),'retail');c=settle(c,40);assert.equal(c.payroll.lastAccruedAt,start+28*DAY);assert.equal(nextAlarm(c,start+40*DAY),start+40*DAY+1000);c=settle(c,40);assert.equal(c.payroll.lastAccruedAt,start+40*DAY);assert.deepEqual(settle(c,40),c);
});
test('invalid inputs rejected and browser script parses',()=>{
 for(const a of [{action:'hack'},{action:'choose-job',jobId:'bad'},{action:'advance-pay',amount:-1},{action:'set-availability',availability:[9,0,0,0,0,0,0]}])assert.throws(()=>parseAction(a),TypeError);
 const html=renderPage('test');assert.match(html,/Employer payroll app/);new Function(html.match(/<script nonce="test">([\s\S]*?)<\/script>/)[1]);
});

import {DatabaseSync} from 'node:sqlite';
import {CityEconomy,EMPLOYER_CAPITAL,parseBusinessAction} from './economy.mjs';
const alice='a'.repeat(64),bob='b'.repeat(64),businessId='12345678-1234-4123-8123-123456789abc';
function cityStore(){
 const db=new DatabaseSync(':memory:');
 const api={exec:(q,...params)=>db.prepare(q).all(...params)};
 const economy=new CityEconomy(api,modules);
 const txn=fn=>{db.exec('BEGIN');try{const value=fn();db.exec('COMMIT');return value;}catch(err){db.exec('ROLLBACK');throw err;}};
 txn(()=>economy.init(start));return {db,economy,txn};
}
const totalInCity=e=>e.one('SELECT SUM(balance) AS amount FROM accounts').amount;
test('shared ledger creates finite city capital and idempotently imports existing citizens and pay escrow',()=>{
 const {economy:e,txn}=cityStore();
 const old=settle(hire(citizen(),'logistics','card'),1);
 txn(()=>e.import(alice,old,start+DAY));txn(()=>e.import(alice,old,start+DAY));
 assert.equal(e.balance('wallet:'+alice),30000);
 assert.equal(e.balance('payroll-escrow:'+alice),old.payroll.net);
 assert.equal(e.market().citizens,1);assert.equal(totalInCity(e),100000000000);
});
test('two citizens share actual employer budget; daily gross is reserved with withholding; weekly payday moves escrow only once',()=>{
 const {economy:e,txn}=cityStore();
 for(const id of [alice,bob]){
  txn(()=>e.import(id,citizen(),start));
  assert.equal(txn(()=>e.action(id,e.load(id),{action:'choose-job',jobId:'logistics',payMethod:'card'},start+1000,businessId)).status,200);
 }
 assert.equal(e.market().employers.find(j=>j.industry==='logistics').employees,2);
 const initial=e.balance('employer:logistics');assert.equal(initial,EMPLOYER_CAPITAL-10000);
 for(const id of [alice,bob])txn(()=>e.settle(id,e.load(id),start+DAY+1000));
 const a=e.load(alice),gross=a.payroll.gross;
 assert.equal(e.balance('employer:logistics'),initial-gross*2);
 assert.equal(e.balance('treasury'),a.payroll.tax*2);
 assert.equal(e.balance('payroll-escrow:'+alice),a.payroll.net);
 const amount=Math.floor(a.payroll.net*.4),result=txn(()=>e.action(alice,a,{action:'advance-pay',amount},start+DAY+2000,businessId));
 assert.equal(result.status,200);assert.equal(e.balance('payroll-escrow:'+alice),a.payroll.net-amount);
 const at=start+7*DAY+2000;for(const id of [alice,bob])txn(()=>e.settle(id,e.load(id),at));
 const paid=e.load(alice);assert.equal(paid.payroll.net,0);assert.equal(e.balance('payroll-escrow:'+alice),0);
 const count=e.one('SELECT COUNT(*) AS n FROM journal').n;
 txn(()=>e.settle(alice,e.load(alice),at));assert.equal(e.one('SELECT COUNT(*) AS n FROM journal').n,count);
 assert.equal(totalInCity(e),100000000000);
});
test('funding shortages do not create wages or lose the accrual cursor',()=>{
 const {economy:e,txn}=cityStore();txn(()=>e.import(alice,citizen(),start));
 txn(()=>e.action(alice,e.load(alice),{action:'choose-job',jobId:'retail',payMethod:'card'},start+1000,businessId));
 txn(()=>e.transfer('employer:retail','opening-reserve',e.balance('employer:retail'),start+2000,'test funding depletion'));
 const c=txn(()=>e.settle(alice,e.load(alice),start+DAY+1000));assert.equal(c.payroll.net,0);assert.equal(c.payrollBlocked,true);assert.equal(c.payroll.lastAccruedAt,start+1000);
 assert.equal(totalInCity(e),100000000000);
});
test('businesses use founder cash, enforce ownership and unique local names, separate funds, draw and contribute atomically',()=>{
 const {economy:e,txn}=cityStore();
 txn(()=>e.import(alice,citizen(),start));txn(()=>e.import(bob,citizen(),start));
 const a=parseBusinessAction({action:'found-business',name:'Maple Supply',industry:'retail',amount:10000});
 const created=txn(()=>e.action(alice,e.load(alice),a,start+1000,businessId));assert.equal(created.status,200);assert.equal(created.citizen.cash,15000);
 assert.equal(created.citizen.businesses[0].balance,10000);assert.equal(e.market().businesses[0].name,'Maple Supply');assert.equal(e.public(e.load(bob),bob,start).businesses.length,0);
 assert.equal(txn(()=>e.action(bob,e.load(bob),a,start+2000,crypto.randomUUID())).status,409);
 assert.equal(txn(()=>e.action(bob,e.load(bob),{action:'business-draw',businessId,amount:1},start+2000,crypto.randomUUID())).status,409);
 assert.equal(txn(()=>e.action(alice,e.load(alice),{action:'business-contribute',businessId,amount:5000},start+3000,crypto.randomUUID())).status,200);
 const drawn=txn(()=>e.action(alice,e.load(alice),{action:'business-draw',businessId,amount:2000},start+5000,crypto.randomUUID()));
 assert.equal(drawn.citizen.cash,12000);assert.equal(drawn.citizen.businesses[0].balance,13000);
 assert.equal(totalInCity(e),100000000000);
 const before=e.load(alice);
 assert.throws(()=>txn(()=>{e.transfer('wallet:'+alice,'business:'+businessId,1,start,'test interruption');throw Error('rollback');}));
 assert.deepEqual(e.load(alice),before);assert.equal(e.balance('business:'+businessId),13000);
});
test('player-owned companies create jobs, hire another citizen and fund payroll from company capital',()=>{
 const {economy:e,txn}=cityStore();
 txn(()=>e.import(alice,{...citizen(),cash:150000},start));txn(()=>e.import(bob,citizen(),start));
 const created=txn(()=>e.action(alice,e.load(alice),{action:'found-business',name:'Maple Retail',industry:'retail',amount:100000},start+1000,businessId));
 assert.equal(created.status,200);
 const open=txn(()=>e.action(alice,e.load(alice),{action:'business-hiring',businessId,positions:1},start+2000,crypto.randomUUID()));
 assert.equal(open.status,200);
 const hireOrder={action:'choose-job',jobId:'retail',payMethod:'card',employerId:businessId};
 const hired=txn(()=>e.action(bob,e.load(bob),hireOrder,start+3000,crypto.randomUUID()));
 assert.equal(hired.status,200);assert.equal(hired.citizen.employerName,'Maple Retail');assert.equal(e.employees(businessId),1);
 const cityEmployer=e.balance('employer:retail'),before=e.balance('business:'+businessId);
 txn(()=>e.settle(bob,e.load(bob),start+DAY+3000));
 const c=e.load(bob);assert.equal(e.balance('business:'+businessId),before-c.payroll.gross);assert.equal(e.balance('employer:retail'),cityEmployer);
 assert.equal(txn(()=>e.action(alice,e.load(alice),{action:'business-draw',businessId,amount:e.balance('business:'+businessId)},start+DAY+4000,crypto.randomUUID())).status,409);
 assert.equal(txn(()=>e.action(alice,e.load(alice),{action:'business-hiring',businessId,positions:0},start+DAY+5000,crypto.randomUUID())).status,409);
 txn(()=>e.action(bob,e.load(bob),{action:'resign'},start+DAY+5000,crypto.randomUUID()));
 assert.equal(e.employees(businessId),0);
 const final=e.load(bob).pendingPayroll[0];assert.ok(final.net>0);
 txn(()=>e.settle(bob,e.load(bob),start+14*DAY+5000));assert.equal(e.load(bob).payCard,final.net);
 assert.equal(totalInCity(e),100000000000);
});
test('manual attendance records actual hourly minutes and penalizes missing a scheduled shift',()=>{
 let c=hire(citizen(),'retail','card');c=act(c,'attendance-mode',{manual:true}).citizen;
 c=settle(c,1);assert.equal(view(c,1).employment.attendance.mode,'manual');const day1=c.payroll.net;
 const day2=start+DAY;
 c=transition(modules,c,{action:'clock-in'},day2+3600000).citizen;
 c=transition(modules,c,{action:'clock-out'},day2+5*3600000).citizen;
 c=settle(c,2);assert.equal(c.payroll.net-day1,4860);
 assert.equal(c.careerProfiles.retail.attendance.workedMinutes,720);
 const earned=c.payroll.net;c=settle(c,3);
 assert.equal(c.payroll.net,earned);assert.equal(c.careerProfiles.retail.attendance.noShows,1);
 assert.ok(c.careerProfiles.retail.attendance.penalty>=10);
});
test('paid leave requires accrued leave; hourly PTO is paid and does not count as overtime work',()=>{
 let c=hire(citizen(),'retail','card');
 assert.equal(act(c,'use-pto').status,'leave balance');
 c.careerProfiles.retail.attendance={workedMinutes:12000,ptoMinutes:480,sickMinutes:0,noShows:0,callouts:0,penalty:0,warnings:0};
 c=act(c,'use-pto').citizen;c=settle(c,1);
 assert.equal(c.payroll.net,9720);assert.equal(c.payroll.hoursWorked,0);assert.equal(c.careerProfiles.retail.attendance.ptoMinutes,0);
 c=act(c,'call-out',{},1).citizen;c=settle(c,2);assert.equal(c.payroll.net,9720);
 assert.equal(c.careerProfiles.retail.attendance.callouts,1);
});

import {parseLifeAction,taxAt} from './life.mjs';
test('wholesale goods and real player shop purchases conserve funds and update inventory',()=>{
 const {economy:e,txn}=cityStore();txn(()=>e.import(alice,citizen(),start));txn(()=>e.import(bob,citizen(),start));
 const a=(id,command,t=1)=>txn(()=>e.action(id,e.load(id),parseLifeAction(command)??command,start+t*1000,crypto.randomUUID()));
 const founded=txn(()=>e.action(alice,e.load(alice),{action:'found-business',name:'Cafe Maple',industry:'hospitality',amount:10000},start+1000,businessId));assert.equal(founded.status,200);
 assert.equal(a(alice,{action:'stock-business',businessId,quantity:10},2).status,200);
 assert.equal(a(alice,{action:'price-business',businessId,price:800},3).status,200);
 assert.equal(a(bob,{action:'buy-goods',businessId,quantity:2,price:799},4).status,409);
 const sale=a(bob,{action:'buy-goods',businessId,quantity:2,price:800},5);
 assert.equal(sale.status,200);assert.equal(sale.citizen.cash,23400);assert.equal(sale.citizen.life.inventory.hospitality,2);assert.equal(e.balance('business:'+businessId),8100);assert.equal(e.balance('wholesale-provider'),3500);
 const used=a(bob,{action:'consume-goods',industry:'hospitality'},6);assert.equal(used.citizen.life.inventory.hospitality,1);
 assert.equal(totalInCity(e),100000000000);
});
test('monthly leases reserve deposits, accrue unpaid rent, and return deposits less arrears',()=>{
 const {economy:e,txn}=cityStore();txn(()=>e.import(alice,citizen(),start));
 const action=(command,now)=>txn(()=>e.action(alice,e.load(alice),parseLifeAction(command),now,crypto.randomUUID()));
 let result=action({action:'rent-home',home:'room'},start+1000);assert.equal(result.status,200);assert.equal(result.citizen.cash,3000);
 assert.equal(e.balance('housing-deposit:'+alice),10000);assert.equal(e.market().rentals[0].available,499);
 const at=start+30*DAY+1000;txn(()=>e.settle(alice,e.load(alice),at));assert.equal(e.load(alice).life.arrears,12000);
 result=action({action:'leave-home'},at+1000);assert.equal(result.citizen.life.arrears,2000);assert.equal(result.citizen.life.home,null);assert.equal(e.market().rentals[0].available,500);
 assert.equal(totalInCity(e),100000000000);
});
test('municipal bonds mature after thirty days and redeem from actual treasury funds',()=>{
 const {economy:e,txn}=cityStore();txn(()=>e.import(alice,citizen(),start));
 txn(()=>e.transfer('opening-reserve','treasury',10000,start,'test treasury funding'));
 const order=txn(()=>e.action(alice,e.load(alice),parseLifeAction({action:'buy-bond',amount:10000}),start+1000,businessId));
 assert.equal(order.status,200);assert.equal(order.citizen.cash,15000);
 const redeem=parseLifeAction({action:'redeem-bond',bondId:businessId});
 assert.equal(txn(()=>e.action(alice,e.load(alice),redeem,start+DAY,crypto.randomUUID())).status,409);
 const paid=txn(()=>e.action(alice,e.load(alice),redeem,start+30*DAY+1000,crypto.randomUUID()));
 assert.equal(paid.citizen.cash,25300);assert.equal(e.balance('treasury'),9700);assert.equal(totalInCity(e),100000000000);
});
test('binding city tax referendum requires two votes and applies only from finalization',()=>{
 const {economy:e,txn}=cityStore();txn(()=>e.import(alice,citizen(),start));txn(()=>e.import(bob,citizen(),start));
 const action=(id,command,at,uuid=crypto.randomUUID())=>txn(()=>e.action(id,e.load(id),parseLifeAction(command),at,uuid));
 assert.equal(action(alice,{action:'propose-tax',percent:12},start+1000,businessId).status,200);
 assert.equal(action(alice,{action:'vote-tax',ballotId:businessId,choice:'yes'},start+2000).status,200);
 assert.equal(action(bob,{action:'vote-tax',ballotId:businessId,choice:'yes'},start+2000).status,200);
 assert.equal(action(alice,{action:'finalize-ballot',ballotId:businessId},start+DAY).status,409);
 const at=start+3*DAY+1000;assert.equal(action(alice,{action:'finalize-ballot',ballotId:businessId},at).status,200);
 assert.equal(taxAt(e,10,at-1),10);assert.equal(taxAt(e,10,at),12);
});
test('local elections establish a mayoral term; only candidates can receive votes',()=>{
 const {economy:e,txn}=cityStore();txn(()=>e.import(alice,citizen(),start));txn(()=>e.import(bob,citizen(),start));
 const action=(id,command,at,uuid=crypto.randomUUID())=>txn(()=>e.action(id,e.load(id),parseLifeAction(command),at,uuid));
 const handle=e.public(e.load(alice),alice,start).life.person.handle;
 assert.equal(action(alice,{action:'start-election'},start+1000,businessId).status,200);
 for(const id of [alice,bob])assert.equal(action(id,{action:'vote-election',ballotId:businessId,candidate:handle},start+2000).status,200);
 const at=start+3*DAY+1000;assert.equal(action(bob,{action:'finalize-ballot',ballotId:businessId},at).status,200);
 assert.equal(e.market(null,at).mayor.handle,handle);
});
test('marriage requires mutual consent, will registers a beneficiary, civil settlement transfers actual money',()=>{
 const {economy:e,txn}=cityStore();txn(()=>e.import(alice,citizen(),start));txn(()=>e.import(bob,citizen(),start));
 const action=(id,command,at,uuid=crypto.randomUUID())=>txn(()=>e.action(id,e.load(id),parseLifeAction(command),at,uuid));
 const aliceHandle=e.public(e.load(alice),alice,start).life.person.handle,bobHandle=e.public(e.load(bob),bob,start).life.person.handle;
 assert.equal(action(alice,{action:'propose-marriage',person:bobHandle},start+1000,businessId).status,200);
 assert.equal(action(alice,{action:'answer-marriage',requestId:businessId,accept:true},start+2000).status,409);
 assert.equal(action(bob,{action:'answer-marriage',requestId:businessId,accept:true},start+2000).status,200);
 assert.equal(e.public(e.load(alice),alice,start).life.spouse.handle,bobHandle);
 assert.equal(action(alice,{action:'set-will',person:bobHandle,percent:75},start+3000).citizen.life.will.percent,75);
 assert.equal(action(alice,{action:'divorce'},start+4000).citizen.life.spouse,null);
 const claim=crypto.randomUUID();assert.equal(action(alice,{action:'file-claim',person:bobHandle,amount:2000,claimType:'debt'},start+5000,claim).status,200);
 assert.equal(action(bob,{action:'answer-claim',claimId:claim,choice:'contest'},start+6000).status,200);
 const paid=action(bob,{action:'answer-claim',claimId:claim,choice:'settle'},start+7000);
 assert.equal(paid.status,200);assert.equal(paid.citizen.cash,23000);assert.equal(e.load(alice).cash,26500);assert.equal(e.balance('treasury'),500);
 assert.equal(totalInCity(e),100000000000);
});
import {prepareMove,acceptMove,finishMove,cancelMove,pendingMove} from './life.mjs';
test('relocation freezes source funds, transfers via paired reserves, preserves identity, and retries without duplicate credit',()=>{
 const src=cityStore(),dst=cityStore(),s=src.economy,d=dst.economy;
 src.txn(()=>s.import(alice,{...citizen(),cash:100000},start));src.txn(()=>s.settle(alice,s.load(alice),start));
 const handle=s.public(s.load(alice),alice,start).life.person.handle;
 const applied=src.txn(()=>s.action(alice,s.load(alice),parseLifeAction({action:'apply-residency',destination:'southport'}),start+1000,crypto.randomUUID()));
 assert.equal(applied.status,200);assert.equal(applied.citizen.cash,92500);
 assert.equal(src.txn(()=>prepareMove(s,alice,businessId,'southport',start+DAY)).status,409);
 const at=start+3*DAY+1000,prepared=src.txn(()=>prepareMove(s,alice,businessId,'southport',at));
 assert.equal(prepared.status,200);assert.equal(prepared.handle,handle);assert.equal(prepared.snapshot.cityId,'southport');
 assert.ok(pendingMove(s,alice));assert.equal(s.market().directory.length,0);
 assert.equal(src.txn(()=>s.action(alice,s.load(alice),{action:'rest'},at+1000,crypto.randomUUID())).status,409);
 assert.equal(dst.txn(()=>acceptMove(d,alice,businessId,prepared.snapshot,handle,at)).status,200);
 const journal=d.one('SELECT COUNT(*) AS n FROM journal').n;
 assert.equal(dst.txn(()=>acceptMove(d,alice,businessId,prepared.snapshot,handle,at)).status,200);
 assert.equal(d.one('SELECT COUNT(*) AS n FROM journal').n,journal);
 assert.equal(src.txn(()=>finishMove(s,alice,businessId,at)).status,200);assert.equal(src.txn(()=>finishMove(s,alice,businessId,at)).status,200);
 assert.equal(s.load(alice),null);assert.equal(s.balance('wallet:'+alice),0);assert.equal(d.load(alice).cash,92500);
 assert.equal(d.public(d.load(alice),alice,at).life.person.handle,handle);assert.equal(d.load(alice).life.citizenship,'Northland');
 assert.equal(totalInCity(s)+totalInCity(d),200000000000);
 const naturalize=parseLifeAction({action:'naturalize'});
 assert.equal(dst.txn(()=>d.action(alice,d.load(alice),naturalize,at+DAY,crypto.randomUUID())).status,409);
 const citizenized=dst.txn(()=>d.action(alice,d.load(alice),naturalize,at+30*DAY,crypto.randomUUID()));
 assert.equal(citizenized.status,200);assert.equal(citizenized.citizen.life.citizenship,'Southland');
});
test('failed destination funding can cancel prepared relocation without losing source balances',()=>{
 const src=cityStore(),s=src.economy;src.txn(()=>s.import(alice,citizen(),start));src.txn(()=>s.settle(alice,s.load(alice),start));
 src.txn(()=>s.action(alice,s.load(alice),parseLifeAction({action:'apply-residency',destination:'cedar-lake'}),start+1000,crypto.randomUUID()));
 const at=start+DAY+1000;assert.equal(src.txn(()=>prepareMove(s,alice,businessId,'cedar-lake',at)).status,200);
 assert.equal(src.txn(()=>cancelMove(s,alice,businessId)).status,200);assert.equal(pendingMove(s,alice),null);
 assert.equal(s.load(alice).cash,22500);assert.equal(s.balance('wallet:'+alice),22500);
 assert.equal(src.txn(()=>prepareMove(s,alice,businessId,'cedar-lake',at)).status,409);
 assert.equal(totalInCity(s),100000000000);
});
import {parseFinanceAction,nextFinanceDue} from './finance.mjs';
test('finite bank lending, qualification, scheduled installments, missed payment credit consequences, and manual payoff',()=>{
 const {economy:e,txn}=cityStore();txn(()=>e.import(alice,citizen(),start));
 const a=(command,at,uuid=crypto.randomUUID())=>txn(()=>e.action(alice,e.load(alice),parseFinanceAction(command)??command,at,uuid));
 const loan={action:'apply-loan',bankId:'foundation',amount:20000,months:3};
 assert.equal(a(loan,start+1000).status,409);
 assert.equal(a({action:'open-account',productId:'foundation-checking'},start+1000).status,200);
 assert.equal(a({action:'choose-job',jobId:'retail',payMethod:'card'},start+2000).status,200);
 assert.equal(a(loan,start+3000).status,409);
 const hired=start+2000,applied=hired+7*DAY+1000;
 txn(()=>e.settle(alice,e.load(alice),applied));
 const original=e.balance('bank-provider:foundation'),result=a(loan,applied,businessId);
 assert.equal(result.status,200);assert.equal(result.citizen.finance.score,600);
 assert.equal(result.citizen.finance.loans[0].remaining,20750);assert.equal(e.balance('bank-provider:foundation'),original-20000);
 const due=applied+30*DAY,first=txn(()=>e.settle(alice,e.load(alice),due)),installment=first.finance.loans[0].installment;
 assert.equal(first.finance.loans[0].remaining,20750-installment);assert.equal(first.finance.score,608);
 const balance=first.cash;
 assert.equal(a({action:'deposit',accountId:'foundation-checking',amount:balance},due+1000).status,200);
 const late=txn(()=>e.settle(alice,e.load(alice),due+30*DAY));
 assert.equal(late.finance.loans[0].arrears,installment);assert.equal(late.finance.score,583);
 assert.equal(a({action:'withdraw',accountId:'foundation-checking',amount:late.finance.loans[0].remaining},due+30*DAY+1000).status,200);
 const paid=a({action:'repay-loan',loanId:businessId,amount:late.finance.loans[0].remaining},due+30*DAY+2000);
 assert.equal(paid.status,200);assert.equal(paid.citizen.finance.loans.length,0);assert.equal(paid.citizen.finance.closed.length,1);
 assert.equal(e.balance('bank-provider:foundation'),original+750);assert.equal(totalInCity(e),100000000000);
});
test('savings interest credits real bank capital once per month, with bounded shortage retry',()=>{
 const {economy:e,txn}=cityStore();txn(()=>e.import(alice,{...citizen(),cash:100000},start));
 const action=(a,at)=>txn(()=>e.action(alice,e.load(alice),a,at,crypto.randomUUID()));
 const opened=start+1000;
 assert.equal(action({action:'open-account',productId:'meridian-savings'},opened).status,200);
 assert.equal(action({action:'deposit',accountId:'meridian-savings',amount:55000},opened+1000).status,200);
 const due=opened+30*DAY,bank=e.balance('bank-provider:meridian');
 const c=txn(()=>e.settle(alice,e.load(alice),due));
 assert.equal(c.accounts['meridian-savings'].balance,60200);assert.equal(e.balance('bank-provider:meridian'),bank-200);
 const n=e.one('SELECT COUNT(*) AS n FROM journal').n;
 txn(()=>e.settle(alice,e.load(alice),due));assert.equal(e.one('SELECT COUNT(*) AS n FROM journal').n,n);
 txn(()=>e.transfer('bank-provider:meridian','opening-reserve',e.balance('bank-provider:meridian'),due+1000,'test bank shortage'));
 const stuck=txn(()=>e.settle(alice,e.load(alice),due+30*DAY));
 assert.equal(nextFinanceDue(stuck),due+31*DAY);
 assert.equal(totalInCity(e),100000000000);
});
test('compiled Flow benefits rule funds employee retirement, employer matching and insurance without creating money',()=>{
 const {economy:e,txn}=cityStore();txn(()=>e.import(alice,citizen(),start));
 const a=(command,at)=>txn(()=>e.action(alice,e.load(alice),command,at,crypto.randomUUID()));
 const hireAt=start+1000;
 assert.equal(a({action:'choose-job',jobId:'retail',payMethod:'card'},hireAt).status,200);
 assert.equal(a({action:'set-benefits',retirementRate:4,healthPlan:true},hireAt+1000).status,200);
 const employer=e.balance('employer:retail'),insurance=e.balance('insurance-provider');
 const c=txn(()=>e.settle(alice,e.load(alice),hireAt+DAY));
 assert.equal(c.payroll.gross,10800);assert.equal(c.payroll.tax,1080);
 assert.equal(c.payroll.employeeRetirement,432);assert.equal(c.payroll.employerMatch,324);
 assert.equal(c.payroll.healthPremium,200);assert.equal(c.payroll.net,9088);
 assert.equal(c.retirement,756);assert.equal(e.balance('retirement:'+alice),756);
 assert.equal(e.balance('employer:retail'),employer-11124);assert.equal(e.balance('insurance-provider'),insurance+200);
 const before=txn(()=>e.settle(alice,e.load(alice),hireAt+14*DAY));
 assert.equal(before.paystubs.length,1);
 const stub=before.paystubs[0];assert.equal(stub.gross,stub.tax+stub.employeeRetirement+stub.healthPremium+stub.net);
 assert.equal(stub.paid,stub.net);assert.equal(e.balance('payroll-escrow:'+alice),0);
 assert.equal(before.retirement,e.balance('retirement:'+alice));
 assert.equal(totalInCity(e),100000000000);
});
test('insurance-backed simulated wellness claims debit actual plan funds with a daily cooldown',()=>{
 const {economy:e,txn}=cityStore();
 txn(()=>e.import(alice,{...citizen(),healthCoverageUntil:start+DAY},start));
 txn(()=>e.settle(alice,e.load(alice),start));
 const insurance=e.balance('insurance-provider');
 const result=txn(()=>e.action(alice,e.load(alice),parseLifeAction({action:'medical-visit'}),start+1000,crypto.randomUUID()));
 assert.equal(result.status,200);assert.equal(result.citizen.cash,23000);
 assert.equal(e.balance('insurance-provider'),insurance-4000);assert.equal(e.balance('clinic-provider'),6000);
 assert.equal(txn(()=>e.action(alice,e.load(alice),parseLifeAction({action:'medical-visit'}),start+2000,crypto.randomUUID())).status,409);
 assert.equal(totalInCity(e),100000000000);
});
test('company owners see actual staff, layoffs protect payroll and eligible former staff receive funded unemployment',()=>{
 const {economy:e,txn}=cityStore();
 txn(()=>e.import(alice,{...citizen(),cash:300000},start));txn(()=>e.import(bob,citizen(),start));
 const a=(id,command,at,uid=crypto.randomUUID())=>txn(()=>e.action(id,e.load(id),parseLifeAction(command)??command,at,uid));
 assert.equal(a(alice,{action:'found-business',name:'Real Staff',industry:'retail',amount:250000},start+1000,businessId).status,200);
 assert.equal(a(alice,{action:'business-hiring',businessId,positions:2},start+2000).status,200);
 assert.equal(a(bob,{action:'choose-job',jobId:'retail',employerId:businessId,payMethod:'card'},start+3000).status,200);
 const handle=e.public(e.load(bob),bob,start).life.person.handle;
 assert.equal(e.businessList(alice)[0].staff[0].handle,handle);
 const at=start+3000+7*DAY;
 assert.equal(a(alice,{action:'business-terminate',businessId,person:handle,reason:'layoff'},at).status,200);
 const fired=e.load(bob);assert.equal(fired.jobId,null);assert.equal(fired.lastTermination.reason,'layoff');assert.ok(fired.pendingPayroll[0].net>0);
 const benefit=a(bob,{action:'claim-unemployment'},at+1000);
 assert.equal(benefit.status,200);assert.equal(benefit.citizen.life.unemployment.remaining,4);
 const due=benefit.citizen.life.unemployment.nextDue,amount=benefit.citizen.life.unemployment.weekly;
 txn(()=>e.transfer('opening-reserve','treasury',amount,due-1,'test treasury funding'));
 const before=e.load(bob).cash,settled=txn(()=>e.settle(bob,e.load(bob),due));
 assert.equal(settled.cash,before+amount);assert.equal(settled.life.unemployment.remaining,3);assert.ok(settled.payCard>0);
 assert.equal(e.businessList(alice)[0].staff.length,0);assert.equal(totalInCity(e),100000000000);
});
test('retirement assets survive relocation with duplicate-safe destination receipt',()=>{
 const src=cityStore(),dst=cityStore(),s=src.economy,d=dst.economy;
 src.txn(()=>s.import(alice,{...citizen(),cash:100000,retirement:50000},start));src.txn(()=>s.settle(alice,s.load(alice),start));
 src.txn(()=>s.action(alice,s.load(alice),parseLifeAction({action:'apply-residency',destination:'cedar-lake'}),start+1000,crypto.randomUUID()));
 const at=start+DAY+1000,prepared=src.txn(()=>prepareMove(s,alice,businessId,'cedar-lake',at));
 assert.equal(prepared.status,200);
 dst.txn(()=>acceptMove(d,alice,businessId,prepared.snapshot,prepared.handle,at));dst.txn(()=>acceptMove(d,alice,businessId,prepared.snapshot,prepared.handle,at));
 src.txn(()=>finishMove(s,alice,businessId,at));
 assert.equal(d.balance('retirement:'+alice),50000);assert.equal(s.balance('retirement:'+alice),0);
 assert.equal(totalInCity(s)+totalInCity(d),200000000000);
});
test('management approval stores a snapshot of the real coworkers in the same employer',()=>{
 const {economy:e,txn}=cityStore();
 txn(()=>e.import(alice,citizen(),start));txn(()=>e.import(bob,citizen(),start));
 for(const id of [alice,bob])txn(()=>e.action(id,e.load(id),{action:'choose-job',jobId:'retail',payMethod:'card'},start+1000,crypto.randomUUID()));
 const manager=e.load(alice);manager.careerProfiles.retail.level=2;txn(()=>e.save(alice,manager,start+2000));
 const view=e.public(manager,alice,start+2000);assert.equal(view.employment.manager.roster.length,1);
 assert.equal(view.employment.manager.roster[0].handle,e.public(e.load(bob),bob,start).life.person.handle);
 const approved=txn(()=>e.action(alice,manager,{action:'approve-schedule'},start+2000,crypto.randomUUID()));
 assert.equal(approved.status,200);assert.equal(approved.citizen.employment.manager.approved,true);
 const row=e.one('SELECT staff FROM roster_approvals WHERE manager=?',alice);assert.equal(JSON.parse(row.staff).length,1);
});


test('compiled assessment handles bounded rates, rounding, and very large balances',()=>{
 const {economy:e}=cityStore();
 for(const [amount,bps] of [[0,0],[1,9999],[25001,375],[12345678901,4321],[100000000000,10000]])assert.equal(e.assess(amount,bps),Math.floor(amount*bps/10000));
 for(const [a,b] of [[-1,2],[1,10001],[100000000001,10],[0.5,10]])assert.throws(()=>e.assess(a,b),TypeError);
});
test('extension initialization is idempotent and prior snapshots receive only safe public views',()=>{
 const {economy:e,txn}=cityStore();const capital=e.balance('opening-reserve'),count=e.one('SELECT COUNT(*) AS n FROM journal').n;
 txn(()=>e.init(start+DAY));assert.equal(e.balance('opening-reserve'),capital);assert.equal(e.one('SELECT COUNT(*) AS n FROM journal').n,count);
 txn(()=>e.import(alice,citizen(),start));const view=e.public(e.load(alice),alice,start);const market=e.market('brookfield',start);
 assert.deepEqual(Object.keys(view.extensions).sort(),['civicJustice','exploration','justiceFamily','marketsGovernance','mobile','planner','production','propertyWorld']);
 for(const key of Object.keys(view.extensions)){assert.equal(view[key],undefined);assert.ok(market.extensions[key]);}
 assert.equal(e.extensionMoveBlock(alice,e.load(alice),start),null);
 assert.equal(totalInCity(e),100000000000);
});
test('replayed request cannot double-spend; reuse for a different command is rejected',()=>{
 const {economy:e,txn}=cityStore();txn(()=>e.import(alice,citizen(),start));
 const a=parseBusinessAction({action:'found-business',name:'Atlas Supplies',industry:'retail',amount:10000}),request=crypto.randomUUID();
 const initial=txn(()=>e.execute(alice,e.load(alice),a,start+1000,businessId,request));assert.equal(initial.status,200);
 const journal=e.one('SELECT COUNT(*) AS n FROM journal').n;
 const replay=txn(()=>e.execute(alice,e.load(alice),a,start+5000,crypto.randomUUID(),request));assert.equal(replay.status,200);assert.equal(replay.replayed,true);assert.equal(replay.citizen.cash,15000);assert.equal(replay.citizen.businesses.length,1);
 const conflict=txn(()=>e.execute(alice,e.load(alice),{...a,name:'Different Company'},start+6000,crypto.randomUUID(),request));assert.equal(conflict.status,409);
 assert.equal(e.one('SELECT COUNT(*) AS n FROM journal').n,journal);assert.equal(totalInCity(e),100000000000);
});
