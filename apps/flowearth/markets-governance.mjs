// City-local financial markets and district-level policy. All amounts are integer cents.
// The state/country district is local to this city shard; no cross-shard national authority.
import {DAY,CITIES,MAX_BALANCE} from './game.mjs';
import {pendingMove} from './life.mjs';
const WEEK=7*DAY, wallet=id=>'wallet:'+id, issuer=id=>'mg-issuer:'+id;
const DEALER='mg-exchange-dealer', BROKER='mg-regional-broker', WORKS='mg-public-works', RESERVE='opening-reserve', TREASURY='treasury';
const money=n=>'$'+(n/100).toFixed(2), stamp=n=>new Date(n).toISOString().slice(0,10);
const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const names=v=>typeof v==='string'&&/^\p{L}[\p{L}\p{M}\p{N} .&'-]{1,39}$/u.test(v.trim());
const NPC=Object.freeze([
 {id:'northstar',name:'Northstar Transport',base:1250,dividendBps:80},
 {id:'clearwater',name:'Clearwater Utilities',base:2200,dividendBps:120},
 {id:'meridian-tech',name:'Meridian Systems',base:3800,dividendBps:50}
]);
const GOODS=Object.freeze([
 {id:'retail',name:'Household supplies',base:1050},
 {id:'hospitality',name:'Prepared food voucher',base:750},
 {id:'technology',name:'Technology accessory',base:1800},
 {id:'manufacturing',name:'Manufactured goods',base:1500}
]);
const ACTIONS=new Set(['mg-buy-share','mg-sell-share','mg-charter','mg-capitalize','mg-dividend','mg-close-charter','mg-offer-control','mg-accept-control','mg-cancel-control','mg-start-election','mg-join-election','mg-vote-election','mg-propose-policy','mg-vote-policy','mg-finalize','mg-stabilize-trade','mg-import','mg-export']);
const person=(e,id)=>e.one('SELECT handle,name FROM people WHERE id=?',id);
function target(e,handle){
 return e.one("SELECT p.id,p.handle,p.name FROM people p JOIN citizens c ON c.id=p.id WHERE p.handle=? AND NOT EXISTS(SELECT 1 FROM outgoing_moves m WHERE m.citizen=p.id AND m.status='prepared')",handle);
}
const state=c=>c.marketsGovernance??{nextDividendAt:null};
function edit(c){const n=structuredClone(c);n.marketsGovernance={...state(c)};return n;}
function note(c,kind,text,now){c.activity=[{at:now,kind,text},...c.activity].slice(0,12);}
function minDue(e,id){return e.one('SELECT MIN(next_dividend) AS due FROM mg_holdings WHERE citizen=? AND next_dividend IS NOT NULL',id)?.due??null;}
function debit(e,id,c,to,amount,now,reason){if(c.cash<amount||!e.canTransfer(wallet(id),to,amount))return false;e.transfer(wallet(id),to,amount,now,reason);c.cash-=amount;return true;}
function credit(e,id,c,from,amount,now,reason){if(c.cash+amount>MAX_BALANCE||!e.canTransfer(from,wallet(id),amount))return false;e.transfer(from,wallet(id),amount,now,reason);c.cash+=amount;return true;}
function seed(e,id,amount,now){if(!e.one('SELECT id FROM accounts WHERE id=?',id)){e.account(id);e.transfer(RESERVE,id,Math.min(amount,e.balance(RESERVE)),now,'initial '+id+' capital');}}
export function initMarketsGovernance(e,now){
 for(const q of [
  'CREATE TABLE IF NOT EXISTS mg_securities (id TEXT PRIMARY KEY,name TEXT NOT NULL COLLATE NOCASE UNIQUE,kind TEXT NOT NULL,base INTEGER NOT NULL CHECK(base>0),dividend_bps INTEGER NOT NULL,owner TEXT,primary_remaining INTEGER NOT NULL CHECK(primary_remaining>=0),dealer_remaining INTEGER NOT NULL CHECK(dealer_remaining>=0),created INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS mg_securities_owner ON mg_securities(owner)',
  'CREATE TABLE IF NOT EXISTS mg_holdings (citizen TEXT NOT NULL,security TEXT NOT NULL,quantity INTEGER NOT NULL CHECK(quantity>0),basis INTEGER NOT NULL CHECK(basis>=0),next_dividend INTEGER,PRIMARY KEY(citizen,security))',
  'CREATE INDEX IF NOT EXISTS mg_holdings_security ON mg_holdings(security)',
  'CREATE TABLE IF NOT EXISTS mg_offers (id TEXT PRIMARY KEY,security TEXT NOT NULL,owner TEXT NOT NULL,buyer TEXT NOT NULL,price INTEGER NOT NULL,expires INTEGER NOT NULL,status TEXT NOT NULL)',
  'CREATE INDEX IF NOT EXISTS mg_offers_security ON mg_offers(security,status)',
  'CREATE TABLE IF NOT EXISTS mg_goods (id TEXT PRIMARY KEY,stock INTEGER NOT NULL CHECK(stock>=0))',
  'CREATE TABLE IF NOT EXISTS mg_ballots (id TEXT PRIMARY KEY,scope TEXT NOT NULL,kind TEXT NOT NULL,proposer TEXT NOT NULL,value INTEGER,created INTEGER NOT NULL,vote_opens INTEGER NOT NULL,closes INTEGER NOT NULL,result TEXT)',
  'CREATE INDEX IF NOT EXISTS mg_ballots_open ON mg_ballots(scope,result)',
  'CREATE TABLE IF NOT EXISTS mg_candidates (ballot TEXT NOT NULL,citizen TEXT NOT NULL,PRIMARY KEY(ballot,citizen))',
  'CREATE TABLE IF NOT EXISTS mg_votes (ballot TEXT NOT NULL,citizen TEXT NOT NULL,choice TEXT NOT NULL,PRIMARY KEY(ballot,citizen))',
  'CREATE TABLE IF NOT EXISTS mg_offices (scope TEXT PRIMARY KEY,citizen TEXT NOT NULL,term_ends INTEGER NOT NULL,last_grant INTEGER)',
  'CREATE TABLE IF NOT EXISTS mg_policy (scope TEXT PRIMARY KEY,value INTEGER NOT NULL,effective INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS mg_policy_history (scope TEXT NOT NULL,value INTEGER NOT NULL,effective INTEGER NOT NULL,PRIMARY KEY(scope,effective))'
 ])e.exec(q);
 seed(e,DEALER,25_000_000,now);seed(e,BROKER,5_000_000,now);e.account(WORKS);
 for(const n of NPC){
  e.exec('INSERT OR IGNORE INTO mg_securities VALUES (?,?,?,?,?,?,?,?,?)',n.id,n.name,'institution',n.base,n.dividendBps,null,0,2000,now);
  seed(e,issuer(n.id),3_000_000,now);
 }
 for(const g of GOODS)e.exec('INSERT OR IGNORE INTO mg_goods VALUES (?,?)',g.id,400);
 e.exec('INSERT OR IGNORE INTO mg_policy VALUES (?,?,?)','country',0,now);
 e.exec('INSERT OR IGNORE INTO mg_policy VALUES (?,?,?)','state',0,now);
 e.exec('INSERT OR IGNORE INTO mg_policy_history SELECT scope,value,effective FROM mg_policy');
}
export function districtPolicy(e,now){
 return {tariffBps:e.one("SELECT value FROM mg_policy_history WHERE scope='country' AND effective<=? ORDER BY effective DESC LIMIT 1",now)?.value??0,publicWorksLevel:e.one("SELECT value FROM mg_policy_history WHERE scope='state' AND effective<=? ORDER BY effective DESC LIMIT 1",now)?.value??0};
}
function enact(e,scope,value,now){
 e.exec('UPDATE mg_policy SET value=?,effective=? WHERE scope=?',value,now,scope);
 e.exec('INSERT INTO mg_policy_history VALUES (?,?,?) ON CONFLICT(scope,effective) DO UPDATE SET value=excluded.value',scope,value,now);
}
const sec=(e,id)=>e.one('SELECT * FROM mg_securities WHERE id=?',id);
const shares=(e,id,s)=>e.one('SELECT * FROM mg_holdings WHERE citizen=? AND security=?',id,s);
const office=(e,scope,now)=>e.one('SELECT * FROM mg_offices WHERE scope=? AND term_ends>?',scope,now);
const openOffer=(e,s,now)=>e.one("SELECT * FROM mg_offers WHERE security=? AND status='offered' AND expires>?",s,now);
const cycleAt=now=>Math.floor(now/WEEK);
const cycleName=now=>['Expansion','Peak','Contraction','Recovery'][((cycleAt(now)%4)+4)%4];
function quote(s,now){
 const pattern=s.id==='clearwater'?[100,105,98,101]:s.id==='meridian-tech'?[100,119,82,95]:[100,110,92,101];
 const float=s.kind==='charter'?49:2000, available=s.primary_remaining+s.dealer_remaining;
 // Up to 3% demand premium, always smaller than the round-trip quote spread.
 const demand=100+Math.floor(Math.max(0,float-available)*3/float);
 const p=Math.max(100,Math.floor(s.base*pattern[((cycleAt(now)%4)+4)%4]*demand/10000));
 const spread=Math.max(1,Math.floor(p*2/100));
 return {ask:p+spread,bid:p-spread};
}
function quoteGoods(e,g,now){
 const {stock}=e.one('SELECT stock FROM mg_goods WHERE id=?',g.id);
 const scarcity=stock<40?125:stock>750?90:100;
 const cycle=[100,104,115,97][((cycleAt(now)%4)+4)%4];
 const ask=Math.floor(g.base*scarcity*cycle/10000),bid=Math.floor(ask*70/100);
 const tariff=e.assess(ask,districtPolicy(e,now).tariffBps);
 return {id:g.id,name:g.name+' · buy '+money(ask+tariff)+' / sell '+money(bid),stock,ask,bid,tariff};
}
function secPublic(e,s,now){
 const q=quote(s,now);
 return {id:s.id,name:s.name+' · buy '+money(q.ask)+' / sell '+money(q.bid),companyName:s.name,kind:s.kind,...q,available:s.primary_remaining+s.dealer_remaining,issued:s.kind==='charter'?100-s.primary_remaining:2000,dividendBps:s.dividend_bps,owner:s.owner?person(e,s.owner):null};
}
function govEligible(c,scope){return scope==='state'||c.life?.citizenship===CITIES.find(x=>x.id===c.cityId)?.country;}
export function parseMarketsGovernanceAction(input){
 const {action}=input;if(!ACTIONS.has(action))return null;
 const a={action};
 const id=(k)=>{if(!uuid(input[k]))throw new TypeError('Choose a valid '+k+'.');a[k]=input[k];};
 const integer=(k,lo,hi)=>{if(!int(input[k],lo,hi))throw new TypeError('Choose a valid '+k+'.');a[k]=input[k];};
 const security=()=>{if(!uuid(input.security)&&!NPC.some(n=>n.id===input.security))throw new TypeError('Choose a security.');a.security=input.security;};
 const scope=()=>{if(!['country','state'].includes(input.scope))throw new TypeError('Choose a district.');a.scope=input.scope;};
 if(['mg-buy-share','mg-sell-share'].includes(action)){security();integer('quantity',1,50);integer('unitPrice',1,1_000_000);}
 if(action==='mg-charter'){if(!names(input.name))throw new TypeError('Enter a valid charter name.');a.name=input.name.trim();integer('amount',10000,1_000_000);integer('unitPrice',100,50000);}
 if(['mg-capitalize','mg-dividend','mg-close-charter','mg-offer-control'].includes(action))id('security');
 if(action==='mg-capitalize')integer('amount',100,1_000_000);
 if(action==='mg-dividend')integer('amount',1,10000);
 if(action==='mg-offer-control'){id('person');integer('amount',100,10_000_000);}
 if(['mg-accept-control','mg-cancel-control'].includes(action))id('offerId');
 if(action==='mg-start-election'||action==='mg-propose-policy')scope();
 if(action==='mg-propose-policy'){if(a.scope==='state'&&!int(input.value,1,3)||a.scope==='country'&&![0,250,500,1000].includes(input.value))throw new TypeError('Choose a valid proposal level.');a.value=input.value;}
 if(['mg-join-election','mg-vote-election','mg-vote-policy','mg-finalize'].includes(action))id('ballotId');
 if(action==='mg-vote-election')id('candidate');
 if(action==='mg-vote-policy'){if(!['yes','no'].includes(input.choice))throw new TypeError('Choose yes or no.');a.choice=input.choice;}
 if(action==='mg-stabilize-trade')integer('amount',1000,25000);
 if(action==='mg-import'||action==='mg-export'){if(!GOODS.some(g=>g.id===input.good))throw new TypeError('Choose a regional good.');a.good=input.good;integer('quantity',1,20);integer('unitPrice',1,1_000_000);}
 return a;
}
export function isMarketsGovernanceAction(a){return ACTIONS.has(a.action);}
export function nextMarketsGovernanceDue(c){return state(c).nextDividendAt;}
export function settleMarketsGovernance(e,id,c,now){
 const due=state(c).nextDividendAt;
 if(due==null||due>now)return c;
 const next=edit(c);
 for(const h of e.rows('SELECT * FROM mg_holdings WHERE citizen=? AND next_dividend<=? ORDER BY security LIMIT 12',id,now)){
  const s=sec(e,h.security);if(!s||s.kind!=='institution')continue;
  let d=h.next_dividend;
  for(let i=0;i<12&&d<=now;i++,d+=WEEK){
   const amount=e.assess(s.base*h.quantity,s.dividend_bps);
   if(amount&&credit(e,id,next,issuer(s.id),amount,d,'institution stock dividend'))note(next,'mg-dividend',s.name+' dividend credited: '+money(amount)+'.',d);
   else if(amount)note(next,'mg-dividend',s.name+' distribution skipped: unavailable funding or wallet capacity.',d);
  }
  e.exec('UPDATE mg_holdings SET next_dividend=? WHERE citizen=? AND security=?',d,id,h.security);
 }
 next.marketsGovernance.nextDividendAt=minDue(e,id);
 return next;
}
function policyLabel(scope,value){return scope==='country'?'Regional tariff '+(value/100)+'%':'Public works level '+value;}
function ballotPublic(e,b,now){
 const candidates=b.kind==='election'?e.rows('SELECT p.handle,p.name FROM mg_candidates c JOIN people p ON p.id=c.citizen WHERE c.ballot=? ORDER BY p.name,p.handle',b.id):[];
 return {id:b.id,name:(b.scope==='state'?'State':'Country')+' district · '+(b.kind==='election'?'Election':policyLabel(b.scope,b.value))+' · '+(b.result??(now<b.vote_opens?'nominations':now<b.closes?'voting':'awaiting finalization')),scope:b.scope,kind:b.kind,value:b.value,created:b.created,voteOpens:b.vote_opens,closes:b.closes,result:b.result,candidates,totalVotes:e.one('SELECT COUNT(*) AS n FROM mg_votes WHERE ballot=?',b.id).n};
}
function offersFor(e,id,now){
 return e.rows("SELECT * FROM mg_offers WHERE (owner=? OR buyer=?) AND status='offered' AND expires>? ORDER BY expires LIMIT 10",id,id,now).map(o=>({id:o.id,name:(sec(e,o.security)?.name??'Charter')+' · '+money(o.price),price:o.price,security:o.security,from:person(e,o.owner),to:person(e,o.buyer),incoming:o.buyer===id,expires:o.expires}));
}
export function marketsGovernancePublic(e,id,c,now){
 const portfolio=e.rows('SELECT * FROM mg_holdings WHERE citizen=? ORDER BY security',id).map(h=>{const s=sec(e,h.security),p=secPublic(e,s,now);return {...p,quantity:h.quantity,basis:h.basis,marketValue:h.quantity*p.bid,nextDividendAt:h.next_dividend};});
 const charters=e.rows("SELECT * FROM mg_securities WHERE owner=? AND kind='charter' ORDER BY name",id).map(s=>({...secPublic(e,s,now),name:s.name,balance:e.balance(issuer(s.id)),outsideShares:49-s.primary_remaining-s.dealer_remaining,founderShares:51,offer:openOffer(e,s.id,now)?true:false}));
 const offers=offersFor(e,id,now);
 const activeOffices=['state','country'].filter(scope=>office(e,scope,now)?.citizen===id);
 return {portfolio,charters,offers,activeOffices,nextDividendAt:state(c).nextDividendAt,
  summary:['Portfolio cost: '+money(portfolio.reduce((n,p)=>n+p.basis,0))+' · sale value '+money(portfolio.reduce((n,p)=>n+p.marketValue,0)),...portfolio.map(p=>p.companyName+': '+p.quantity+' shares, sale value '+money(p.marketValue))],
  charterSummary:charters.length?charters.map(p=>p.companyName+' · capital '+money(p.balance)+' · '+p.outsideShares+' outside shares'+(p.offer?' · control offer pending':'')):['No issuer charters controlled.'],
  offerSummary:offers.map(o=>(o.incoming?'Incoming: ':'Outgoing: ')+o.name+' · expires '+stamp(o.expires)),
  governanceSummary:[activeOffices.length?'You represent: '+activeOffices.join(', '):'You hold no district office.'],
  tradeSummary:GOODS.map(g=>g.name+': '+(c.life?.inventory?.[g.id]??0)+' in inventory')
 };
}
export function marketsGovernanceMarket(e,cityId,now){
 const city=CITIES.find(x=>x.id===cityId),policy=districtPolicy(e,now);
 const stocks=e.rows('SELECT * FROM mg_securities ORDER BY kind DESC,name LIMIT 23').map(s=>secPublic(e,s,now));
 const goods=GOODS.map(g=>quoteGoods(e,g,now));
 const ballots=e.rows('SELECT * FROM mg_ballots ORDER BY created DESC,id LIMIT 30').map(b=>ballotPublic(e,b,now));
 const candidates=ballots.filter(b=>b.kind==='election'&&!b.result).flatMap(b=>b.candidates.map(c=>({id:c.handle,name:c.name+' · '+b.scope})));
 const offices=['state','country'].map(scope=>{const o=office(e,scope,now);return {scope,representative:o?person(e,o.citizen):null,termEnds:o?.term_ends??null};});
 return {stocks,goods,ballots,candidates,offices,policy,cycle:cycleName(now),dealerCash:e.balance(DEALER),brokerCash:e.balance(BROKER),
  exchangeSummary:['Market cycle: '+cycleName(now)+' · finite exchange liquidity '+money(e.balance(DEALER)),...stocks.map(s=>s.name+' · '+s.available+' available')],
  governanceSummary:[(city?city.name+' / '+city.state+' / '+city.country:'Local city')+' · District-only authority',policyLabel('country',policy.tariffBps)+' · '+policyLabel('state',policy.publicWorksLevel),...offices.map(o=>o.scope+': '+(o.representative?.name??'vacant')+(o.termEnds?' until '+stamp(o.termEnds):'')),...ballots.filter(b=>!b.result).map(b=>b.name+' · closes '+stamp(b.closes)+' · '+b.totalVotes+' votes')],
  tradeSummary:['Regional broker liquidity '+money(e.balance(BROKER)),...goods.map(g=>g.name+' · '+g.stock+' available')]
 };
}
export function marketsGovernanceMoveBlock(e,id,c,now=Date.now()){
 if(e.one('SELECT security FROM mg_holdings WHERE citizen=? LIMIT 1',id))return 'Sell local shares before relocating.';
 if(e.one('SELECT id FROM mg_securities WHERE owner=? LIMIT 1',id))return 'Transfer or dissolve your corporate charter before relocating.';
 if(e.one("SELECT id FROM mg_offers WHERE (owner=? OR buyer=?) AND status='offered' AND expires>? LIMIT 1",id,id,now))return 'Resolve the pending corporate acquisition offer before relocating.';
 if(e.one('SELECT scope FROM mg_offices WHERE citizen=? AND term_ends>? LIMIT 1',id,now))return 'Finish your district term before relocating.';
 if(e.one('SELECT b.id FROM mg_candidates c JOIN mg_ballots b ON b.id=c.ballot WHERE c.citizen=? AND b.result IS NULL LIMIT 1',id))return 'Resolve your active district election before relocating.';
 return null;
}
export function marketsGovernanceAction(e,id,c,a,now,newId){
 const fail=error=>({status:409,error,citizen:e.public(c,id,now)});
 const n=edit(c),action=a.action;
 let msg='';
 if(action==='mg-buy-share'||action==='mg-sell-share'){
  const s=sec(e,a.security);if(!s)return fail('This security is unavailable.');
  if(s.owner===id)return fail('Founder-controlled shares are not traded by the controlling owner.');
  const h=shares(e,id,s.id),q=quote(s,now),qty=a.quantity;
  if(action==='mg-buy-share'){
   if(a.unitPrice!==q.ask)return fail('The buy quote changed. Refresh and use the current unit price.');
   if(s.primary_remaining+s.dealer_remaining<qty)return fail('Not enough shares offered.');
   if(!h&&e.one('SELECT COUNT(*) AS n FROM mg_holdings WHERE citizen=?',id).n>=12)return fail('Portfolio limit is twelve securities.');
   if((h?.quantity??0)+qty>500)return fail('Position limit is 500 shares.');
   const fromDealer=Math.min(s.dealer_remaining,qty),primary=qty-fromDealer,cost=qty*q.ask;
   if(n.cash<cost||!e.canTransfer(wallet(id),DEALER,fromDealer*q.ask)||!e.canTransfer(wallet(id),issuer(s.id),primary*q.ask))return fail('Insufficient cash or exchange account capacity.');
   debit(e,id,n,DEALER,fromDealer*q.ask,now,'secondary share purchase');
   debit(e,id,n,issuer(s.id),primary*q.ask,now,'primary share subscription');
   e.exec('UPDATE mg_securities SET dealer_remaining=dealer_remaining-?,primary_remaining=primary_remaining-? WHERE id=?',fromDealer,primary,s.id);
   e.exec('INSERT INTO mg_holdings VALUES (?,?,?,?,?) ON CONFLICT(citizen,security) DO UPDATE SET quantity=quantity+excluded.quantity,basis=basis+excluded.basis,next_dividend=COALESCE(mg_holdings.next_dividend,excluded.next_dividend)',id,s.id,qty,cost,s.kind==='institution'?now+WEEK:null);
   msg='Bought '+qty+' '+s.name+' shares for '+money(cost)+'.';
  }else{
   if(a.unitPrice!==q.bid)return fail('The sell quote changed. Refresh and use the current unit price.');
   if(!h||h.quantity<qty)return fail('Insufficient shares in your portfolio.');
   if(!credit(e,id,n,DEALER,qty*q.bid,now,'secondary share sale'))return fail('Exchange liquidity or your wallet capacity is insufficient.');
   if(h.quantity===qty)e.exec('DELETE FROM mg_holdings WHERE citizen=? AND security=?',id,s.id);
   else e.exec('UPDATE mg_holdings SET quantity=quantity-?,basis=basis-? WHERE citizen=? AND security=?',qty,Math.floor(h.basis*qty/h.quantity),id,s.id);
   e.exec('UPDATE mg_securities SET dealer_remaining=dealer_remaining+? WHERE id=?',qty,s.id);
   msg='Sold '+qty+' '+s.name+' shares for '+money(qty*q.bid)+'.';
  }
  n.marketsGovernance.nextDividendAt=minDue(e,id);
 }else if(action==='mg-charter'){
  if(e.one("SELECT COUNT(*) AS n FROM mg_securities WHERE kind='charter'").n>=20||e.one('SELECT COUNT(*) AS n FROM mg_securities WHERE owner=?',id).n>=2)return fail('Charter capacity reached.');
  if(e.one('SELECT id FROM mg_securities WHERE name=? COLLATE NOCASE',a.name))return fail('This issuer name already exists.');
  if(!debit(e,id,n,issuer(newId),a.amount,now,'founder charter capitalization'))return fail('You need the initial charter capital in cash.');
  e.exec('INSERT INTO mg_securities VALUES (?,?,?,?,?,?,?,?,?)',newId,a.name,'charter',a.unitPrice,0,id,49,0,now);
  msg='Capitalized '+a.name+' with '+money(a.amount)+' and authorized 100 shares (51 founder, 49 offered).';
 }else if(['mg-capitalize','mg-dividend','mg-close-charter','mg-offer-control'].includes(action)){
  const s=sec(e,a.security);if(!s||s.kind!=='charter'||s.owner!==id)return fail('Only the controlling charter owner may perform this action.');
  if(action==='mg-capitalize'){
   if(!debit(e,id,n,issuer(s.id),a.amount,now,'founder charter capital contribution'))return fail('Insufficient founder cash or issuer account limit.');
   msg='Contributed '+money(a.amount)+' to issuer capital.';
  }else if(action==='mg-dividend'){
   const recipients=e.rows('SELECT citizen,quantity FROM mg_holdings WHERE security=? ORDER BY citizen LIMIT 50',s.id);
   if(recipients.some(r=>pendingMove(e,r.citizen)))return fail('A shareholder is relocating. Retry after settlement.');
   const totalShares=51+recipients.reduce((sum,r)=>sum+r.quantity,0);
   const total=a.amount*totalShares;
   if(e.balance(issuer(s.id))<total||n.cash+a.amount*51>MAX_BALANCE||!e.canTransfer(issuer(s.id),wallet(id),a.amount*51))return fail('Issuer capital cannot fund the full pro-rata distribution.');
   const targets=[];
   for(const r of recipients){
    const recipient=e.load(r.citizen),amount=r.quantity*a.amount;
    if(!recipient||recipient.cash+amount>MAX_BALANCE||!e.canTransfer(issuer(s.id),wallet(r.citizen),amount))return fail('A shareholder account is unavailable or at its limit.');
    targets.push({id:r.citizen,c:structuredClone(recipient),amount});
   }
   credit(e,id,n,issuer(s.id),51*a.amount,now,'founder dividend distribution');
   for(const r of targets){
    credit(e,r.id,r.c,issuer(s.id),r.amount,now,'ordinary shareholder dividend distribution');note(r.c,'mg-dividend',s.name+' dividend: '+money(r.amount)+'.',now);e.save(r.id,r.c,now);
   }
   msg='Distributed '+money(total)+' equally per issued outside and founder share.';
  }else if(action==='mg-close-charter'){
   if(openOffer(e,s.id,now))return fail('Resolve the control offer first.');
   if(e.one('SELECT citizen FROM mg_holdings WHERE security=? LIMIT 1',s.id))return fail('Outside shareholders must sell all shares before dissolution.');
   const redemption=s.dealer_remaining*quote(s,now).bid,balance=e.balance(issuer(s.id)),residual=balance-redemption;
   if(residual<0||!e.canTransfer(issuer(s.id),DEALER,redemption)||n.cash+residual>MAX_BALANCE||!e.canTransfer(issuer(s.id),wallet(id),residual))return fail('Issuer cannot redeem remaining exchange shares or return residual capital.');
   e.transfer(issuer(s.id),DEALER,redemption,now,'charter redemption to exchange');
   credit(e,id,n,issuer(s.id),residual,now,'charter liquidation residual');
   e.exec('DELETE FROM mg_securities WHERE id=?',s.id);msg='Redeemed remaining exchange shares and dissolved the issuer.';
  }else{
   const buyer=target(e,a.person);
   if(!buyer||buyer.id===id||!shares(e,buyer.id,s.id))return fail('An acquisition must be offered to an existing outside shareholder.');
   if(openOffer(e,s.id,now))return fail('A control offer is already open.');
   e.exec('INSERT INTO mg_offers VALUES (?,?,?,?,?,?,?)',newId,s.id,id,buyer.id,a.amount,now+7*DAY,'offered');
   msg='Offered the controlling 51-share block for '+money(a.amount)+'; acceptance required.';
  }
 }else if(action==='mg-accept-control'||action==='mg-cancel-control'){
  const o=e.one("SELECT * FROM mg_offers WHERE id=? AND status='offered' AND expires>?",a.offerId,now);
  if(!o)return fail('This acquisition offer has expired or closed.');
  if(action==='mg-cancel-control'){
   if(o.owner!==id&&o.buyer!==id)return fail('Only the participants can cancel this offer.');
   e.exec("UPDATE mg_offers SET status='cancelled' WHERE id=?",o.id);msg='Control offer cancelled.';
  }else{
   if(o.buyer!==id||!shares(e,id,o.security)||pendingMove(e,o.owner))return fail('You cannot accept this acquisition.');
   if(e.one('SELECT COUNT(*) AS n FROM mg_securities WHERE owner=?',id).n>=2)return fail('Controlling charter limit reached.');
   const s=sec(e,o.security),owner=e.load(o.owner);
   if(!s||s.owner!==o.owner||!owner||n.cash<o.price||owner.cash+o.price>MAX_BALANCE||!e.canTransfer(wallet(id),wallet(o.owner),o.price))return fail('Acquisition funding or ownership is unavailable.');
   // The buyer's outside shares are transferred to the seller at no additional price as part of the negotiated control swap.
   const h=shares(e,id,s.id),seller=structuredClone(owner);
   if(shares(e,o.owner,s.id))return fail('Seller has an unexpected public holding.');
   if(e.one('SELECT COUNT(*) AS n FROM mg_holdings WHERE citizen=?',o.owner).n>=12)return fail('Seller portfolio limit prevents accepting the control swap.');
   debit(e,id,n,wallet(o.owner),o.price,now,'negotiated controlling shareholder acquisition');seller.cash+=o.price;
   e.exec('DELETE FROM mg_holdings WHERE citizen=? AND security=?',id,s.id);
   e.exec('INSERT INTO mg_holdings VALUES (?,?,?,?,?)',o.owner,s.id,h.quantity,h.basis,null);
   e.exec('UPDATE mg_securities SET owner=? WHERE id=?',id,s.id);e.exec("UPDATE mg_offers SET status='accepted' WHERE id=?",o.id);
   note(seller,'mg-acquisition','Transferred control of '+s.name+' for '+money(o.price)+' and received the buyer’s '+h.quantity+' ordinary shares.',now);e.save(o.owner,seller,now);
   msg='Acquired control of '+s.name+'; your previous ordinary shares transferred to the seller as agreed.';
  }
 }else if(action==='mg-start-election'||action==='mg-propose-policy'){
  if(!govEligible(c,a.scope))return fail('Citizenship in the current country is required to participate in this country district.');
  const kind=action==='mg-start-election'?'election':'policy';
  if(e.one('SELECT id FROM mg_ballots WHERE scope=? AND kind=? AND result IS NULL LIMIT 1',a.scope,kind))return fail('Finalize the existing district ballot first.');
  if(kind==='election'&&office(e,a.scope,now))return fail('The representative is still serving their term.');
  const policy=districtPolicy(e,now);
  if(kind==='policy'&&(a.scope==='state'?a.value!==policy.publicWorksLevel+1:a.value===policy.tariffBps))return fail('Choose the next public works level or a changed tariff.');
  e.exec('INSERT INTO mg_ballots VALUES (?,?,?,?,?,?,?,?,?)',newId,a.scope,kind,id,a.value??null,now,now+(kind==='election'?DAY:0),now+3*DAY,null);
  msg='Opened a city-local '+a.scope+' district '+kind+' ballot for three days.';
 }else if(['mg-join-election','mg-vote-election','mg-vote-policy','mg-finalize'].includes(action)){
  const b=e.one('SELECT * FROM mg_ballots WHERE id=?',a.ballotId);
  if(!b||b.result)return fail('This district ballot is not open.');
  if(!govEligible(c,b.scope))return fail('You are not eligible in this district.');
  if(action==='mg-join-election'){
   if(b.kind!=='election'||now>=b.vote_opens)return fail('The nomination window has closed.');
   if(e.one('SELECT citizen FROM mg_candidates WHERE ballot=? AND citizen=?',b.id,id))return fail('You are already on the ballot.');
   if(e.one('SELECT COUNT(*) AS n FROM mg_candidates WHERE ballot=?',b.id).n>=25)return fail('Candidate capacity reached.');
   e.exec('INSERT INTO mg_candidates VALUES (?,?)',b.id,id);msg='Registered as a candidate.';
  }else if(action==='mg-finalize'){
   if(now<b.closes)return fail('Voting is still open.');
   const votes=e.rows('SELECT choice,COUNT(*) AS n FROM mg_votes WHERE ballot=? GROUP BY choice ORDER BY n DESC,choice',b.id);
   const total=votes.reduce((sum,v)=>sum+v.n,0);let result='';
   if(total<2)result='Rejected: fewer than two voters';
   else if(b.kind==='election'){
    if(!votes.length||votes[0].n===(votes[1]?.n??-1))result='No winner: tie';
    else if(!e.one('SELECT citizen FROM mg_candidates WHERE ballot=? AND citizen=?',b.id,votes[0].choice)||!e.load(votes[0].choice)||pendingMove(e,votes[0].choice))result='No winner: candidate unavailable';
    else{const winner=votes[0].choice;e.exec('INSERT INTO mg_offices VALUES (?,?,?,NULL) ON CONFLICT(scope) DO UPDATE SET citizen=excluded.citizen,term_ends=excluded.term_ends,last_grant=NULL',b.scope,winner,now+28*DAY);result='Elected '+person(e,winner)?.name;}
   }else{
    const yes=votes.find(v=>v.choice==='yes')?.n??0,no=votes.find(v=>v.choice==='no')?.n??0;
    if(yes<=no)result='Rejected: no majority';
    else if(b.scope==='state'){
     const current=districtPolicy(e,now).publicWorksLevel,cost=30000*b.value;
     if(b.value!==current+1)result='Rejected: policy already changed';
     else if(!e.canTransfer(TREASURY,WORKS,cost))result='Rejected: insufficient treasury funds';
     else{e.transfer(TREASURY,WORKS,cost,now,'district-approved public infrastructure');enact(e,b.scope,b.value,now);result='Enacted: '+policyLabel(b.scope,b.value);}
    }else{enact(e,b.scope,b.value,now);result='Enacted: '+policyLabel(b.scope,b.value);}
   }
   e.exec('UPDATE mg_ballots SET result=? WHERE id=?',result,b.id);msg='District ballot finalized. '+result+'.';
  }else{
   if(now<b.vote_opens||now>=b.closes)return fail('The ballot is outside its voting window.');
   if(e.one('SELECT choice FROM mg_votes WHERE ballot=? AND citizen=?',b.id,id))return fail('You have already voted in this ballot.');
   let choice;
   if(action==='mg-vote-election'){
    const candidate=target(e,a.candidate);
    if(b.kind!=='election'||!candidate||!e.one('SELECT citizen FROM mg_candidates WHERE ballot=? AND citizen=?',b.id,candidate.id))return fail('Choose a candidate on this ballot.');
    choice=candidate.id;
   }else{if(b.kind!=='policy')return fail('Choose a policy ballot.');choice=a.choice;}
   e.exec('INSERT INTO mg_votes VALUES (?,?,?)',b.id,id,choice);msg='District vote recorded.';
  }
 }else if(action==='mg-stabilize-trade'){
  const o=office(e,'country',now);
  if(!o||o.citizen!==id)return fail('Only the sitting country district representative may authorize this budget.');
  if(o.last_grant!=null&&now-o.last_grant<WEEK)return fail('One stabilization appropriation per week.');
  if(!e.canTransfer(TREASURY,BROKER,a.amount))return fail('The city treasury cannot fund the appropriation.');
  e.transfer(TREASURY,BROKER,a.amount,now,'district regional trade stabilization');
  e.exec("UPDATE mg_offices SET last_grant=? WHERE scope='country'",now);msg='Transferred '+money(a.amount)+' from treasury to regional broker liquidity.';
 }else if(action==='mg-import'||action==='mg-export'){
  const g=GOODS.find(x=>x.id===a.good),q=quoteGoods(e,g,now),qty=a.quantity;
  n.life??={home:null,arrears:0,bonds:[],inventory:{}};n.life.inventory??={};
  const held=n.life.inventory[g.id]??0;
  if(action==='mg-import'){
   if(a.unitPrice!==q.ask+q.tariff)return fail('The landed import quote changed.');
   const base=q.ask*qty,fee=q.tariff*qty;
   if(q.stock<qty||held+qty>10000||n.cash<base+fee||!e.canTransfer(wallet(id),BROKER,base)||!e.canTransfer(wallet(id),TREASURY,fee))return fail('Insufficient broker stock, cash or inventory capacity.');
   debit(e,id,n,BROKER,base,now,'regional import goods');debit(e,id,n,TREASURY,fee,now,'district import tariff');
   e.exec('UPDATE mg_goods SET stock=stock-? WHERE id=?',qty,g.id);n.life.inventory[g.id]=held+qty;
   msg='Imported '+qty+' '+g.name+' including '+money(fee)+' tariff.';
  }else{
   if(a.unitPrice!==q.bid)return fail('The export quote changed.');
   if(held<qty||q.stock+qty>1000||!credit(e,id,n,BROKER,q.bid*qty,now,'regional goods export'))return fail('Insufficient goods, broker stock capacity or liquidity.');
   e.exec('UPDATE mg_goods SET stock=stock+? WHERE id=?',qty,g.id);n.life.inventory[g.id]=held-qty;msg='Exported '+qty+' '+g.name+' to the regional broker.';
  }
 }
 n.lastActionAt=now;note(n,action,msg,now);e.save(id,n,now);return {status:200,citizen:e.public(n,id,now)};
}

const field=(key,label,type,extra={})=>({key,label,type,...extra});
const select=(key,label,source)=>field(key,label,'select',{source});
const choices=(key,label,values)=>field(key,label,'select',{options:values.map(([value,label])=>({value,label}))});
const count=(key,label,min,max,def)=>field(key,label,'number',{min,max,default:def});
const dollars=(key,label,def)=>field(key,label,'money',{default:def});
const action=(action,label,fields=[])=>({action,label,fields});
const scopes=[['state','State district'],['country','Country district']];
export const marketsGovernanceUI=[
 {area:'money',title:'Stock exchange',description:'Finite city exchange, fixed share supply, weekly simulated institutional dividends. Quotes change with weekly cycles.',summaryKey:'summary',marketSummaryKey:'exchangeSummary',actions:[
  action('mg-buy-share','Buy shares',[select('security','Security','market.stocks'),count('quantity','Quantity',1,50,1),dollars('unitPrice','Exact displayed buy price')]),
  action('mg-sell-share','Sell shares',[select('security','Holding','state.portfolio'),count('quantity','Quantity',1,50,1),dollars('unitPrice','Exact displayed sell price')])]},
 {area:'business',title:'Corporate ownership',description:'Independent issuers: 51 controlling shares, up to 49 ordinary shares sold to the public. Charter assets cannot be withdrawn as ordinary personal funds. Control acquisitions include a swap of the buyer’s ordinary shares.',summaryKey:'charterSummary',actions:[
  action('mg-charter','Form a publicly offered charter',[field('name','Issuer name','text'),dollars('amount','Initial capital',100),dollars('unitPrice','Initial share price',10)]),
  action('mg-capitalize','Contribute issuer capital',[select('security','Your charter','state.charters'),dollars('amount','Capital contribution')]),
  action('mg-dividend','Declare pro-rata dividend',[select('security','Your charter','state.charters'),dollars('amount','Dividend per issued share',0.1)]),
  action('mg-offer-control','Offer controlling block to shareholder',[select('security','Your charter','state.charters'),field('person','Shareholder','select',{source:'world.market.directory',valueKey:'handle'}),dollars('amount','Acquisition price')]),
  action('mg-close-charter','Dissolve unheld charter',[select('security','Your charter','state.charters')])]},
 {area:'business',title:'Acquisition offers',description:'An offered buyer must already hold ordinary shares. Acceptance pays the seller and exchanges those ordinary shares for the controlling block.',summaryKey:'offerSummary',actions:[
  action('mg-accept-control','Accept offer and transfer ordinary shares',[select('offerId','Offer','state.offers')]),action('mg-cancel-control','Cancel offer',[select('offerId','Offer','state.offers')])]},
 {area:'government',title:'State and country district government',description:'These elected districts apply policy only inside this city shard. Open elections, nominate, vote and finalize after the deadline.',summaryKey:'governanceSummary',marketSummaryKey:'governanceSummary',actions:[
  action('mg-start-election','Start election',[choices('scope','District',scopes)]),
  action('mg-join-election','Become candidate',[select('ballotId','Election','market.ballots')]),
  action('mg-vote-election','Cast representative vote',[select('ballotId','Election','market.ballots'),select('candidate','Candidate','market.candidates')]),
  action('mg-propose-policy','Propose policy',[choices('scope','District',scopes),choices('value','State works level OR country tariff (basis points)',[[1,'Works 1'],[2,'Works 2'],[3,'Works 3'],[0,'Tariff 0%'],[250,'Tariff 2.5%'],[500,'Tariff 5%'],[1000,'Tariff 10%']])]),
  action('mg-vote-policy','Cast policy vote',[select('ballotId','Ballot','market.ballots'),choices('choice','Vote',[['yes','Yes'],['no','No']])]),
  action('mg-finalize','Finalize closed ballot',[select('ballotId','Ballot','market.ballots')]),
  action('mg-stabilize-trade','Authorize trade stabilization',[dollars('amount','Treasury appropriation',100)])]},
 {area:'business',title:'Regional import and export',description:'Local broker simulates regional goods flows; tariffs fund the city treasury. Actual inventory and finite broker cash are used.',summaryKey:'tradeSummary',marketSummaryKey:'tradeSummary',actions:[
  action('mg-import','Import goods',[select('good','Regional good','market.goods'),count('quantity','Quantity',1,20,1),dollars('unitPrice','Exact displayed buy price')]),
  action('mg-export','Export goods',[select('good','Regional good','market.goods'),count('quantity','Quantity',1,20,1),dollars('unitPrice','Exact displayed sell price')])]}
];
