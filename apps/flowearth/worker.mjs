import { DurableObject } from 'cloudflare:workers';
import work from './build/work.wasm';
import rest from './build/rest.wasm';
import bank from './build/bank.wasm';
import raise from './build/raise.wasm';
import promotion from './build/promotion.wasm';
import learning from './build/learning.wasm';
import pay from './build/pay.wasm';
import stat from './build/stat.wasm';
import benefits from './build/benefits.wasm';
import assessment from './build/assessment.wasm';
import {extensionUI,parseExtensionAction} from './extensions.mjs';
import { CITIES, JOBS, COLLEGE, STAT_NAMES, BANK_PRODUCTS, createCitizen, publicCitizen, parseAction, settleEmployment, nextAlarm, transition, ERRORS } from './game.mjs';
import { renderPage } from './ui.mjs';
import { parseFinanceAction,LENDERS } from './finance.mjs';
import { parseLifeAction, RENTALS, prepareMove, acceptMove, finishMove, cancelMove, pendingMove } from './life.mjs';
import { CityEconomy, parseBusinessAction, MIN_STARTUP } from './economy.mjs';
import {parseTradeAction,tradeListings,tradePolicy,quoteTrade,prepareTrade,fulfillTrade,finishTrade,cancelTrade} from './trade.mjs';
import {CommunicationStore,parseCommunication,communicationDigest} from './communications.mjs';
import {WorldGovernmentStore,parseWorldGovernment} from './world-government.mjs';
import {parseSession,parseRecoveryCode,authorizeAccount,prepareAccount,activateAccount,recoverAccount,logoutAccount,accountStatus,attachEmail,loginEmail} from './account.mjs';

import {parseCredentials,privateKey,takeAttempt,emailCommand} from './email-auth.mjs';

const modules = { work, rest, bank, raise, promotion, learning, pay, stat, benefits, assessment };
const cookieName = '__Host-flowearth';
const headers = { 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer' };
const json = (data, status=200) => Response.json(data,{status,headers});
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function body(request,maxBytes=2048) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) throw new TypeError('JSON required.');
  const reader = request.body?.getReader();
  if (!reader) throw new TypeError('Request body required.');
  const decoder = new TextDecoder('utf-8',{fatal:true});
  let size=0, text='';
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new RangeError('Request too large.');
      }
      text += decoder.decode(value,{stream:true});
    }
    const value = JSON.parse(text+decoder.decode());
    if (!value || typeof value!=='object' || Array.isArray(value)) throw new TypeError('Expected an object.');
    return value;
  } finally { reader.releaseLock(); }
}

const parseCommand=input=>{if(input.action==='relocate'){if(!validCity(input.destination))throw new TypeError('Choose a destination city.');return {action:'relocate',destination:input.destination};}return parseBusinessAction(input)??parseLifeAction(input)??parseFinanceAction(input)??parseExtensionAction(input)??parseTradeAction(input)??parseAction(input);};
const validCity=id=>CITIES.some(c=>c.id===id);

