// A pure calendar projection. The browser receives this exact function with
// the portal and tests exercise the same implementation. Dates derive from
// authoritative citizen/market state; future user appointments are persisted.
export function buildAgenda(state,market,civic,communications){
 if(!state)return [];
 const now=state.serverNow,day=86400000,out=[];
 const add=(key,title,at,area,kind,detail='',panel='')=>{
  if(!Number.isSafeInteger(at)||at<=0||at>now+365*day||at<now-30*day)return;
  out.push({key:key+':'+at,title,at,area,kind,detail,panel});
 };
 const e=state.employment,l=state.life??{},x=state.extensions??{},p=x.propertyWorld??{},j=x.justiceFamily??{},cj=x.civicJustice??{};
 const fmt=n=>'$'+(n/100).toFixed(2);
 if(e){
  add('payday','Payday',e.nextPayAt,'work','money','Regular '+(e.payDays===7?'weekly':'biweekly')+' payroll','Employer payroll app');
  add('review','Performance review eligibility',e.nextReviewAt,'work','work','Raises and promotions depend on performance and experience.','Career development');
  if(e.manager&&!e.manager.approved)add('schedule','Approve staff schedule',e.manager.deadline,'work','work','Manager approval required.','Career development');
  const a=e.attendance;if(a?.scheduledMinutes&&a.endsAt>now)add('shift','Current shift',Math.max(a.startsAt,now),'work','work',a.scheduledMinutes/60+' scheduled hours · '+a.mode+' attendance','Workplace & attendance');
  for(let i=0;i<(e.schedule??[]).length;i++){const at=e.weekStartAt+i*day;if(e.schedule[i]>0&&at>now)add('shift-'+i,'Scheduled work day',at,'work','work',e.schedule[i]+' scheduled hours; check attendance for exact shift window.','Workplace & attendance');}
 }
 for(const t of state.pendingPayroll??[])add('final-pay-'+t.dueAt,'Final paycheck',t.dueAt,'work','money',fmt(t.net-t.advanced),'Employer payroll app');
 if(l.home)add('rent','Rent payment',l.home.nextRentAt,'home','bill',fmt(l.home.rent),'Housing & daily needs');
 if(l.permit)add('permit','Residency permit ready',l.permit.readyAt,'government','world','Processing deadline','Residency & immigration');
 for(const b of l.bonds??[])add('bond-'+b.id,'Bond maturity',b.maturesAt,'money','money',fmt(b.returnAmount),'Investments');
 if(l.unemployment?.active)add('unemployment','Unemployment benefit',l.unemployment.nextDue,'money','money',fmt(l.unemployment.weekly),'Unemployment support');
 for(const loan of state.finance?.loans??[])add('loan-'+loan.id,'Loan payment',loan.nextPaymentAt,'money','bill',loan.lender+' · '+fmt(loan.installment),'Credit & loans');
 if(x.mobile?.plan?.status==='active')add('mobile','Mobile service renewal',x.mobile.plan.paidThrough,'phone','bill',fmt(x.mobile.plan.price)+' · '+(x.mobile.plan.autoRenew?'Auto-renew':'Expires without renewal'));
 for(const h of p.properties??[]){add('property-'+h.id,'Property bills',h.nextBillAt,'home','bill',h.name,'Real estate & mortgages');if(h.loan)add('mortgage-'+h.id,'Mortgage installment',h.loan.nextDue,'home','bill',fmt(h.loan.installment),'Real estate & mortgages');}
 for(const v of p.vehicles??[]){if(v.loan)add('vehicle-loan-'+v.id,'Auto loan payment',v.loan.nextDue,'home','bill',fmt(v.loan.installment),'Vehicles & local transportation');add('registration-'+v.id,'Vehicle registration expires',v.registrationUntil,'home','bill',v.name,'Vehicles & local transportation');add('auto-insurance-'+v.id,'Vehicle insurance renewal',v.nextInsuranceAt,'home','bill',v.name,'Vehicles & local transportation');}
 for(const child of j.children??[])if(child.open)add('care-'+child.id,'Dependent care',child.nextDue,'family','bill',child.name,'Households, dependents and care');
 if(j.policy?.active)add('insurance','Life policy premium',j.policy.nextDue,'family','bill',fmt(j.policy.premium),'Retirement, life policy and legacy allocation');
 for(const k of j.cases??[]){if(k.status==='hearing')add('civil-'+k.id,'Civil court hearing',k.hearing,'family','law',k.name,'Contracts and formal civil justice');if(k.status==='decision')add('civil-appeal-'+k.id,'Civil appeal deadline',k.appealUntil,'family','law',k.name,'Contracts and formal civil justice');}
 for(const k of cj.cases??[]){if(k.status==='hearing')add('criminal-'+k.id,'Court hearing',k.hearing,'family','law',k.name,'Criminal and municipal court');if(k.status==='decision')add('appeal-'+k.id,'Criminal appeal deadline',k.appealUntil,'family','law',k.name,'Criminal and municipal court');if(k.status==='appeal')add('review-'+k.id,'Appeal review',k.reviewAt,'family','law',k.name,'Criminal and municipal court');}
 for(const k of cj.estates??[])if(k.status==='review')add('estate-'+k.id,'Estate review',k.ready,'family','law',k.name,'Probate & inheritance');
 for(const o of state.trade?.orders??[])if(o.status==='in-transit')add('trade-'+o.id,'Shipment arrival',o.due,'business','world',o.name,'Inter-city marketplace');
 for(const b of x.production?.batches??[])if(b.status==='queued')add('factory-'+b.id,'Production batch completes',b.due,'business','work',b.name+' · '+b.quantity+' units','Manufacturing & wholesale supply chain');
 for(const b of market?.ballots??[])if(!b.result)add('city-vote-'+b.id,'City ballot closes',b.closes,'government','world',b.kind==='tax'?'Tax referendum':'Mayoral election','City government');
 for(const b of civic?.ballots??[])if(!b.result&&b.eligible){if(b.phase==='nominations')add('nomination-'+b.id,'Nominations close',b.voteOpens,'government','world',b.scope,'State & national government');add('vote-'+b.id,'State or national ballot closes',b.closes,'government','world',b.scope,'State & national government');}
 for(const a of x.planner?.appointments??[])add('appointment-'+a.id,a.title,a.at,'calendar','personal','Personal appointment');
 const keys=new Set();return out.sort((a,b)=>a.at-b.at||a.key.localeCompare(b.key)).filter(a=>{if(keys.has(a.key))return false;keys.add(a.key);return true;}).slice(0,150);
}
