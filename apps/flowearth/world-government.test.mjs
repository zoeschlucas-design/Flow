import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {WorldGovernmentStore,parseWorldGovernment,SCOPES} from './world-government.mjs';
import {CityEconomy} from './economy.mjs';
import {createCitizen,DAY,MAX_BALANCE} from './game.mjs';
const start=1700000000000;
const people=[
 {id:'a'.repeat(64),handle:'11111111-1111-4111-8111-111111111111',name:'Resident Alpha',city:'brookfield',citizenship:'Northland'},
 {id:'b'.repeat(64),handle:'22222222-2222-4222-8222-222222222222',name:'Resident Bravo',city:'millhaven',citizenship:'Northland'},
 {id:'c'.repeat(64),handle:'33333333-3333-4333-8333-333333333333',name:'Resident Charlie',city:'fairview',citizenship:'Southland'},
 {id:'d'.repeat(64),handle:'44444444-4444-4444-8444-444444444444',name:'Resident Delta',city:'southport',citizenship:'Southland'},
 {id:'e'.repeat(64),handle:'55555555-5555-4555-8555-555555555555',name:'Resident Echo',city:'port-mason',citizenship:'Northland'}
];
const [a,b,c,d,e]=people,w='state:Northland:Westridge',north='country:Northland',south='country:Southland';
function store(Class,...args){
 const db=new DatabaseSync(':memory:'),s=new Class({exec:(q,...p)=>db.prepare(q).all(...p)},...args);
 const txn=f=>{db.exec('BEGIN');try{const res=f();db.exec('COMMIT');return res;}catch(err){db.exec('ROLLBACK');throw err;}};
 txn(()=>s.init(start));return {s,txn};
}
function fixture(){
 const {s,txn}=store(WorldGovernmentStore);
 const cmd=(actor,input,now,request=crypto.randomUUID())=>txn(()=>s.command(actor,parseWorldGovernment(input),request,now,crypto.randomUUID()));
 const view=(actor,now)=>txn(()=>s.command(actor,{action:'state'},null,now,crypto.randomUUID())).government;
 const terms=(from,to,now)=>txn(()=>s.terms(from,to,now)).terms;
 const ballot=(result,kind)=>{assert.equal(result.status,200,result.error);return result.government.ballots.find(x=>x.kind===kind&&!x.result);};
 const vote=(actor,ballot,choice,now)=>cmd(actor,{action:'wg-vote',ballot:ballot.id,choice},now);
 const yes=(p,q,b,now)=>{assert.equal(vote(p,b,'yes',now).status,200);assert.equal(vote(q,b,'yes',now+1000).status,200);};
 return {s,txn,cmd,view,terms,ballot,vote,yes};
}
test('state residency vote spans real cities, enforces jurisdiction and quorum, changes destination terms',()=>{
 const f=fixture();assert.equal(SCOPES.length,6);
 const base=f.terms('port-mason','brookfield',start);assert.equal(base.fee,2500);assert.equal(base.days,1);
 const req=crypto.randomUUID(),proposal={action:'wg-propose-residency',scope:w,policy:'restricted'};
 const r=f.cmd(a,proposal,start+1000,req),ballot=f.ballot(r,'residency');
 assert.equal(f.cmd(a,proposal,start+2000,req).replayed,true);
 assert.equal(f.cmd(e,{...proposal,policy:'open'},start+2000).status,409);
 assert.equal(f.vote(c,ballot,'yes',start+2000).status,409);assert.equal(f.vote(e,ballot,'yes',start+2000).status,409);
 assert.equal(f.vote(a,ballot,'yes',start+3000).status,200);
 assert.equal(f.vote(a,ballot,'no',start+4000).status,409);
 assert.equal(f.vote(b,ballot,'yes',start+4000).status,200);
 assert.equal(f.terms('port-mason','millhaven',ballot.closes-1).fee,2500);
 const terms=f.terms('port-mason','millhaven',ballot.closes);assert.equal(terms.fee,5000);assert.equal(terms.days,2);
 assert.equal(f.terms('fairview','brookfield',ballot.closes).fee,7500);
 assert.equal(f.view(b,ballot.closes).ballots.find(x=>x.id===ballot.id).result,'passed');
 assert.ok(!JSON.stringify(f.view(b,ballot.closes)).includes(a.id));
});
test('treaties require ratification from both nations; withdrawal and foreign residency policy affect actual terms',()=>{
 const f=fixture();
 const n=f.ballot(f.cmd(a,{action:'wg-propose-treaty',scope:north,partner:'Southland',decision:'ratify'},start+1000),'treaty');
 f.yes(a,b,n,start+3000);
 const s=f.ballot(f.cmd(c,{action:'wg-propose-treaty',scope:south,partner:'Northland',decision:'ratify'},start+5000),'treaty');
 // ballot helper may select the first treaty (Northland); select Southland exactly.
 const southBallot=f.view(c,start+5000).ballots.find(x=>x.scope===south&&!x.result);
 assert.ok(southBallot);f.yes(c,d,southBallot,start+7000);
 assert.equal(f.terms('brookfield','fairview',n.closes).treaty,false);
 const active=f.terms('brookfield','fairview',southBallot.closes);assert.equal(active.treaty,true);assert.equal(active.fee,3750);assert.equal(active.days,2);
 assert.equal(f.terms('fairview','brookfield',southBallot.closes).fee,3750);
 const next=southBallot.closes+1000,r=f.ballot(f.cmd(c,{action:'wg-propose-residency',scope:south,policy:'restricted'},next),'residency');f.yes(c,d,r,next+2000);
 const stricter=f.terms('brookfield','fairview',r.closes);assert.equal(stricter.fee,6250);assert.equal(stricter.days,4);
 const withdrawal=f.ballot(f.cmd(a,{action:'wg-propose-treaty',scope:north,partner:'Southland',decision:'withdraw'},r.closes+2000),'treaty');
 f.yes(a,b,withdrawal,r.closes+4000);
 const after=f.terms('brookfield','fairview',withdrawal.closes);assert.equal(after.treaty,false);assert.equal(after.fee,12500);assert.equal(after.days,5);
});
test('elections have nominations, unique votes, quorum, ties, leadership terms and office migration guard',()=>{
 const f=fixture();
 const ballot=f.ballot(f.cmd(a,{action:'wg-call-election',scope:w},start+1000),'election');
 assert.equal(f.vote(a,ballot,a.handle,start+2000).status,409);
 assert.equal(f.cmd(a,{action:'wg-nominate',ballot:ballot.id},start+3000).status,200);
 assert.equal(f.cmd(b,{action:'wg-nominate',ballot:ballot.id},start+3000).status,200);
 const when=ballot.voteOpens+1000;
 assert.equal(f.cmd(e,{action:'wg-nominate',ballot:ballot.id},when).status,409);
 assert.equal(f.vote(a,ballot,a.handle,when).status,200);assert.equal(f.vote(b,ballot,b.handle,when).status,200);
 assert.equal(f.view(a,ballot.closes).ballots.find(x=>x.id===ballot.id).result,'tie');
 const repeat=f.ballot(f.cmd(a,{action:'wg-call-election',scope:w},ballot.closes+1000),'election');
 assert.equal(f.cmd(a,{action:'wg-nominate',ballot:repeat.id},ballot.closes+3000).status,200);
 assert.equal(f.vote(a,repeat,a.handle,repeat.voteOpens+1000).status,200);
 assert.equal(f.vote(b,repeat,a.handle,repeat.voteOpens+1000).status,200);
 const leader=f.view(b,repeat.closes).jurisdictions.find(x=>x.id===w).leader;
 assert.equal(leader.handle,a.handle);assert.equal(leader.termEnds-repeat.closes,30*DAY);
 const check=(actor,destination)=>f.txn(()=>f.s.command(actor,{action:'move-check',destination},null,repeat.closes+1000,crypto.randomUUID()));
 assert.equal(check(a,'port-mason').status,409);assert.equal(check(a,'cedar-lake').status,200);assert.equal(check(b,'port-mason').status,200);
 assert.equal(f.cmd(b,{action:'wg-call-election',scope:w},repeat.closes+2000).status,409);
 const fast=f.ballot(f.cmd(a,{action:'wg-propose-residency',scope:w,policy:'open'},repeat.closes+3000),'residency');assert.equal(fast.closes-fast.proposed,2*DAY);
});
test('one-person referenda fail quorum and national voting follows citizenship instead of current residence',()=>{
 const f=fixture(),p=f.ballot(f.cmd(a,{action:'wg-propose-residency',scope:north,policy:'open'},start+1000),'residency');
 const noncitizen={...c,city:'brookfield'};
 assert.equal(f.vote(noncitizen,p,'yes',start+2000).status,409);
 assert.equal(f.vote(a,p,'yes',start+2000).status,200);
 assert.equal(f.view(a,p.closes).ballots.find(x=>x.id===p.id).result,'no-quorum');
 const next=f.ballot(f.cmd(a,{action:'wg-propose-residency',scope:north,policy:'open'},p.closes+1000),'residency');
 const diaspora={...b,city:'fairview'};
 f.yes(a,diaspora,next,p.closes+3000);
 assert.equal(f.terms('fairview','brookfield',next.closes).fee,3500);
 assert.throws(()=>parseWorldGovernment({action:'wg-propose-residency',scope:'country:Invented',policy:'open'}),TypeError);
});
test('adopted law changes real city filing fee and time; replay is safe even if policy changed',()=>{
 const f=fixture(),p=f.ballot(f.cmd(c,{action:'wg-propose-residency',scope:south,policy:'restricted'},start+1000),'residency');f.yes(c,d,p,start+3000);
 const at=p.closes+1000,terms=f.terms('brookfield','fairview',at);
 const modules=Object.fromEntries(['work','rest','bank','raise','promotion','learning','pay','stat','benefits','assessment'].map(n=>[n,new WebAssembly.Module(readFileSync(new URL('./build/'+n+'.wasm',import.meta.url)))]));
 const {s,txn}=store(CityEconomy,modules);txn(()=>{s.import(a.id,createCitizen(a.name,a.city,at),at);s.settle(a.id,s.load(a.id),at);});
 const input={action:'apply-residency',destination:'fairview',residencyTerms:terms},request=crypto.randomUUID();
 const result=txn(()=>s.execute(a.id,s.load(a.id),input,at+1000,crypto.randomUUID(),request));
 assert.equal(result.status,200,result.error);assert.equal(result.citizen.cash,12500);assert.equal(result.citizen.life.permit.readyAt,at+1000+5*DAY);
 const retry=txn(()=>s.execute(a.id,s.load(a.id),{...input,residencyTerms:{...terms,fee:7500,days:3}},at+2000,crypto.randomUUID(),request));
 assert.equal(retry.replayed,true);assert.equal(retry.citizen.cash,12500);assert.equal(s.balance('treasury'),12500);
 assert.equal(s.one('SELECT SUM(balance) AS n FROM accounts').n,MAX_BALANCE);
});
