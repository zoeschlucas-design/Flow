// Persistent private appointments and notification acknowledgements. Built-in
// game events are derived from current authoritative state, not copied here.
import {DAY} from './game.mjs';
const actions=new Set(['planner-add','planner-cancel','planner-dismiss','planner-undismiss']);
const key=v=>typeof v==='string'&&/^[A-Za-z0-9:_-]{1,96}$/.test(v);
export function initPlanner(){}
export function nextPlannerDue(){return null;}
export function settlePlanner(e,id,c){return c;}
export function plannerMoveBlock(){return null;}
export function plannerMarket(){return {};}
export const plannerUI=[];
export function isPlannerAction(a){return actions.has(a?.action);}
export function parsePlannerAction(a){
 if(!isPlannerAction(a))return null;
 if(a.action==='planner-add'){
  if(typeof a.title!=='string'||a.title.trim().length<2||a.title.trim().length>80||/[\x00-\x1f]/.test(a.title)||!Number.isSafeInteger(a.at))throw TypeError('Enter a short appointment title and valid date.');
  return {action:a.action,title:a.title.trim(),at:a.at};
 }
 if(!key(a.target))throw TypeError('Choose a valid calendar event or notification.');
 return {action:a.action,target:a.target};
}
export function plannerPublic(e,id,c,now){
 const p=c.planner??{appointments:[],dismissed:[]};
 return {appointments:p.appointments.filter(x=>x.at>=now-30*DAY).sort((a,b)=>a.at-b.at),dismissed:p.dismissed};
}
export function plannerAction(e,id,c,a,now,newId){
 const fail=error=>({status:409,error,citizen:e.public(c,id,now)}),n=structuredClone(c);n.planner??={appointments:[],dismissed:[]};
 const p=n.planner;p.appointments=p.appointments.filter(x=>x.at>=now-30*DAY);
 if(a.action==='planner-add'){
  if(a.at<now||a.at>now+365*DAY||p.appointments.length>=40)return fail('Choose a future date within one year; up to 40 appointments.');
  p.appointments.push({id:newId,title:a.title,at:a.at});
 }else if(a.action==='planner-cancel'){
  if(!p.appointments.some(x=>x.id===a.target))return fail('Appointment unavailable.');
  p.appointments=p.appointments.filter(x=>x.id!==a.target);
 }else if(a.action==='planner-dismiss')p.dismissed=[a.target,...p.dismissed.filter(x=>x!==a.target)].slice(0,80);
 else p.dismissed=p.dismissed.filter(x=>x!==a.target);
 n.lastActionAt=now;e.save(id,n,now);return {status:200,citizen:e.public(n,id,now)};
}
