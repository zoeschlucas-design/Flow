import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCitizen, parseAction, transition, publicCitizen, CITIES, JOBS } from './game.mjs';
import { renderPage } from './ui.mjs';
const modules=Object.fromEntries(['work','rest','bank','raise','promotion','learning'].map(name=>[name,new WebAssembly.Module(readFileSync(new URL('./build/'+name+'.wasm',import.meta.url)))]));
const citizen=()=>createCitizen('Test Citizen','brookfield',1000);
const act=(state,action,extra={})=>transition(modules,state,{action,...extra},2000);
const job=(state,id='retail')=>act(state,'choose-job',{jobId:id}).citizen;
const employed=()=>job(citizen());
const $$=state=>publicCitizen(state).employment;
test('registration, unemployment, and hometown selection',()=>{
 assert.equal(CITIES.length,3);assert.equal(citizen().cash,25000);assert.equal($$(citizen()),null);
 assert.equal(act(citizen(),'work').status,'unemployed');
 assert.throws(()=>createCitizen('<script>','brookfield'),TypeError);
 assert.throws(()=>createCitizen('Test Citizen','nonexistent'),TypeError);
});
test('9 occupations, 36 distinct ranks, entry-level pay determined by occupation and location',()=>{
 assert.equal(JOBS.length,9);assert.equal(JOBS.reduce((a,j)=>a+j.roles.length,0),36);
 assert.equal($$(employed()).hourly,1350);assert.equal($$(job(citizen(),'technology')).hourly,1800);
 const port=job(createCitizen('Test Citizen','port-mason'));assert.equal($$(port).hourly,1725);
});
test('actual Flow work changes money, energy, reputation and career experience',()=>{
 let c=act(employed(),'work').citizen;assert.equal(c.cash,34720);assert.equal(c.energy,75);assert.equal(c.reputation,1);assert.equal($$(c).totalShifts,1);
 for(let i=0;i<3;i++)c=act(c,'work').citizen;assert.equal(c.energy,0);assert.equal(act(c,'work').status,'energy');
});
test('actual Flow rest restores energy and charges cost',()=>{
 const c=act(act(employed(),'work').citizen,'rest').citizen;assert.equal(c.cash,33820);assert.equal(c.energy,100);
 assert.equal(act(c,'rest').status,'full');assert.equal(act({...c,cash:0,energy:25},'rest').status,'funds');
});
test('Flow banking conserves wealth even when unemployed',()=>{
 const saved=act(citizen(),'deposit',{amount:5000}).citizen;assert.equal(saved.cash,20000);assert.equal(saved.bank,5000);
 const withdrawn=act(saved,'withdraw',{amount:1500}).citizen;assert.equal(withdrawn.cash,21500);assert.equal(withdrawn.bank,3500);
 assert.equal(act(withdrawn,'withdraw',{amount:5000}).status,'funds');
});
test('raises require experience, change current pay, cannot be immediately repeated',()=>{
 let c=employed();assert.equal(act(c,'raise').status,'experience');
 for(let i=0;i<3;i++)c=act(c,'work').citizen;
 c=act(c,'raise').citizen;assert.equal($$(c).hourly,1395);assert.equal($$(c).raises,1);assert.equal(act(c,'raise').status,'experience');
});
test('promotion requires shifts and paid training, then raises rank and wage',()=>{
 let c=employed();assert.equal(act(c,'promotion').status,'experience');
 for(let i=0;i<4;i++)c=act(c,'work').citizen;
 assert.equal(act(c,'promotion').status,'training');
 c=act(c,'rest').citizen;const cash=c.cash;c=act(c,'train').citizen;assert.equal(c.cash,cash+2430);assert.equal($$(c).training,1);
 c=act(c,'promotion').citizen;assert.equal($$(c).title,'Shift supervisor');assert.equal($$(c).hourly,1755);assert.equal($$(c).training,0);
});
test('school costs money, uses energy, and earns a persistent credential',()=>{
 let c=employed();const before=c.cash;
 for(let i=0;i<3;i++)c=act(c,'study').citizen;
 assert.equal(c.cash,before-6600);assert.equal(c.energy,40);assert.equal($$(c).education,3);assert.equal(act(c,'study').status,'learning limit');
 c=job(c,'technology');assert.equal($$(c).level,0);assert.equal($$(c).education,0);
 c=job(c,'retail');assert.equal($$(c).education,3);
});
test('higher promotions are gated on credentials',()=>{
 let c=employed();c={...c,careerProfiles:{retail:{level:1,raises:0,shiftsAtLevel:6,shiftsSinceRaise:6,totalShifts:10,training:2,education:0}}};
 assert.equal(act(c,'promotion').status,'education');
 c={...c,careerProfiles:{retail:{...c.careerProfiles.retail,education:3}}};
 assert.equal($$(act(c,'promotion').citizen).title,'Store manager');
});
test('previous citizens retain money, energy and reputation without a job',()=>{
 const old={name:'Legacy',cityId:'brookfield',cash:98765,bank:2500,energy:65,reputation:12,lastActionAt:0,activity:[]};
 const view=publicCitizen(old);assert.equal(view.cash,98765);assert.equal(view.bank,2500);assert.equal(view.employment,null);
 const c=job(old);assert.equal(c.cash,98765);assert.equal(c.reputation,12);assert.equal($$(c).level,0);
});
test('unknown action, job or bad amounts rejected',()=>{
 for(const value of [{action:'hack'},{action:'choose-job',jobId:'unknown'},{action:'deposit',amount:-1},{action:'deposit',amount:1.2}])assert.throws(()=>parseAction(value),TypeError);
});
test('interactive script parses and contains career controls',()=>{
 const page=renderPage('testing');assert.ok(page.includes('nonce="testing"'));assert.ok(page.includes('Request promotion'));const script=page.match(/<script nonce="testing">([\s\S]*?)<\/script>/)[1];assert.doesNotThrow(()=>new Function(script));
});