// The original citizen DO remains the stable identity/session router. Its old
// snapshot is frozen and imported exactly once by the city's canonical store.
// A retry after an interrupted import cannot duplicate opening money.
export class Citizen extends DurableObject {
  async cityCall(city,path,input){
    return this.env.CITY_ECONOMIES.get(this.env.CITY_ECONOMIES.idFromName(city)).fetch('https://economy.internal'+path,{method:'POST',body:JSON.stringify({id:this.ctx.id.toString(),...input})});
  }
  async clearMove(){
    await this.ctx.storage.transaction(async tx=>{await tx.delete('move');await tx.deleteAlarm();});
  }
  async resumeMove(){
    const move=await this.ctx.storage.get('move');
    if(!move)return null;
    // Keep a durable recovery wake-up even if an inter-city request times out.
    await this.ctx.storage.setAlarm(Date.now()+60000);
    const args={moveId:move.id,destination:move.destination};
    const prepared=await this.cityCall(move.source,'/prepare-move',args);
    if(!prepared.ok){
      if(prepared.status<500)await this.clearMove();
      return prepared;
    }
    const exportData=await prepared.json();
    const accepted=await this.cityCall(move.destination,'/accept-move',{...args,snapshot:exportData.snapshot,handle:exportData.handle});
    if(!accepted.ok){
      if(accepted.status<500){
        const cancelled=await this.cityCall(move.source,'/cancel-move',args);
        if(cancelled.ok)await this.clearMove();
      }
      return accepted;
    }
    const finished=await this.cityCall(move.source,'/finish-move',args);
    if(!finished.ok)return finished;
    await this.ctx.storage.transaction(async tx=>{
      await tx.put('homeCity',move.destination);await tx.put('imported',true);await tx.delete('move');await tx.deleteAlarm();
    });
    return null;
  }
  async relocate(destination){
    return this.ctx.blockConcurrencyWhile(async()=>{
      if(!(await this.ctx.storage.get('move'))){
        const current=await this.forward('/state');if(!current.ok)return current;
        const {citizen}=await current.json();if(!citizen)return json({error:'Register your citizen first.'},404);
        const check=await this.governmentCall(citizen,{action:'move-check',destination});
        if(!check.ok)return check;
      }
      const route=await this.ctx.storage.transaction(async tx=>{
        const seed=await tx.get('citizen'),home=await tx.get('homeCity');
        if(await tx.get('trade'))return null;
        const old=await tx.get('move');if(old)return old;
        if(!seed||!(await tx.get('imported'))||destination===(home??seed.cityId))return null;
        const move={id:crypto.randomUUID(),source:home??seed.cityId,destination};await tx.put('move',move);
        await tx.setAlarm(Date.now()+60000);return move;
      });
      if(!route)return json({error:'Choose a different destination after registering, and resolve any order in progress.'},409);
      const error=await this.resumeMove();if(error)return error;
      return this.forward('/state');
    });
  }
  async forward(path,input={}){
    const route=await this.ctx.storage.transaction(async tx=>{
      let seed=await tx.get('citizen');
      const imported=await tx.get('imported');
      if(!seed&&path==='/create'){
        seed=createCitizen(input.name,input.cityId,Date.now());await tx.put('citizen',seed);
      }
      if(!seed)return null;
      return {cityId:(await tx.get('homeCity'))??seed.cityId,initial:imported?null:seed};
    });
    if(!route)return path==='/state'?json({citizen:null}):json({error:'Create a citizen first.'},404);
    const stub=this.env.CITY_ECONOMIES.get(this.env.CITY_ECONOMIES.idFromName(route.cityId));
    const response=await stub.fetch('https://economy.internal'+path,{method:'POST',body:JSON.stringify({id:this.ctx.id.toString(),initial:route.initial,action:input})});
    if(response.ok){
      await this.ctx.storage.transaction(async tx=>{
        await tx.put('imported',true);if(!(await tx.get('move'))&&!(await tx.get('trade')))await tx.deleteAlarm();
      });
    }
    return response;
  }
  async clearTrade(phase=null,error=null){
    await this.ctx.storage.transaction(async tx=>{
      const order=await tx.get('trade');
      if(order&&phase){const old=await tx.get('trade_recent')??[];await tx.put('trade_recent',[{id:order.id,command:order.command,phase,error},...old.filter(x=>x.id!==order.id)].slice(0,128));}
      await tx.delete('trade');if(!(await tx.get('move')))await tx.deleteAlarm();
    });
  }
  async resumeTrade(){
    const order=await this.ctx.storage.get('trade');if(!order)return null;
    await this.ctx.storage.setAlarm(Date.now()+60000);
    const args={orderId:order.id,command:order.command};
    const reserved=await this.cityCall(order.source,'/trade-prepare',args);
    if(!reserved.ok){if(reserved.status<500){const result=await reserved.clone().json();await this.clearTrade(reserved.status===429?null:'rejected',result.error??'Order rejected.');}return reserved;}
    const reservation=await reserved.json();
    if(reservation.phase==='completed'){await this.clearTrade('completed');return null;}
    if(reservation.phase!=='reserved')return json({error:'Order reservation is recovering.'},503);
    const sent=await this.cityCall(order.command.supplierCity,'/trade-fulfill',{orderId:order.id,dispatch:reservation.dispatch});
    const receipt=await sent.json();
    if(!sent.ok){
      if(sent.status===409&&receipt.phase==='rejected'){
        const refunded=await this.cityCall(order.source,'/trade-cancel',{orderId:order.id,error:receipt.error});
        if(!refunded.ok)return refunded;
        await this.clearTrade('rejected',receipt.error);
        const current=await this.forward('/state');
        return json({error:receipt.error,citizen:current.ok?(await current.json()).citizen:undefined},409);
      }
      // Do not release a reservation on an ambiguous failure. A retry reads
      // the supplier's durable receipt before deciding whether to refund.
      return json({error:'Order dispatch is recovering; refresh to retry.'},503);
    }
    if(receipt.phase!=='accepted')return json({error:'Order receipt is recovering.'},503);
    const finished=await this.cityCall(order.source,'/trade-finish',{orderId:order.id,receipt});
    if(!finished.ok)return json({error:'Order settlement is recovering; refresh to retry.'},503);
    await this.clearTrade('completed');return null;
  }
  async orderTrade(input){
    return this.ctx.blockConcurrencyWhile(async()=>{
      const order=await this.ctx.storage.transaction(async tx=>{
        if(await tx.get('move'))return null;
        const old=await tx.get('trade');
        const command=parseTradeAction(input);
        const id=input.commandId??crypto.randomUUID();
        if(old)return old.id===id&&JSON.stringify(old.command)===JSON.stringify(command)?old:null;
        const prior=(await tx.get('trade_recent')??[]).find(x=>x.id===id);
        if(prior)return JSON.stringify(prior.command)===JSON.stringify(command)?{replay:prior}:null;
        const seed=await tx.get('citizen');if(!seed||!(await tx.get('imported')))return null;
        const source=(await tx.get('homeCity'))??seed.cityId;
        if(source===command.supplierCity)return null;
        const next={id,source,command};await tx.put('trade',next);await tx.setAlarm(Date.now()+60000);return next;
      });
      if(!order)return json({error:'Create a citizen, choose a remote supplier and resolve any transaction in progress. Request identifiers cannot be reused for different terms.'},409);
      if(order.replay){if(order.replay.phase==='rejected')return json({error:order.replay.error,replayed:true},409);const current=await this.forward('/state');return current.ok?json({...await current.json(),replayed:true}):current;}
      const error=await this.resumeTrade();if(error)return error;
      return this.forward('/state');
    });
  }
  async alarm(){
    if(await this.ctx.storage.get('trade')){const error=await this.ctx.blockConcurrencyWhile(()=>this.resumeTrade());if(error&&await this.ctx.storage.get('trade'))throw new Error('Trade settlement must be retried');return;}
    if(await this.ctx.storage.get('move')){const error=await this.ctx.blockConcurrencyWhile(()=>this.resumeMove());if(error&&await this.ctx.storage.get('move'))throw new Error('Relocation must be retried');return;}
    const response=await this.forward('/state');
    if(!response.ok)throw new Error('Citizen migration must be retried');
  }
  async present(response,registerPhone=false){
    if(!response.ok)return response;
    const payload=await response.json();if(payload.citizen)payload.citizen.accountProtected=!!(await this.ctx.storage.get('auth'));
    if(registerPhone&&payload.citizen?.extensions?.mobile?.active){
      // The city purchase is already committed. A network outage must never
      // lose the purchased plan; the next phone connection retries enrollment.
      try{await this.networkCall(payload.citizen.extensions.mobile,{action:'sync'});}catch{}
    }
    return json(payload,response.status);
  }
  governmentStub(){return this.env.WORLD_GOVERNMENT.get(this.env.WORLD_GOVERNMENT.idFromName('flowearth-jurisdictions'));}
  governmentCall(citizen,action,commandId){
    const actor={id:this.ctx.id.toString(),city:citizen.cityId,citizenship:citizen.life.citizenship,handle:citizen.life.person.handle,name:citizen.name};
    return this.governmentStub().fetch('https://government.internal/civic',{method:'POST',body:JSON.stringify({actor,action,commandId})});
  }
  networkCall(m,action,commandId){
    const actor={id:this.ctx.id.toString(),number:m.number,cycle:m.plan.cycleStart,paidUntil:m.plan.paidThrough,plan:m.plan.id};
    const network=this.env.COMMUNICATIONS.get(this.env.COMMUNICATIONS.idFromName('flowearth-preview-network'));
    return network.fetch('https://communications.internal/connect',{method:'POST',body:JSON.stringify({actor,action,commandId})});
  }
  async fetch(request){
    const path=new URL(request.url).pathname,token=request.headers.get('X-FlowEarth-Session');
    if(path.startsWith('/account/')&&request.method==='POST'){
      const input=await request.json();
      return this.ctx.blockConcurrencyWhile(async()=>{
        const now=Date.now(),storage=this.ctx.storage;
        let result;
        if(path==='/account/recover')result=await recoverAccount(storage,input.code,now);
        else if(path==='/account/prepare')result=await prepareAccount(storage,input.route,token,now);
        else if(path==='/account/activate')result=await activateAccount(storage,input.code,token,now);
        else if(path==='/account/logout')result=await logoutAccount(storage,token,now);
        else if(path==='/account/email-attach')result=await attachEmail(storage,input,token,now);
        else if(path==='/account/email-login')result=await loginEmail(storage,input,now);
        else if(path==='/account/status')result={status:200,...await accountStatus(storage,token,now)};
        else return json({error:'Not found.'},404);
        const {status,...payload}=result;return json(payload,status);
      });
    }
    if(!(await authorizeAccount(this.ctx.storage,token)))return json({error:'This citizen is protected. Sign in with your email or saved recovery code.'},401);
    if(path==='/government'&&request.method==='POST'){
      if(await this.ctx.storage.get('move')||await this.ctx.storage.get('trade'))return json({error:'Complete your pending transaction first.'},409);
      const input=await request.json(),current=await this.forward('/state');if(!current.ok)return current;
      const {citizen}=await current.json();if(!citizen)return json({error:'Register your citizen first.'},404);
      return this.governmentCall(citizen,input.action,input.commandId);
    }
    if(path==='/communications'&&request.method==='POST'){
      if(await this.ctx.storage.get('move')||await this.ctx.storage.get('trade'))return json({error:'Finish your pending relocation or purchase first.'},409);
      const input=await request.json(),result=await this.forward('/state');
      if(!result.ok)return result;
      const {citizen}=await result.json(),m=citizen?.extensions?.mobile;
      if(!m?.active)return json({error:'Purchase a phone and activate an available mobile plan first.'},403);
      return this.networkCall(m,input.action,input.commandId);
    }
    if(path==='/state'&&request.method==='GET'){
      if(await this.ctx.storage.get('trade')){const error=await this.ctx.blockConcurrencyWhile(()=>this.resumeTrade());if(error&&await this.ctx.storage.get('trade'))return json({error:'Order is processing. Refresh to retry.'},503);}
      if(await this.ctx.storage.get('move')){const error=await this.ctx.blockConcurrencyWhile(()=>this.resumeMove());if(error&&await this.ctx.storage.get('move'))return json({error:'Relocation is processing. Refresh to retry.'},503);}
      return this.present(await this.forward(path));
    }
    if(['/create','/action'].includes(path)&&request.method==='POST'){
      const input=await request.json();
      if(path==='/action'&&input.action==='relocate')return this.present(await this.relocate(input.destination));
      if(path==='/action'&&input.action==='order-intercity')return this.present(await this.orderTrade(input));
      if(await this.ctx.storage.get('trade'))return json({error:'Order is processing. Refresh before taking another action.'},409);
      if(await this.ctx.storage.get('move'))return json({error:'Relocation is processing. Refresh before taking another action.'},409);
      if(path==='/action'&&['apply-residency','naturalize'].includes(input.action)){
        const current=await this.forward('/state');if(!current.ok)return current;const {citizen}=await current.json();
        if(!citizen)return json({error:'Register your citizen first.'},404);
        if(input.action==='apply-residency'){
          const terms=await this.governmentStub().fetch('https://government.internal/terms?from='+encodeURIComponent(citizen.cityId)+'&to='+encodeURIComponent(input.destination));
          if(!terms.ok)return terms;input.residencyTerms=(await terms.json()).terms;
        }else{
          const check=await this.governmentCall(citizen,{action:'citizenship-check'});if(!check.ok)return check;
        }
      }
      const result=await this.forward(path,input);return this.present(result,path==='/action'&&input.action==='mobile-start-plan');
    }
    return json({error:'Not found.'},404);
  }
}

