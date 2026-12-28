// Email identifies a private preview login, not a verified mailbox. Never
// use an unverified address to disclose information or authorize recovery.
import {scryptSync,randomBytes,timingSafeEqual} from 'node:crypto';
export const LIMIT_MS=15*60*1000;
const KDF={N:16384,r:8,p:5,maxmem:64*1024*1024};
const invalid=()=>({status:401,error:'Email or password is incorrect.'});
const unavailable=()=>({status:409,error:'Unable to create this email account. Sign in or use a different address.'});
const limited=()=>({status:429,error:'Too many sign-in attempts. Try again in 15 minutes.'});
export function normalizeEmail(value){
 if(typeof value!=='string')throw new TypeError('Enter a valid email address.');
 const email=value.trim().toLowerCase();
 if(email.length>254||!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(email)||email.split('@')[0].split('.').some(x=>!x))throw new TypeError('Enter a valid email address.');
 return email;
}
export function parseCredentials(input){
 const email=normalizeEmail(input.email),password=input.password;
 if(typeof password!=='string'||Array.from(password).length<15||Array.from(password).length>128||new TextEncoder().encode(password).length>512||/[\x00-\x1f\x7f]/.test(password))throw new TypeError('Use a password of 15–128 characters.');
 return {email,password};
}
export async function privateKey(kind,value){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('flowearth:'+kind+':'+value))),b=>b.toString(16).padStart(2,'0')).join('');
}
export function hashPassword(password){
 const salt=randomBytes(32).toString('hex');
 return {version:1,salt,hash:scryptSync(password,Buffer.from(salt,'hex'),32,KDF).toString('hex')};
}
export function verifyPassword(password,credential){
 // Run the same derivation for nonexistent addresses; never return hashes.
 const known=credential?.version===1,stored=known?credential:{salt:'0'.repeat(64),hash:'0'.repeat(64)};
 const actual=scryptSync(password,Buffer.from(stored.salt,'hex'),32,KDF),expected=Buffer.from(stored.hash,'hex');
 return timingSafeEqual(actual,expected)&&known;
}
export async function takeAttempt(storage,now,limit){
 const old=await storage.get('attempts'),current=old&&old.until>now?old:{count:0,until:now+LIMIT_MS};
 if(current.count>=limit)return false;
 await storage.put('attempts',{...current,count:current.count+1});return true;
}
// Each normalized address has its own durable actor. Reserve the identity
// before attaching it; preserve uncertain commits and let the password
// owner retry without creating a duplicate citizen or losing their progress.
export async function emailCommand(storage,input,callCitizen,now){
 const {operation,email,password,key,session}=input;
 if(!(await takeAttempt(storage,now,8)))return limited();
 let record=await storage.get('identity');
 const call=(route,path,token)=>callCitizen(route,path,{route,key,email},token);
 if(record){
  const valid=verifyPassword(password,record.credential);
  if(!valid)return operation==='register'?unavailable():invalid();
  if(session&&session.route!==record.route)return {status:409,error:'This browser has another citizen. Protect and sign out of that account before switching.'};
  if(operation==='register'&&record.active)return unavailable();
  // If the citizen committed but the directory was interrupted, login
  // succeeds only with the exact associated key and proven password.
  const result=await call(record.route,'email-login');
  if(result.status===200){if(!record.active)await storage.put('identity',{...record,active:true});await storage.delete('attempts');return {...result,route:record.route};}
  if(record.active||result.status!==409)return result;
  // A guest's existing route is not attachable on a different device
  // unless it has already committed. New accounts can safely retry.
  if(!record.fresh&&session?.route!==record.route)return {status:409,error:'Return to the original browser to finish linking this account.'};
  const retry=await call(record.route,'email-attach',session?.token);
  if(retry.status===200){await storage.put('identity',{...record,active:true});await storage.delete('attempts');return {...retry,route:record.route};}
  return retry;
 }
 if(operation!=='register'){verifyPassword(password,null);return invalid();}
 const route=session?.route??crypto.randomUUID();
 record={route,credential:hashPassword(password),active:false,fresh:!session};
 await storage.put('identity',record);
 const result=await call(route,'email-attach',session?.token);
 if(result.status===200){await storage.put('identity',{...record,active:true});await storage.delete('attempts');return {...result,route};}
 // A definitive validation failure precedes attaching an identity.
 // Transport and 5xx errors are ambiguous and leave the reservation.
 if(result.status===401||result.status===409)await storage.delete('identity');
 return result;
}
