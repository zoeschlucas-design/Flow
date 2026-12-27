// Attendance and leave policies for the preview. A simulated day begins at
// the payroll cursor, not a client-supplied clock. Automatic attendance
// remains the default; manual timecards begin on the following workday.
const MINUTE=60000, MAX_LEAVE=4800;
export function attendanceRecord(profile){
 return profile.attendance??{workedMinutes:0,ptoMinutes:0,sickMinutes:0,noShows:0,callouts:0,penalty:0,warnings:0};
}
export function attendanceWindow(p,now){
 const scheduledMinutes=p.schedule[p.weekDay]*60;
 const startsAt=p.lastAccruedAt,endsAt=startsAt+scheduledMinutes*MINUTE;
 const day=p.dayStatus??null;
 return {mode:p.manualAttendance?'manual':'automatic',nextMode:(p.nextManualAttendance??p.manualAttendance)?'manual':'automatic',scheduledMinutes,startsAt,endsAt,day,canClockIn:!!p.manualAttendance&&scheduledMinutes>0&&!day&&now>=startsAt&&now<endsAt};
}
export function resolveAttendance(p,profile){
 const window=attendanceWindow(p,p.lastAccruedAt),scheduled=window.scheduledMinutes,record={...attendanceRecord(profile)};
 let worked=scheduled,paidLeave=0,kind=scheduled?'worked':'day off';
 const status=p.dayStatus;
 if(scheduled&&status?.kind==='pto'){worked=0;paidLeave=Math.min(scheduled,record.ptoMinutes);record.ptoMinutes-=paidLeave;kind='paid time off';}
 else if(scheduled&&status?.kind==='sick'){worked=0;paidLeave=Math.min(scheduled,record.sickMinutes);record.sickMinutes-=paidLeave;kind='sick leave';}
 else if(scheduled&&status?.kind==='callout'){worked=0;kind='unpaid callout';record.callouts++;record.penalty=Math.min(45,record.penalty+5);}
 else if(scheduled&&p.manualAttendance){
   if(status?.kind==='clock'){
     const end=Math.min(window.endsAt,status.outAt??window.endsAt);
     worked=Math.max(0,Math.min(scheduled,Math.floor((end-status.inAt)/MINUTE)));kind=worked?'manual timecard':'missed shift';
   }else{worked=0;kind='missed shift';}
   if(!worked){record.noShows++;record.penalty=Math.min(45,record.penalty+10);}
   else if(worked<scheduled){record.penalty=Math.min(45,record.penalty+2);}
 }
 if(worked){
  record.workedMinutes=Math.min(Number.MAX_SAFE_INTEGER,record.workedMinutes+worked);
  record.ptoMinutes=Math.min(MAX_LEAVE,record.ptoMinutes+Math.floor(worked*4/100));
  record.sickMinutes=Math.min(MAX_LEAVE,record.sickMinutes+Math.floor(worked*2/100));
  if(worked===scheduled)record.penalty=Math.max(0,record.penalty-1);
 }
 const warning=Math.floor(record.penalty/15)>Math.floor((attendanceRecord(profile).penalty??0)/15);
 if(warning)record.warnings++;
 return {workedMinutes:worked,paidMinutes:paidLeave,kind,record,warning};
}