// All city-local payroll, employers, businesses, citizens and ledger entries
// share one SQLite transaction. Cities are independent shards; relocation
// uses resumable paired reserve transfers. Due work is indexed, batched, and scheduled without a full scan.
export class City extends DurableObject {
  constructor(ctx,env){
    super(ctx,env);
    this.economy=new CityEconomy(ctx.storage.sql,modules);
    ctx.storage.transactionSync(()=>this.economy.init(Date.now()));
  }
  async scheduled(operation){
    // Install a short recovery alarm *before* any mutating transaction.
    // An interruption between commit and final alarm selection cannot strand it.
    const now=Date.now(),backup=now+60000,old=await this.ctx.storage.getAlarm();
    if(old===null||old>backup)await this.ctx.storage.setAlarm(backup);
    const result=operation();
    const next=this.economy.nextDue();
    if(next===null)await this.ctx.storage.deleteAlarm();
    else await this.ctx.storage.setAlarm(Math.max(Date.now()+1000,next));
    return result;
  }
  async alarm(){
    await this.ctx.blockConcurrencyWhile(async()=>this.scheduled(()=>{
      const now=Date.now();
      for(const {id} of this.economy.due(now,20)){
        this.ctx.storage.transactionSync(()=>{
          const citizen=this.economy.load(id);
          if(citizen)this.economy.settle(id,citizen,now);
        });
      }
    }));
  }
  async fetch(request){
    const path=new URL(request.url).pathname;
    if(path==='/market'&&request.method==='GET')return json(this.economy.market(new URL(request.url).searchParams.get('city')));
    if(path==='/trade-listings'&&request.method==='GET')return json({listings:tradeListings(this.economy)});
    if(path==='/trade-policy'&&request.method==='GET')return json({tariffBps:tradePolicy(this.economy,Date.now())});
    if(['/trade-prepare','/trade-fulfill','/trade-finish','/trade-cancel'].includes(path)&&request.method==='POST'){
      const input=await request.json();
      if(typeof input.id!=='string'||!/^[a-f0-9]{64}$/.test(input.id)||!uuid.test(input.orderId??''))return json({error:'Invalid internal order.'},400);
      return this.ctx.blockConcurrencyWhile(async()=>this.scheduled(()=>this.ctx.storage.transactionSync(()=>{
        const now=Date.now();let result;
        if(path==='/trade-prepare')result=prepareTrade(this.economy,input.id,input.orderId,parseTradeAction(input.command),now);
        else if(path==='/trade-fulfill')result=fulfillTrade(this.economy,input.id,input.orderId,input.dispatch,now);
        else if(path==='/trade-finish')result=finishTrade(this.economy,input.id,input.orderId,input.receipt,now);
        else result=cancelTrade(this.economy,input.id,input.orderId,input.error,now);
        const {status,...payload}=result;return json(payload,status);
      })));
    }
    if(!['/create','/state','/action','/prepare-move','/accept-move','/finish-move','/cancel-move'].includes(path)||request.method!=='POST')return json({error:'Not found.'},404);
    const input=await request.json();
    if(typeof input.id!=='string'||!/^[a-f0-9]{64}$/.test(input.id))return json({error:'Invalid citizen identity.'},400);
    const action=path==='/action'?parseCommand(input.action):null;
    if(action?.action==='apply-residency'&&input.action.residencyTerms)action.residencyTerms=input.action.residencyTerms;
    const requestId=path==='/action'&&uuid.test(input.action?.commandId??'')?input.action.commandId:null;
    if(path.endsWith('-move')){
      if(!uuid.test(input.moveId)||!validCity(input.destination))return json({error:'Invalid relocation command.'},400);
      return this.ctx.blockConcurrencyWhile(async()=>this.scheduled(()=>this.ctx.storage.transactionSync(()=>{
        const now=Date.now();let result;
        if(path==='/prepare-move')result=prepareMove(this.economy,input.id,input.moveId,input.destination,now);
        else if(path==='/accept-move')result=input.snapshot?.cityId===input.destination?acceptMove(this.economy,input.id,input.moveId,input.snapshot,input.handle,now):{status:409,error:'Destination mismatch.'};
        else if(path==='/finish-move')result=finishMove(this.economy,input.id,input.moveId,now);
        else result=cancelMove(this.economy,input.id,input.moveId,now);
        const {status,...payload}=result;return json(payload,status);
      })));
    }
    return this.ctx.blockConcurrencyWhile(async()=>this.scheduled(()=>this.ctx.storage.transactionSync(()=>{
      const now=Date.now(),existing=this.economy.load(input.id);
      if(pendingMove(this.economy,input.id))return json({error:'Relocation in progress.'},409);
      let c=existing??this.economy.import(input.id,input.initial,now);
      if(!c)return json({error:'Citizen record is unavailable.'},404);
      c=this.economy.settle(input.id,c,now);
      if(path==='/action'){
        const {status,...result}=this.economy.execute(input.id,c,action,now,crypto.randomUUID(),requestId);
        return json(result,status);
      }
      return json({citizen:this.economy.public(c,input.id,now)},path==='/create'&&!existing?201:200);
    })));
  }
}

