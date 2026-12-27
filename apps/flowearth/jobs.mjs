import {attendanceRecord,attendanceWindow} from './attendance.mjs';
// Data-driven career definitions; all wages, education and stats are simulated.
export const DAY=24*60*60*1000, REVIEW_INTERVAL=3*DAY;
export const COLLEGE=Object.freeze([
  {id:'engineering',name:'College of Engineering',degree:'Engineering degree',sessions:12,tuition:4500},
  {id:'nursing',name:'College of Nursing',degree:'Nursing degree',sessions:10,tuition:4500},
  {id:'law',name:'College of Law',degree:'Law degree',sessions:16,tuition:6000},
  {id:'medicine',name:'College of Medicine',degree:'Medical degree',sessions:20,tuition:7500},
  {id:'accounting',name:'College of Business',degree:'Accounting degree',sessions:10,tuition:4000},
]);
export const programById=id=>COLLEGE.find(p=>p.id===id);
export const STAT_NAMES=Object.freeze({service:'Customer service',communication:'Communication',sales:'Sales',leadership:'Leadership',organization:'Organization',logistics:'Logistics',technical:'Technical skill',problemSolving:'Problem solving',craft:'Craftsmanship',safety:'Safety',healthcare:'Healthcare',finance:'Finance',analysis:'Analysis',publicService:'Public service',precision:'Precision',research:'Research',legal:'Legal knowledge'});
const track=(id,name,credential,tuition,roles,gains,bonus=0,degree=null)=>Object.freeze({
  id,name,credential,tuition,gains:Object.freeze(gains),bonus,degree,
  payDays:['trades','logistics','manufacturing'].includes(id)?7:14,
  basis:['engineering','law','medicine','accounting'].includes(id)?'salary':'hourly',
  roles:Object.freeze(roles.map(([title,hourly,raiseStep],level)=>Object.freeze({
    title,hourly,raiseStep,manager:level>=2&&['hospitality','retail','logistics','manufacturing'].includes(id),maxRaises:2,raiseDays:3,
    promotionDays:level===0?4:6,promotionTraining:level===0?1:2,promotionEducation:level===0?0:3,
    performanceTarget:[30,60,110,180][level]??240,raisePerformance:60,promotionPerformance:80,
  }))),
});
export const JOBS=Object.freeze([
  track('retail','Retail','Retail management certificate',2200,[['Retail associate',1500,50],['Shift supervisor',1950,75],['Store manager',2750,100],['District manager',3800,150]],{service:3,communication:2,sales:1}),
  track('hospitality','Hospitality','Hospitality operations certificate',2000,[['Crew member',1450,50],['Shift leader',1850,75],['General manager',2650,100],['Operations director',3600,125]],{service:3,organization:2,leadership:1}),
  track('logistics','Logistics','Supply chain certificate',3000,[['Warehouse associate',1700,75],['Team lead',2250,75],['Logistics supervisor',3100,100],['Distribution manager',4150,150]],{logistics:3,organization:2,safety:1},5000),
  track('technology','Technology','IT support certification',3500,[['IT support trainee',2000,75],['Support technician',2800,100],['Systems specialist',4000,125],['IT operations manager',5500,175]],{technical:3,problemSolving:2,communication:1}),
  track('trades','Skilled trades','Vocational trade certificate',4000,[['Apprentice',1800,75],['Qualified technician',2800,100],['Senior technician',3900,125],['Site supervisor',4700,150]],{craft:3,safety:2,technical:1},5000),
  track('healthcare-admin','Healthcare administration','Health administration certificate',3000,[['Medical office assistant',1750,50],['Patient services coordinator',2350,75],['Office supervisor',3250,100],['Practice administrator',4450,150]],{healthcare:3,organization:2,communication:1}),
  track('finance','Finance','Banking and finance certificate',3500,[['Bank teller',1650,50],['Personal banker',2350,75],['Branch supervisor',3300,100],['Branch manager',4550,150]],{finance:3,service:2,analysis:1}),
  track('public-service','Public service','Public administration certificate',2500,[['Municipal clerk',1750,50],['Administrative officer',2500,75],['Department supervisor',3550,100],['Department director',4900,150]],{publicService:3,organization:2,communication:1}),
  track('manufacturing','Manufacturing','Industrial operations certificate',3500,[['Production associate',1850,75],['Machine operator',2450,100],['Production lead',3350,125],['Plant supervisor',4500,150]],{precision:3,technical:2,safety:1},7500),
  track('engineering','Engineering','Professional development program',5000,[['Junior engineer',3200,100],['Project engineer',4500,150],['Senior engineer',6000,200],['Engineering director',8000,250]],{technical:3,analysis:2,problemSolving:1},10000,'engineering'),
  track('nursing','Nursing','Clinical development program',4500,[['Staff nurse',3200,100],['Charge nurse',4000,150],['Nurse supervisor',5200,200],['Nursing director',7000,250]],{healthcare:3,communication:2,safety:1},20000,'nursing'),
  track('law','Law','Legal practice development',6000,[['Junior attorney',4000,125],['Associate attorney',5500,175],['Senior attorney',7500,250],['Partner',10500,350]],{legal:3,research:2,communication:1},0,'law'),
  track('medicine','Medicine','Clinical specialization program',7500,[['Resident physician',4000,125],['Staff physician',7000,200],['Senior physician',10000,300],['Medical director',13500,400]],{healthcare:3,research:2,analysis:1},25000,'medicine'),
  track('accounting','Accounting','Professional accounting program',4000,[['Junior accountant',2600,100],['Staff accountant',3500,125],['Senior accountant',4800,175],['Finance director',6500,225]],{finance:3,analysis:2,precision:1},0,'accounting'),
]);
export const jobById=id=>JOBS.find(job=>job.id===id);
export const SCHOOL_SESSIONS=3, TRAINING_CAP=3, SHIFT_HOURS=8;
export function initialCareer(){return {level:0,raises:0,daysAtLevel:0,daysSinceRaise:0,totalDays:0,training:0,education:0,lastTrainingAt:null,lastStudyAt:null,bonusClaimed:false,managerPenalty:0};}
export const hourlyRate=(job,career,city)=>Math.floor((job.roles[career.level].hourly+career.raises*job.roles[career.level].raiseStep)*city.wageIndex/100);
export function payForHours(job,career,city,hours){
  const gross=hourlyRate(job,career,city)*hours;
  const tax=Math.floor(gross*city.taxPercent/100);
  return {gross,tax,net:gross-tax};
}
export const scorePerformance=(job,profile,stats)=>Math.max(0,Math.min(100,Math.floor(Object.keys(job.gains).reduce((sum,key)=>sum+(stats[key]||0),0)*100/job.roles[profile.level].performanceTarget))-(profile.managerPenalty??0)-(attendanceRecord(profile).penalty??0));
export function weeklyHours(performance,basis){
  if(basis==='salary')return 40;
  return performance>=95?56:performance>=85?48:performance>=70?40:performance>=50?32:performance>=25?24:16;
}
export const DEFAULT_AVAILABILITY=Object.freeze([8,8,8,8,8,8,8]);
export function makeSchedule(weekStart,availability,target){
  let remaining=target;
  return Array.from({length:7},(_,i)=>{
    const weekday=new Date(weekStart+i*DAY).getUTCDay();
    const hours=Math.min(remaining,availability[weekday]);
    remaining-=hours;
    return hours;
  });
}
export function draftRoster(weekStart){
  const staff=[['Alex', [8,8,8,8,8,0,0]],['Taylor',[0,8,8,8,8,8,0]],['Jordan',[8,0,8,8,8,0,8]],['Sam',[8,8,0,8,8,8,0]],['Morgan',[8,8,8,0,0,8,8]]];
  return staff.map(([name,availability])=>({name,hours:makeSchedule(weekStart,availability,40)}));
}
export function dayEarnings(job,career,city,payroll,attendance=null){
  const rate=hourlyRate(job,career,city), day=payroll.weekDay;
  let gross,hours;
  const workedMinutes=attendance?.workedMinutes??payroll.schedule[day]*60,paidMinutes=attendance?.paidMinutes??0;
  if(job.basis==='salary'){
    const weekly=rate*40;gross=Math.floor(weekly/7)+(day<weekly%7?1:0);hours=workedMinutes/60;
  }else{
    const regular=Math.max(0,Math.min(workedMinutes,2400-Math.round(payroll.hoursWorked*60))),overtime=workedMinutes-regular;
    gross=Math.floor((rate*regular+rate*overtime*1.5+rate*paidMinutes)/60);hours=workedMinutes/60;
  }
  const tax=Math.floor(gross*city.taxPercent/100);
  return {gross,tax,net:gross-tax,hours};
}
export function employmentDetails(citizen,city,now=Date.now()){
  const job=jobById(citizen.jobId);
  if(!job)return null;
  const career=citizen.careerProfiles?.[job.id]??initialCareer(), role=job.roles[career.level], next=job.roles[career.level+1]??null, payroll=citizen.payroll;
  if(!role||!payroll)throw new Error('Unknown career rank or payroll');
  return {jobId:job.id,occupation:job.name,title:role.title,level:career.level,levels:job.roles.length,
    basis:job.basis,hourly:hourlyRate(job,career,city),weeklySalary:hourlyRate(job,career,city)*40,
    payDays:job.payDays,weeklyHours:payroll.schedule.reduce((a,b)=>a+b,0),hoursWorked:payroll.hoursWorked,weekDay:payroll.weekDay,schedule:payroll.schedule,weekStartAt:payroll.lastAccruedAt-payroll.weekDay*DAY,
    manager:role.manager?{deadline:payroll.lastAccruedAt+(7-payroll.weekDay)*DAY,approved:payroll.managerApprovedForWeek===payroll.weekNumber+1,penalty:career.managerPenalty??0,roster:draftRoster(payroll.lastAccruedAt+(7-payroll.weekDay)*DAY)}:null,
    earnedGross:payroll.gross,earnedTax:payroll.tax,earnedNet:payroll.net,employeeRetirement:payroll.employeeRetirement??0,employerMatch:payroll.employerMatch??0,healthPremium:payroll.healthPremium??0,benefits:payroll.benefits??{retirementRate:0,healthPlan:false},advanced:payroll.advanced,
    advanceAvailable:Math.max(0,Math.floor(payroll.net*40/100)-payroll.advanced),
    nextPayAt:payroll.nextPayAt,nextAccrualAt:payroll.lastAccruedAt+DAY,nextReviewAt:citizen.nextReviewAt,performance:scorePerformance(job,career,citizen.stats),gains:job.gains,attendance:{...attendanceRecord(career),...attendanceWindow(payroll,now)},
    training:career.training,trainingCap:TRAINING_CAP,education:career.education,schoolSessions:SCHOOL_SESSIONS,
    nextTrainingAt:career.lastTrainingAt===null?now:career.lastTrainingAt+DAY,nextSchoolAt:career.lastStudyAt===null?now:career.lastStudyAt+DAY,
    credential:job.credential,tuition:job.tuition,raises:career.raises,raiseLimit:role.maxRaises,
    daysSinceRaise:career.daysSinceRaise,raiseDays:role.raiseDays,raisePerformance:role.raisePerformance,
    totalDays:career.totalDays,daysAtLevel:career.daysAtLevel,
    promotion:next?{title:next.title,days:role.promotionDays,training:role.promotionTraining,education:role.promotionEducation,performance:role.promotionPerformance}:null,
  };
}
