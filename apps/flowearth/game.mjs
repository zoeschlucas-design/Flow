import { runFlow } from '../../sdk/cloudflare/runtime.mjs';
import { JOBS, jobById, initialCareer, employmentDetails, payForHours, SHIFT_HOURS, TRAINING_HOURS, TRAINING_CAP, SCHOOL_SESSIONS } from './jobs.mjs';

export const MAX_BALANCE = 100_000_000_000;
export const CITIES = Object.freeze([
  Object.freeze({ id:'brookfield', name:'Brookfield', state:'Westridge', country:'Northland', description:'A quieter inland town with lower living costs.', wageIndex:90, taxPercent:10, rest:900 }),
  Object.freeze({ id:'millhaven', name:'Millhaven', state:'Westridge', country:'Northland', description:'A regional manufacturing and trade center.', wageIndex:100, taxPercent:15, rest:1500 }),
  Object.freeze({ id:'port-mason', name:'Port Mason', state:'Eastshore', country:'Northland', description:'A busy coastal city with higher pay and expenses.', wageIndex:115, taxPercent:20, rest:2400 }),
]);
export { JOBS };
const cityById = id => CITIES.find(city => city.id === id);
const ACTIONS = new Set(['work','rest','deposit','withdraw','choose-job','train','study','raise','promotion']);
const CAREER_ACTIONS = new Set(['work','train','study','raise','promotion']);
const safeInt = (n, low, high) => Number.isSafeInteger(n) && n >= low && n <= high;
export const ERRORS = Object.freeze({
  energy:'You need more energy before doing that.',
  full:'You are already fully rested.',
  funds:'You do not have enough money for this action.',
  limit:'This account has reached the preview balance limit.',
  unknown:'That action is not supported.',
  reputation:'This citizen has reached the preview experience limit.',
  unemployed:'Choose an entry-level job first.',
  'already employed':'You already work in that occupation.',
  experience:'You need more successful shifts to qualify.',
  training:'Complete the required on-the-job training first.',
  education:'Complete the required school credential first.',
  'raise limit':'You have reached the raise limit for this position. Aim for a promotion.',
  'promotion limit':'You have reached the highest position in this preview career.',
  'learning limit':'You have already completed this learning requirement.',
});

