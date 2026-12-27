import {attendanceRecord,attendanceWindow,resolveAttendance} from './attendance.mjs';
import { runFlow } from '../../sdk/cloudflare/runtime.mjs';
import { DAY, REVIEW_INTERVAL, JOBS, COLLEGE, STAT_NAMES, jobById, programById, initialCareer, employmentDetails, scorePerformance, weeklyHours, makeSchedule, DEFAULT_AVAILABILITY, dayEarnings, TRAINING_CAP, SCHOOL_SESSIONS } from './jobs.mjs';
import { BANK_PRODUCTS, bankProduct, totalBank, paymentLabel, validateMethod } from './banks.mjs';
export { DAY, JOBS, COLLEGE, STAT_NAMES, BANK_PRODUCTS };
export const MAX_BALANCE=100_000_000_000;
export const CITIES=Object.freeze([
 Object.freeze({id:'brookfield',name:'Brookfield',state:'Westridge',country:'Northland',region:'Northern Region',description:'A quieter inland town with lower living costs.',wageIndex:90,taxPercent:10,rest:900}),
 Object.freeze({id:'millhaven',name:'Millhaven',state:'Westridge',country:'Northland',region:'Northern Region',description:'A regional manufacturing and trade center.',wageIndex:100,taxPercent:15,rest:1500}),
 Object.freeze({id:'port-mason',name:'Port Mason',state:'Eastshore',country:'Northland',region:'Northern Region',description:'A busy coastal city with higher pay and expenses.',wageIndex:115,taxPercent:20,rest:2400}),
 Object.freeze({id:'cedar-lake',name:'Cedar Lake',state:'Westridge',country:'Northland',region:'Northern Region',description:'A growing lakeside community.',wageIndex:95,taxPercent:12,rest:1100}),
 Object.freeze({id:'fairview',name:'Fairview',state:'Oakland',country:'Southland',region:'Southern Region',description:'A mixed agricultural and commercial town.',wageIndex:85,taxPercent:9,rest:800}),
 Object.freeze({id:'southport',name:'Southport',state:'Bayview',country:'Southland',region:'Southern Region',description:'A major port and center of logistics.',wageIndex:110,taxPercent:18,rest:2100}),
 Object.freeze({id:'oakridge',name:'Oakridge',state:'Oakland',country:'Southland',region:'Southern Region',description:'A manufacturing and education hub.',wageIndex:100,taxPercent:14,rest:1400}),
]);
const cityById=id=>CITIES.find(city=>city.id===id);
const safeInt=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const fmt=cents=>'$'+(cents/100).toFixed(2);
const ACTIONS=new Set(['work','rest','deposit','withdraw','choose-job','resign','train','study','raise','promotion','college-enroll','college-study','open-account','change-pay','advance-pay','cash-check','withdraw-card','set-availability','approve-schedule','attendance-mode','clock-in','clock-out','call-out','use-pto','use-sick','set-benefits']);
export const ERRORS=Object.freeze({
 energy:'You need more energy before doing that.',full:'You are already fully rested.',funds:'Insufficient available funds.',limit:'A preview balance limit was reached.',
 unknown:'That action is not supported.',reputation:'Experience limit reached.',unemployed:'Choose an entry-level job first.',
 'already employed':'You already work in that occupation.',experience:'You need more completed employment days.',
 training:'Complete the required job training first.',education:'Complete the required job credential first.',degree:'Complete the required college degree before applying.',
 performance:'Your job-specific performance score is below the required threshold.',
 'raise limit':'You have reached the raise limit for this position. Aim for a promotion.',
 'promotion limit':'You have reached the highest position in this preview career.',
 'learning limit':'You have completed this learning requirement.',
 'review time':'Performance reviews are available every 72 hours.',
 'learning time':'You can complete one of these sessions every 24 hours.',
 'daily pay':'Wages accrue automatically on completed workdays. Use the payroll app for early access.',
 'no account':'Open or select a bank account first.', 'account exists':'You already have that account.',
 'pay method':'Select an eligible direct-deposit account, payroll card, or paper check.',
 'advance limit':'You may advance only up to 40% of current earned take-home pay, less prior advances.',
 'no checks':'You have no outstanding paper checks.',
 'no program':'Enroll in a college program first.', 'program complete':'You already earned this degree.',
 'pending payroll':'Settle your outstanding payroll before changing jobs.',
 'attendance day':'There is no available shift or an attendance choice was already recorded.', 'manual attendance':'Enable manual timecards for the next day.', 'timecard':'You cannot clock in or out at this time.', 'leave balance':'You do not have enough accrued leave for this scheduled shift.',
 'not manager':'Only a management role can approve staff schedules.', 'already approved':'You already approved the upcoming schedule.',
});
function newPayroll(job,career,stats,availability,now){
 const performance=scorePerformance(job,career,stats);
 const target=Math.max(job.basis==='hourly'?24:40,weeklyHours(performance,job.basis));
 return {startedAt:now,lastAccruedAt:now,nextPayAt:now+job.payDays*DAY,weekDay:0,weekNumber:0,weeklyHours:target,schedule:makeSchedule(now,availability,target),managerApprovedForWeek:null,hoursWorked:0,gross:0,tax:0,net:0,advanced:0};
}
export function normalizeCitizen(original,now=Date.now()){
 if(original.schemaVersion===3)return original;
 const profiles={};
 for(const [id,old] of Object.entries(original.careerProfiles??{})){
   if(!jobById(id))continue;
   profiles[id]={...initialCareer(),level:old.level??0,raises:old.raises??0,daysAtLevel:old.daysAtLevel??old.shiftsAtLevel??0,daysSinceRaise:old.daysSinceRaise??old.shiftsSinceRaise??0,totalDays:old.totalDays??old.totalShifts??0,training:old.training??0,education:old.education??0,bonusClaimed:true};
 }
 const accounts={};
 if(original.bank>0)accounts['legacy-savings']={id:'legacy-savings',name:'Legacy savings',bank:'Foundation Bank',type:'Savings',payroll:true,balance:original.bank};
 const citizen={...original,schemaVersion:3,availability:[...DEFAULT_AVAILABILITY],jobId:original.jobId??null,careerProfiles:profiles,stats:{},accounts,bank:totalBank(accounts),payCard:0,checks:{balance:0,count:0},payMethod:{kind:'check'},payroll:null,pendingPayroll:[],college:{},collegeProgram:null,lastCollegeStudyAt:null,nextReviewAt:null,payrollBlocked:false};
 const job=jobById(citizen.jobId);
 if(job){
   citizen.careerProfiles[job.id]??={...initialCareer(),bonusClaimed:true};
   citizen.payroll=newPayroll(job,citizen.careerProfiles[job.id],citizen.stats,citizen.availability,now);
   citizen.nextReviewAt=now+REVIEW_INTERVAL;
 }else citizen.jobId=null;
 return citizen;
}
export function createCitizen(name,cityId,now=Date.now()){
 if(typeof name!=='string')throw new TypeError('Choose a citizen name.');
 name=name.trim();if(!/^\p{L}[\p{L}\p{M}\p{N} .'-]{1,31}$/u.test(name))throw new TypeError('Use 2–32 letters, numbers, spaces, apostrophes or hyphens.');
 if(!cityById(cityId))throw new TypeError('Choose an available hometown.');
 return normalizeCitizen({name,cityId,cash:25000,bank:0,energy:100,reputation:0,jobId:null,careerProfiles:{},lastActionAt:0,activity:[{at:now,kind:'arrival',text:'Registered as a new citizen.'}]},now);
}
export function publicCitizen(original,now=Date.now()){
 if(!original)return null;
 const c=normalizeCitizen(original,now);
 return {...c,employment:employmentDetails(c,cityById(c.cityId),now),payMethodLabel:paymentLabel(c),serverNow:now};
}
export function parseAction(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||!ACTIONS.has(value.action))throw new TypeError('Choose an available action.');
 const {action}=value;
 if(action==='choose-job'&&!jobById(value.jobId))throw new TypeError('Choose an available occupation.');
 if(action==='choose-job'&&value.employerId!=null&&(typeof value.employerId!=='string'||!/^[a-f0-9-]{36}$/i.test(value.employerId)))throw new TypeError('Choose an available employer.');
 if(action==='college-enroll'&&!programById(value.programId))throw new TypeError('Choose an available college program.');
 if(action==='open-account'&&!bankProduct(value.productId))throw new TypeError('Choose an available bank account.');
 if(action==='set-availability'&&(!Array.isArray(value.availability)||value.availability.length!==7||!value.availability.every(v=>safeInt(v,0,8))))throw new TypeError('Enter seven daily availability values from 0 to 8 hours.');
 if(action==='set-benefits'&&(![0,2,4,6].includes(value.retirementRate)||typeof value.healthPlan!=='boolean'))throw new TypeError('Choose a valid retirement rate and health plan.');
 if(action==='attendance-mode'&&typeof value.manual!=='boolean')throw new TypeError('Choose an attendance mode.');
 const needsAmount=['deposit','withdraw','advance-pay','withdraw-card'].includes(action);
 const amount=needsAmount?value.amount:0;
 if(!safeInt(amount,needsAmount?1:0,MAX_BALANCE))throw new TypeError('Enter a positive amount in whole cents.');
 return {action,amount,jobId:value.jobId,employerId:value.employerId??null,programId:value.programId,productId:value.productId,accountId:value.accountId,payMethod:value.payMethod,manual:value.manual,retirementRate:value.retirementRate,healthPlan:value.healthPlan,availability:value.availability};
}
function runRule(modules,name,inputs,keys){
 const [status,...values]=runFlow(modules[name],inputs).trimEnd().split('\n');
 if(status!=='ok'){if(!Object.hasOwn(ERRORS,status))throw new Error('Unknown engine status: '+status);return {status};}
 if(values.length!==keys.length)throw new Error('Invalid engine result length.');
 const result={status};
 for(const [i,key] of keys.entries()){if(!/^\d+$/.test(values[i]))throw new Error('Malformed engine result.');result[key]=Number(values[i]);if(!Number.isSafeInteger(result[key]))throw new Error('Invalid engine integer.');}
 return result;
}
function journal(c,kind,text,at){c.activity=[{at,kind,text},...c.activity].slice(0,12);}
function finish(c,action,text,now){
 c.bank=totalBank(c.accounts);
 if(!safeInt(c.cash,0,MAX_BALANCE)||!safeInt(c.payCard,0,MAX_BALANCE)||!safeInt(c.checks.balance,0,MAX_BALANCE)||!safeInt(c.energy,0,100)||!safeInt(c.reputation,0,1_000_000))throw new Error('Invalid state');
 c.lastActionAt=now;journal(c,action,text,now);return {status:'ok',citizen:c};
}
function clone(c){return structuredClone(c);}
function credit(modules,c,method,amount){
 if(!safeInt(amount,0,MAX_BALANCE))return false;
 if(amount===0)return true;
 const account=method?.kind==='bank'?c.accounts[method.accountId]:null;
 if(method?.kind==='bank'&&!account)return false;
 const balance=account?account.balance:method?.kind==='card'?c.payCard:c.checks.balance;
 const r=runRule(modules,'pay',[balance,amount,1],['balance']);
 if(r.status!=='ok')return false;
 if(account)account.balance=r.balance;
 else if(method?.kind==='card')c.payCard=r.balance;
 else {c.checks.balance=r.balance;c.checks.count++;}
 c.bank=totalBank(c.accounts);
 return true;
}
function assertProfile(profile,job){
 const role=job.roles[profile.level];
 if(!role||!safeInt(profile.raises,0,role.maxRaises)||!safeInt(profile.training,0,TRAINING_CAP)||!safeInt(profile.education,0,SCHOOL_SESSIONS)||!['daysAtLevel','daysSinceRaise','totalDays'].every(k=>safeInt(profile[k],0,1_000_000)))throw new Error('Invalid career profile');
}
function accruedPayment(modules,c,payroll,method,at,description){
 const due=payroll.net-payroll.advanced;
 if(!credit(modules,c,method,due))return false;
 const stub={at,description,method:paymentLabel(c,method),gross:payroll.gross??null,tax:payroll.tax??null,employeeRetirement:payroll.employeeRetirement??0,employerMatch:payroll.employerMatch??0,healthPremium:payroll.healthPremium??0,net:payroll.net,advanced:payroll.advanced,paid:due};
 c.paystubs=[stub,...(c.paystubs??[])].slice(0,24);
 journal(c,'payday',description+': '+fmt(due)+' to '+paymentLabel(c,method)+' ('+fmt(payroll.advanced)+' already advanced).',at);
 return true;
}
// Idempotent daily settlement: apply only completed 24-hour periods from the
// persisted cursor. All resulting balances, schedules, stats and the cursor
// are committed together by the host's Durable Object transaction.
export function settleEmployment(modules,original,now=Date.now(),accounting=null){
 let c=normalizeCitizen(original,now);
 const duePending=c.pendingPayroll.some(p=>p.dueAt<=now);
 const dueActive=c.payroll&&c.payroll.lastAccruedAt+DAY<=now;
 if(!duePending&&!dueActive)return c;
 c=clone(c);
 // Final paychecks retain the former employer's regular payday and destination.
 const pending=[];
 for(const p of c.pendingPayroll){
   if(p.dueAt>now||!accruedPayment(modules,c,p,p.method,p.dueAt,'Final paycheck'))pending.push(p);
   else accounting?.payday(p.net-p.advanced,p.dueAt,'final paycheck');
 }
 c.pendingPayroll=pending;c.payrollBlocked=pending.some(p=>p.dueAt<=now);
 if(!c.payroll)return c;
 const job=jobById(c.jobId),p=c.payroll,profile=c.careerProfiles[job.id],city=cityById(c.cityId);
 assertProfile(profile,job);
 // Bound catch-up per invocation; an overdue cursor schedules another alarm.
 for(let n=0;n<28 && p.lastAccruedAt+DAY<=now;n++){
   const at=p.lastAccruedAt+DAY,attendance=resolveAttendance(p,profile),earned=dayEarnings(job,profile,{...city,taxPercent:accounting?.taxPercent?.(at)??city.taxPercent},p,attendance);
   const benefit=p.benefits??{retirementRate:0,healthPlan:false};
   if(benefit.retirementRate||benefit.healthPlan){
     const result=runRule(modules,'benefits',[earned.gross,earned.tax,benefit.retirementRate,Math.min(3,benefit.retirementRate),benefit.healthPlan&&earned.gross>0?200:0],['net','employeeRetirement','employerMatch','healthPremium']);
     Object.assign(earned,result);
     if(earned.net+earned.employeeRetirement+earned.healthPremium+earned.tax!==earned.gross)throw new Error('Payroll benefit reconciliation failed');
   }
   const employeeRetirement=earned.employeeRetirement??0,employerMatch=earned.employerMatch??0,healthPremium=earned.healthPremium??0;
   const next={...p,gross:p.gross+earned.gross,tax:p.tax+earned.tax,net:p.net+earned.net,employeeRetirement:(p.employeeRetirement??0)+employeeRetirement,employerMatch:(p.employerMatch??0)+employerMatch,healthPremium:(p.healthPremium??0)+healthPremium,hoursWorked:p.hoursWorked+earned.hours,lastAccruedAt:at,weekDay:p.weekDay+1};
   if((c.retirement??0)+employeeRetirement+employerMatch>MAX_BALANCE){c.payrollBlocked=true;break;}
   if(next.net>MAX_BALANCE||accounting&&!accounting.canAccrue(job.id,earned)){c.payrollBlocked=true;break;}
   let payment=0;
   if(at>=next.nextPayAt){
     if(!accruedPayment(modules,c,next,c.payMethod,next.nextPayAt,'Regular paycheck')){c.payrollBlocked=true;break;}
     payment=next.net-next.advanced;next.gross=0;next.tax=0;next.net=0;next.advanced=0;next.employeeRetirement=0;next.employerMatch=0;next.healthPremium=0;next.nextPayAt+=job.payDays*DAY;
   }
   accounting?.accrue(job.id,earned,at);
   if(employeeRetirement+employerMatch)c.retirement=(c.retirement??0)+employeeRetirement+employerMatch;
   if(healthPremium===200)c.healthCoverageUntil=at+7*DAY;
   if(payment)accounting?.payday(payment,at,'regular paycheck');
   profile.attendance=attendance.record;next.dayStatus=null;next.manualAttendance=p.nextManualAttendance??p.manualAttendance??false;next.nextManualAttendance=next.manualAttendance;
   if(attendance.warning)journal(c,'attendance','Attendance warning: repeated missed or incomplete shifts.',at);
   if(!['worked','day off','manual timecard'].includes(attendance.kind))journal(c,'attendance','Shift recorded: '+attendance.kind+'.',at);
   for(const [key,gain] of Object.entries(job.gains)){
     if(['unpaid callout','missed shift'].includes(attendance.kind))continue;
     c.stats[key]=runRule(modules,'stat',[c.stats[key]??0,gain,1],['points']).points;
   }
   profile.daysAtLevel=Math.min(1_000_000,profile.daysAtLevel+1);profile.daysSinceRaise=Math.min(1_000_000,profile.daysSinceRaise+1);profile.totalDays=Math.min(1_000_000,profile.totalDays+1);
   c.reputation=Math.min(1_000_000,c.reputation+1);
   if(next.weekDay===7){
     if(job.roles[profile.level].manager){
       if(next.managerApprovedForWeek!==next.weekNumber+1){
         profile.managerPenalty=Math.min(45,(profile.managerPenalty??0)+15);
         journal(c,'management','Missed the staff scheduling deadline. Performance penalty increased.',at);
       }else profile.managerPenalty=Math.max(0,(profile.managerPenalty??0)-5);
     }
     next.weekDay=0;next.weekNumber++;next.hoursWorked=0;next.weeklyHours=weeklyHours(scorePerformance(job,profile,c.stats),job.basis);
     next.schedule=makeSchedule(at,c.availability,next.weeklyHours);next.managerApprovedForWeek=null;
   }
   Object.assign(p,next);
 }
 return c;
}
export function nextAlarm(c,now=Date.now()){
 const dates=[...(c.payroll?[c.payroll.lastAccruedAt+DAY]:[]),...c.pendingPayroll.map(p=>p.dueAt)];
 if(!dates.length)return null;
 const earliest=Math.min(...dates);
 return earliest<=now?(c.payrollBlocked?now+DAY:now+1000):earliest;
}
function detachJob(c){
 if(c.payroll&&c.payroll.net>c.payroll.advanced){
   if(c.pendingPayroll.length>=30)return false;
   c.pendingPayroll.push({gross:c.payroll.gross,tax:c.payroll.tax,employeeRetirement:c.payroll.employeeRetirement??0,employerMatch:c.payroll.employerMatch??0,healthPremium:c.payroll.healthPremium??0,net:c.payroll.net,advanced:c.payroll.advanced,dueAt:c.payroll.nextPayAt,method:{...c.payMethod}});
 }
 c.jobId=null;c.employerId=null;c.payroll=null;c.nextReviewAt=null;return true;
}
export function terminateEmployment(c,now,reason){
 if(!c.jobId||c.payrollBlocked||c.payroll.lastAccruedAt+DAY<=now)return null;
 const next=clone(c),jobId=next.jobId,employerId=next.employerId;
 if(!detachJob(next))return null;
 next.lastTermination={at:now,reason,jobId,employerId};
 journal(next,'termination','Employment ended by the employer ('+reason+'). Any earned final wages remain reserved.',now);
 return next;
}
export function transition(modules,original,command,now=Date.now(),alreadySettled=false){
 const citizen=alreadySettled?original:settleEmployment(modules,original,now),a=parseAction(command),{action,amount}=a;
 let c=clone(citizen),text,rule;
 const city=cityById(c.cityId);
 if(!city)throw new Error('Unknown city');
 const reject=status=>({status,citizen});
 if(action==='work')return reject('daily pay');
 if(['choose-job','resign','raise','promotion'].includes(action)&&c.payroll&&c.payroll.lastAccruedAt+DAY<=now)return reject('pending payroll');
 if(action==='set-availability'){
   c.availability=[...a.availability];text='Updated availability for the next workweek.';
 }else if(action==='set-benefits'){
   if(!c.jobId)return reject('unemployed');
   if(c.payroll.lastAccruedAt+DAY<=now)return reject('pending payroll');
   c.payroll.benefits={retirementRate:a.retirementRate,healthPlan:a.healthPlan};text='Updated retirement and health benefit enrollment for future completed workdays.';
 }else if(['attendance-mode','clock-in','clock-out','call-out','use-pto','use-sick'].includes(action)){
   if(!c.jobId)return reject('unemployed');
   const p=c.payroll,profile=c.careerProfiles[c.jobId],window=attendanceWindow(p,now);
   if(p.lastAccruedAt+DAY<=now)return reject('pending payroll');
   if(action==='attendance-mode'){
    p.nextManualAttendance=a.manual;text=a.manual?'Manual timecards begin next workday.':'Automatic attendance resumes next workday.';
   }else if(action==='clock-in'){
    if(!p.manualAttendance)return reject('manual attendance');
    if(!window.canClockIn)return reject('timecard');
    p.dayStatus={kind:'clock',inAt:now,outAt:null};text='Clocked in.';
   }else if(action==='clock-out'){
    if(p.dayStatus?.kind!=='clock'||p.dayStatus.outAt!==null||now-p.dayStatus.inAt<60000)return reject('timecard');
    p.dayStatus.outAt=Math.min(now,window.endsAt);text='Clocked out. Wages accrue at the end of the employment day.';
   }else{
    if(!window.scheduledMinutes||p.dayStatus||now>=window.endsAt)return reject('attendance day');
    const record=attendanceRecord(profile),kind=action==='use-pto'?'pto':action==='use-sick'?'sick':'callout';
    if(kind==='pto'&&record.ptoMinutes<window.scheduledMinutes||kind==='sick'&&record.sickMinutes<window.scheduledMinutes)return reject('leave balance');
    p.dayStatus={kind};text=kind==='callout'?'Reported an unpaid absence.':kind==='pto'?'Scheduled paid time off.':'Scheduled sick leave.';
   }
 }else if(action==='approve-schedule'){
   const job=jobById(c.jobId),profile=job&&c.careerProfiles[job.id],p=c.payroll;
   if(!job||!job.roles[profile.level].manager)return reject('not manager');
   if(p.managerApprovedForWeek===p.weekNumber+1)return reject('already approved');
   p.managerApprovedForWeek=p.weekNumber+1;text='Approved the generated staff schedule for next week.';
 }else if(action==='open-account'){
   if(Object.hasOwn(c.accounts,a.productId))return reject('account exists');
   const product=bankProduct(a.productId);
   rule=runRule(modules,'bank',[c.cash,0,product.minimum],['cash','bank']);if(rule.status!=='ok')return reject(rule.status);
   c.cash=rule.cash;c.accounts[product.id]={id:product.id,name:product.name,bank:product.bank,type:product.type,payroll:product.payroll,balance:rule.bank,openedAt:now,lastInterestAt:now};
   text='Opened '+product.bank+' '+product.name+'.';
 }else if(action==='deposit'||action==='withdraw'){
   const account=c.accounts[a.accountId];
   if(!account||!Object.hasOwn(c.accounts,a.accountId))return reject('no account');
   rule=runRule(modules,'bank',[c.cash,account.balance,action==='deposit'?amount:-amount],['cash','bank']);if(rule.status!=='ok')return reject(rule.status);
   c.cash=rule.cash;account.balance=rule.bank;text=(action==='deposit'?'Deposited ':'Withdrew ')+fmt(amount)+' · '+account.name+'.';
 }else if(action==='cash-check'||action==='withdraw-card'){
   const balance=action==='cash-check'?c.checks.balance:c.payCard,transfer=action==='cash-check'?balance:amount;
   if(!transfer)return reject('no checks');
   rule=runRule(modules,'bank',[c.cash,balance,-transfer],['cash','bank']);if(rule.status!=='ok')return reject(rule.status);
   c.cash=rule.cash;if(action==='cash-check')c.checks={balance:rule.bank,count:0};else c.payCard=rule.bank;
   text='Received '+fmt(transfer)+' as cash.';
 }else if(action==='choose-job'){
   if(c.jobId===a.jobId&&(c.employerId??null)===(a.employerId??null))return reject('already employed');
   const job=jobById(a.jobId),method=validateMethod(c,a.payMethod);
   if(!method)return reject('pay method');
   if(job.degree&&!c.college[job.degree]?.graduatedAt)return reject('degree');
   if(c.payrollBlocked||!detachJob(c))return reject('pending payroll');
   const profile=c.careerProfiles[job.id]??initialCareer();assertProfile(profile,job);
   if(profile.attendance)profile.attendance={...profile.attendance,ptoMinutes:0,sickMinutes:0,penalty:0};
   c.careerProfiles[job.id]=profile;c.jobId=job.id;c.employerId=a.employerId??null;c.payMethod=method;
   if(c.life?.unemployment?.active)c.life.unemployment.active=false;
   if(c.lastTermination)c.lastTermination.reemployed=true;c.payroll=newPayroll(job,profile,c.stats,c.availability,now);c.nextReviewAt=now+REVIEW_INTERVAL;
   let bonus=0;
   if(!profile.bonusClaimed){bonus=job.bonus;if(!credit(modules,c,method,bonus))return reject('limit');profile.bonusClaimed=true;}
   text='Hired as '+job.roles[profile.level].title+'. '+(job.payDays===7?'Weekly':'Biweekly')+' pay.'+(bonus?' '+fmt(bonus)+' sign-on bonus.':'');
 }else if(action==='resign'){
   if(!c.jobId)return reject('unemployed');
   if(c.payrollBlocked||!detachJob(c))return reject('pending payroll');
   text='Resigned. Any earned wages still due will arrive on the former regular payday.';
 }else if(action==='change-pay'){
   if(!c.jobId)return reject('unemployed');
   const method=validateMethod(c,a.payMethod);if(!method)return reject('pay method');
   c.payMethod=method;text='Changed payroll destination to '+paymentLabel(c)+'.';
 }else if(action==='advance-pay'){
   if(!c.jobId)return reject('unemployed');
   const p=c.payroll,available=Math.floor(p.net*40/100)-p.advanced;
   if(amount>available)return reject('advance limit');
   // An electronic advance needs a digital destination. Check recipients
   // receive early access on their own payroll card, not as a paper check.
   const method=c.payMethod.kind==='check'?{kind:'card'}:c.payMethod;
   if(!credit(modules,c,method,amount))return reject('limit');
   p.advanced+=amount;text='Advanced '+fmt(amount)+' from earned wages to '+paymentLabel(c,method)+'. Deducted from next paycheck.';
 }else if(action==='college-enroll'){
   const p=programById(a.programId);
   if(c.college[p.id]?.graduatedAt)return reject('program complete');
   c.college[p.id]??={credits:0,graduatedAt:null};c.collegeProgram=p.id;text='Enrolled in '+p.name+'.';
 }else if(action==='college-study'){
   const p=programById(c.collegeProgram);
   if(!p)return reject('no program');
   if(c.lastCollegeStudyAt!==null&&now-c.lastCollegeStudyAt<DAY)return reject('learning time');
   const record=c.college[p.id];
   if(record.graduatedAt)return reject('program complete');
   rule=runRule(modules,'learning',[c.cash,c.energy,record.credits,p.tuition,20,p.sessions],['cash','energy','credits']);if(rule.status!=='ok')return reject(rule.status);
   c.cash=rule.cash;c.energy=rule.energy;record.credits=rule.credits;c.lastCollegeStudyAt=now;
   if(record.credits===p.sessions)record.graduatedAt=now;
   text=record.graduatedAt?'Earned '+p.degree+'.':'Completed a college study day.';
 }else if(action==='rest'){
   rule=runRule(modules,'rest',[c.cash,c.energy,city.rest],['cash','energy']);if(rule.status!=='ok')return reject(rule.status);
   c.cash=rule.cash;c.energy=rule.energy;text='Rested for '+fmt(city.rest)+'.';
 }else{
   const job=jobById(c.jobId);if(!job)return reject('unemployed');
   const profile=c.careerProfiles[job.id],role=job.roles[profile.level],performance=scorePerformance(job,profile,c.stats);
   assertProfile(profile,job);
   if(action==='train'||action==='study'){
     const training=action==='train',key=training?'training':'education',timeKey=training?'lastTrainingAt':'lastStudyAt';
     if(profile[timeKey]!==null&&now-profile[timeKey]<DAY)return reject('learning time');
     rule=runRule(modules,'learning',[c.cash,c.energy,profile[key],training?0:job.tuition,training?10:20,training?TRAINING_CAP:SCHOOL_SESSIONS],['cash','energy','credits']);if(rule.status!=='ok')return reject(rule.status);
     c.cash=rule.cash;c.energy=rule.energy;profile[key]=rule.credits;profile[timeKey]=now;
     text=training?'Completed on-the-job training (included in regular pay).':profile.education===SCHOOL_SESSIONS?'Earned '+job.credential+'.':'Completed a job qualification study session.';
   }else{
     if(now<c.nextReviewAt)return reject('review time');
     if(action==='raise'){
       rule=runRule(modules,'raise',[profile.raises,profile.daysSinceRaise,role.raiseDays,role.maxRaises,performance,role.raisePerformance],['raises']);if(rule.status!=='ok')return reject(rule.status);
       profile.raises=rule.raises;profile.daysSinceRaise=0;text='Earned a raise as '+role.title+'.';
     }else{
       rule=runRule(modules,'promotion',[profile.level,job.roles.length-1,profile.daysAtLevel,role.promotionDays,profile.training,role.promotionTraining,profile.education,role.promotionEducation,performance,role.promotionPerformance],['level']);if(rule.status!=='ok')return reject(rule.status);
       profile.level=rule.level;profile.raises=0;profile.daysAtLevel=0;profile.daysSinceRaise=0;profile.training=0;text='Promoted to '+job.roles[profile.level].title+'.';
     }
     c.nextReviewAt=now+REVIEW_INTERVAL;
   }
 }
 return finish(c,action,text,now);
}
