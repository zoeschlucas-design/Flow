import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCitizen, parseAction, transition, settleEmployment, normalizeCitizen, publicCitizen, nextAlarm, CITIES, JOBS, COLLEGE, BANK_PRODUCTS, DAY } from './game.mjs';
import { makeSchedule, dayEarnings, weeklyHours, initialCareer, jobById } from './jobs.mjs';
import { renderPage } from './ui.mjs';
const modules=Object.fromEntries(['work','rest','bank','raise','promotion','learning','pay','stat'].map(name=>[name,new WebAssembly.Module(readFileSync(new URL('./build/'+name+'.wasm',import.meta.url)))]));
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
