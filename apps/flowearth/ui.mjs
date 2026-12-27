export function renderPage(nonce) {
return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>FlowEarth — Citizen portal</title>
<style>
:root{color-scheme:light;--ink:#172b26;--muted:#60746d;--line:#dce5df;--paper:#f5f7f3;--white:#fff;--green:#215b45;--deep:#183d30;--gold:#c4964f}
*{box-sizing:border-box}body{margin:0;background:var(--paper);font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:var(--ink);line-height:1.5}button,input,select{font:inherit}button{cursor:pointer}button:disabled{opacity:.5;cursor:not-allowed}header{background:var(--deep);color:white;padding:19px clamp(20px,5vw,64px);display:flex;align-items:center;justify-content:space-between;gap:15px}header strong{font-size:24px;letter-spacing:-1px}header small{color:#c3dfd0;font-size:12px}main{max-width:1100px;margin:auto;padding:clamp(20px,4vw,46px)}h1,h2,h3,p{margin:0}h1{font:600 clamp(30px,5vw,47px)/1.2 Georgia,serif;letter-spacing:-1.1px}h2{font-size:18px;letter-spacing:-.4px}h3{font-size:14px;color:var(--muted);font-weight:650}p{color:var(--muted);font-size:14px}small{font-size:12px;color:var(--muted)}.intro{margin-bottom:24px}.intro p{margin-top:8px;max-width:500px}.panel{border:1px solid var(--line);border-radius:12px;background:var(--white);padding:22px}.register{display:grid;grid-template-columns:1.25fr 1fr;gap:18px}.field{display:grid;gap:6px;margin:16px 0}.field label{font-weight:650;font-size:13px}.field input,.field select{width:100%;border:1px solid #b9c8bd;border-radius:7px;background:white;color:var(--ink);padding:12px;min-height:45px}button{border:1px solid var(--green);border-radius:8px;background:var(--green);color:white;font-weight:650;padding:12px 16px;min-height:44px}button.secondary{color:var(--green);background:white}.cityline{border-top:1px solid var(--line);padding:13px 0}.cityline:first-child{border:0;padding-top:0}.cityline strong{font-size:16px}.cityline p{font-size:13px}.statgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:24px 0}.stat{min-height:103px;padding:16px}.stat strong{display:block;font-size:clamp(20px,3vw,29px);letter-spacing:-.8px;font-variant-numeric:tabular-nums;margin-top:4px}.dashboard{display:grid;grid-template-columns:1.25fr 1fr;gap:16px}.actions{display:grid;gap:14px}.action{display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:14px;border-bottom:1px solid var(--line)}.action:last-child{padding-bottom:0;border:0}.action p{font-size:13px}.bankform{display:grid;grid-template-columns:1fr 1fr;gap:8px}.bankform label,.bankform input{grid-column:1/-1}.bankform input{width:100%;padding:12px;border:1px solid #b9c8bd;border-radius:7px}.career-panel{margin-bottom:16px}.career-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}.career-panel select{padding:12px;width:100%;border:1px solid #b9c8bd;border-radius:7px;background:white;color:var(--ink);margin:10px 0}.career-detail{background:#f5f7f3;border-radius:8px;padding:14px}.career-detail p{margin-top:6px}.career-actions{display:grid;gap:8px;margin-top:10px;grid-template-columns:1fr 1fr}.details{margin-top:8px;font-size:13px;color:var(--muted)}.location{font-size:14px;color:var(--muted);margin-top:6px}.section-title{margin-bottom:14px}.activity{padding:0;list-style:none;margin:0}.activity li{border-top:1px solid var(--line);padding:12px 0;display:grid;gap:3px;font-size:14px}.activity li:first-child{border-top:0}.notice{color:#903b21;background:#fff4e9;border:1px solid #f0d8c8;padding:12px;border-radius:7px;margin:12px 0}.notice:empty{display:none}.status{margin:12px 0;color:#356b4e;min-height:20px;font-size:13px}footer{border-top:1px solid var(--line);padding:20px 5vw;max-width:1100px;margin:auto;color:var(--muted);font-size:12px}progress{width:100%;height:7px;accent-color:var(--green);display:block;margin-top:9px}[hidden]{display:none!important}@media(max-width:700px){.dashboard,.register,.career-grid{grid-template-columns:1fr}.statgrid{grid-template-columns:1fr 1fr}.panel{padding:17px}header{padding:16px}main{padding:22px 14px}.action button{flex-shrink:0}}
</style></head><body>
<header><strong>FlowEarth</strong><small>Early access · Zoesch Technologies</small></header>
<main>
<div id="error" class="notice" role="alert"></div><div id="status" class="status" aria-live="polite">Connecting to the world…</div>
<section id="onboarding" hidden>
<div class="intro"><h1>Start a new life.</h1><p>Choose a hometown, create your citizen and begin building a life in a simulated economy.</p></div>
<div class="register"><form id="register" class="panel"><h2>Citizen registration</h2>
<div class="field"><label for="name">Citizen name</label><input id="name" maxlength="32" minlength="2" autocomplete="off" placeholder="Choose a fictional name" required></div>
<div class="field"><label for="city">Hometown</label><select id="city" required></select></div>
<button type="submit">Enter FlowEarth</button><p style="margin-top:12px">Demo progress is saved in this browser using a guest session. All money is fictional.</p></form>
<aside class="panel"><h2 class="section-title">Where will you live?</h2><div id="city-list"></div></aside></div>
</section>
<section id="game" hidden>
<div class="intro"><h1 id="citizen-name"></h1><p id="citizen-place" class="location"></p></div>
<div class="statgrid"><div class="stat panel"><h3>Cash</h3><strong id="cash"></strong></div><div class="stat panel"><h3>Savings</h3><strong id="bank"></strong></div><div class="stat panel"><h3>Energy</h3><strong id="energy"></strong><progress id="energy-bar" max="100"></progress></div><div class="stat panel"><h3>Reputation</h3><strong id="rep"></strong></div></div>
<section class="panel career-panel"><h2 class="section-title">Career &amp; education</h2><div class="career-grid">
<div><h3>Job board</h3><label for="job">Choose an occupation</label><select id="job"></select><p id="job-info"></p><button type="button" data-action="choose-job" style="margin-top:12px">Apply for job</button><p style="margin-top:9px">New occupations begin at entry level. Previously earned career progress is retained.</p></div>
<div id="career-detail" class="career-detail"><h2 id="career-title">Unemployed</h2><p id="career-pay">Choose an entry-level job to start earning.</p><div id="career-progress" hidden>
<p id="career-experience"></p><p id="career-training"></p><p id="career-school"></p><p id="career-raise"></p><p id="career-promotion"></p>
<div class="career-actions"><button type="button" class="secondary" data-action="train">Job training</button><button type="button" class="secondary" data-action="study">Attend school</button><button type="button" class="secondary" data-action="raise">Request raise</button><button type="button" class="secondary" data-action="promotion">Request promotion</button></div>
<p style="margin-top:12px">Progression is accelerated for preview testing.</p></div></div>
</div></section>
<div class="dashboard">
<section class="panel"><h2 class="section-title">Daily life</h2><div class="actions">
<div class="action"><div><b>Work a shift</b><p id="work-info"></p></div><button type="button" data-action="work">Work</button></div>
<div class="action"><div><b>Rest at home</b><p id="rest-info"></p></div><button type="button" class="secondary" data-action="rest">Rest</button></div>
<div><h2 class="section-title">Bank</h2><div class="bankform"><label for="amount">Amount (simulated dollars)</label><input id="amount" inputmode="decimal" type="number" min="0.01" max="1000000000" step="0.01" value="25"><button type="button" data-action="deposit">Deposit</button><button type="button" class="secondary" data-action="withdraw">Withdraw</button></div></div>
</div></section>
<section class="panel"><h2 class="section-title">Life journal</h2><ul class="activity" id="activity"></ul></section>
</div>
</section>
</main>
<footer>Powered by FlowEngine · Simulation preview · All wages, credentials and money are fictional.</footer>
<script nonce="${nonce}">
'use strict';
const byId=id=>document.getElementById(id);
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
let cities=[], jobs=[], citizen=null, busy=false;
function setStatus(message,error=''){byId('status').textContent=message;byId('error').textContent=error;}
function lock(value){busy=value;document.querySelectorAll('button').forEach(button=>button.disabled=value);if(!value&&citizen){for(const action of ['work','train','study','raise','promotion'])document.querySelector('[data-action="'+action+'"]').disabled=!citizen.employment;}}
function jobInfo(){
 const job=jobs.find(item=>item.id===byId('job').value);if(!job||!citizen)return;
 const city=cities.find(item=>item.id===citizen.cityId),profile=citizen.careerProfiles?.[job.id],role=job.roles[profile?.level??0];
 byId('job-info').textContent=role.title+' · '+money(Math.floor((role.hourly+(profile?.raises??0)*role.raiseStep)*city.wageIndex/100))+'/hour · '+job.credential;
}
async function api(path,method='GET',data){
 const response=await fetch(path,{method,headers:method==='POST'?{'Content-Type':'application/json'}:{},body:data===undefined?undefined:JSON.stringify(data),credentials:'same-origin'});
 const payload=await response.json(); if(!response.ok){if(payload.citizen)show(payload.citizen);throw new Error(payload.error||'Request failed.');}return payload;
}
function show(state){
 citizen=state;byId('onboarding').hidden=!!state;byId('game').hidden=!state;if(!state)return;
 const city=cities.find(item=>item.id===state.cityId);
 byId('citizen-name').textContent=state.name;byId('citizen-place').textContent=[city.name,city.state,city.country].join(' · ');
 byId('cash').textContent=money(state.cash);byId('bank').textContent=money(state.bank);byId('energy').textContent=state.energy+'%';byId('energy-bar').value=state.energy;byId('rep').textContent=state.reputation;
 const employed=state.employment;
 byId('career-title').textContent=employed?employed.title:'Unemployed';
 byId('career-pay').textContent=employed?employed.occupation+' · '+money(employed.hourly)+'/hour':'Choose an entry-level job to start earning.';
 byId('career-progress').hidden=!employed;
 if(employed){
  byId('career-experience').textContent=employed.totalShifts+' completed shifts · Level '+(employed.level+1)+' of '+employed.levels;
  byId('career-training').textContent='Job training: '+employed.training+'/'+employed.trainingCap+' · '+money(employed.trainingPay)+' paid per session';
  byId('career-school').textContent=employed.credential+': '+employed.education+'/'+employed.schoolSessions+(employed.education===employed.schoolSessions?' · Credential earned':' · '+money(employed.tuition)+' per session');
  byId('career-raise').textContent='Raises: '+employed.raises+'/'+employed.raiseLimit+' · '+employed.shiftsSinceRaise+'/'+employed.raiseShifts+' shifts since last raise';
  const p=employed.promotion;
  byId('career-promotion').textContent=p?'Next: '+p.title+' · '+employed.shiftsAtLevel+'/'+p.shifts+' shifts, '+employed.training+'/'+p.training+' training, '+employed.education+'/'+p.education+' education':'Highest preview rank reached.';
  byId('job').value=employed.jobId;
 }
 jobInfo();
 byId('work-info').textContent=employed?money(employed.shift.net)+' take-home · 8-hour shift · 25% energy':'Apply for a job to begin working.';
 for(const action of ['work','train','study','raise','promotion'])document.querySelector('[data-action="'+action+'"]').disabled=busy||!employed;
 byId('rest-info').textContent=money(city.rest)+' · restore up to 50% energy';
 const list=byId('activity');list.replaceChildren();
 for(const event of state.activity){
  const li=document.createElement('li'),text=document.createElement('span'),time=document.createElement('small');
  text.textContent=event.text;time.textContent=new Date(event.at).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});li.append(text,time);list.append(li);
 }
}
async function initialize(){
 try {
  ({cities,jobs}=await api('/api/world'));
  for(const job of jobs){const opt=document.createElement('option');opt.value=job.id;opt.textContent=job.name;byId('job').append(opt);}
  for(const city of cities){
   const opt=document.createElement('option');opt.value=city.id;opt.textContent=city.name+', '+city.state;byId('city').append(opt);
   const row=document.createElement('div');row.className='cityline';const name=document.createElement('strong');name.textContent=city.name+', '+city.state;const desc=document.createElement('p');desc.textContent=city.description;const details=document.createElement('small');details.textContent=city.wageIndex+'% base wage · '+city.taxPercent+'% tax · '+money(city.rest)+' rest';row.append(name,desc,details);byId('city-list').append(row);
  }
  show((await api('/api/citizen')).citizen);setStatus('');
 } catch(e){setStatus('','Unable to connect. Refresh to try again.');}
}
byId('register').addEventListener('submit',async event=>{
 event.preventDefault();if(busy)return;lock(true);setStatus('Registering…');
 try{const result=await api('/api/citizen','POST',{name:byId('name').value,cityId:byId('city').value});show(result.citizen);setStatus('Welcome to FlowEarth.');}
 catch(e){setStatus('',e.message);}finally{lock(false);}
});
byId('job').addEventListener('change',jobInfo);
for(const button of document.querySelectorAll('[data-action]'))button.addEventListener('click',async()=>{
 if(busy||!citizen)return;const action=button.dataset.action;let amount=0;
 if(action==='deposit'||action==='withdraw'){
  const text=byId('amount').value;if(!/^\\d+(?:\\.\\d{1,2})?$/.test(text)){setStatus('','Enter a positive amount with up to two decimal places.');return;}
  amount=Math.round(Number(text)*100);if(!Number.isSafeInteger(amount)||amount<=0){setStatus('','Enter a positive amount.');return;}
 }
 lock(true);setStatus('Updating your citizen…');try{show((await api('/api/action','POST',{action,amount,jobId:action==='choose-job'?byId('job').value:undefined})).citizen);setStatus('Progress saved.');}catch(e){setStatus('',e.message);}finally{lock(false);}
});
initialize();
</script></body></html>`;
}