export function createCitizen(name, cityId, now = Date.now()) {
  if (typeof name !== 'string') throw new TypeError('Choose a citizen name.');
  name = name.trim();
  if (!/^\p{L}[\p{L}\p{M}\p{N} .'-]{1,31}$/u.test(name)) throw new TypeError('Use 2–32 letters, numbers, spaces, apostrophes or hyphens.');
  if (!cityById(cityId)) throw new TypeError('Choose an available hometown.');
  return { name, cityId, cash:25000, bank:0, energy:100, reputation:0, jobId:null, careerProfiles:{}, lastActionAt:0, activity:[{ at:now, kind:'arrival', text:'Registered as a new citizen.' }] };
}

// Existing citizens retain every balance, energy point and journal entry.
export function normalizeCitizen(citizen){
  return { ...citizen, jobId:citizen.jobId??null, careerProfiles:citizen.careerProfiles??{} };
}
export function publicCitizen(citizen){
  if(!citizen)return null;
  const normalized=normalizeCitizen(citizen);
  return {...normalized,employment:employmentDetails(normalized,cityById(normalized.cityId))};
}
export function parseAction(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !ACTIONS.has(value.action)) throw new TypeError('Choose an available action.');
  if(value.action==='choose-job'){
    if(!jobById(value.jobId))throw new TypeError('Choose an available occupation.');
    return {action:value.action,jobId:value.jobId,amount:0};
  }
  const transfers = value.action === 'deposit' || value.action === 'withdraw';
  const amount = transfers ? value.amount : 0;
  if (!safeInt(amount, transfers ? 1 : 0, MAX_BALANCE)) throw new TypeError('Enter a positive amount in whole cents.');
  return { action:value.action, amount };
}

function runRule(modules,name,inputs,keys){
  const [status,...values]=runFlow(modules[name],inputs).trimEnd().split('\n');
  if(status!=='ok'){
    if(!Object.hasOwn(ERRORS,status))throw new Error('Unknown engine status.');
    return {status};
  }
  if(values.length!==keys.length)throw new Error('Invalid engine result length.');
  const result={status};
  for(const [i,key] of keys.entries()){
    if(!/^\d+$/.test(values[i]))throw new Error('Malformed engine result.');
    result[key]=Number(values[i]);
    if(!Number.isSafeInteger(result[key]))throw new Error('Invalid engine integer.');
  }
  return result;
}
function assertCareer(profile,job){
  const role=job.roles[profile.level];
  if(!role || !safeInt(profile.raises,0,role.maxRaises) || !safeInt(profile.training,0,TRAINING_CAP) || !safeInt(profile.education,0,SCHOOL_SESSIONS) ||
     !['shiftsAtLevel','shiftsSinceRaise','totalShifts'].every(key=>safeInt(profile[key],0,1_000_000)))throw new Error('Invalid stored career');
}
function record(next,citizen,action,text,now){
  if (!safeInt(next.cash,0,MAX_BALANCE) || !safeInt(next.bank,0,MAX_BALANCE) ||
      !safeInt(next.energy,0,100) || !safeInt(next.reputation,0,1_000_000)) throw new Error('Engine result outside expected range.');
  next.lastActionAt=now;
  next.activity=[{at:now,kind:action,text},...citizen.activity].slice(0,8);
  return {status:'ok',citizen:next};
}
const fmt=cents=>'$'+(cents/100).toFixed(2);

export function transition(modules, original, command, now = Date.now()) {
  const {action,amount,jobId}=parseAction(command);
  const citizen=normalizeCitizen(original);
  const city=cityById(citizen.cityId);
  if (!city || !safeInt(citizen.cash,0,MAX_BALANCE) || !safeInt(citizen.bank,0,MAX_BALANCE) ||
      !safeInt(citizen.energy,0,100) || !safeInt(citizen.reputation,0,1_000_000)) throw new Error('Invalid stored citizen.');
  let next={...citizen,careerProfiles:{...citizen.careerProfiles}}, text;
  if(action==='choose-job'){
    if(citizen.jobId===jobId)return {status:'already employed',citizen};
    const job=jobById(jobId), profile=next.careerProfiles[jobId]??initialCareer();
    assertCareer(profile,job);
    next.jobId=jobId;
    next.careerProfiles[jobId]=profile;
    return record(next,citizen,action,`Started work as ${job.roles[profile.level].title} in ${job.name}.`,now);
  }
  if(CAREER_ACTIONS.has(action)){
    const job=jobById(citizen.jobId);
    if(!job)return {status:'unemployed',citizen};
    const profile={...(citizen.careerProfiles[job.id]??initialCareer())};
    assertCareer(profile,job);const role=job.roles[profile.level];
    let rule;
    if(action==='work'){
      if(citizen.reputation>=1_000_000||profile.totalShifts>=1_000_000)return {status:'reputation',citizen};
      const pay=payForHours(job,profile,city,SHIFT_HOURS);
      rule=runRule(modules,'work',[citizen.cash,citizen.energy,citizen.reputation,pay.gross,pay.tax],['cash','energy','reputation']);
      if(rule.status!=='ok')return {status:rule.status,citizen};
      Object.assign(next,{cash:rule.cash,energy:rule.energy,reputation:rule.reputation});
      profile.shiftsAtLevel++;profile.shiftsSinceRaise++;profile.totalShifts++;
      text=`${role.title}: completed an 8-hour shift, ${fmt(pay.gross)} earned, ${fmt(pay.tax)} taxed.`;
    }else if(action==='train'||action==='study'){
      const training=action==='train', key=training?'training':'education';
      const cost=training?-payForHours(job,profile,city,TRAINING_HOURS).net:job.tuition;
      rule=runRule(modules,'learning',[citizen.cash,citizen.energy,profile[key],cost,training?10:20,training?TRAINING_CAP:SCHOOL_SESSIONS],['cash','energy','credits']);
      if(rule.status!=='ok')return {status:rule.status,citizen};
      next.cash=rule.cash;next.energy=rule.energy;profile[key]=rule.credits;
      text=training?`Completed paid on-the-job training: ${fmt(-cost)} earned.`:
        profile.education===SCHOOL_SESSIONS?`Earned ${job.credential}.`:`Completed a school session toward ${job.credential}.`;
    }else if(action==='raise'){
      rule=runRule(modules,'raise',[profile.raises,profile.shiftsSinceRaise,role.raiseShifts,role.maxRaises],['raises']);
      if(rule.status!=='ok')return {status:rule.status,citizen};
      profile.raises=rule.raises;profile.shiftsSinceRaise=0;
      text=`Earned a raise as ${role.title}.`;
    }else{
      rule=runRule(modules,'promotion',[profile.level,job.roles.length-1,profile.shiftsAtLevel,role.promotionShifts,profile.training,role.promotionTraining,profile.education,role.promotionEducation],['level']);
      if(rule.status!=='ok')return {status:rule.status,citizen};
      profile.level=rule.level;profile.raises=0;profile.shiftsAtLevel=0;profile.shiftsSinceRaise=0;profile.training=0;
      text=`Promoted to ${job.roles[profile.level].title}.`;
    }
    assertCareer(profile,job);
    next.careerProfiles[job.id]=profile;
    return record(next,citizen,action,text,now);
  }
  const rule=action==='rest'?runRule(modules,'rest',[citizen.cash,citizen.energy,city.rest],['cash','energy']):
    runRule(modules,'bank',[citizen.cash,citizen.bank,action==='deposit'?amount:-amount],['cash','bank']);
  if(rule.status!=='ok')return {status:rule.status,citizen};
  next.cash=rule.cash;if(rule.energy!==undefined)next.energy=rule.energy;if(rule.bank!==undefined)next.bank=rule.bank;
  text=action==='rest'?`Rested for ${fmt(city.rest)}.`:
    action==='deposit'?`Deposited ${fmt(amount)} into savings.`:`Withdrew ${fmt(amount)} from savings.`;
  return record(next,citizen,action,text,now);
}
