import {test} from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {renderPage} from './ui.mjs';
import {CityEconomy} from './economy.mjs';
import {createCitizen,CITIES,JOBS,COLLEGE,STAT_NAMES,BANK_PRODUCTS} from './game.mjs';
import {RENTALS} from './life.mjs';
import {LENDERS} from './finance.mjs';
import {extensions,extensionUI,parseExtensionAction} from './extensions.mjs';
const modules=Object.fromEntries(['work','rest','bank','raise','promotion','learning','pay','stat','benefits','assessment'].map(name=>[name,new WebAssembly.Module(readFileSync(new URL('./build/'+name+'.wasm',import.meta.url)))]));
const catalog={cities:CITIES,jobs:JOBS,college:COLLEGE,stats:STAT_NAMES,bankProducts:BANK_PRODUCTS,minStartup:10000,rentals:RENTALS,lenders:LENDERS,extensions:extensionUI};
test('each portal command belongs to its extension and each section has usable metadata',()=>{
 const known=new Set();
 for(const group of extensionUI){
  const layer=extensions.find(x=>x.key===group.key);assert.ok(layer);
  for(const section of group.sections){
   assert.ok(section.title);assert.ok(['work','money','business','home','government','family'].includes(section.area),section.area);
   for(const command of section.actions??[]){
    assert.ok(command.label);assert.ok(layer.has({action:command.action}),command.action);assert.ok(!known.has(command.action),command.action);known.add(command.action);
    const fields=new Set();
    for(const f of command.fields??[]){
     assert.ok(f.key&&f.label);assert.ok(!fields.has(f.key),command.action+': '+f.key);fields.add(f.key);
     assert.ok(['text','number','money','select'].includes(f.type),f.type);
     assert.ok(!['__proto__','constructor','prototype','action','requestId'].includes(f.key));
     if(f.type==='select')assert.ok(f.source||Array.isArray(f.options),command.action+': '+f.key);
    }
   }
  }
 }
 assert.ok(known.size>=18,'Each release should expose playable controls');
});

// Exercise script initialization and DOM interaction with the real city API
// in a minimal DOM test double. This is not a visual browser test.
function fakeDOM(html){
 const all=[];
 class El{
  constructor(tag,attrs={}){
   this.tag=tag;this.attrs=attrs;this.id=attrs.id;this.children=[];this.listeners={};this.textContent='';this.hidden=Object.hasOwn(attrs,'hidden');this.value=attrs.value??'';
   this.dataset=new Proxy({}, {set:(o,k,v)=>{o[k]=v;attrs['data-'+k]=v;return true;}});
   for(const [k,v] of Object.entries(attrs))if(k.startsWith('data-'))this.dataset[k.slice(5)]=v;
   all.push(this);
  }
  set value(s){this._value=String(s??'');}
  get value(){return this._value;}
  get options(){return this.children.filter(x=>x.tag==='option');}
  append(...items){const n=this.options.length;this.children.push(...items);if(!n&&this.tag==='select'&&this.options.length)this.value=this.options[0].value;}
  replaceChildren(...items){this.children=[];if(this.tag==='select')this.value='';this.append(...items);}
  addEventListener(k,fn){this.listeners[k]=fn;}
  setAttribute(k,v){this.attrs[k]=v;}
 }
 for(const m of html.split('<script nonce=')[0].matchAll(/<([a-z][\w-]*)([^<>]*)>/gi)){
  const attrs={};for(const a of m[2].matchAll(/([\w-]+)(?:="([^"]*)")?/g))attrs[a[1]]=a[2]??'';new El(m[1],attrs);
 }
 const match=(el,selector)=>{if(selector.startsWith('[')){const [,k,v]=selector.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/);return Object.hasOwn(el.attrs,k)&&(v===undefined||el.attrs[k]===v);}return el.tag===selector;};
 return {getElementById:id=>all.find(x=>x.id===id),createElement:t=>new El(t),querySelector:s=>all.find(x=>match(x,s)),querySelectorAll:s=>all.filter(x=>match(x,s))};
}
test('extension portal initializes all sections, filters by life area, and renders command inputs',async()=>{
 const db=new DatabaseSync(':memory:'),e=new CityEconomy({exec:(q,...a)=>db.prepare(q).all(...a)},modules);
 const id='a'.repeat(64),now=Date.now();e.init(now);e.import(id,createCitizen('Portal Tester','brookfield',now),now);e.settle(id,e.load(id),now);
 const html=renderPage('local-test'),document=fakeDOM(html);
 const ctx=vm.createContext({document,console,crypto,confirm:()=>true,fetch:async(path,opts)=>{
  let data;
  if(path==='/api/world')data=catalog;
  else if(path==='/api/citizen')data={citizen:e.public(e.load(id),id,now)};
  else if(path.startsWith('/api/market'))data=e.market('brookfield',now);
  else if(path==='/api/action'){
   const input=JSON.parse(opts.body),command=parseExtensionAction(input);
   assert.ok(command);const r=e.execute(id,e.load(id),command,now+2000,crypto.randomUUID(),input.requestId);
   return {ok:r.status===200,json:async()=>r};
  }else throw Error(path);
  return {ok:true,json:async()=>data};
 }});
 const script=html.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1]
  .replace(/initialize\(\);\s*$/,'globalThis.initialized=initialize();')
  .replace("}catch(e){setStatus('','Unable to connect. Refresh to try again.');}","}catch(e){throw e;}");
 vm.runInContext(script,ctx);await ctx.initialized;
 assert.equal(document.getElementById('error').textContent,'');assert.equal(document.getElementById('game').hidden,false);
 const panels=document.querySelectorAll('[data-area]').filter(p=>p.className==='panel extension-panel');
 assert.equal(panels.length,extensionUI.reduce((n,x)=>n+x.sections.length,0));
 document.querySelector('[data-view="money"]').listeners.click();assert.ok(document.querySelectorAll('[data-area]').every(p=>p.hidden===(p.dataset.area!=='money')));
 const records=vm.runInContext('extensionPanels',ctx);assert.ok(records.length>0);
 for(const rec of records)for(const command of rec.section.actions??[]){rec.action.value=command.action;rec.action.listeners.change();assert.equal(rec.inputs.length,(command.fields??[]).length);}
 const transport=records.find(r=>r.section.actions?.some(a=>a.action==='local-trip'));assert.ok(transport);
 transport.action.value='local-trip';transport.action.listeners.change();
 for(const {field,input} of transport.inputs){if(field.key==='destination')input.value='center';if(field.key==='mode')input.value='walk';}
 await transport.form.listeners.submit({preventDefault(){}});
 assert.equal(document.getElementById('error').textContent,'');assert.equal(e.load(id).propertyWorld.location,'center');
 assert.ok(e.load(id).energy<100);

});
