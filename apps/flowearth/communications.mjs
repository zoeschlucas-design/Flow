// Server-side virtual messaging and fictional social network. The Citizen DO
// authorizes identity and supplies verified current mobile service. SQL methods
// run synchronously in one transaction; no public endpoint accepts actor IDs.
import {DAY} from './game.mjs';
import {PLANS,phoneNumber} from './mobile.mjs';
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const user=v=>typeof v==='string'&&/^[a-z][a-z0-9_]{2,19}$/i.test(v);
const rawText=(v,min,max)=>typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v);
const actions=new Set(['send-message','read-message','mark-all-read','message-privacy','save-contact','remove-contact','block-number','unblock-number','block-user','unblock-user','create-profile','edit-profile','follow','unfollow','publish-post','comment-post','delete-comment','report-comment','like-post','unlike-post','delete-post','report-message','report-post','call-start','call-answer','call-end','media-read']);
const reasons=['spam','harassment','privacy','other'];
export function parseCommunication(input){
 if(!input||typeof input!=='object'||!actions.has(input.action))throw new TypeError('Choose an available communication action.');
 const action=input.action,a={action};
 if(['send-message','save-contact','remove-contact','block-number','unblock-number','call-start'].includes(action)){
  if(!phoneNumber(input.number?.toUpperCase?.()))throw new TypeError('Enter a valid fictional FE phone number.');a.number=input.number.toUpperCase();
 }
 if(['create-profile','follow','unfollow','block-user','unblock-user'].includes(action)){
  if(!user(input.username))throw new TypeError('Choose a 3–20 character username starting with a letter.');a.username=input.username.toLowerCase();
 }
 if(['create-profile','edit-profile'].includes(action)){
  if(!rawText(input.bio??'',0,160))throw new TypeError('Bio must be at most 160 characters.');a.bio=(input.bio??'').trim();
 }
 if(action==='save-contact'){if(!rawText(input.alias,1,40))throw new TypeError('Choose a contact nickname.');a.alias=input.alias.trim();}
 if(['send-message','publish-post','comment-post'].includes(action)){
  if(!rawText(input.text,1,action==='send-message'?500:280))throw new TypeError('Enter a nonempty message or post within its character limit.');a.text=input.text.trim();
 }
 if(['send-message','publish-post'].includes(action)&&input.image!==undefined){
  if(typeof input.image!=='string'||input.image.length>80000||input.image.length<12||!/^[A-Za-z0-9+/]+={0,2}$/.test(input.image))throw TypeError('Choose a JPEG image under 60 KB.');
  let bytes;try{bytes=atob(input.image);}catch{throw TypeError('Invalid JPEG image.');}
  if(bytes.charCodeAt(0)!==255||bytes.charCodeAt(1)!==216||bytes.charCodeAt(bytes.length-2)!==255||bytes.charCodeAt(bytes.length-1)!==217)throw TypeError('Invalid JPEG image.');
  a.image=input.image;
 }
 if(action==='call-answer'){if(!['accept','decline'].includes(input.choice))throw TypeError('Choose accept or decline.');a.choice=input.choice;}
 if(action==='message-privacy'){if(!['everyone','contacts'].includes(input.policy))throw new TypeError('Choose a messaging privacy setting.');a.policy=input.policy;}
 if(action==='publish-post'){if(!['public','followers'].includes(input.visibility))throw new TypeError('Choose public or followers.');a.visibility=input.visibility;}
 if(['read-message','comment-post','delete-comment','report-comment','like-post','unlike-post','delete-post','report-message','report-post','call-answer','call-end','media-read'].includes(action)){
  if(!uuid(input.target))throw new TypeError('Choose an available item.');a.target=input.target.toLowerCase();
 }
 if(action.startsWith('report-')){if(!reasons.includes(input.reason))throw new TypeError('Choose a report reason.');a.reason=input.reason;}
 return a;
}
export async function communicationDigest(a){
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(a))));return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}
const id64=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const ok=(extra={})=>({status:200,...extra});
const fail=(error,status=409)=>({status,error});
const postView=p=>({id:p.id,username:p.username,text:p.text,visibility:p.visibility,at:p.at,likes:p.likes,liked:!!p.liked,own:!!p.own,hasImage:!!p.hasImage});
export class CommunicationStore{
 constructor(sql){this.sql=sql;}
 rows(q,...a){return Array.from(this.sql.exec(q,...a));}
 one(q,...a){return this.rows(q,...a)[0]??null;}
 exec(q,...a){this.sql.exec(q,...a);}
 init(){
  for(const q of [
   "CREATE TABLE IF NOT EXISTS subscribers (id TEXT PRIMARY KEY,number TEXT UNIQUE NOT NULL,cycle INTEGER NOT NULL,paid_until INTEGER NOT NULL,plan TEXT NOT NULL,dm_policy TEXT NOT NULL DEFAULT 'everyone')",
   'CREATE TABLE IF NOT EXISTS usage (owner TEXT PRIMARY KEY,cycle INTEGER NOT NULL,messages INTEGER NOT NULL DEFAULT 0,posts INTEGER NOT NULL DEFAULT 0,last_action INTEGER NOT NULL DEFAULT 0,last_message INTEGER NOT NULL DEFAULT 0,last_post INTEGER NOT NULL DEFAULT 0,day INTEGER NOT NULL DEFAULT 0,actions INTEGER NOT NULL DEFAULT 0)',
   'CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY,sender TEXT NOT NULL,recipient TEXT NOT NULL,body TEXT NOT NULL,at INTEGER NOT NULL,read_at INTEGER)',
   'CREATE INDEX IF NOT EXISTS messages_recipient ON messages(recipient,at DESC)',
   'CREATE INDEX IF NOT EXISTS messages_sender ON messages(sender,at DESC)',
   'CREATE INDEX IF NOT EXISTS unread_recipient ON messages(recipient,read_at)',
   'CREATE TABLE IF NOT EXISTS contacts (owner TEXT NOT NULL,person TEXT NOT NULL,alias TEXT NOT NULL,PRIMARY KEY(owner,person))',
   'CREATE TABLE IF NOT EXISTS blocks (owner TEXT NOT NULL,person TEXT NOT NULL,via TEXT NOT NULL,PRIMARY KEY(owner,person))',
   'CREATE TABLE IF NOT EXISTS profiles (owner TEXT PRIMARY KEY,username TEXT COLLATE NOCASE UNIQUE NOT NULL,bio TEXT NOT NULL,created INTEGER NOT NULL)',
   'CREATE TABLE IF NOT EXISTS follows (owner TEXT NOT NULL,person TEXT NOT NULL,PRIMARY KEY(owner,person))',
   'CREATE INDEX IF NOT EXISTS follows_person ON follows(person,owner)',
   'CREATE TABLE IF NOT EXISTS posts (id TEXT PRIMARY KEY,owner TEXT NOT NULL,body TEXT NOT NULL,visibility TEXT NOT NULL,at INTEGER NOT NULL,deleted INTEGER NOT NULL DEFAULT 0)',
   'CREATE INDEX IF NOT EXISTS posts_at ON posts(deleted,at DESC,id)',
   'CREATE INDEX IF NOT EXISTS posts_owner ON posts(owner,deleted,at DESC)',
   'CREATE TABLE IF NOT EXISTS likes (post TEXT NOT NULL,owner TEXT NOT NULL,PRIMARY KEY(post,owner))',
   'CREATE TABLE IF NOT EXISTS comments (id TEXT PRIMARY KEY,post TEXT NOT NULL,owner TEXT NOT NULL,body TEXT NOT NULL,at INTEGER NOT NULL,deleted INTEGER NOT NULL DEFAULT 0)',
   'CREATE INDEX IF NOT EXISTS comments_post ON comments(post,deleted,at DESC)',
   'CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY,reporter TEXT NOT NULL,kind TEXT NOT NULL,target TEXT NOT NULL,reason TEXT NOT NULL,at INTEGER NOT NULL,UNIQUE(reporter,kind,target))',
   'CREATE TABLE IF NOT EXISTS receipts (owner TEXT NOT NULL,id TEXT NOT NULL,digest TEXT NOT NULL,at INTEGER NOT NULL,PRIMARY KEY(owner,id))',
   'CREATE INDEX IF NOT EXISTS receipts_at ON receipts(owner,at DESC)',
   'CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY,kind TEXT NOT NULL,owner TEXT NOT NULL,body TEXT NOT NULL)',
   "CREATE TABLE IF NOT EXISTS calls(id TEXT PRIMARY KEY,caller TEXT NOT NULL,recipient TEXT NOT NULL,started INTEGER NOT NULL,status TEXT NOT NULL,connected INTEGER,ended INTEGER)",
   'CREATE INDEX IF NOT EXISTS calls_caller ON calls(caller,status,started DESC)',
   'CREATE INDEX IF NOT EXISTS calls_recipient ON calls(recipient,status,started DESC)',
   'CREATE TABLE IF NOT EXISTS call_usage(owner TEXT PRIMARY KEY,cycle INTEGER NOT NULL,starts INTEGER NOT NULL DEFAULT 0)'
  ])this.exec(q);
 }
 sync(actor,now){
  const p=PLANS.find(p=>p.id===actor.plan);
  if(!id64(actor.id)||!phoneNumber(actor.number)||!p||!Number.isSafeInteger(actor.cycle)||!Number.isSafeInteger(actor.paidUntil)||actor.cycle>now||actor.paidUntil<=now)return fail('Activate a mobile plan to connect.',403);
  const prior=this.one('SELECT * FROM subscribers WHERE id=?',actor.id),collision=this.one('SELECT id FROM subscribers WHERE number=?',actor.number);
  if(collision&&collision.id!==actor.id)return fail('This virtual number is unavailable. Contact game support.');
  if(prior&&prior.number!==actor.number)return fail('Your mobile identity must be restored before connecting.');
  if(prior&&prior.cycle>actor.cycle)return fail('Mobile service status changed. Refresh your citizen.');
  this.exec('INSERT INTO subscribers(id,number,cycle,paid_until,plan) VALUES (?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET cycle=excluded.cycle,paid_until=excluded.paid_until,plan=excluded.plan',actor.id,actor.number,actor.cycle,actor.paidUntil,actor.plan);
  this.exec('INSERT INTO usage(owner,cycle) VALUES (?,?) ON CONFLICT(owner) DO UPDATE SET cycle=excluded.cycle,messages=CASE WHEN usage.cycle<>excluded.cycle THEN 0 ELSE messages END,posts=CASE WHEN usage.cycle<>excluded.cycle THEN 0 ELSE posts END',actor.id,actor.cycle);
  this.exec('INSERT INTO call_usage(owner,cycle) VALUES (?,?) ON CONFLICT(owner) DO UPDATE SET cycle=excluded.cycle,starts=CASE WHEN call_usage.cycle<>excluded.cycle THEN 0 ELSE starts END',actor.id,actor.cycle);
  return ok();
 }
 byNumber(number){return this.one('SELECT id,number FROM subscribers WHERE number=?',number);}
 profile(id){return this.one('SELECT username,bio,created FROM profiles WHERE owner=?',id);}
 blocked(a,b){return !!this.one('SELECT 1 AS n FROM blocks WHERE (owner=? AND person=?) OR (owner=? AND person=?)',a,b,b,a);}
 visiblePost(id,post){return post&&!post.deleted&&!this.blocked(id,post.owner)&&(post.owner===id||post.visibility==='public'||!!this.one('SELECT 1 FROM follows WHERE owner=? AND person=?',id,post.owner));}
 settleCalls(id,now){
  this.exec("UPDATE calls SET status='missed',ended=started+120000 WHERE status='ringing' AND started+120000<=? AND (caller=? OR recipient=?)",now,id,id);
  this.exec("UPDATE calls SET status='ended',ended=connected+1800000 WHERE status='connected' AND connected+1800000<=? AND (caller=? OR recipient=?)",now,id,id);
 }
 view(id,now){
  this.settleCalls(id,now);
  const sub=this.one('SELECT * FROM subscribers WHERE id=?',id),p=PLANS.find(p=>p.id===sub.plan),u=this.one('SELECT * FROM usage WHERE owner=?',id);
  const profile=this.profile(id);
  const messages=this.rows('SELECT m.id,m.body AS text,m.at,m.read_at AS readAt,m.sender=? AS outgoing,s.number AS sender,r.number AS recipient,EXISTS(SELECT 1 FROM media WHERE id=m.id) AS hasImage FROM messages m JOIN subscribers s ON s.id=m.sender JOIN subscribers r ON r.id=m.recipient WHERE m.sender=? OR m.recipient=? ORDER BY m.at DESC,m.id DESC LIMIT 80',id,id,id).map(m=>({id:m.id,text:m.text,at:m.at,readAt:m.readAt,sender:m.sender,recipient:m.recipient,outgoing:!!m.outgoing,hasImage:!!m.hasImage}));
  const contacts=this.rows('SELECT s.number,c.alias FROM contacts c JOIN subscribers s ON s.id=c.person WHERE c.owner=? ORDER BY c.alias LIMIT 100',id);
  const blocks=this.rows("SELECT CASE WHEN b.via='number' THEN s.number ELSE NULL END AS number,CASE WHEN b.via='user' THEN p.username ELSE NULL END AS username FROM blocks b JOIN subscribers s ON s.id=b.person LEFT JOIN profiles p ON p.owner=b.person WHERE b.owner=? ORDER BY b.person LIMIT 100",id);
  const following=profile?this.rows('SELECT p.username FROM follows f JOIN profiles p ON p.owner=f.person WHERE f.owner=? ORDER BY p.username LIMIT 200',id).map(x=>x.username):[];
  const feed=profile?this.rows(`SELECT p.id,p.body AS text,p.visibility,p.at,u.username,p.owner=? AS own,
  (SELECT COUNT(*) FROM likes WHERE post=p.id) AS likes,
  EXISTS(SELECT 1 FROM likes WHERE post=p.id AND owner=?) AS liked, EXISTS(SELECT 1 FROM media WHERE id=p.id) AS hasImage
  FROM posts p JOIN profiles u ON u.owner=p.owner WHERE p.deleted=0
  AND (p.owner=? OR p.visibility='public' OR EXISTS(SELECT 1 FROM follows WHERE owner=? AND person=p.owner))
  AND NOT EXISTS(SELECT 1 FROM blocks WHERE (owner=? AND person=p.owner) OR (owner=p.owner AND person=?))
  ORDER BY p.at DESC,p.id DESC LIMIT 50`,id,id,id,id,id,id).map(postView):[];
  // Bound the number of comments per visible post; never leak blocked accounts'
  // comments or comments on hidden/deleted posts into the returned feed.
  if(feed.length){
   const placeholders=feed.map(()=>'?').join(',');
   const comments=this.rows(`SELECT * FROM (SELECT c.id,c.post,c.body AS text,c.at,p.username,c.owner=? AS own,
    ROW_NUMBER() OVER (PARTITION BY c.post ORDER BY c.at DESC,c.id DESC) AS rank
    FROM comments c JOIN profiles p ON p.owner=c.owner WHERE c.deleted=0 AND c.post IN (${placeholders})
    AND NOT EXISTS(SELECT 1 FROM blocks WHERE (owner=? AND person=c.owner) OR (owner=c.owner AND person=?))) WHERE rank<=6 ORDER BY at ASC,id`,id,...feed.map(x=>x.id),id,id);
   for(const item of feed)item.comments=comments.filter(x=>x.post===item.id).map(x=>({id:x.id,username:x.username,text:x.text,at:x.at,own:!!x.own}));
  }
  const calls=this.rows("SELECT c.id,c.started,c.status,c.connected,c.ended,c.caller=? AS outgoing,s.number AS caller,r.number AS recipient FROM calls c JOIN subscribers s ON s.id=c.caller JOIN subscribers r ON r.id=c.recipient WHERE c.caller=? OR c.recipient=? ORDER BY c.started DESC,c.id DESC LIMIT 30",id,id,id).map(c=>({...c,outgoing:!!c.outgoing}));
  return {calls,remainingCalls:Math.max(0,p.calls-(this.one('SELECT starts FROM call_usage WHERE owner=?',id)?.starts??0)),number:sub.number,messagePrivacy:sub.dm_policy,paidUntil:sub.paid_until,remainingMessages:Math.max(0,p.messages-u.messages),remainingPosts:Math.max(0,p.posts-u.posts),unread:this.one('SELECT COUNT(*) AS n FROM messages WHERE recipient=? AND read_at IS NULL',id).n,messages,contacts,blocks,profile:profile?{...profile,following,followers:this.one('SELECT COUNT(*) AS n FROM follows WHERE person=?',id).n}:null,feed};
 }
 command(actor,a,commandId,digest,now,newId){
  const sync=this.sync(actor,now);if(sync.status!==200)return sync;
  const id=actor.id,p=PLANS.find(x=>x.id===actor.plan);
  if(a.action==='sync')return ok();
  if(a.action==='state')return ok({communications:this.view(id,now)});
  if(a.action==='media-read'){
   const m=this.one('SELECT kind,body FROM media WHERE id=?',a.target);
   if(!m)return fail('Image unavailable.');
   if(m.kind==='message'){const r=this.one('SELECT sender,recipient FROM messages WHERE id=?',a.target);if(!r||r.sender!==id&&r.recipient!==id)return fail('Image unavailable.');}
   else if(!this.visiblePost(id,this.one('SELECT * FROM posts WHERE id=?',a.target)))return fail('Image unavailable.');
   return ok({media:{format:'image/jpeg',data:m.body}});
  }
  if(!uuid(commandId)||typeof digest!=='string'||!/^[a-f0-9]{64}$/.test(digest)||!uuid(newId))return fail('Invalid command identifier.',400);
  const receipt=this.one('SELECT digest FROM receipts WHERE owner=? AND id=?',id,commandId);
  if(receipt)return receipt.digest===digest?ok({communications:this.view(id,now),replayed:true}):fail('Command identifier already used.');
  const usage=this.one('SELECT * FROM usage WHERE owner=?',id),day=Math.floor(now/DAY),uses=usage.day===day?usage.actions:0;
  if(now-usage.last_action<1000||uses>=200)return fail('Please wait before taking another communication action.',429);
  const other=a.number?this.byNumber(a.number):null;
  if(a.number&&(!other||other.id===id))return fail('That number is unavailable.');
  let message=false,post=false;
  this.settleCalls(id,now);
  if(a.action==='send-message'){
   if(this.blocked(id,other.id)||this.one('SELECT dm_policy FROM subscribers WHERE id=?',other.id).dm_policy==='contacts'&&!this.one('SELECT 1 FROM contacts WHERE owner=? AND person=?',other.id,id))return fail('That number is unavailable.');
   if(usage.messages>=p.messages)return fail('You have reached the message allowance for this prepaid period.');
   if(now-usage.last_message<5000)return fail('Wait five seconds between messages.',429);
   this.exec('INSERT INTO messages VALUES (?,?,?,?,?,NULL)',newId,id,other.id,a.text,now);if(a.image)this.exec('INSERT INTO media VALUES (?,?,?,?)',newId,'message',id,a.image);message=true;
  }else if(a.action==='call-start'){
   this.settleCalls(other.id,now);
   const recipient=this.one('SELECT dm_policy,paid_until FROM subscribers WHERE id=?',other.id);
   if(this.blocked(id,other.id)||recipient.paid_until<=now||recipient.dm_policy==='contacts'&&!this.one('SELECT 1 FROM contacts WHERE owner=? AND person=?',other.id,id))return fail('That number is unavailable.');
   if(this.one("SELECT id FROM calls WHERE status IN ('ringing','connected') AND (caller IN (?,?) OR recipient IN (?,?))",id,other.id,id,other.id))return fail('A participant already has an open call.');
   if(this.one('SELECT starts FROM call_usage WHERE owner=?',id).starts>=p.calls)return fail('You have used your prepaid call allowance.');
   this.exec("INSERT INTO calls VALUES (?,?,?,?,'ringing',NULL,NULL)",newId,id,other.id,now);this.exec('UPDATE call_usage SET starts=starts+1 WHERE owner=?',id);
  }else if(a.action==='call-answer'||a.action==='call-end'){
   const r=this.one('SELECT * FROM calls WHERE id=?',a.target);
   if(!r||r.caller!==id&&r.recipient!==id)return fail('Call unavailable.');
   if(a.action==='call-answer'){
    if(r.recipient!==id||r.status!=='ringing'||this.blocked(r.caller,r.recipient))return fail('Incoming call unavailable.');
    if(a.choice==='accept')this.exec("UPDATE calls SET status='connected',connected=? WHERE id=?",now,r.id);
    else this.exec("UPDATE calls SET status='declined',ended=? WHERE id=?",now,r.id);
   }else{
    if(!['ringing','connected'].includes(r.status))return fail('Call already ended.');
    this.exec("UPDATE calls SET status='ended',ended=? WHERE id=?",now,r.id);
   }
  }else if(a.action==='read-message'){
   const m=this.one('SELECT recipient FROM messages WHERE id=?',a.target);
   if(!m||m.recipient!==id)return fail('Message unavailable.');
   this.exec('UPDATE messages SET read_at=COALESCE(read_at,?) WHERE id=?',now,a.target);
  }else if(a.action==='message-privacy')this.exec('UPDATE subscribers SET dm_policy=? WHERE id=?',a.policy,id);
  else if(a.action==='mark-all-read')this.exec('UPDATE messages SET read_at=? WHERE recipient=? AND read_at IS NULL',now,id);
  else if(a.action==='save-contact'){
   if(!this.one('SELECT 1 FROM contacts WHERE owner=? AND person=?',id,other.id)&&this.one('SELECT COUNT(*) AS n FROM contacts WHERE owner=?',id).n>=100)return fail('Contact list is full.');
   this.exec('INSERT INTO contacts VALUES (?,?,?) ON CONFLICT(owner,person) DO UPDATE SET alias=excluded.alias',id,other.id,a.alias);
  }else if(a.action==='remove-contact')this.exec('DELETE FROM contacts WHERE owner=? AND person=?',id,other.id);
  else if(['block-number','unblock-number','block-user','unblock-user'].includes(a.action)){
   const target=other?.id??this.one('SELECT owner FROM profiles WHERE username=? COLLATE NOCASE',a.username)?.owner;
   if(!target||target===id)return fail('Contact unavailable.');
   if(a.action.startsWith('block')){
    if(!this.one('SELECT 1 FROM blocks WHERE owner=? AND person=?',id,target)&&this.one('SELECT COUNT(*) AS n FROM blocks WHERE owner=?',id).n>=100)return fail('Block list is full.');
    this.exec('INSERT OR IGNORE INTO blocks VALUES (?,?,?)',id,target,other?'number':'user');
    this.exec('DELETE FROM follows WHERE (owner=? AND person=?) OR (owner=? AND person=?)',id,target,target,id);
    this.exec("UPDATE calls SET status='ended',ended=? WHERE status IN ('ringing','connected') AND ((caller=? AND recipient=?) OR (caller=? AND recipient=?))",now,id,target,target,id);
   }else this.exec('DELETE FROM blocks WHERE owner=? AND person=?',id,target);
  }
  else if(a.action==='create-profile'){
   if(this.profile(id))return fail('You already have a social account.');
   if(this.one('SELECT 1 FROM profiles WHERE username=? COLLATE NOCASE',a.username))return fail('Username unavailable.');
   this.exec('INSERT INTO profiles VALUES (?,?,?,?)',id,a.username,a.bio,now);
  }else if(a.action==='edit-profile'){
   if(!this.profile(id))return fail('Create a social account first.');
   this.exec('UPDATE profiles SET bio=? WHERE owner=?',a.bio,id);
  }else if(a.action==='follow'||a.action==='unfollow'){
   if(!this.profile(id))return fail('Create a social account first.');
   const target=this.one('SELECT owner FROM profiles WHERE username=? COLLATE NOCASE',a.username);
   if(!target||target.owner===id||this.blocked(id,target.owner))return fail('Social account unavailable.');
   if(a.action==='follow'){
    if(!this.one('SELECT 1 FROM follows WHERE owner=? AND person=?',id,target.owner)&&this.one('SELECT COUNT(*) AS n FROM follows WHERE owner=?',id).n>=200)return fail('Following limit reached.');
    this.exec('INSERT OR IGNORE INTO follows VALUES (?,?)',id,target.owner);
   }else this.exec('DELETE FROM follows WHERE owner=? AND person=?',id,target.owner);
  }else if(a.action==='publish-post'){
   if(!this.profile(id))return fail('Create a social account first.');
   if(usage.posts>=p.posts)return fail('You have reached the social post allowance for this prepaid period.');
   if(now-usage.last_post<15000)return fail('Wait 15 seconds between posts.',429);
   this.exec('INSERT INTO posts VALUES (?,?,?,?,?,0)',newId,id,a.text,a.visibility,now);if(a.image)this.exec('INSERT INTO media VALUES (?,?,?,?)',newId,'post',id,a.image);post=true;
  }else if(a.action==='comment-post'){
   if(!this.profile(id))return fail('Create a social account first.');
   const target=this.one('SELECT * FROM posts WHERE id=?',a.target);
   if(!this.visiblePost(id,target))return fail('Post unavailable.');
   if(usage.posts>=p.posts)return fail('You have reached the social posting allowance for this prepaid period.');
   if(now-usage.last_post<15000)return fail('Wait 15 seconds between posts or comments.',429);
   this.exec('INSERT INTO comments VALUES (?,?,?,?,?,0)',newId,a.target,id,a.text,now);post=true;
  }else if(a.action==='delete-comment'||a.action==='report-comment'){
   const target=this.one('SELECT * FROM comments WHERE id=? AND deleted=0',a.target);
   if(!target||this.blocked(id,target.owner)||!this.visiblePost(id,this.one('SELECT * FROM posts WHERE id=?',target.post)))return fail('Comment unavailable.');
   if(a.action==='delete-comment'){
    if(target.owner!==id)return fail('Only the author can delete this comment.');
    this.exec('UPDATE comments SET deleted=1 WHERE id=?',a.target);
   }else this.exec('INSERT OR IGNORE INTO reports VALUES (?,?,?,?,?,?)',newId,id,'comment',a.target,a.reason,now);
  }else if(['like-post','unlike-post','delete-post','report-post'].includes(a.action)){
   if(!this.profile(id))return fail('Create a social account first.');
   const target=this.one('SELECT * FROM posts WHERE id=?',a.target);
   if(!this.visiblePost(id,target))return fail('Post unavailable.');
   if(a.action==='delete-post'){if(target.owner!==id)return fail('Only the author can delete this post.');this.exec('UPDATE posts SET deleted=1 WHERE id=?',a.target);}
   else if(a.action==='like-post')this.exec('INSERT OR IGNORE INTO likes VALUES (?,?)',a.target,id);
   else if(a.action==='unlike-post')this.exec('DELETE FROM likes WHERE post=? AND owner=?',a.target,id);
   else this.exec('INSERT OR IGNORE INTO reports VALUES (?,?,?,?,?,?)',newId,id,'post',a.target,a.reason,now);
  }else if(a.action==='report-message'){
   const target=this.one('SELECT recipient FROM messages WHERE id=?',a.target);
   if(!target||target.recipient!==id)return fail('Message unavailable.');
   this.exec('INSERT OR IGNORE INTO reports VALUES (?,?,?,?,?,?)',newId,id,'message',a.target,a.reason,now);
  }else return fail('Unknown communication action.',400);
  this.exec('UPDATE usage SET messages=messages+?,posts=posts+?,last_action=?,last_message=CASE WHEN ? THEN ? ELSE last_message END,last_post=CASE WHEN ? THEN ? ELSE last_post END,day=?,actions=? WHERE owner=?',Number(message),Number(post),now,Number(message),now,Number(post),now,day,uses+1,id);
  this.exec('INSERT INTO receipts VALUES (?,?,?,?)',id,commandId,digest,now);
  this.exec('DELETE FROM receipts WHERE owner=? AND id NOT IN (SELECT id FROM receipts WHERE owner=? ORDER BY at DESC,id DESC LIMIT 128)',id,id);
  return ok({communications:this.view(id,now)});
 }
}