// Separate network database, independent of every city ledger. The preview uses
// one network shard; production can partition mailbox and feed traffic.
export class Communications extends DurableObject {
  constructor(ctx,env){
    super(ctx,env);this.network=new CommunicationStore(ctx.storage.sql);
    ctx.storage.transactionSync(()=>this.network.init());
  }
  async fetch(request){
    if(new URL(request.url).pathname!=='/connect'||request.method!=='POST')return json({error:'Not found.'},404);
    const input=await request.json();
    let action;
    try{action=['state','sync'].includes(input.action?.action)?{action:input.action.action}:parseCommunication(input.action);}
    catch(error){return json({error:error.message},400);}
    const digest=await communicationDigest(action);
    return this.ctx.storage.transactionSync(()=>{
      const {status,...payload}=this.network.command(input.actor,action,input.commandId,digest,Date.now(),crypto.randomUUID());
      return json(payload,status);
    });
  }
}

// Verified cross-city elections and policy projection. A single preview
// registry covers the current six state/country jurisdictions.
export class WorldGovernment extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.government=new WorldGovernmentStore(ctx.storage.sql);ctx.storage.transactionSync(()=>this.government.init());}
 async fetch(request){
  const url=new URL(request.url);
  if(url.pathname==='/terms'&&request.method==='GET')return this.ctx.storage.transactionSync(()=>{const {status,...payload}=this.government.terms(url.searchParams.get('from'),url.searchParams.get('to'),Date.now());return json(payload,status);});
  if(url.pathname!=='/civic'||request.method!=='POST')return json({error:'Not found.'},404);
  const input=await request.json();let action;
  try{action=['state','move-check','citizenship-check'].includes(input.action?.action)?input.action:parseWorldGovernment(input.action);}catch(error){return json({error:error.message},400);}
  return this.ctx.storage.transactionSync(()=>{const {status,...payload}=this.government.command(input.actor,action,input.commandId,Date.now(),crypto.randomUUID());return json(payload,status);});
 }
}
// Internal only: address and request-rate actors share a class, but
// use separate namespaced sharding keys. Passwords never reach citizen storage.
export class EmailDirectory extends DurableObject {
 async fetch(request){
  const path=new URL(request.url).pathname,input=await request.json();
  return this.ctx.blockConcurrencyWhile(async()=>{
   if(path==='/limit'){
    const ok=await takeAttempt(this.ctx.storage,Date.now(),45);
    return json({ok},ok?200:429);
   }
   if(path!=='/email')return json({error:'Not found.'},404);
   const result=await emailCommand(this.ctx.storage,input,async(route,action,data,token)=>{
    const response=await this.env.CITIZENS.get(this.env.CITIZENS.idFromName(route)).fetch('https://citizen.internal/account/'+action,{method:'POST',headers:authHeaders({token}),body:JSON.stringify(data)});
    return {status:response.status,...await response.json()};
   },Date.now());
   const {status,...payload}=result;
   return json(payload,status);
  });
 }
}
function readSession(request) {
  const match=(request.headers.get('cookie')||'').split(';').map(c=>c.trim()).find(c=>c.startsWith(cookieName+'='));
  return parseSession(match?.slice(cookieName.length+1));
}
const authHeaders=session=>session?.token?{'X-FlowEarth-Session':session.token}:{};
const cookieValue=session=>session.route+(session.token?'.'+session.token:'');
const cookieFor=session=>cookieName+'='+cookieValue(session)+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=2592000';
const clearCookie=cookieName+'=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0';
function withCookie(response,value){const h=new Headers(response.headers);h.append('Set-Cookie',value);return new Response(response.body,{status:response.status,headers:h});}

