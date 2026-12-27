import { DurableObject } from 'cloudflare:workers';
import work from './build/work.wasm';
import rest from './build/rest.wasm';
import bank from './build/bank.wasm';
import raise from './build/raise.wasm';
import promotion from './build/promotion.wasm';
import learning from './build/learning.wasm';
import pay from './build/pay.wasm';
import stat from './build/stat.wasm';
import { CITIES, JOBS, COLLEGE, STAT_NAMES, BANK_PRODUCTS, createCitizen, publicCitizen, parseAction, settleEmployment, nextAlarm, transition, ERRORS } from './game.mjs';
import { renderPage } from './ui.mjs';
import { parseLifeAction, RENTALS } from './life.mjs';
import { CityEconomy, parseBusinessAction, MIN_STARTUP } from './economy.mjs';

const modules = { work, rest, bank, raise, promotion, learning, pay, stat };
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

const parseCommand=input=>parseBusinessAction(input)??parseLifeAction(input)??parseAction(input);
const validCity=id=>CITIES.some(c=>c.id===id);

// The original citizen DO remains the stable identity/session router. Its old
// snapshot is frozen and imported exactly once by the city's canonical store.
// A retry after an interrupted import cannot duplicate opening money.
export class Citizen extends DurableObject {
  async forward(path,input={}){
    const route=await this.ctx.storage.transaction(async tx=>{
      let seed=await tx.get('citizen');
      const imported=await tx.get('imported');
      if(!seed&&path==='/create'){
        seed=createCitizen(input.name,input.cityId,Date.now());await tx.put('citizen',seed);
      }
      if(!seed)return null;
      return {cityId:seed.cityId,initial:imported?null:seed};
    });
    if(!route)return path==='/state'?json({citizen:null}):json({error:'Create a citizen first.'},404);
    const stub=this.env.CITY_ECONOMIES.get(this.env.CITY_ECONOMIES.idFromName(route.cityId));
    const response=await stub.fetch('https://economy.internal'+path,{method:'POST',body:JSON.stringify({id:this.ctx.id.toString(),initial:route.initial,action:input})});
    if(response.ok){
      await this.ctx.storage.transaction(async tx=>{
        await tx.put('imported',true);await tx.deleteAlarm();
      });
    }
    return response;
  }
  async alarm(){
    const response=await this.forward('/state');
    if(!response.ok)throw new Error('Citizen migration must be retried');
  }
  async fetch(request){
    const path=new URL(request.url).pathname;
    if(path==='/state'&&request.method==='GET')return this.forward(path);
    if(['/create','/action'].includes(path)&&request.method==='POST')return this.forward(path,await request.json());
    return json({error:'Not found.'},404);
  }
}

// All city-local payroll, employers, businesses, citizens and ledger entries
// share one SQLite transaction. Cities are independent shards; no cross-city
// transfers yet. Due work is indexed, batched, and scheduled without a full scan.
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
    if(!['/create','/state','/action'].includes(path)||request.method!=='POST')return json({error:'Not found.'},404);
    const input=await request.json();
    if(typeof input.id!=='string'||!/^[a-f0-9]{64}$/.test(input.id))return json({error:'Invalid citizen identity.'},400);
    const action=path==='/action'?parseCommand(input.action):null;
    return this.ctx.blockConcurrencyWhile(async()=>this.scheduled(()=>this.ctx.storage.transactionSync(()=>{
      const now=Date.now(),existing=this.economy.load(input.id);
      let c=existing??this.economy.import(input.id,input.initial,now);
      if(!c)return json({error:'Citizen record is unavailable.'},404);
      c=this.economy.settle(input.id,c,now);
      if(path==='/action'){
        const {status,...result}=this.economy.action(input.id,c,action,now,crypto.randomUUID());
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
      if (pathname==='/health' && request.method==='GET') return json({ok:true,app:'FlowEarth',engine:'FlowEngine',engineVersion:'0.5.0'});
      let session=readSession(request);
      if (pathname==='/api/world' && request.method==='GET') return json({cities:CITIES,jobs:JOBS,college:COLLEGE,stats:STAT_NAMES,bankProducts:BANK_PRODUCTS,minStartup:MIN_STARTUP,rentals:RENTALS});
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
        try { action=parseCommand(input); } catch(error){ return json({error:error.message},400); }
        return env.CITIZENS.get(env.CITIZENS.idFromName(session)).fetch('https://citizen.internal/action',
          {method:'POST',body:JSON.stringify(action)});
      }
      return json({error:'Not found.'},404);
    } catch {
      return json({error:'The game is temporarily unavailable.'},500);
    }
  },
};
