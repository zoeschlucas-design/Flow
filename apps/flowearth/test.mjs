import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCitizen, parseAction, transition, CITIES } from './game.mjs';
import { renderPage } from './ui.mjs';
const modules=Object.fromEntries(['work','rest','bank'].map(name=>[name,new WebAssembly.Module(readFileSync(new URL('./build/'+name+'.wasm',import.meta.url)))]));
const citizen=()=>createCitizen('Test Citizen','brookfield',1000);
const act=(state,action,amount=0)=>transition(modules,state,parseAction({action,amount}),2000);
test('registration chooses a hometown and real game starting balance',()=>{
 assert.equal(CITIES.length,3);assert.equal(citizen().cash,25000);
 assert.throws(()=>createCitizen('<script>','brookfield'),TypeError);
 assert.throws(()=>createCitizen('Test Citizen','nonexistent'),TypeError);
});
test('actual Flow work module changes money, energy and reputation',()=>{
 let c=act(citizen(),'work').citizen;assert.equal(c.cash,33550);assert.equal(c.energy,75);assert.equal(c.reputation,1);
 for(let i=0;i<3;i++)c=act(c,'work').citizen;assert.equal(c.energy,0);assert.equal(act(c,'work').status,'energy');
});
test('actual Flow rest module restores energy and charges cost',()=>{
 const c=act(act(citizen(),'work').citizen,'rest').citizen;assert.equal(c.cash,32650);assert.equal(c.energy,100);
 assert.equal(act(c,'rest').status,'full');assert.equal(act({...c,cash:0,energy:25},'rest').status,'funds');
});
test('actual Flow banking conserves simulated wealth',()=>{
 const start=citizen(), saved=act(start,'deposit',5000).citizen;assert.equal(saved.cash,20000);assert.equal(saved.bank,5000);
 const withdrawn=act(saved,'withdraw',1500).citizen;assert.equal(withdrawn.cash,21500);assert.equal(withdrawn.bank,3500);
 assert.equal(act(withdrawn,'withdraw',5000).status,'funds');assert.equal(act(withdrawn,'deposit',50000).status,'funds');
});
test('unknown actions and bad amounts are rejected',()=>{
 for(const value of [{action:'hack'},{action:'deposit',amount:-1},{action:'deposit',amount:1.2}])assert.throws(()=>parseAction(value),TypeError);
});
test('all three towns use different rules, same engine',()=>{
 for(const city of CITIES){const c=act(createCitizen('Test Citizen',city.id),'work').citizen;assert.equal(c.cash,25000+city.wage-city.tax);}
});
test('rendered interactive script parses and includes nonce',()=>{
 const page=renderPage('testing');assert.ok(page.includes('nonce="testing"'));const script=page.match(/<script nonce="testing">([\s\S]*?)<\/script>/)[1];assert.doesNotThrow(()=>new Function(script));
});