export default {
  async fetch(request,env) {
    try {
      const {pathname,origin}=new URL(request.url);
      if (pathname==='/' && request.method==='GET') {
        const nonce=crypto.randomUUID().replaceAll('-','');
        return new Response(renderPage(nonce),{ headers:{...headers,'Content-Type':'text/html; charset=utf-8',
          'Content-Security-Policy':`default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'` } });
      }
      if (pathname==='/health' && request.method==='GET') return json({ok:true,app:'FlowEarth',engine:'FlowEngine',engineVersion:'0.19.0'});
      let session=readSession(request);
      if(pathname==='/api/account/status'&&request.method==='GET'){
        if(!session)return json({signedIn:false,email:null,hasRecovery:false});
        const result=await env.CITIZENS.get(env.CITIZENS.idFromName(session.route)).fetch('https://citizen.internal/account/status',{method:'POST',headers:authHeaders(session),body:'{}'});
        if(!result.ok)return result;
        const status=await result.json();
        return json({signedIn:status.protected&&status.authorized,email:status.email,hasRecovery:status.hasRecovery,locked:status.protected&&!status.authorized});
      }
      if(request.method==='POST'&&['/api/account/register','/api/account/login'].includes(pathname)){
        if(request.headers.get('origin')!==origin)return json({error:'Cross-origin requests are not accepted.'},403);
        let credentials,input;
        try{input=await body(request);}catch(error){return json({error:'Invalid account request.'},error instanceof RangeError?413:400);}
        try{credentials=parseCredentials(input);}catch(error){return json({error:error.message},400);}
        const ipKey=await privateKey('auth-ip',request.headers.get('CF-Connecting-IP')||'local');
        const directory=name=>env.EMAIL_DIRECTORY.get(env.EMAIL_DIRECTORY.idFromName(name));
        const rate=await directory('ip:'+ipKey).fetch('https://identity.internal/limit',{method:'POST',body:'{}'});
        if(!rate.ok)return json({error:'Too many sign-in attempts. Try again in 15 minutes.'},429);
        const key=await privateKey('email',credentials.email);
        const result=await directory('email:'+key).fetch('https://identity.internal/email',{method:'POST',body:JSON.stringify({...credentials,key,session,operation:pathname.endsWith('/register')?'register':'login'})});
        if(!result.ok)return result;
        const {route,sessionToken}=await result.json();
        return withCookie(json({signedIn:true,email:credentials.email,verified:false}),cookieFor({route,token:sessionToken}));
      }
      if (pathname==='/api/world' && request.method==='GET') return json({cities:CITIES,jobs:JOBS,college:COLLEGE,stats:STAT_NAMES,bankProducts:BANK_PRODUCTS,minStartup:MIN_STARTUP,rentals:RENTALS,lenders:LENDERS,extensions:extensionUI});
      if(pathname==='/api/trade/catalog'&&request.method==='GET'){
        const params=new URL(request.url).searchParams,buyer=params.get('buyerCity'),supplier=params.get('supplierCity'),quantity=Number(params.get('quantity')??1);
        if(!validCity(buyer)||!validCity(supplier)||buyer===supplier||!Number.isSafeInteger(quantity)||quantity<1||quantity>20)return json({error:'Choose two different cities and 1–20 items.'},400);
        const stub=id=>env.CITY_ECONOMIES.get(env.CITY_ECONOMIES.idFromName(id));
        const [list,policy]=await Promise.all([stub(supplier).fetch('https://economy.internal/trade-listings'),stub(buyer).fetch('https://economy.internal/trade-policy')]);
        if(!list.ok||!policy.ok)return json({error:'Supplier catalog is temporarily unavailable.'},503);
        const {listings}=await list.json(),{tariffBps}=await policy.json();
        return json({buyerCity:buyer,supplierCity:supplier,quantity,listings:listings.filter(x=>x.stock>=quantity).map(x=>({...x,quote:quoteTrade(buyer,supplier,x.price,quantity,tariffBps)}))});
      }
      if (pathname==='/api/market' && request.method==='GET') {
        const city=new URL(request.url).searchParams.get('city');
        if(!validCity(city))return json({error:'Choose a city.'},400);
        return env.CITY_ECONOMIES.get(env.CITY_ECONOMIES.idFromName(city)).fetch('https://economy.internal/market?city='+encodeURIComponent(city));
      }
      if (pathname==='/api/citizen' && request.method==='GET') {
        if (!session) return json({citizen:null});
        const result=await env.CITIZENS.get(env.CITIZENS.idFromName(session.route)).fetch('https://citizen.internal/state',{headers:authHeaders(session)});
        if(result.status===401)return json({citizen:null,accountLocked:true});
        if(!result.ok||!session.token)return result;
        const payload=await result.json();
        const status=await env.CITIZENS.get(env.CITIZENS.idFromName(session.route)).fetch('https://citizen.internal/account/status',{method:'POST',headers:authHeaders(session),body:'{}'});
        if(!status.ok)return status;
        const account=await status.json();
        if(!account.authorized)return json({citizen:null,accountLocked:true});
        return json({...payload,account:{signedIn:account.protected,email:account.email,hasRecovery:account.hasRecovery}});

      }
      if(pathname==='/api/residency-terms'&&request.method==='GET'){
        const params=new URL(request.url).searchParams,from=params.get('from'),to=params.get('to');
        if(!validCity(from)||!validCity(to)||from===to)return json({error:'Choose two different cities.'},400);
        return env.WORLD_GOVERNMENT.get(env.WORLD_GOVERNMENT.idFromName('flowearth-jurisdictions')).fetch('https://government.internal/terms?from='+encodeURIComponent(from)+'&to='+encodeURIComponent(to));
      }
      if(pathname==='/api/government'&&['GET','POST'].includes(request.method)){
        if(!session)return json({error:'Sign into a citizen first.'},401);
        let action={action:'state'},commandId;
        if(request.method==='POST'){
          if(request.headers.get('origin')!==origin)return json({error:'Cross-origin requests are not accepted.'},403);
          try{const input=await body(request);action=parseWorldGovernment(input);commandId=input.commandId;if(typeof commandId!=='string'||!uuid.test(commandId))throw new TypeError('A valid command identifier is required.');commandId=commandId.toLowerCase();}catch(error){return json({error:error.message},error instanceof RangeError?413:400);}
        }
        return env.CITIZENS.get(env.CITIZENS.idFromName(session.route)).fetch('https://citizen.internal/government',{method:'POST',headers:authHeaders(session),body:JSON.stringify({action,commandId})});
      }
      if(pathname==='/api/communications'&&['GET','POST'].includes(request.method)){
        if(!session)return json({error:'Sign into a citizen first.'},401);
        let action={action:'state'},commandId;
        if(request.method==='POST'){
          if(request.headers.get('origin')!==origin)return json({error:'Cross-origin requests are not accepted.'},403);
          try{
            const input=await body(request,96000);action=parseCommunication(input);commandId=input.commandId;
            if(typeof commandId!=='string'||!uuid.test(commandId))throw new TypeError('A valid command identifier is required.');
            commandId=commandId.toLowerCase();
          }catch(error){return json({error:error.message},error instanceof RangeError?413:400);}
        }
        return env.CITIZENS.get(env.CITIZENS.idFromName(session.route)).fetch('https://citizen.internal/communications',{method:'POST',headers:authHeaders(session),body:JSON.stringify({action,commandId})});
      }
      if(request.method==='POST'&&['/api/account/prepare','/api/account/activate','/api/account/recover','/api/account/logout'].includes(pathname)){
        if(request.headers.get('origin')!==origin)return json({error:'Cross-origin requests are not accepted.'},403);
        let input;try{input=await body(request);}catch(error){return json({error:'Invalid account request.'},error instanceof RangeError?413:400);}
        let route=session?.route;
        if(pathname==='/api/account/recover'){
          const code=parseRecoveryCode(input.code);if(!code)return json({error:'Enter a valid saved recovery code.'},400);route=code.route;
        }else if(!session)return json({error:'Register or recover your citizen first.'},401);
        if(pathname==='/api/account/activate'&&parseRecoveryCode(input.code)?.route!==route)return json({error:'Recovery code does not match this account.'},400);
        const path=pathname.slice(4),stub=env.CITIZENS.get(env.CITIZENS.idFromName(route));
        const result=await stub.fetch('https://citizen.internal'+path,{method:'POST',headers:authHeaders(session),body:JSON.stringify({route,code:input.code})});
        if(!result.ok)return result;
        const payload=await result.json();
        if(pathname==='/api/account/logout')return withCookie(json(payload),clearCookie);
        if(payload.sessionToken){const token=payload.sessionToken;delete payload.sessionToken;return withCookie(json(payload),cookieFor({route,token}));}
        return json(payload);
      }
      if (request.method==='POST' && ['/api/citizen','/api/action'].includes(pathname)) {
        if (request.headers.get('origin') !== origin) return json({error:'Cross-origin requests are not accepted.'},403);
        let input;
        try { input=await body(request); }
        catch(error) { return json({error:'Invalid or oversized request.'},error instanceof RangeError ? 413 : 400); }
        if (pathname==='/api/citizen') {
          // Validate before allocating a Durable Object.
          try { createCitizen(input.name,input.cityId); } catch(error){ return json({error:error.message},400); }
          session ||= {route:crypto.randomUUID(),token:null};
          const response=await env.CITIZENS.get(env.CITIZENS.idFromName(session.route)).fetch('https://citizen.internal/create',
            {method:'POST',headers:authHeaders(session),body:JSON.stringify({name:input.name,cityId:input.cityId})});
          if (!response.ok) return response;
          return withCookie(response,cookieFor(session));
        }
        if (!session) return json({error:'Create a citizen first.'},401);
        let action;
        try { action=parseCommand(input);const commandId=input.commandId??(input.action==='answer-marriage'?undefined:input.requestId);if(commandId!==undefined){if(typeof commandId!=='string'||!uuid.test(commandId))throw new TypeError('Invalid request identifier.');action.commandId=commandId.toLowerCase();} } catch(error){ return json({error:error.message},400); }
        return env.CITIZENS.get(env.CITIZENS.idFromName(session.route)).fetch('https://citizen.internal/action',
          {method:'POST',headers:authHeaders(session),body:JSON.stringify(action)});
      }
      return json({error:'Not found.'},404);
    } catch {
      return json({error:'The game is temporarily unavailable.'},500);
    }
  },
};
