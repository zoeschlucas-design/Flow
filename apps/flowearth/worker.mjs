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

export class Citizen extends DurableObject {
  // Storage transaction commits the payroll cursor, money, stats, and the
  // next scheduling decision together. Alarms can retry without double pay.
  async commit(tx, before, after, now, forceAlarm=false){
    if(after!==before)await tx.put('citizen',after);
    const alarm=nextAlarm(after,now);
    const current=await tx.getAlarm();
    if(alarm!==null&&(forceAlarm||current!==alarm))await tx.setAlarm(alarm);
    if(alarm===null&&current!==null)await tx.deleteAlarm();
  }
  async alarm(){
    await this.ctx.storage.transaction(async tx=>{
      const current=await tx.get('citizen');
      if(!current)return;
      const now=Date.now(),next=settleEmployment(modules,current,now);
      await this.commit(tx,current,next,now,true);
    });
  }
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path==='/state' && request.method==='GET') return this.ctx.storage.transaction(async tx=>{
      const current=await tx.get('citizen');
      if(!current)return json({citizen:null});
      const now=Date.now(),next=settleEmployment(modules,current,now);
      await this.commit(tx,current,next,now);
      return json({citizen:publicCitizen(next,now)});
    });
    if (path==='/create' && request.method==='POST') {
      const input=await request.json();
      return this.ctx.storage.transaction(async tx => {
        const existing=await tx.get('citizen'),now=Date.now();
        if(existing){
          const next=settleEmployment(modules,existing,now);await this.commit(tx,existing,next,now);
          return json({citizen:publicCitizen(next,now)});
        }
        const citizen=createCitizen(input.name,input.cityId,now);
        await this.commit(tx,null,citizen,now);
        return json({citizen:publicCitizen(citizen,now)},201);
      });
    }
    if (path==='/action' && request.method==='POST') {
      const action = parseAction(await request.json());
      return this.ctx.storage.transaction(async tx => {
        const current=await tx.get('citizen');
        if (!current) return json({error:'Create a citizen first.'},404);
        const now=Date.now(),citizen=settleEmployment(modules,current,now);
        if (now-citizen.lastActionAt < 1000){
          await this.commit(tx,current,citizen,now);
          return json({error:'Wait a moment before your next action.',citizen:publicCitizen(citizen,now)},429);
        }
        const result=transition(modules,citizen,action,now);
        if (result.status!=='ok') {
          await this.commit(tx,current,citizen,now);
          return json({error:ERRORS[result.status],citizen:publicCitizen(citizen,now)},409);
        }
        await this.commit(tx,current,result.citizen,now);
        return json({citizen:publicCitizen(result.citizen,now)});
      });
    }
    return json({error:'Not found.'},404);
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
      if (pathname==='/health' && request.method==='GET') return json({ok:true,app:'FlowEarth',engine:'FlowEngine',engineVersion:'0.3.0'});
      let session=readSession(request);
      if (pathname==='/api/world' && request.method==='GET') return json({cities:CITIES,jobs:JOBS,college:COLLEGE,stats:STAT_NAMES,bankProducts:BANK_PRODUCTS});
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
        try { action=parseAction(input); } catch(error){ return json({error:error.message},400); }
        return env.CITIZENS.get(env.CITIZENS.idFromName(session)).fetch('https://citizen.internal/action',
          {method:'POST',body:JSON.stringify(action)});
      }
      return json({error:'Not found.'},404);
    } catch {
      return json({error:'The game is temporarily unavailable.'},500);
    }
  },
};
