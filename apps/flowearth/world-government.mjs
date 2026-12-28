// Federated, cross-city civic registry. This service is separate from the
// city-local councils and never accepts an unverified browser identity.
import {CITIES,DAY} from './game.mjs';
const city=id=>CITIES.find(c=>c.id===id),uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const countryId=c=>'country:'+c,stateId=c=>'state:'+c.country+':'+c.state;
export const COUNTRIES=Object.freeze([...new Set(CITIES.map(c=>c.country))]);
export const SCOPES=Object.freeze([...COUNTRIES.map(country=>({id:countryId(country),name:country,level:'country',country,office:'President'})),...new Map(CITIES.map(c=>[stateId(c),{id:stateId(c),name:c.state,level:'state',country:c.country,office:'Governor'}])).values()]);
const scope=id=>SCOPES.find(s=>s.id===id);
export const POLICY_OPTIONS=Object.freeze([
 {id:'standard',name:'Standard residency',stateFee:2500,stateDays:1,countryFee:7500,countryDays:3},
 {id:'open',name:'Accessible residency',stateFee:1500,stateDays:1,countryFee:3500,countryDays:2},
 {id:'restricted',name:'Restricted residency',stateFee:5000,stateDays:2,countryFee:12500,countryDays:5}
]);
const policy=id=>POLICY_OPTIONS.find(p=>p.id===id);
const actions=new Set(['wg-propose-residency','wg-call-election','wg-propose-treaty','wg-nominate','wg-vote','wg-finalize']);
const ok=(extra={})=>({status:200,...extra}),fail=(error,status=409)=>({status,error});
export function parseWorldGovernment(input){
 const action=input?.action;if(!actions.has(action))throw new TypeError('Choose a government action.');
 const a={action};
 if(['wg-propose-residency','wg-call-election','wg-propose-treaty'].includes(action)){
  if(!scope(input.scope))throw new TypeError('Choose a jurisdiction.');a.scope=input.scope;
 }
 if(action==='wg-propose-residency'){if(!policy(input.policy))throw new TypeError('Choose a residency policy.');a.policy=input.policy;}
 if(action==='wg-propose-treaty'){
  const s=scope(a.scope);
  if(s.level!=='country'||!COUNTRIES.includes(input.partner)||input.partner===s.country||!['ratify','withdraw'].includes(input.decision))throw new TypeError('Choose a foreign country and treaty decision.');
  a.partner=input.partner;a.decision=input.decision;
 }
 if(['wg-nominate','wg-vote','wg-finalize'].includes(action)){if(!uuid(input.ballot))throw new TypeError('Choose a valid ballot.');a.ballot=input.ballot.toLowerCase();}
 if(action==='wg-vote'){
  if(!['yes','no'].includes(input.choice)&&!uuid(input.choice))throw new TypeError('Choose a vote or candidate.');a.choice=input.choice.toLowerCase();
 }
 return a;
}
function eligible(actor,s){const hometown=city(actor.city);return s.level==='country'?actor.citizenship===s.country:hometown?.state===s.name&&hometown.country===s.country;}
const validActor=a=>a&&/^[a-f0-9]{64}$/.test(a.id)&&uuid(a.handle)&&typeof a.name==='string'&&a.name.length<=32&&city(a.city)&&COUNTRIES.includes(a.citizenship);
const month=30*DAY;
export class WorldGovernmentStore{
 constructor(sql){this.sql=sql;}
 rows(q,...a){return Array.from(this.sql.exec(q,...a));}
 one(q,...a){return this.rows(q,...a)[0]??null;}
 exec(q,...a){this.sql.exec(q,...a);}
 init(){
  for(const q of [
   'CREATE TABLE IF NOT EXISTS wg_ballots(id TEXT PRIMARY KEY,scope TEXT NOT NULL,kind TEXT NOT NULL,value TEXT NOT NULL,proposed INTEGER NOT NULL,vote_opens INTEGER NOT NULL,closes INTEGER NOT NULL,result TEXT,proposer TEXT NOT NULL)',
   'CREATE INDEX IF NOT EXISTS wg_ballots_scope ON wg_ballots(scope,kind,result,closes)',
   'CREATE INDEX IF NOT EXISTS wg_ballots_due ON wg_ballots(result,closes)',
   'CREATE TABLE IF NOT EXISTS wg_candidates(ballot TEXT NOT NULL,citizen TEXT NOT NULL,handle TEXT NOT NULL,name TEXT NOT NULL,PRIMARY KEY(ballot,citizen),UNIQUE(ballot,handle))',
   'CREATE TABLE IF NOT EXISTS wg_votes(ballot TEXT NOT NULL,citizen TEXT NOT NULL,choice TEXT NOT NULL,PRIMARY KEY(ballot,citizen))',
   'CREATE TABLE IF NOT EXISTS wg_laws(scope TEXT PRIMARY KEY,policy TEXT NOT NULL,effective INTEGER NOT NULL,ballot TEXT NOT NULL)',
   'CREATE TABLE IF NOT EXISTS wg_offices(scope TEXT PRIMARY KEY,citizen TEXT NOT NULL,handle TEXT NOT NULL,name TEXT NOT NULL,from_at INTEGER NOT NULL,term_ends INTEGER NOT NULL)',
   'CREATE TABLE IF NOT EXISTS wg_treaties(country TEXT NOT NULL,partner TEXT NOT NULL,approved INTEGER NOT NULL,effective INTEGER NOT NULL,PRIMARY KEY(country,partner))',
   'CREATE TABLE IF NOT EXISTS wg_receipts(citizen TEXT NOT NULL,command TEXT NOT NULL,payload TEXT NOT NULL,at INTEGER NOT NULL,PRIMARY KEY(citizen,command))',
   'CREATE INDEX IF NOT EXISTS wg_receipt_time ON wg_receipts(citizen,at DESC)',
   'CREATE TABLE IF NOT EXISTS wg_cooldown(citizen TEXT PRIMARY KEY,last_at INTEGER NOT NULL)'
  ])this.exec(q);
 }
 law(s){const row=this.one('SELECT policy,effective FROM wg_laws WHERE scope=?',s.id);return {policy:row?.policy??'standard',effective:row?.effective??null};}
 officer(s,now){const row=this.one('SELECT handle,name,from_at AS fromAt,term_ends AS termEnds FROM wg_offices WHERE scope=? AND term_ends>?',s.id,now);return row&&{...row,title:s.office};}
 treaty(a,b){return !!this.one('SELECT approved FROM wg_treaties WHERE country=? AND partner=? AND approved=1',a,b)&&!!this.one('SELECT approved FROM wg_treaties WHERE country=? AND partner=? AND approved=1',b,a);}
 settle(now){
  // There are only six jurisdictions and bounded simultaneous open ballots.
  for(const b of this.rows('SELECT * FROM wg_ballots WHERE result IS NULL AND closes<=? ORDER BY closes,id LIMIT 40',now))this.finalize(b,now);
 }
 finalize(b,now){
  if(b.result||now<b.closes)return;
  const total=this.one('SELECT COUNT(*) AS n FROM wg_votes WHERE ballot=?',b.id).n;let result='rejected';
  if(total<2)result='no-quorum';
  else if(b.kind==='election'){
   const standings=this.rows('SELECT choice,COUNT(*) AS n FROM wg_votes WHERE ballot=? GROUP BY choice ORDER BY n DESC,choice',b.id);
   if(!standings.length||standings[1]?.n===standings[0].n)result='tie';
   else{
    const winner=this.one('SELECT * FROM wg_candidates WHERE ballot=? AND handle=?',b.id,standings[0].choice);
    if(winner){
     this.exec('INSERT INTO wg_offices VALUES (?,?,?,?,?,?) ON CONFLICT(scope) DO UPDATE SET citizen=excluded.citizen,handle=excluded.handle,name=excluded.name,from_at=excluded.from_at,term_ends=excluded.term_ends',b.scope,winner.citizen,winner.handle,winner.name,b.closes,b.closes+month);result='elected';
    }
   }
  }else{
   const yes=this.one("SELECT COUNT(*) AS n FROM wg_votes WHERE ballot=? AND choice='yes'",b.id).n;
   if(yes>total/2){
    result='passed';
    if(b.kind==='residency')this.exec('INSERT INTO wg_laws VALUES (?,?,?,?) ON CONFLICT(scope) DO UPDATE SET policy=excluded.policy,effective=excluded.effective,ballot=excluded.ballot',b.scope,b.value,b.closes,b.id);
    else{
     const s=scope(b.scope),value=JSON.parse(b.value);
     this.exec('INSERT INTO wg_treaties VALUES (?,?,?,?) ON CONFLICT(country,partner) DO UPDATE SET approved=excluded.approved,effective=excluded.effective',s.country,value.partner,Number(value.decision==='ratify'),b.closes);
    }
   }
  }
  this.exec('UPDATE wg_ballots SET result=? WHERE id=?',result,b.id);
 }
 terms(from,to,now){
  this.settle(now);const src=city(from),dest=city(to);
  if(!src||!dest||from===to)return fail('Choose a different destination city.',400);
  const foreign=src.country!==dest.country,s=scope(foreign?countryId(dest.country):stateId(dest)),law=this.law(s),p=policy(law.policy);
  const treaty=foreign&&this.treaty(src.country,dest.country);
  const fee=foreign?p.countryFee:p.stateFee,days=foreign?p.countryDays:p.stateDays;
  return ok({terms:{from,to,foreign,scope:s.id,policy:law.policy,treaty,fee:treaty?Math.floor(fee/2):fee,days:treaty?Math.max(1,days-1):days,effective:law.effective}});
 }
 ballotView(b,actor,now){
  const candidates=this.rows('SELECT handle,name FROM wg_candidates WHERE ballot=? ORDER BY name,handle',b.id);
  const tally=b.result?this.rows('SELECT choice,COUNT(*) AS votes FROM wg_votes WHERE ballot=? GROUP BY choice ORDER BY votes DESC,choice',b.id):[];
  const vote=this.one('SELECT choice FROM wg_votes WHERE ballot=? AND citizen=?',b.id,actor.id);
  return {id:b.id,scope:b.scope,kind:b.kind,value:b.kind==='treaty'?JSON.parse(b.value):b.value,proposed:b.proposed,voteOpens:b.vote_opens,closes:b.closes,result:b.result,phase:b.result?'closed':now<b.vote_opens?'nominations':'voting',candidates,totalVotes:this.one('SELECT COUNT(*) AS n FROM wg_votes WHERE ballot=?',b.id).n,tally,myVote:vote?.choice??null,eligible:eligible(actor,scope(b.scope))};
 }
 view(actor,now){
  this.settle(now);
  const jurisdictions=SCOPES.map(s=>({...s,...this.law(s),eligible:eligible(actor,s),leader:this.officer(s,now)}));
  const ballots=this.rows('SELECT * FROM wg_ballots WHERE result IS NULL ORDER BY closes,id LIMIT 40').concat(this.rows('SELECT * FROM wg_ballots WHERE result IS NOT NULL ORDER BY closes DESC,id DESC LIMIT 20')).map(b=>this.ballotView(b,actor,now));
  const treaties=COUNTRIES.flatMap((a,i)=>COUNTRIES.slice(i+1).map(b=>({a,b,active:this.treaty(a,b),aApproved:!!this.one('SELECT approved FROM wg_treaties WHERE country=? AND partner=? AND approved=1',a,b),bApproved:!!this.one('SELECT approved FROM wg_treaties WHERE country=? AND partner=? AND approved=1',b,a)})));
  return {jurisdictions,ballots,treaties,policies:POLICY_OPTIONS};
 }
 command(actor,a,commandId,now,newId){
  if(!validActor(actor))return fail('Valid citizen identity required.',403);
  this.settle(now);
  if(a.action==='state')return ok({government:this.view(actor,now)});
  if(['move-check','citizenship-check'].includes(a.action)){
   const next={...actor,...(a.action==='move-check'?{city:a.destination}:{citizenship:city(actor.city).country})};
   if(!city(next.city))return fail('Invalid destination.');
   const terms=this.rows('SELECT scope FROM wg_offices WHERE citizen=? AND term_ends>?',actor.id,now);
   const candidacies=this.rows('SELECT b.scope FROM wg_candidates c JOIN wg_ballots b ON b.id=c.ballot WHERE c.citizen=? AND b.result IS NULL',actor.id);
   for(const row of [...terms,...candidacies])if(!eligible(next,scope(row.scope)))return fail('Resolve your elected state or national office/candidacy before changing jurisdiction.');
   return ok();
  }
  if(!uuid(commandId)||!uuid(newId))return fail('A valid command identifier is required.',400);
  const payload=JSON.stringify(a),prior=this.one('SELECT payload FROM wg_receipts WHERE citizen=? AND command=?',actor.id,commandId);
  if(prior)return prior.payload===payload?ok({government:this.view(actor,now),replayed:true}):fail('Command identifier already used.');
  if(now-(this.one('SELECT last_at FROM wg_cooldown WHERE citizen=?',actor.id)?.last_at??0)<1000)return fail('Wait before taking another civic action.',429);
  if(a.scope){
   const s=scope(a.scope);if(!eligible(actor,s))return fail('You are not eligible to participate in this jurisdiction.');
   const kind=a.action==='wg-call-election'?'election':a.action==='wg-propose-treaty'?'treaty':'residency';
   if(this.one('SELECT id FROM wg_ballots WHERE scope=? AND kind=? AND result IS NULL',s.id,kind))return fail('Finish the current ballot of this kind first.');
   if(kind==='election'&&this.officer(s,now))return fail('The current elected term must finish before a new election.');
   const leader=this.one('SELECT citizen FROM wg_offices WHERE scope=? AND term_ends>?',s.id,now),fast=leader?.citizen===actor.id;
   const value=kind==='treaty'?JSON.stringify({partner:a.partner,decision:a.decision}):a.policy??'office';
   const voteOpens=kind==='election'?now+DAY:now,closes=now+(kind==='election'?3:fast?2:3)*DAY;
   this.exec('INSERT INTO wg_ballots VALUES (?,?,?,?,?,?,?,NULL,?)',newId,s.id,kind,value,now,voteOpens,closes,actor.id);
  }else{
   const b=this.one('SELECT * FROM wg_ballots WHERE id=?',a.ballot);if(!b)return fail('Ballot unavailable.');
   if(!eligible(actor,scope(b.scope)))return fail('You are not eligible in this jurisdiction.');
   if(a.action==='wg-finalize'){if(now<b.closes)return fail('Voting is still open.');this.finalize(b,now);}
   else if(b.result||now>=b.closes)return fail('Ballot is closed.');
   else if(a.action==='wg-nominate'){
    if(b.kind!=='election'||now>=b.vote_opens)return fail('Nominations have closed.');
    if(!this.one('SELECT 1 FROM wg_candidates WHERE ballot=? AND citizen=?',b.id,actor.id)&&this.one('SELECT COUNT(*) AS n FROM wg_candidates WHERE ballot=?',b.id).n>=50)return fail('The preview ballot has reached its candidate limit.');
    this.exec('INSERT OR IGNORE INTO wg_candidates VALUES (?,?,?,?)',b.id,actor.id,actor.handle,actor.name);
   }else if(a.action==='wg-vote'){
    if(now<b.vote_opens)return fail('Voting has not opened.');
    if(b.kind==='election'?!this.one('SELECT handle FROM wg_candidates WHERE ballot=? AND handle=?',b.id,a.choice):!['yes','no'].includes(a.choice))return fail('Invalid vote.');
    const previous=this.one('SELECT choice FROM wg_votes WHERE ballot=? AND citizen=?',b.id,actor.id);
    if(previous&&previous.choice!==a.choice)return fail('You have already voted.');
    this.exec('INSERT OR IGNORE INTO wg_votes VALUES (?,?,?)',b.id,actor.id,a.choice);
   }
  }
  this.exec('INSERT INTO wg_cooldown VALUES (?,?) ON CONFLICT(citizen) DO UPDATE SET last_at=excluded.last_at',actor.id,now);
  this.exec('INSERT INTO wg_receipts VALUES (?,?,?,?)',actor.id,commandId,payload,now);
  this.exec('DELETE FROM wg_receipts WHERE citizen=? AND command NOT IN (SELECT command FROM wg_receipts WHERE citizen=? ORDER BY at DESC,command DESC LIMIT 128)',actor.id,actor.id);
  return ok({government:this.view(actor,now)});
 }
}
