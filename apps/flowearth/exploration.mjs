// Persistent character customization and optional street checkpoint.
// No authority over district travel: propertyWorld remains canonical.
const wallet=id=>'wallet:'+id,shop='wardrobe-retailer';
export const SKINS=Object.freeze([{id:'porcelain',name:'Porcelain',color:'#f1c6a4'},{id:'sand',name:'Sand',color:'#d8a67b'},{id:'olive',name:'Olive',color:'#b9875d'},{id:'bronze',name:'Bronze',color:'#996342'},{id:'umber',name:'Umber',color:'#70452f'},{id:'deep',name:'Deep',color:'#4c3024'}]);
export const HAIRS=Object.freeze([{id:'short',name:'Short'},{id:'wave',name:'Wavy'},{id:'long',name:'Long'},{id:'buzz',name:'Buzz cut'},{id:'bald',name:'Shaved'}]);
export const HAIR_COLORS=Object.freeze([{id:'brown',name:'Brown',color:'#493021'},{id:'black',name:'Black',color:'#201d24'},{id:'blond',name:'Blond',color:'#d4ad65'},{id:'red',name:'Auburn',color:'#914630'},{id:'silver',name:'Silver',color:'#b9bdc4'}]);
export const OUTFITS=Object.freeze([{id:'everyday',name:'Everyday tee',price:0,top:'#1f746e',bottom:'#34485c'},{id:'denim',name:'Denim casual',price:3500,top:'#547fa3',bottom:'#26384b'},{id:'athletic',name:'Athletic set',price:2800,top:'#b74347',bottom:'#262d38'},{id:'formal',name:'Business attire',price:7200,top:'#29384a',bottom:'#253141'},{id:'workwear',name:'Workwear',price:4500,top:'#c27839',bottom:'#4a4540'},{id:'weekend',name:'Weekend sweater',price:2400,top:'#9875ab',bottom:'#4b5b62'}]);
export const DISTRICTS=Object.freeze(['home','center','market','work','park']);
export const GRID_SIZE=8;
export const BUILDINGS=Object.freeze([[0,0],[5,0],[0,5],[5,5]]);
// Four 2x2 footprints. Roads and lawns remain traversable. A single shared
// predicate is tested against the visual map and used for saved checkpoints.
export function walkable(x,y){
 return Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<GRID_SIZE&&y<GRID_SIZE&&!BUILDINGS.some(([bx,by])=>x>=bx&&x<bx+2&&y>=by&&y<by+2);
}
export const DEFAULT_AVATAR=Object.freeze({skin:'sand',hair:'short',hairColor:'brown',outfit:'everyday'});
const actions=new Set(['avatar-style','avatar-buy','avatar-equip','street-save']);
const valid=(list,id)=>list.some(o=>o.id===id);
const initial=()=>({avatar:{...DEFAULT_AVATAR},wardrobe:['everyday'],checkpoint:null});
const state=c=>c.exploration??initial();
const district=c=>DISTRICTS.includes(c.propertyWorld?.location)?c.propertyWorld.location:'home';
function checkpoint(c){const p=state(c).checkpoint;return p?.city===c.cityId&&p.district===district(c)&&walkable(p.x,p.y)?p:{city:c.cityId,district:district(c),x:3,y:3};}
export function initExploration(e){e.account(shop);}
export const nextExplorationDue=()=>null;
export const settleExploration=(e,id,c)=>c;
export const explorationMoveBlock=()=>null;
export const explorationUI=[];
export const explorationMarket=()=>({skins:SKINS,hairs:HAIRS,hairColors:HAIR_COLORS,outfits:OUTFITS});
export function explorationPublic(e,id,c){const s=state(c);return {avatar:{...s.avatar},wardrobe:[...s.wardrobe],checkpoint:checkpoint(c)};}
export const isExplorationAction=a=>actions.has(a?.action);
export function parseExplorationAction(a){
 if(!isExplorationAction(a))return null;
 if(a.action==='avatar-style'){
  if(!valid(SKINS,a.skin)||!valid(HAIRS,a.hair)||!valid(HAIR_COLORS,a.hairColor))throw TypeError('Choose valid character appearance options.');
  return {action:a.action,skin:a.skin,hair:a.hair,hairColor:a.hairColor};
 }
 if(a.action==='avatar-buy'||a.action==='avatar-equip'){
  if(!valid(OUTFITS,a.outfit))throw TypeError('Choose a valid outfit.');
  return {action:a.action,outfit:a.outfit};
 }
 if(!DISTRICTS.includes(a.district)||!walkable(a.x,a.y))throw TypeError('Choose a walkable street position.');
 return {action:a.action,district:a.district,x:a.x,y:a.y};
}
export function explorationAction(e,id,c,a,now){
 const n=structuredClone(c),s=n.exploration??=initial();
 const reject=error=>({status:409,error,citizen:e.public(c,id,now)});
 let note=null;
 if(a.action==='avatar-style')Object.assign(s.avatar,{skin:a.skin,hair:a.hair,hairColor:a.hairColor});
 else if(a.action==='avatar-buy'){
  const outfit=OUTFITS.find(x=>x.id===a.outfit);
  if(!outfit||s.wardrobe.includes(outfit.id))return reject('This outfit is already in your wardrobe or unavailable.');
  if(n.cash<outfit.price||!e.canTransfer(wallet(id),shop,outfit.price))return reject('Not enough available cash for this outfit.');
  e.transfer(wallet(id),shop,outfit.price,now,'wardrobe purchase '+outfit.name);
  n.cash-=outfit.price;s.wardrobe.push(outfit.id);s.avatar.outfit=outfit.id;note='Purchased and equipped '+outfit.name+'.';
 }else if(a.action==='avatar-equip'){
  if(!s.wardrobe.includes(a.outfit))return reject('Buy this outfit before wearing it.');
  s.avatar.outfit=a.outfit;
 }else if(a.action==='street-save'){
  if(a.district!==district(c)||!walkable(a.x,a.y))return reject('Your actual district has changed or this position is blocked.');
  s.checkpoint={city:c.cityId,district:a.district,x:a.x,y:a.y};
 }else return reject('Unknown character action.');
 if(note)n.activity=[{at:now,kind:a.action,text:note},...n.activity].slice(0,12);
 n.lastActionAt=now;e.save(id,n,now);return {status:200,citizen:e.public(n,id,now)};
}
