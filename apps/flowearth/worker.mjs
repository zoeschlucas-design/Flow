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

const modules = { work, rest, bank, raise, promotion, learning, pay, stat, benefits, assessment };
const cookieName = '__Host-flowearth';
const headers = { 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer' };
const json = (data, status=200) => Response.json(data,{status,headers});
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function body(request) {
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
      if (size > 2048) {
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

const parseCommand=input=>{if(input.action==='relocate'){if(!validCity(input.destination))throw new TypeError('Choose a destination city.');return {action:'relocate',destination:input.destination};}return parseBusinessAction(input)??parseLifeAction(input)??parseFinanceAction(input)??parseExtensionAction(input)??parseAction(input);};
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
      const route=await this.ctx.storage.transaction(async tx=>{
        const seed=await tx.get('citizen'),home=await tx.get('homeCity');
        const old=await tx.get('move');if(old)return old;
        if(!seed||!(await tx.get('imported'))||destination===(home??seed.cityId))return null;
        const move={id:crypto.randomUUID(),source:home??seed.cityId,destination};await tx.put('move',move);
        await tx.setAlarm(Date.now()+60000);return move;
      });
      if(!route)return json({error:'Choose a different destination after registering your citizen.'},409);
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
        await tx.put('imported',true);if(!(await tx.get('move')))await tx.deleteAlarm();
      });
    }
    return response;
  }
  async alarm(){
    if(await this.ctx.storage.get('move')){const error=await this.ctx.blockConcurrencyWhile(()=>this.resumeMove());if(error&&await this.ctx.storage.get('move'))throw new Error('Relocation must be retried');return;}
    const response=await this.forward('/state');
    if(!response.ok)throw new Error('Citizen migration must be retried');
  }
  async fetch(request){
    const path=new URL(request.url).pathname;
    if(path==='/state'&&request.method==='GET'){
      if(await this.ctx.storage.get('move')){const error=await this.ctx.blockConcurrencyWhile(()=>this.resumeMove());if(error&&await this.ctx.storage.get('move'))return json({error:'Relocation is processing. Refresh to retry.'},503);}
      return this.forward(path);
    }
    if(['/create','/action'].includes(path)&&request.method==='POST'){
      const input=await request.json();
      if(path==='/action'&&input.action==='relocate')return this.relocate(input.destination);
      if(await this.ctx.storage.get('move'))return json({error:'Relocation is processing. Refresh before taking another action.'},409);
      return this.forward(path,input);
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
    if(!['/create','/state','/action','/prepare-move','/accept-move','/finish-move','/cancel-move'].includes(path)||request.method!=='POST')return json({error:'Not found.'},404);
    const input=await request.json();
    if(typeof input.id!=='string'||!/^[a-f0-9]{64}$/.test(input.id))return json({error:'Invalid citizen identity.'},400);
    const action=path==='/action'?parseCommand(input.action):null;
    const requestId=path==='/action'&&uuid.test(input.action?.requestId??'')?input.action.requestId:null;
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

function readSession(request) {
  const match=(request.headers.get('cookie')||'').split(';').map(c=>c.trim()).find(c=>c.startsWith(cookieName+'='));
  const session=match?.slice(cookieName.length+1);
  return typeof session==='string' && uuid.test(session) ? session.toLowerCase() : null;
}

export default {
  async fetch(request,env) {
    try {
      const {pathname,origin}=new URL(request.url);
      if (pathname==='/' && request.method==='GET') {
        const nonce=crypto.randomUUID().replaceAll('-','');
        return new Response(renderPage(nonce),{ headers:{...headers,'Content-Type':'text/html; charset=utf-8',
          'Content-Security-Policy':`default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'` } });
      }
      if (pathname==='/health' && request.method==='GET') return json({ok:true,app:'FlowEarth',engine:'FlowEngine',engineVersion:'0.13.0'});
      let session=readSession(request);
      if (pathname==='/api/world' && request.method==='GET') return json({cities:CITIES,jobs:JOBS,college:COLLEGE,stats:STAT_NAMES,bankProducts:BANK_PRODUCTS,minStartup:MIN_STARTUP,rentals:RENTALS,lenders:LENDERS,extensions:extensionUI});
      if (pathname==='/api/market' && request.method==='GET') {
        const city=new URL(request.url).searchParams.get('city');
        if(!validCity(city))return json({error:'Choose a city.'},400);
        return env.CITY_ECONOMIES.get(env.CITY_ECONOMIES.idFromName(city)).fetch('https://economy.internal/market?city='+encodeURIComponent(city));
      }
      if (pathname==='/api/citizen' && request.method==='GET') {
        if (!session) return json({citizen:null});
        return env.CITIZENS.get(env.CITIZENS.idFromName(session)).fetch('https://citizen.internal/state');
      }
      if (request.method==='POST' && ['/api/citizen','/api/action'].includes(pathname)) {
        if (request.headers.get('origin') !== origin) return json({error:'Cross-origin requests are not accepted.'},403);
        let input;
        try { input=await body(request); }
        catch(error) { return json({error:'Invalid or oversized request.'},error instanceof RangeError ? 413 : 400); }
        if (pathname==='/api/citizen') {
          // Validate before allocating a Durable Object.
          try { createCitizen(input.name,input.cityId); } catch(error){ return json({error:error.message},400); }
          session ||= crypto.randomUUID();
          const response=await env.CITIZENS.get(env.CITIZENS.idFromName(session)).fetch('https://citizen.internal/create',
            {method:'POST',body:JSON.stringify({name:input.name,cityId:input.cityId})});
          if (!response.ok) return response;
          const responseHeaders=new Headers(response.headers);
          responseHeaders.append('Set-Cookie',`${cookieName}=${session}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=2592000`);
          return new Response(response.body,{status:response.status,headers:responseHeaders});
        }
        if (!session) return json({error:'Create a citizen first.'},401);
        let action;
        try { action=parseCommand(input);if(input.requestId!==undefined){if(typeof input.requestId!=='string'||!uuid.test(input.requestId))throw new TypeError('Invalid request identifier.');action.requestId=input.requestId.toLowerCase();} } catch(error){ return json({error:error.message},400); }
        return env.CITIZENS.get(env.CITIZENS.idFromName(session)).fetch('https://citizen.internal/action',
          {method:'POST',body:JSON.stringify(action)});
      }
      return json({error:'Not found.'},404);
    } catch {
      return json({error:'The game is temporarily unavailable.'},500);
    }
  },
};
