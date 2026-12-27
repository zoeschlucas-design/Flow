// Fictional bank products with different opening deposits and payroll features.
// Savings interest and personal loans use finite city-local bank capital in finance.mjs. Full deposit liabilities, fees and bank balance sheets are future rules.
export const BANK_PRODUCTS=Object.freeze([
  {id:'foundation-checking',bank:'Foundation Bank',name:'Everyday checking',type:'Checking',minimum:0,payroll:true},
  {id:'foundation-savings',bank:'Foundation Bank',name:'Goal savings',type:'Savings',minimum:2500,payroll:false},
  {id:'northland-checking',bank:'Northland Credit Union',name:'Member checking',type:'Checking',minimum:500,payroll:true},
  {id:'northland-savings',bank:'Northland Credit Union',name:'Member savings',type:'Savings',minimum:500,payroll:true},
  {id:'meridian-checking',bank:'Meridian Bank',name:'Premium checking',type:'Checking',minimum:10000,payroll:true},
  {id:'meridian-savings',bank:'Meridian Bank',name:'Reserve savings',type:'Savings',minimum:5000,payroll:false},
]);
export const bankProduct=id=>BANK_PRODUCTS.find(p=>p.id===id);
export const totalBank=accounts=>Object.values(accounts).reduce((sum,a)=>sum+a.balance,0);
export const paymentLabel=(citizen,method=citizen.payMethod)=>{
  if(method?.kind==='bank')return citizen.accounts[method.accountId]?.name??'Bank account';
  if(method?.kind==='card')return 'Payroll card';
  return 'Paper check';
};
export function validateMethod(citizen,method){
  if(method==='card'||method==='check')return {kind:method};
  if(typeof method==='string'&&method.startsWith('bank:')){
    const accountId=method.slice(5), account=citizen.accounts[accountId];
    if(account?.payroll)return {kind:'bank',accountId};
  }
  return null;
}
