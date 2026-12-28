// Browser controller source, inserted into the existing nonce-protected inline script.
export const visualPortal=String.raw`const cityPositions={'brookfield':[15,30],'cedar-lake':[34,41],'millhaven':[53,22],'port-mason':[78,35],'fairview':[27,78],'oakridge':[52,71],'southport':[79,84]};
const districtPositions=[['home','Home','⌂',15,22],['center','City center','▥',48,43],['market','Market','◇',82,20],['work','Commercial district','▣',78,76],['park','Park','✦',19,79]];
function mapButton(container,label,icon,position,selected,current,handler,local=false){
 const b=document.createElement('button'),symbol=document.createElement('span'),name=document.createElement('span');
 b.type='button';b.className=(local?'district-pin':'map-pin')+(current?' current':'');b.setAttribute('aria-pressed',String(selected));b.setAttribute('aria-label',label+(current?' (current location)':''));
 if(b.style){b.style.left=position[0]+'%';b.style.top=position[1]+'%';}
 symbol.className=local?'district-icon':'pin-dot';symbol.textContent=local?icon:'';
 name.className='pin-name';name.textContent=label;b.append(symbol,name);b.addEventListener('click',handler);container.append(b);
}
function syncMapControls(){
 if(!citizen)return;
 const location=citizen.extensions?.propertyWorld?.location??'home',remote=selectedCity&&selectedCity!==citizen.cityId;
 byId('map-residency').disabled=busy||!remote;byId('map-trade').disabled=busy||!remote;
 byId('map-vehicle-field').hidden=byId('map-mode').value!=='vehicle';
 byId('map-go').disabled=busy||selectedDistrict===location||(byId('map-mode').value==='vehicle'&&!byId('map-vehicle').value);
}
function renderMap(){
 if(!citizen)return;
 if(!world.cities.some(x=>x.id===selectedCity))selectedCity=citizen.cityId;
 const pins=byId('map-pins');pins.replaceChildren();
 for(const c of world.cities){
  mapButton(pins,c.name,'',cityPositions[c.id]??[50,50],selectedCity===c.id,citizen.cityId===c.id,()=>{selectedCity=c.id;renderMap();});
 }
 const selected=world.cities.find(c=>c.id===selectedCity);
 byId('map-city-name').textContent=selected.name;
 byId('map-city-state').textContent=selected.state+' · '+selected.country;
 byId('map-city-description').textContent=selected.description;
 byId('map-city-details').textContent=selected.wageIndex+'% wage index · '+selected.taxPercent+'% base payroll tax'+(selectedCity===citizen.cityId?' · Your hometown or residence':'');
 const loc=citizen.extensions?.propertyWorld?.location??'home',district=byId('district-pins');district.replaceChildren();
 for(const [id,label,icon,x,y] of districtPositions)mapButton(district,label,icon,[x,y],selectedDistrict===id,loc===id,()=>{selectedDistrict=id;renderMap();},true);
 byId('local-map-current').textContent='You are at '+(districtPositions.find(x=>x[0]===loc)?.[1]??'Home');
 byId('local-map-info').textContent='Destination: '+(districtPositions.find(x=>x[0]===selectedDistrict)?.[1]??'City center');
 fillSelect('map-vehicle',(citizen.extensions?.propertyWorld?.vehicles??[]).map(v=>[v.id,v.name+' · '+v.fuel+' L fuel']));
 syncMapControls();
}
async function portalAction(payload,refreshMarket=false){
 if(busy||!citizen)return false;
 lock(true);setStatus('Updating…');
 try{show((await api('/api/action','POST',payload)).citizen);if(refreshMarket)await loadMarket();setStatus('Progress saved.');return true;}catch(e){setStatus('',e.message);return false;}finally{lock(false);}
}
function appShortcut(container,label,description,view,panel,done){
 const row=document.createElement('div'),info=document.createElement('div'),title=document.createElement('strong'),text=document.createElement('small'),button=document.createElement('button');
 row.className='starter-step';title.textContent=(done?'✓ ':'')+label;text.textContent=description;text.style&&(text.style.display='block');
 button.type='button';button.className='secondary';button.textContent=done?'View':'Open';button.addEventListener('click',()=>navigate(view,panel));info.append(title,text);row.append(info,button);container.append(row);
}
function renderStarter(){
 const box=byId('starter-steps');box.replaceChildren();
 const s=citizen,m=s.extensions?.mobile;
 appShortcut(box,'Find a job','Start building income with an entry-level position.','work','Employment',!!s.employment);
 appShortcut(box,'Open a bank account','Direct deposit and manage your money.','money','Banking & payments',!!Object.keys(s.accounts??{}).length);
 appShortcut(box,'Find a home','Choose a rental or build toward ownership.','home','Housing & daily needs',!!s.life?.home||!!s.extensions?.propertyWorld?.properties?.length);
 appShortcut(box,'Get a phone','Connect with other citizens.','phone','',!!m?.active);
 appShortcut(box,'Protect your account','Save a recovery code for another device.','home','Account & security',accountProtected);
}
function calendarKey(t){const d=new Date(t);return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();}
function agendaRow(parent,event,notification=false){
 const div=document.createElement('div'),swatch=document.createElement('span'),info=document.createElement('div'),title=document.createElement('strong'),when=document.createElement('small'),desc=document.createElement('small'),controls=document.createElement('div');
 div.className='agenda-item';swatch.className='kind '+event.kind;info.className='agenda-info';title.textContent=event.title;when.textContent=date(event.at);desc.textContent=event.detail??'';info.append(title,when,desc);controls.className='buttonrow';
 if(event.area!=='calendar')commButton(controls,'Open',()=>navigate(event.area,event.panel??''));
 if(notification)commButton(controls,'Dismiss',()=>{void portalAction({action:'planner-dismiss',target:event.key});});
 else if(event.kind==='personal')commButton(controls,'Cancel',()=>{const id=event.key.split(':')[0].slice('appointment-'.length);if(confirm('Cancel this personal appointment?'))void portalAction({action:'planner-cancel',target:id});});
 div.append(swatch,info,controls);parent.append(div);
}
function renderAgenda(){
 if(!citizen)return;const now=citizen.serverNow,events=buildAgenda(citizen,marketData,civic,communications),dismissed=new Set(citizen.extensions?.planner?.dismissed??[]);
 const alerts=events.filter(e=>e.at<=now+3*86400000&&!dismissed.has(e.key));
 const inbox=byId('notification-list');inbox.replaceChildren();
 if(communications?.unread){const b=commCard(inbox,'Unread messages',communications.unread+' new messages in your mobile inbox.');commButton(b,'Open phone',()=>{selectedPhoneApp='messages';navigate('phone');renderPhoneTabs();});}
 const ringing=(communications?.calls??[]).filter(c=>!c.outgoing&&c.status==='ringing').length;
 if(ringing){const b=commCard(inbox,'Incoming call','A citizen is calling your virtual phone.');commButton(b,'Open calls',()=>{selectedPhoneApp='calls';navigate('phone');renderPhoneTabs();});}
 for(const a of alerts.slice(0,5))agendaRow(inbox,a,true);
 if(!alerts.length&&!communications?.unread&&!ringing){const p=document.createElement('p');p.textContent='You are all caught up.';inbox.append(p);}
 const count=alerts.length+(communications?.unread??0)+ringing;byId('nav-count').hidden=!count;byId('nav-count').textContent=String(count);
 const week=byId('calendar-week');week.replaceChildren();const midnight=new Date(now);midnight.setHours(0,0,0,0);
 for(let i=0;i<7;i++){
  const d=new Date(midnight);d.setDate(d.getDate()+i);const key=calendarKey(d.getTime()),n=events.filter(x=>calendarKey(x.at)===key).length,b=document.createElement('button'),top=document.createElement('small'),num=document.createElement('strong'),label=document.createElement('small');
  b.type='button';b.className='calendar-day';b.setAttribute('aria-pressed',String(selectedDate===key));b.setAttribute('aria-label',d.toLocaleDateString(undefined,{dateStyle:'full'})+' · '+n+' events');
  top.textContent=d.toLocaleDateString(undefined,{weekday:'short'});num.textContent=String(d.getDate());label.textContent=n?n+' event'+(n!==1?'s':''):'—';b.append(top,num,label);b.addEventListener('click',()=>{selectedDate=selectedDate===key?null:key;renderAgenda();});week.append(b);
 }
 const list=byId('calendar-events');list.replaceChildren();const relevant=selectedDate?events.filter(x=>calendarKey(x.at)===selectedDate):events.filter(x=>x.at>=now-86400000);
 const heading=document.createElement('h3');heading.textContent=selectedDate?'Selected day · tap again to see all events':'Upcoming events';list.append(heading);
 for(const event of relevant.slice(0,50))agendaRow(list,event);
 if(!relevant.length){const p=document.createElement('p');p.textContent='No scheduled events for this view. Add a personal appointment below.';list.append(p);}
}
function renderPhoneTabs(){
 const m=citizen?.extensions?.mobile;
 for(const tab of document.querySelectorAll('[data-phone-tab]'))tab.setAttribute('aria-pressed',String((tab.dataset.phoneTab??tab.dataset['phone-tab'])===selectedPhoneApp));
 for(const panel of document.querySelectorAll('[data-phone-panel]'))panel.hidden=(panel.dataset.phonePanel??panel.dataset['phone-panel'])!==selectedPhoneApp;
 byId('device-status').textContent=m?.active?m.device.name+' · Connected':m?.device?'No service':'Phone preview';
 byId('device-time').textContent=citizen?new Date(citizen.serverNow).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}):'';
 const unread=communications?.unread??0,ringing=(communications?.calls??[]).filter(c=>!c.outgoing&&c.status==='ringing').length;
 byId('device-unread').hidden=!unread;byId('device-unread').textContent=String(unread);
 byId('device-ringing').hidden=!ringing;byId('device-ringing').textContent=String(ringing);
}
function renderCalls(){
 const list=byId('call-list');list.replaceChildren();
 const calls=communications?.calls??[];
 byId('call-allowance').textContent=(communications?.remainingCalls??0)+' call invitations remaining this prepaid period.';
 for(const c of calls){const number=c.outgoing?c.recipient:c.caller,contact=communications.contacts.find(x=>x.number===number),buttons=commCard(list,(c.outgoing?'Outgoing · ':'Incoming · ')+(contact?.alias??number),c.status,date(c.started)+(c.connected?' · Connected '+date(c.connected):''));
  if(!c.outgoing&&c.status==='ringing'){commButton(buttons,'Accept',()=>{void commAction({action:'call-answer',target:c.id,choice:'accept'});});commButton(buttons,'Decline',()=>{void commAction({action:'call-answer',target:c.id,choice:'decline'});});}
  if(['connected','ringing'].includes(c.status))commButton(buttons,'End call',()=>{void commAction({action:'call-end',target:c.id});});
  if(c.status==='connected')commButton(buttons,'Open conversation',()=>{selectedPhoneApp='messages';renderPhoneTabs();byId('message-number').value=number;});
 }
 if(!calls.length)commCard(list,'No calls yet','Enter a citizen’s virtual number to send a call invitation.');
}
function attachImageControl(buttons,target){
 const display=commButton(buttons,'View photo',async()=>{
  if(busy)return;display.disabled=true;
  try{const data=await api('/api/communications','POST',{action:'media-read',target});if(data.media?.format!=='image/jpeg')throw Error('Image unavailable.');
   const image=document.createElement('img');image.className='attachment';image.alt='Shared in-game photo';image.src='data:image/jpeg;base64,'+data.media.data;buttons.append(image);display.hidden=true;
  }catch(e){setStatus('',e.message);display.disabled=false;}
 });
}
async function encodePhoto(input){
 const file=input.files?.[0];if(!file)return undefined;
 if(file.size>6*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPEG, PNG or WebP under 6 MB.');
 const bitmap=await createImageBitmap(file);try{
  if(bitmap.width*bitmap.height>40000000)throw Error('Image dimensions are too large.');
  const canvas=document.createElement('canvas'),ratio=Math.min(1,640/Math.max(bitmap.width,bitmap.height));canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  for(const quality of [.72,.56,.4,.25,.12]){const value=canvas.toDataURL('image/jpeg',quality).split(',')[1];if(value&&value.length<=80000)return value;}
  throw Error('This image could not be compressed under 60 KB. Try a smaller photo.');
 }finally{bitmap.close();}
}

`;
