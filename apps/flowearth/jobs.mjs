// Open-ended, data-driven occupation definitions. Adding a track or rank
// does not require changes to the FlowEngine transition rules.
const track=(id,name,credential,tuition,roles)=>Object.freeze({
  id,name,credential,tuition,
  roles:Object.freeze(roles.map(([title,hourly,raiseStep],level)=>Object.freeze({
    title,hourly,raiseStep,
    maxRaises:2, raiseShifts:3,
    promotionShifts:level===0?4:6,
    promotionTraining:level===0?1:2,
    promotionEducation:level===0?0:3,
  }))),
});
export const JOBS=Object.freeze([
  track('retail','Retail','Retail management certificate',2200,[['Retail associate',1500,50],['Shift supervisor',1950,75],['Store manager',2750,100],['District manager',3800,150]]),
  track('hospitality','Hospitality','Hospitality operations certificate',2000,[['Crew member',1450,50],['Shift leader',1850,75],['Restaurant manager',2650,100],['Operations director',3600,125]]),
  track('logistics','Logistics','Supply chain certificate',3000,[['Warehouse associate',1700,75],['Team lead',2250,75],['Logistics supervisor',3100,100],['Distribution manager',4150,150]]),
  track('technology','Technology','IT support certification',3500,[['IT support trainee',2000,75],['Support technician',2800,100],['Systems specialist',4000,125],['IT operations manager',5500,175]]),
  track('trades','Skilled trades','Vocational trade certificate',4000,[['Apprentice',1800,75],['Qualified technician',2800,100],['Senior technician',3900,125],['Site supervisor',4700,150]]),
  track('healthcare-admin','Healthcare administration','Health administration certificate',3000,[['Medical office assistant',1750,50],['Patient services coordinator',2350,75],['Office supervisor',3250,100],['Practice administrator',4450,150]]),
  track('finance','Finance','Banking and finance certificate',3500,[['Bank teller',1650,50],['Personal banker',2350,75],['Branch supervisor',3300,100],['Branch manager',4550,150]]),
  track('public-service','Public service','Public administration certificate',2500,[['Municipal clerk',1750,50],['Administrative officer',2500,75],['Department supervisor',3550,100],['Department director',4900,150]]),
  track('manufacturing','Manufacturing','Industrial operations certificate',3500,[['Production associate',1850,75],['Machine operator',2450,100],['Production lead',3350,125],['Plant supervisor',4500,150]]),
]);
export const jobById=id=>JOBS.find(job=>job.id===id);
export const SCHOOL_SESSIONS=3;
export const TRAINING_CAP=3;
export const SHIFT_HOURS=8;
export const TRAINING_HOURS=2;
export function initialCareer(){return {level:0,raises:0,shiftsAtLevel:0,shiftsSinceRaise:0,totalShifts:0,training:0,education:0};}
export const hourlyRate=(job,career,city)=>Math.floor((job.roles[career.level].hourly+career.raises*job.roles[career.level].raiseStep)*city.wageIndex/100);
export function payForHours(job,career,city,hours){
  const gross=hourlyRate(job,career,city)*hours;
  const tax=Math.floor(gross*city.taxPercent/100);
  return {gross,tax,net:gross-tax};
}
export function employmentDetails(citizen,city){
  const job=jobById(citizen.jobId);
  if(!job)return null;
  const career=citizen.careerProfiles?.[job.id]??initialCareer(), role=job.roles[career.level], next=job.roles[career.level+1]??null;
  if(!role)throw new Error('Unknown career rank');
  return {jobId:job.id,occupation:job.name,title:role.title,level:career.level,levels:job.roles.length,
    hourly:hourlyRate(job,career,city),shift:payForHours(job,career,city,SHIFT_HOURS),
    trainingPay:payForHours(job,career,city,TRAINING_HOURS).net,
    training:career.training,trainingCap:TRAINING_CAP,education:career.education,schoolSessions:SCHOOL_SESSIONS,
    credential:job.credential,tuition:job.tuition,raises:career.raises,raiseLimit:role.maxRaises,
    shiftsSinceRaise:career.shiftsSinceRaise,raiseShifts:role.raiseShifts,
    totalShifts:career.totalShifts,shiftsAtLevel:career.shiftsAtLevel,
    promotion:next?{title:next.title,shifts:role.promotionShifts,training:role.promotionTraining,education:role.promotionEducation}:null,
  };
}
