// This is browser source, not a serialized function; the Worker bundler cannot
// inject server-only transpiler helpers into it.
export const streetPortal=String.raw`
const streetScenes={
 home:{name:'Residential neighborhood',places:[['Housing office','Rental and home ownership','home','Housing & daily needs','#ca8875',56],['Real estate','Property and mortgages','home','Real estate & mortgages','#b99d6b',62],['Garage','Vehicles, fuel and insurance','home','Vehicles & local transportation','#769695',52],['Home services','Daily needs and rest','home','Personal stats & life journal','#b2a88a',48]]},
 center:{name:'Town center',places:[['Civic hall','Elections and city policy','government','City government','#c9b493',92],['Bank','Bank accounts and payment','money','Banking & payments','#a0bcc2',76],['Courthouse','Court and legal proceedings','family','Criminal and municipal court','#b7b1a2',66],['College','Study and qualifications','work','College & education','#ae907f',74]]},
 market:{name:'Market district',places:[['Market','Buy and sell goods','business','Local marketplace','#d5a36e',50],['Clothing shop','Character and wardrobe','street','Character & wardrobe','#b597c1',58],['Phone store','Devices and mobile plans','phone','Phone shop & mobile service','#8bb3b9',64],['Commercial registry','Start and run a business','business','Business ownership','#c2b7a0',70]]},
 work:{name:'Commercial district',places:[['Employment office','Jobs and applications','work','Employment','#a2b3c8',76],['Payroll office','Pay statements and advances','work','Employer payroll app','#b3b8a5',86],['Workplace','Shifts, attendance and leave','work','Workplace & attendance','#d2a875',62],['Factory','Manufacturing and supply','business','Manufacturing & wholesale supply chain','#9caaa3',52]]},
 park:{name:'Park & recreation',places:[['Community pavilion','Daily life and rest','home','Personal stats & life journal','#bfa279',38],['Wellness center','Health and daily needs','home','Housing & daily needs','#a7bcb0',48],['Community center','Households and care','family','Households, dependents and care','#c6a59b',51],['Transit office','Local transportation','home','Vehicles & local transportation','#9bb4c4',45]]}
};
const streetDoors=[[2,1],[4,1],[2,5],[4,5]];
let streetPoint={x:3,y:3},streetKey='',streetSelection=-1,streetPath=[],streetTimer=null,streetPlace='home',streetCatalog=null;
const streetCanvas=()=>byId('street-canvas');
const streetWalkable=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<8&&y<8&&!streetFootprints.some(([bx,by])=>x>=bx&&x<bx+2&&y>=by&&y<by+2);
function streetStop(){if(streetTimer!==null&&typeof clearTimeout==='function')clearTimeout(streetTimer);streetTimer=null;streetPath=[];}
function streetFindPath(start,end){
 if(!streetWalkable(end.x,end.y))return null;
 const queue=[{...start,path:[]}],seen=new Set([start.x+','+start.y]);
 while(queue.length){const n=queue.shift();if(n.x===end.x&&n.y===end.y)return n.path;for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){const x=n.x+dx,y=n.y+dy,k=x+','+y;if(streetWalkable(x,y)&&!seen.has(k)){seen.add(k);queue.push({x,y,path:[...n.path,{x,y}]});}}}
 return null;
}
function streetSync(){
 if(!citizen)return;
 const loc=citizen.extensions?.propertyWorld?.location??'home',place=streetScenes[loc]?loc:'home',key=citizen.cityId+':'+place;
 if(key!==streetKey){streetStop();streetKey=key;streetPlace=place;streetSelection=-1;const p=citizen.extensions?.exploration?.checkpoint;streetPoint=p?.city===citizen.cityId&&p.district===place&&streetWalkable(p.x,p.y)?{x:p.x,y:p.y}:{x:3,y:3};}
 streetCatalog=marketData?.extensions?.exploration??streetCatalog??streetDefaultCatalog;
 const scene=streetScenes[streetPlace],city=world.cities.find(c=>c.id===citizen.cityId);
 byId('street-city').textContent=city?.name??citizen.cityId;
 byId('street-title').textContent=scene.name;
 byId('street-weather').textContent=(marketData?.extensions?.propertyWorld?.weather??'')+' · '+(city?.state??'');
 byId('street-avatar-name').textContent=citizen.name;
 if(activeView==='street'){streetRender();renderWardrobe();}
}
function streetProject(x,y){return [450+(x-y)*44,90+(x+y)*25];}
function streetPoly(ctx,points,fill,stroke){ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);for(let i=1;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]);ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}}
function streetTile(ctx,x,y,fill,edge){const p=streetProject(x,y),q=streetProject(x+1,y),r=streetProject(x+1,y+1),s=streetProject(x,y+1);streetPoly(ctx,[p,q,r,s],fill,edge);}
function streetShade(hex,amount){const n=parseInt(hex.slice(1),16),c=i=>Math.max(0,Math.min(255,((n>>i)&255)+amount));return '#'+[c(16),c(8),c(0)].map(v=>v.toString(16).padStart(2,'0')).join('');}
function streetTree(ctx,x,y,size=1){const [a,b]=streetProject(x,y);ctx.save();ctx.translate(a,b);ctx.scale(size,size);ctx.fillStyle='#405f4670';ctx.beginPath();ctx.ellipse(7,3,18,8,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#8b6949';ctx.fillRect(-3,-20,6,23);for(const [dx,dy,r,color] of [[-7,-29,12,'#507b5e'],[8,-32,12,'#5c9165'],[0,-44,14,'#76a96e'],[-7,-41,7,'#9abe85']]){ctx.beginPath();ctx.arc(dx,dy,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();}ctx.restore();}
function streetBuilding(ctx,b,i){
 const [x,y]=streetFootprints[i],height=b[5],color=b[4],z=height;
 const p=streetProject(x+.08,y+.08),q=streetProject(x+1.92,y+.08),r=streetProject(x+1.92,y+1.92),s=streetProject(x+.08,y+1.92);
 const lift=xy=>[xy[0],xy[1]-z];
 // Foundation and two sunlit wall planes, with a raised roof.
 streetPoly(ctx,[p,q,r,s],'#4f6b5b40');
 streetPoly(ctx,[lift(s),lift(r),r,s],streetShade(color,-8),'#59635d55');
 streetPoly(ctx,[lift(q),lift(r),r,q],streetShade(color,-31),'#59635d55');
 streetPoly(ctx,[lift(p),lift(q),lift(r),lift(s)],streetShade(color,35),'#ffffff90');
 const roof=streetProject(x+1,y+1);const ry=roof[1]-z;
 streetPoly(ctx,[[roof[0]-37,ry],[roof[0],ry-18],[roof[0]+37,ry],[roof[0],ry+20]],streetShade(color,17));
 // Tall glass windows on both walls. Perspective and alternating colors
 // distinguish actual service locations while keeping the art lightweight.
 for(let floor=0;floor<Math.max(1,Math.floor((z-12)/24));floor++){const h=12+floor*23;for(const t of [.17,.45,.73]){const a=[s[0]+(r[0]-s[0])*t,s[1]+(r[1]-s[1])*t-h],v=[(r[0]-s[0])*.16,(r[1]-s[1])*.16];streetPoly(ctx,[a,[a[0]+v[0],a[1]+v[1]],[a[0]+v[0],a[1]+v[1]-12],[a[0],a[1]-12]],'#385865','#d9e4df');const f=[q[0]+(r[0]-q[0])*t,q[1]+(r[1]-q[1])*t-h],w=[(r[0]-q[0])*.16,(r[1]-q[1])*.16];streetPoly(ctx,[f,[f[0]+w[0],f[1]+w[1]],[f[0]+w[0],f[1]+w[1]-12],[f[0],f[1]-12]],'#456977','#bfd2ce');}}
 const dc=streetProject(streetDoors[i][0]+.5,streetDoors[i][1]+.5);ctx.beginPath();ctx.ellipse(dc[0],dc[1],12,6,0,0,Math.PI*2);ctx.fillStyle=streetSelection===i?'#f3c96c':'#e9ebe0';ctx.fill();ctx.strokeStyle='#355b51';ctx.stroke();
 const label=String(b[0]);ctx.font='bold 13px system-ui';const tw=ctx.measureText(label).width+18,ly=ry-21;ctx.fillStyle=streetSelection===i?'#214f42':'#f9fbf1';ctx.beginPath();ctx.roundRect(roof[0]-tw/2,ly-13,tw,24,6);ctx.fill();ctx.textAlign='center';ctx.fillStyle=streetSelection===i?'#fff':'#284239';ctx.fillText(label,roof[0],ly+3);
}
function streetAvatar(ctx,appearance,x,y,scale=1){
 const cat=streetCatalog??streetDefaultCatalog,skin=cat.skins.find(a=>a.id===appearance.skin)?.color??'#d8a67b',hair=cat.hairColors.find(a=>a.id===appearance.hairColor)?.color??'#493021',outfit=cat.outfits.find(a=>a.id===appearance.outfit)??cat.outfits[0];
 ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
 ctx.fillStyle='#24463c66';ctx.beginPath();ctx.ellipse(3,2,15,6,0,0,Math.PI*2);ctx.fill();
 ctx.lineCap='round';ctx.lineWidth=7;ctx.strokeStyle=outfit.bottom;for(const d of [-1,1]){ctx.beginPath();ctx.moveTo(d*4,-16);ctx.lineTo(d*5,-4);ctx.stroke();ctx.strokeStyle='#283c46';ctx.beginPath();ctx.moveTo(d*5,-3);ctx.lineTo(d*5+2,-1);ctx.stroke();ctx.strokeStyle=outfit.bottom;}
 ctx.lineWidth=6;ctx.strokeStyle=skin;for(const d of [-1,1]){ctx.beginPath();ctx.moveTo(d*9,-29);ctx.lineTo(d*12,-18);ctx.stroke();}
 ctx.fillStyle=outfit.top;ctx.beginPath();ctx.roundRect(-10,-32,20,18,5);ctx.fill();ctx.fillStyle=streetShade(outfit.top,22);ctx.fillRect(-2,-31,4,13);
 if(appearance.hair==='long'){ctx.fillStyle=hair;ctx.beginPath();ctx.roundRect(-9,-51,18,23,8);ctx.fill();}
 ctx.fillStyle=skin;ctx.beginPath();ctx.ellipse(0,-42,9,11,0,0,Math.PI*2);ctx.fill();
 if(appearance.hair!=='bald'){ctx.fillStyle=hair;ctx.beginPath();ctx.ellipse(0,-48,appearance.hair==='buzz'?8:10,appearance.hair==='wave'?7:appearance.hair==='buzz'?4:6,0,Math.PI,Math.PI*2);ctx.lineTo(8,-45);ctx.quadraticCurveTo(0,-48,-8,-44);ctx.closePath();ctx.fill();if(appearance.hair==='wave'){ctx.beginPath();ctx.arc(-4,-52,4,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(2,-53,4,0,Math.PI*2);ctx.fill();}}
 ctx.fillStyle='#283238';ctx.fillRect(-4,-42,2,2);ctx.fillRect(3,-42,2,2);ctx.restore();
}
function streetDraw(){
 const canvas=streetCanvas();if(!canvas?.getContext||!citizen||activeView!=='street')return;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 const sky=ctx.createLinearGradient(0,0,0,520);sky.addColorStop(0,'#b6d4cf');sky.addColorStop(1,'#e0ecda');ctx.fillStyle=sky;ctx.fillRect(0,0,900,520);
 // Isometric land platform: thick edges and ground, on a calm landscape.
 const a=streetProject(0,0),b=streetProject(8,0),c=streetProject(8,8),d=streetProject(0,8);
 streetPoly(ctx,[d,c,[c[0],c[1]+17],[d[0],d[1]+17]],'#688871');streetPoly(ctx,[b,c,[c[0],c[1]+17],[b[0],b[1]+17]],'#4e7560');
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){const road=x===3||y===3,walk=x===2||x===4||y===2||y===4;streetTile(ctx,x,y,road?'#798f91':walk?((x+y)%2?'#d6d7c7':'#cccec1'):((x+y)%2?'#a1c090':'#aaca98'),'#80978330');if(road&&((x+y)%2===0)){const p=streetProject(x+.35,y+.5),q=streetProject(x+.65,y+.5);ctx.strokeStyle='#e7d9a6';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...q);ctx.stroke();}}
 if(streetSelection>=0){const [x,y]=streetDoors[streetSelection];streetTile(ctx,x,y,'#d9c581','#9d8642');}
 const places=streetScenes[streetPlace].places,objects=places.map((p,i)=>({depth:streetFootprints[i][0]+streetFootprints[i][1]+3.85,draw:()=>streetBuilding(ctx,p,i)}));
 for(const [x,y] of [[7.4,.5],[.5,7.4],[7.4,7.3]])objects.push({depth:x+y,draw:()=>streetTree(ctx,x,y,.85)});
 const position=streetProject(streetPoint.x+.5,streetPoint.y+.5),av=citizen.extensions?.exploration?.avatar??streetDefaultAvatar;
 objects.push({depth:streetPoint.x+streetPoint.y+1,draw:()=>{ctx.beginPath();ctx.ellipse(...position,18,9,0,0,Math.PI*2);ctx.strokeStyle='#fff7dc';ctx.lineWidth=2;ctx.stroke();streetAvatar(ctx,av,...position,1.13);}});
 objects.sort((a,b)=>a.depth-b.depth).forEach(o=>o.draw());
 const weather=marketData?.extensions?.propertyWorld?.weather;
 if(weather==='Rain'||weather==='Storm'){ctx.strokeStyle='#e3f8f980';ctx.lineWidth=1.5;for(let i=0;i<44;i++){const x=(i*89+41)%900,y=(i*61+17)%520;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-4,y+12);ctx.stroke();}}else if(weather==='Snow'){ctx.fillStyle='#f8ffffbb';for(let i=0;i<60;i++){const x=(i*83+31)%900,y=(i*71+15)%520;ctx.beginPath();ctx.arc(x,y,1.7,0,Math.PI*2);ctx.fill();}}
}
function streetAtDoor(){const p=streetDoors[streetSelection];return !!p&&streetPoint.x===p[0]&&streetPoint.y===p[1];}
function streetRender(){
 if(!citizen)return;
 const places=streetScenes[streetPlace].places,box=byId('street-landmarks');box.replaceChildren();
 byId('street-position').textContent='Position '+(streetPoint.x+1)+','+(streetPoint.y+1);
 const selected=places[streetSelection];byId('street-destination-name').textContent=selected?.[0]??'Choose a destination';
 byId('street-destination-info').textContent=streetAtDoor()?'At the entrance. '+selected[1]:selected?'Walking to the entrance. '+selected[1]:'Walk to a building entrance to open its services.';
 byId('street-enter').disabled=busy||!streetAtDoor()||streetPath.length>0;
 byId('street-save').disabled=busy||streetPath.length>0;
 for(let i=0;i<places.length;i++){const b=document.createElement('button'),strong=document.createElement('strong'),sm=document.createElement('small');b.type='button';b.setAttribute('aria-pressed',String(i===streetSelection));strong.textContent=places[i][0];sm.textContent=places[i][1];b.append(strong,sm);b.addEventListener('click',()=>streetSelect(i));box.append(b);}
 streetDraw();
}
function streetStep(dx,dy){
 if(activeView!=='street'||busy)return;streetStop();const x=streetPoint.x+dx,y=streetPoint.y+dy;if(!streetWalkable(x,y)){byId('street-status').textContent='That way is blocked.';return;}streetPoint={x,y};streetSelection=-1;byId('street-status').textContent='Walking in '+streetScenes[streetPlace].name+'.';streetRender();
}
function streetGo(end){streetStop();const path=streetFindPath(streetPoint,end);if(!path){byId('street-status').textContent='That area is not walkable.';streetRender();return;}streetPath=path;const tick=()=>{if(activeView!=='street'){streetStop();return;}if(streetPath.length){streetPoint=streetPath.shift();streetRender();streetTimer=setTimeout(tick,85);}else{streetTimer=null;byId('street-status').textContent=streetAtDoor()?'You arrived. Select Enter.':'Tap a path or choose a building.';streetRender();}};tick();}
function streetSelect(i){if(busy)return;streetSelection=i;const [x,y]=streetDoors[i];byId('street-status').textContent='Walking to '+streetScenes[streetPlace].places[i][0]+'.';streetGo({x,y});}
function streetClick(ev){
 if(busy||!citizen)return;
 const canvas=streetCanvas(),r=canvas.getBoundingClientRect(),px=(ev.clientX-r.left)*900/r.width,py=(ev.clientY-r.top)*520/r.height;
 // First match a building roof label, then invert the isometric tile transform.
 for(let i=0;i<streetFootprints.length;i++){const [x,y]=streetFootprints[i],p=streetProject(x+1,y+1),h=streetScenes[streetPlace].places[i][5];if(Math.abs(px-p[0])<75&&py>p[1]-h-36&&py<p[1]+12){streetSelect(i);return;}}
 const x=Math.floor(((px-450)/44+(py-90)/25)/2),y=Math.floor(((py-90)/25-(px-450)/44)/2);streetSelection=-1;streetGo({x,y});
}
function renderWardrobe(){
 if(!citizen)return;
 const av=citizen.extensions?.exploration?.avatar??streetDefaultAvatar,owned=citizen.extensions?.exploration?.wardrobe??['everyday'],cat=streetCatalog??streetDefaultCatalog;
 const set=(id,values,current)=>{fillSelect(id,values.map(v=>[v.id,v.name]));byId(id).value=current;};
 set('avatar-skin',cat.skins,av.skin);set('avatar-hair',cat.hairs,av.hair);set('avatar-hair-color',cat.hairColors,av.hairColor);byId('avatar-outfit-name').textContent=cat.outfits.find(o=>o.id===av.outfit)?.name??'Everyday tee';
 const box=byId('avatar-wardrobe');box.replaceChildren();for(const o of cat.outfits){const card=document.createElement('div'),name=document.createElement('strong'),sw=document.createElement('div'),price=document.createElement('small'),btn=document.createElement('button');card.className='wardrobe-card';name.textContent=o.name;sw.className='wardrobe-swatches';for(const col of [o.top,o.bottom]){const span=document.createElement('span');if(span.style)span.style.background=col;sw.append(span);}const have=owned.includes(o.id),equipped=o.id===av.outfit;price.textContent=equipped?'Wearing':have?'Owned':money(o.price);btn.type='button';btn.textContent=equipped?'Equipped':have?'Wear':'Buy & wear';btn.disabled=busy||equipped;btn.addEventListener('click',async()=>{if(!have&&!confirm('Purchase '+o.name+' for '+money(o.price)+'?'))return;await portalAction({action:have?'avatar-equip':'avatar-buy',outfit:o.id});});card.append(sw,name,price,btn);box.append(card);}
 previewAvatar();
}
function previewAvatar(){
 if(!citizen)return;const canvas=byId('avatar-preview');if(!canvas?.getContext)return;const ctx=canvas.getContext('2d');if(!ctx)return;const a=citizen.extensions?.exploration?.avatar??streetDefaultAvatar,av={...a,skin:byId('avatar-skin').value||a.skin,hair:byId('avatar-hair').value||a.hair,hairColor:byId('avatar-hair-color').value||a.hairColor};ctx.fillStyle='#d7e9df';ctx.fillRect(0,0,260,260);ctx.beginPath();ctx.arc(130,108,79,0,Math.PI*2);ctx.fillStyle='#edf4e7';ctx.fill();streetAvatar(ctx,av,130,226,3.75);
}
`;
