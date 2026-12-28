import {agendaSource} from './agenda.mjs';
import {visualCss} from './visual-css.mjs';
import {visualLayout} from './visual-layout.mjs';
import {visualPortal} from './visual-portal.mjs';
import {streetLayout,streetCss} from './street-layout.mjs';
import {streetPortal} from './street-portal.mjs';
import {BUILDINGS,DEFAULT_AVATAR,explorationMarket} from './exploration.mjs';
export function renderPage(nonce){
return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FlowEarth — Citizen portal</title>
<style>
:root{color-scheme:light;--ink:#172b26;--muted:#60746d;--line:#dce5df;--paper:#f5f7f3;--white:#fff;--green:#215b45;--deep:#183d30}*{box-sizing:border-box}body{margin:0;background:var(--paper);font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:var(--ink);line-height:1.5}button,input,select{font:inherit}button{cursor:pointer}button:disabled{opacity:.5;cursor:not-allowed}header{background:var(--deep);color:white;padding:19px clamp(20px,5vw,64px);display:flex;align-items:center;justify-content:space-between;gap:15px}header strong{font-size:24px;letter-spacing:-1px}header small{color:#c3dfd0;font-size:12px}main{max-width:1180px;margin:auto;padding:clamp(20px,4vw,40px)}h1,h2,h3,p{margin:0}h1{font:600 clamp(30px,5vw,45px)/1.2 Georgia,serif;letter-spacing:-1px}h2{font-size:18px;letter-spacing:-.4px;margin-bottom:12px}h3{font-size:13px;color:var(--muted);font-weight:650}p{color:var(--muted);font-size:14px}small{font-size:12px;color:var(--muted)}.intro{margin-bottom:18px;display:flex;justify-content:space-between;gap:12px;align-items:center}.intro p{margin-top:5px}.panel{border:1px solid var(--line);border-radius:12px;background:var(--white);padding:20px;min-width:0}.register,.dashboard{display:grid;grid-template-columns:1fr 1fr;gap:16px}.wide{grid-column:1/-1}.field{display:grid;gap:5px;margin:12px 0}.field label{font-weight:650;font-size:13px}input,select{width:100%;border:1px solid #b9c8bd;border-radius:7px;background:white;color:var(--ink);padding:10px;min-height:43px}button{border:1px solid var(--green);border-radius:8px;background:var(--green);color:white;font-weight:650;padding:10px 14px;min-height:42px}button.secondary{color:var(--green);background:white}.buttonrow{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.cityline{border-top:1px solid var(--line);padding:12px 0}.cityline:first-child{border:0;padding-top:0}.statgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:18px 0}.stat{min-height:92px;padding:14px}.stat strong{display:block;font-size:clamp(18px,3vw,27px);letter-spacing:-.6px;font-variant-numeric:tabular-nums;margin-top:4px}.summary{padding:12px;background:var(--paper);border-radius:8px;margin:10px 0}.summary p{margin:3px 0}.sub{padding-top:13px;margin-top:13px;border-top:1px solid var(--line)}.sub h3{color:var(--ink);font-size:14px}.notice{color:#903b21;background:#fff4e9;border:1px solid #f0d8c8;padding:12px;border-radius:7px;margin:12px 0}.notice:empty{display:none}.status{margin:10px 0;color:#356b4e;font-size:13px}.status:empty{display:none}.activity{list-style:none;padding:0;margin:0}.activity li{border-top:1px solid var(--line);padding:10px 0;display:grid;gap:2px;font-size:13px}.activity li:first-child{border:0}.availability{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;margin:8px 0}.availability label{font-size:11px;color:var(--muted)}.availability input{padding:6px;font-size:12px;min-width:0}.week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;margin:12px 0}.week div{border:1px solid var(--line);border-radius:6px;padding:7px 2px;text-align:center;font-size:12px}.week b{display:block}.list{display:grid;gap:8px}.list div{display:flex;justify-content:space-between;gap:8px;border-bottom:1px solid var(--line);padding:5px 0;font-size:13px}.list div:last-child{border:0}.muted{color:var(--muted);font-size:12px}.paygrid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.paygrid .summary{margin:0}.paygrid strong{font-size:20px}.alert{color:#a24526}.amountrow{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:end}.scrolltable{overflow-x:auto}.scrolltable table{width:100%;min-width:320px;border-collapse:collapse;font-size:12px}.scrolltable td,.scrolltable th{border-bottom:1px solid var(--line);padding:5px;text-align:center}.scrolltable td:first-child{text-align:left}footer{border-top:1px solid var(--line);padding:20px 5vw;max-width:1180px;margin:auto;color:var(--muted);font-size:12px}[hidden]{display:none!important}@media(max-width:750px){.dashboard,.register{grid-template-columns:1fr}.wide{grid-column:auto}.statgrid{grid-template-columns:1fr 1fr}.panel{padding:16px}header{padding:15px}main{padding:20px 13px}.intro{align-items:flex-start}.intro button{font-size:12px}}
.section-nav{display:flex;gap:8px;overflow-x:auto;padding:12px 0;margin-bottom:12px}.section-nav button{white-space:nowrap;flex:none}.section-nav button[aria-pressed="true"]{background:var(--green);color:white} section[data-area][hidden]{display:none!important}.extension-summary,.extension-market{margin-top:10px}.extension-summary-line{font-size:14px;line-height:1.45;color:var(--ink);margin:5px 0;overflow-wrap:anywhere}.extension-market .extension-summary-line{color:var(--muted)}.extension-form>label{font-size:13px;font-weight:600;display:block;margin-bottom:6px}.extension-form>select{width:100%;margin-bottom:10px}.extension-form[hidden]{display:none}.extension-form .field{margin-top:8px}
:root{--paper:#f2f5f4;--white:#fff;--ink:#162d29;--muted:#526762;--line:#dce5e2;--green:#146b55;--deep:#123b32}
body{font-size:15px}header{position:sticky;top:0;z-index:5;padding:14px max(18px,calc((100vw - 1440px)/2 + 28px));box-shadow:0 2px 8px #143c3020}header strong{font:750 23px/1 system-ui,sans-serif;letter-spacing:-.8px}header small{font-size:12px}
main{max-width:1440px;padding:24px 28px 48px}h1{font:700 clamp(26px,3.2vw,37px)/1.15 system-ui,sans-serif;letter-spacing:-1.2px}h2{font-size:19px;font-weight:730;margin-bottom:8px}
.panel{border-radius:14px;box-shadow:0 2px 10px #15382e06;padding:20px}.summary{background:#edf4f0}.statgrid{margin:0 0 22px;gap:12px}.stat{border-left:3px solid #8cb9a7}.stat strong{font-size:25px;line-height:1.25}.stat h3{font-size:12px}
.workspace{display:grid;grid-template-columns:208px minmax(0,1fr);align-items:start;gap:24px}.section-nav{display:flex;flex-direction:column;overflow:visible;position:sticky;top:78px;padding:9px;background:#fff;border:1px solid var(--line);border-radius:14px;gap:4px;margin:0}.section-nav button{border:none;background:transparent;color:var(--muted);text-align:left;white-space:normal;font-size:14px;padding:11px 12px;border-radius:8px;min-height:42px}.section-nav button[aria-pressed="true"]{background:var(--green);color:white}.section-nav button:hover{background:#e5f0eb;color:var(--ink)}.section-nav button[aria-pressed="true"]:hover{background:var(--green);color:white}
.dashboard{gap:16px;align-items:start}.section-heading{display:flex;align-items:start;justify-content:space-between;gap:12px}.section-heading h2{margin-bottom:3px}.overview-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:16px}.overview-card{padding:14px;border-radius:10px;border:1px solid var(--line);background:#f7faf8;min-width:0}.overview-card strong{display:block;font-size:17px;margin:4px 0}.overview-card button{margin-top:10px;min-height:36px;padding:7px 10px;font-size:12px}
.phone-number{background:#eaf3ee;border-radius:10px;padding:12px;margin:12px 0;display:grid;gap:2px}.phone-number strong{font-size:18px;overflow-wrap:anywhere;user-select:all}.phone-apps{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:16px}.phone-app{min-width:0;border:1px solid var(--line);border-radius:12px;padding:14px}.phone-app>h3{font-size:17px;color:var(--ink);margin-bottom:4px}.communication-list{display:grid;gap:8px;margin-top:10px}.message-card{border:1px solid var(--line);padding:11px;border-radius:10px;overflow-wrap:anywhere;min-width:0}.message-card p{white-space:pre-wrap;color:var(--ink);margin:6px 0}.message-card small{display:block}.message-card .buttonrow{margin-top:8px}.message-card button{min-height:34px;padding:6px 9px;font-size:12px}.message-card select{width:auto;min-height:34px;font-size:12px;padding:5px}.message-card.outgoing{background:#edf5f1}.post-thread{display:grid;gap:6px}.message-card.comment{margin-left:12px;background:#f7faf9}.comment-compose{display:grid;gap:6px;padding:4px 0 10px 12px}.comment-compose textarea{width:100%;font:inherit;font-size:13px;border:1px solid var(--line);border-radius:7px;padding:8px;resize:vertical}.comment-compose button{justify-self:start}.field textarea{width:100%;font:inherit;border:1px solid #b9c8bd;border-radius:8px;padding:10px;resize:vertical;color:var(--ink);background:#fff}input[type=checkbox]{width:auto;min-height:auto}
button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid #78baa6;outline-offset:2px}
@media(max-width:1080px){.workspace{grid-template-columns:174px minmax(0,1fr);gap:14px}.dashboard{grid-template-columns:1fr}.phone-apps{grid-template-columns:1fr}.wide{grid-column:auto}}
@media(max-width:750px){header{padding:13px 15px}main{padding:16px 13px 40px}.workspace{display:block}.section-nav{z-index:4;position:sticky;top:49px;display:flex;flex-direction:row;overflow-x:auto;border-radius:10px;margin:0 -2px 14px;padding:6px;box-shadow:0 4px 10px #16372c12}.section-nav button{white-space:nowrap;min-height:38px;padding:8px 12px}.statgrid{margin-bottom:14px}.stat{min-height:76px;padding:11px}.stat strong{font-size:21px}.panel{padding:16px}.overview-grid{gap:8px}.overview-card{padding:10px}.overview-card strong{font-size:15px}.intro{margin-bottom:14px}.section-heading{align-items:start}.phone-app{padding:12px}.amountrow{grid-template-columns:1fr}.dashboard{gap:12px}}

${visualCss}${streetCss}
.auth-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-bottom:20px}.auth-card{border-top:3px solid #8cb9a7}.auth-grid p{margin-bottom:12px}.auth-card input{width:100%}.auth-card button{width:100%;margin-top:4px}.auth-note{font-size:13px;color:var(--muted);margin:10px 0 0}.auth-signed{margin-bottom:16px}.auth-signed p{overflow-wrap:anywhere}.auth-link-form{margin-top:16px}.auth-link-form input{width:100%}@media(max-width:690px){.auth-grid{grid-template-columns:1fr}}
</style></head><body><header><div class="brand"><span class="brand-mark" aria-hidden="true">F</span><strong>FlowEarth</strong></div><small>Life simulation · v0.19</small></header>
<main><div id="error" class="notice" role="alert"></div><div id="status" class="status" aria-live="polite">Connecting to the world…</div>
<section id="onboarding" hidden><div class="intro"><div><h1>Start a new life.</h1><p>Create an account or sign in, then choose your hometown.</p></div></div><div id="auth-signed" class="panel auth-signed" hidden><h2>Account ready</h2><p id="auth-signed-info"></p><button class="secondary" id="auth-onboarding-logout">Sign out</button></div><div id="auth-options" class="auth-grid"><form id="email-register-form" class="panel auth-card"><h2>Create your account</h2><p>Keep your life, money and progress across devices.</p><div class="field"><label for="email-register-email">Email address</label><input id="email-register-email" type="email" autocomplete="username" maxlength="254" required></div><div class="field"><label for="email-register-password">Password</label><input id="email-register-password" type="password" autocomplete="new-password" minlength="15" maxlength="128" required></div><div class="field"><label for="email-register-confirm">Confirm password</label><input id="email-register-confirm" type="password" autocomplete="new-password" minlength="15" maxlength="128" required></div><button type="submit">Create account</button><p class="auth-note">Use 15–128 characters. Email ownership is not verified in this preview; save a recovery code after creating your citizen.</p></form><form id="email-login-form" class="panel auth-card"><h2>Welcome back</h2><p>Sign in to continue your existing life.</p><div class="field"><label for="email-login-email">Email address</label><input id="email-login-email" type="email" autocomplete="username" maxlength="254" required></div><div class="field"><label for="email-login-password">Password</label><input id="email-login-password" type="password" autocomplete="current-password" minlength="15" maxlength="128" required></div><button type="submit">Sign in</button><p class="auth-note">Forgot your password? Use a saved recovery code below. Email reset is not available yet.</p></form></div><div class="register"><form id="register" class="panel"><h2>Citizen registration</h2><div class="field"><label for="name">Citizen name</label><input id="name" maxlength="32" minlength="2" placeholder="Choose a fictional name" required></div><div class="field"><label for="city">Hometown</label><select id="city" required></select></div><button type="submit">Enter FlowEarth</button><p style="margin-top:12px">You can also enter FlowEarth as a guest. Link an email account later to secure your progress.</p></form><aside class="panel"><h2>Where will you live?</h2><div id="city-list"></div></aside></div><form id="account-recover-form" class="panel" style="margin-top:16px"><h2>Return to your citizen</h2><p>Already protected your account? Enter your saved recovery code to sign in on this device.</p><div class="field"><label for="account-recovery-code">Recovery code</label><input id="account-recovery-code" type="password" autocomplete="off" required maxlength="110"></div><button type="submit">Recover account</button></form></section>
<section id="game" hidden><div class="intro"><div><h1 id="citizen-name"></h1><p id="citizen-place"></p></div><button class="secondary" id="refresh" type="button">Refresh state</button></div>
<div class="statgrid"><div class="stat panel"><h3>Cash</h3><strong id="cash"></strong></div><div class="stat panel"><h3>Bank accounts</h3><strong id="bank"></strong></div><div class="stat panel"><h3>Energy</h3><strong id="energy"></strong></div><div class="stat panel"><h3>Reputation</h3><strong id="rep"></strong></div></div>
<div class="workspace"><nav class="section-nav" aria-label="Life areas"><button class="secondary" data-view="overview" aria-pressed="true"><span aria-hidden="true">⌂</span> Life hub</button><button class="secondary" data-view="street"><span aria-hidden="true">⌖</span> Explore streets</button><button class="secondary" data-view="world-map"><span aria-hidden="true">◈</span> World map</button><button class="secondary" data-view="calendar"><span aria-hidden="true">▦</span> Calendar <b class="notification-dot" id="nav-count" hidden></b></button><button class="secondary" data-view="services"><span aria-hidden="true">▤</span> Services</button><button class="secondary" data-view="work">Work &amp; education</button><button class="secondary" data-view="money">Money &amp; investments</button><button class="secondary" data-view="business">Business &amp; market</button><button class="secondary" data-view="home">Home &amp; assets</button><button class="secondary" data-view="phone">Phone &amp; social</button><button class="secondary" data-view="government">Government &amp; travel</button><button class="secondary" data-view="family">Family &amp; law</button><button class="secondary" data-view="all">All systems</button></nav><div class="workbench"><div id="service-tabs" class="service-tabs" hidden></div><div class="dashboard" id="game-dashboard">
${visualLayout}${streetLayout}<section class="panel wide" data-area="phone" hidden data-panel="Mobile network"><div class="section-heading"><div><h2>Mobile network</h2><p id="phone-info">Activate service to connect.</p></div><button class="secondary" id="phone-refresh">Connect / refresh</button></div><div id="phone-number-box" class="phone-number" hidden><small>Your virtual number</small><strong id="phone-number"></strong></div><p id="phone-quota"></p><div id="device-shell" class="device-shell"><div class="device-top"><span id="device-status">FlowEarth Mobile</span><span>● ▰</span></div><div class="device-home"><div class="device-time" id="device-time"></div><div class="device-grid"><button data-phone-tab="messages"><span class="app-icon mint">✉</span><span>Messages</span><b class="phone-badge" id="device-unread" hidden></b></button><button data-phone-tab="calls"><span class="app-icon blue">☎</span><span>Calls</span><b class="phone-badge" id="device-ringing" hidden></b></button><button data-phone-tab="social"><span class="app-icon violet">◎</span><span>Commonline</span></button><button data-view="calendar"><span class="app-icon gold">▦</span><span>Calendar</span></button><button data-view="money" data-focus="Banking &amp; payments"><span class="app-icon blue">$</span><span>Bank</span></button><button data-view="work" data-focus="Employer payroll app"><span class="app-icon gold">▣</span><span>Payroll</span></button><button data-view="world-map"><span class="app-icon orange">◈</span><span>Map</span></button><button data-view="phone" data-focus="Phone shop &amp; mobile service"><span class="app-icon gray">⚙</span><span>Service</span></button></div></div></div><p id="phone-disconnected">Buy a phone and activate a prepaid plan in the phone shop below.</p><div id="phone-apps" hidden class="phone-apps"><div class="phone-app" data-phone-panel="messages"><h3>Messages <span id="phone-unread"></span></h3><p>Use fictional FE phone numbers only. Do not share personal information.</p><form id="message-form"><div class="field"><label for="message-number">Recipient number</label><input id="message-number" placeholder="FE-XXXXXX-XXXXXX-XXXXXX" maxlength="23" required></div><div class="field"><label for="message-text">Message</label><textarea id="message-text" rows="3" maxlength="500" required></textarea></div><div class="field"><label for="message-image">Photo (optional)</label><input id="message-image" type="file" accept="image/jpeg,image/png,image/webp"></div><button type="submit">Send message</button></form><div class="sub"><h3>Messaging privacy</h3><div class="field"><label for="message-privacy">Who can message you?</label><select id="message-privacy"><option value="everyone">Anyone with my virtual number</option><option value="contacts">Saved contacts only</option></select></div><button class="secondary" id="message-privacy-save">Save setting</button></div><div class="sub"><h3>Inbox &amp; sent</h3><button class="secondary" id="mark-all-read">Mark all read</button><div id="message-list" class="communication-list"></div></div><div class="sub"><h3>Contacts</h3><form id="contact-form"><div class="field"><label for="contact-number">Virtual number</label><input id="contact-number" maxlength="23" required></div><div class="field"><label for="contact-alias">Contact nickname</label><input id="contact-alias" maxlength="40" required></div><div class="buttonrow"><button type="submit" class="secondary">Save contact</button><button id="block-number" type="button" class="secondary">Block number</button></div></form><div id="contact-list" class="communication-list"></div><div id="block-list" class="communication-list"></div></div></div>
<div class="phone-app" data-phone-panel="social"><h3>Commonline</h3><p>FlowEarth's fictional social network. Share updates and follow other citizens.</p><form id="social-registration"><div class="field"><label for="social-username">Username</label><input id="social-username" maxlength="20" pattern="[A-Za-z][A-Za-z0-9_]{2,19}" required placeholder="Your fictional username"></div><div class="field"><label for="social-bio">Bio (optional)</label><textarea id="social-bio" rows="2" maxlength="160"></textarea></div><button type="submit">Create social account</button></form><div id="social-account" hidden><div class="summary"><strong id="social-profile"></strong><p id="social-profile-bio"></p></div><form id="social-edit"><div class="field"><label for="social-new-bio">Update bio</label><textarea id="social-new-bio" rows="2" maxlength="160"></textarea></div><button class="secondary" type="submit">Save bio</button></form><form id="post-form" class="sub"><div class="field"><label for="post-text">Write a post</label><textarea id="post-text" maxlength="280" rows="3" required></textarea></div><div class="field"><label for="post-visibility">Audience</label><select id="post-visibility"><option value="public">Everyone</option><option value="followers">Followers</option></select></div><div class="field"><label for="post-image">Photo (optional)</label><input id="post-image" type="file" accept="image/jpeg,image/png,image/webp"></div><button type="submit">Publish</button></form><form id="follow-form" class="sub"><div class="field"><label for="follow-username">Find by username</label><input id="follow-username" maxlength="20" required></div><button type="submit" class="secondary">Follow</button></form><div id="following-list" class="communication-list"></div><div class="sub"><h3>World feed</h3><div id="social-feed" class="communication-list"></div></div></div></div><div class="phone-app" data-phone-panel="calls" hidden><h3>Calls</h3><p>Virtual call invitations, with consent and call history. Calls do not use your microphone or transmit live audio.</p><form id="call-form"><div class="field"><label for="call-number">Virtual phone number</label><input id="call-number" maxlength="23" placeholder="FE-XXXXXX-XXXXXX-XXXXXX" required></div><button type="submit">Place call</button></form><p id="call-allowance"></p><div class="sub"><h3>Call history</h3><div id="call-list" class="communication-list"></div></div></div></div></section>
<section class="panel" data-area="work" data-panel="Employment"><h2>Employment</h2><div id="current-job" class="summary"><strong id="career-title"></strong><p id="career-pay"></p><p id="career-performance"></p><p id="career-gains"></p></div><div class="field"><label for="job">Job board</label><select id="job"></select><p id="job-info"></p></div><div class="field"><label for="employer">Employer</label><select id="employer"><option value="">City employer</option></select></div><div class="field"><label for="paymethod">Pay delivery</label><select id="paymethod"></select></div><div class="buttonrow"><button data-action="choose-job">Apply for job</button><button class="secondary" data-action="change-pay">Change pay delivery</button><button class="secondary" data-action="resign">Resign</button></div><div class="sub"><h3>Weekly work availability (UTC)</h3><p>Set the maximum hours per weekday (0–8). Changes apply to the next workweek.</p><div class="availability" id="availability"></div><button class="secondary" data-action="set-availability">Save availability</button><div id="week" class="week"></div><p id="schedule-info"></p></div></section>
<section class="panel" data-area="work" data-panel="Employer payroll app"><h2>Employer payroll app</h2><div id="payroll-empty"><p>Choose a job to begin earning wages.</p></div><div id="payroll" hidden><p id="payroll-frequency"></p><p id="payroll-date"></p><p id="accrual-date"></p><div class="paygrid"><div class="summary"><h3>Earned take-home</h3><strong id="earned"></strong></div><div class="summary"><h3>Advance available</h3><strong id="advance"></strong></div><div class="summary"><h3>Already advanced</h3><strong id="advanced"></strong></div><div class="summary"><h3>Paycheck remaining</h3><strong id="remaining"></strong></div></div><p style="margin-top:10px">Up to 40% of earned take-home pay may be advanced. Advances reduce your next paycheck.</p><div class="field"><label for="advanceamount">Advance amount (simulated dollars)</label><input id="advanceamount" type="number" inputmode="decimal" min="0.01" step="0.01" value="10"></div><button data-action="advance-pay">Request advance</button><p id="advance-destination" class="muted" style="margin-top:5px"></p></div><div id="pending" class="sub" hidden><h3>Former employer paychecks</h3><div id="pending-list" class="list"></div></div></section>
<section class="panel" data-area="work" data-panel="Pay statements &amp; benefits"><h2>Pay statements &amp; benefits</h2><p id="retirement-info"></p><div id="benefit-controls" hidden><p id="deduction-info"></p><div class="field"><label for="retirement-rate">Employee retirement contribution</label><select id="retirement-rate"><option value="0">0% (not enrolled)</option><option value="2">2% of gross</option><option value="4">4% of gross</option><option value="6">6% of gross</option></select></div><div class="field"><label for="health-plan">Health plan ($2 per paid day)</label><select id="health-plan"><option value="no">No enrollment</option><option value="yes">Enrolled</option></select></div><p>Employer matches retirement contributions up to 3% of gross wages.</p><button data-action="set-benefits">Save benefit elections</button></div><div class="sub"><h3>Recent pay statements</h3><div id="paystubs" class="list"></div></div></section>
<section class="panel" data-area="work" data-panel="Workplace &amp; attendance"><h2>Workplace &amp; attendance</h2><p id="attendance-info">Choose a job first.</p><div id="attendance-panel" hidden><p id="shift-info"></p><div class="buttonrow"><button class="secondary" data-action="clock-in">Clock in</button><button class="secondary" data-action="clock-out">Clock out</button><button class="secondary" data-action="call-out">Call out unpaid</button></div><div class="sub"><p id="leave-info"></p><div class="buttonrow"><button class="secondary" data-action="use-pto">Use PTO</button><button class="secondary" data-action="use-sick">Use sick leave</button><button class="secondary" id="attendance-mode" data-action="attendance-mode">Switch attendance mode</button></div></div></div></section>
<section class="panel" data-area="work" data-panel="Career development"><h2>Career development</h2><div id="career-empty"><p>Employment unlocks training and periodic reviews.</p></div><div id="career-progress" hidden><p id="career-experience"></p><p id="career-training"></p><p id="career-school"></p><p id="career-raise"></p><p id="career-promotion"></p><p id="review-date"></p><div class="buttonrow"><button class="secondary" data-action="train">Job training</button><button class="secondary" data-action="study">Job qualification</button><button class="secondary" data-action="raise">Request raise</button><button class="secondary" data-action="promotion">Request promotion</button></div></div><div id="manager" class="sub" hidden><h3>Management responsibilities</h3><p id="manager-info"></p><div class="scrolltable"><table><thead><tr id="roster-header"><th>Staff</th></tr></thead><tbody id="roster"></tbody></table></div><button data-action="approve-schedule">Approve generated schedule</button><p class="muted">Preview staff are simulated, not other players.</p></div></section>
<section class="panel" data-area="work" data-panel="College &amp; education"><h2>College &amp; education</h2><p>Professional occupations require the relevant completed degree. Programs have one study day per 24 hours.</p><div class="field"><label for="program">College program</label><select id="program"></select><p id="program-info"></p></div><div class="buttonrow"><button data-action="college-enroll">Enroll</button><button class="secondary" data-action="college-study">Study</button></div><div class="sub"><h3>Education record</h3><div id="degrees" class="list"></div></div></section>
<section class="panel" data-area="money" data-panel="Banking &amp; payments"><h2>Banking &amp; payments</h2><div class="field"><label for="product">Open a bank account</label><select id="product"></select><p id="product-info"></p></div><button data-action="open-account">Open selected account</button><div class="sub"><div class="field"><label for="account">Your accounts</label><select id="account"></select></div><div id="accounts" class="list"></div><div class="field"><label for="amount">Transfer amount (simulated dollars)</label><input id="amount" type="number" inputmode="decimal" min="0.01" step="0.01" value="25"></div><div class="buttonrow"><button class="secondary" data-action="deposit">Deposit cash</button><button class="secondary" data-action="withdraw">Withdraw cash</button></div></div><div class="sub"><h3 id="card-balance"></h3><button class="secondary" data-action="withdraw-card" style="margin-top:7px">Withdraw card amount</button></div><div class="sub"><h3 id="check-balance"></h3><button class="secondary" data-action="cash-check" style="margin-top:7px">Cash outstanding checks</button></div></section>
<section class="panel" data-area="business" data-panel="Business ownership"><h2>Business ownership</h2><p>Register a local company with your own available cash. Company capital is separate from personal funds.</p><div class="field"><label for="business-name">Company name</label><input id="business-name" maxlength="40" placeholder="Your company name"></div><div class="field"><label for="industry">Industry</label><select id="industry"></select></div><div class="field"><label for="business-amount">Capital amount (simulated dollars)</label><input id="business-amount" inputmode="decimal" placeholder="100.00"></div><button data-action="found-business">Register business</button><div class="sub"><h3>Your companies</h3><div id="owned-businesses" class="list"></div><div class="field"><label for="owned-business">Select company</label><select id="owned-business"></select></div><div class="buttonrow"><button class="secondary" data-action="business-contribute">Contribute capital</button><button class="secondary" data-action="business-draw">Owner draw</button></div><div class="field"><label for="business-positions">Total employee positions (0–20)</label><input type="number" id="business-positions" min="0" max="20" value="0"></div><button class="secondary" data-action="business-hiring">Update hiring capacity</button><div class="sub"><h3>Actual employees</h3><div id="business-staff" class="list"></div><div class="field"><label for="employee-select">Employee</label><select id="employee-select"></select></div><div class="field"><label for="termination-reason">Termination reason</label><select id="termination-reason"><option value="layoff">Layoff</option><option value="performance">Performance</option><option value="attendance">Attendance</option><option value="other">Other</option></select></div><button class="secondary" data-action="business-terminate">Terminate employment</button></div><div class="sub"><h3>Storefront</h3><div class="field"><label for="stock-quantity">Wholesale order quantity</label><input id="stock-quantity" type="number" min="1" max="100" value="1"></div><button class="secondary" data-action="stock-business">Purchase wholesale stock</button><div class="field"><label for="store-price">Retail price per item ($)</label><input id="store-price" inputmode="decimal" placeholder="10.00"></div><button class="secondary" data-action="price-business">Set sale price</button></div><div class="sub"><button class="secondary" data-action="business-close">Close company and return remaining funds</button></div></div></section>
<section class="panel" data-area="business" data-panel="City economy"><h2>City economy</h2><p id="city-economy-status"></p><button id="refresh-market" class="secondary">Refresh city economy</button><div class="sub"><h3>Local employers &amp; available positions</h3><div id="employer-market" class="list"></div></div><div class="sub"><h3>Registered businesses</h3><div id="business-market" class="list"></div></div></section>
<section class="panel" data-area="business" data-panel="Local marketplace"><h2>Local marketplace</h2><p id="shop-info"></p><div class="field"><label for="shop-business">Shop</label><select id="shop-business"></select></div><div class="field"><label for="shop-quantity">Quantity</label><input id="shop-quantity" type="number" min="1" max="100" value="1"></div><button data-action="buy-goods">Purchase goods</button><div class="sub"><h3>City essentials</h3><div class="buttonrow"><button class="secondary" data-action="buy-meal">Buy meal ($10)</button><button class="secondary" data-action="buy-supplies">Buy supplies ($15)</button></div></div><div class="sub"><h3>Personal inventory</h3><div id="inventory" class="list"></div><div class="field"><label for="inventory-item">Item to use</label><select id="inventory-item"></select></div><button class="secondary" data-action="consume-goods">Use selected item</button></div></section>
<section class="panel" data-area="business" data-panel="Inter-city marketplace"><h2>Inter-city marketplace</h2><p>Order from businesses in other cities. Freight, import duties, and delivery times are quoted before payment.</p><div class="field"><label for="trade-city">Supplier city</label><select id="trade-city"></select></div><div class="field"><label for="trade-quantity">Quantity (1–20)</label><input id="trade-quantity" type="number" min="1" max="20" value="1"></div><button id="trade-load" class="secondary">Load offers</button><div class="field"><label for="trade-supplier">Business</label><select id="trade-supplier"></select></div><p id="trade-quote">Choose a city, then load current offers.</p><button id="trade-order">Place order</button><div class="sub"><h3>My orders &amp; deliveries</h3><div id="trade-orders" class="list"></div></div><div class="sub"><h3>Remote customer sales</h3><div id="trade-sales" class="list"></div></div></section>
<section class="panel" data-area="home" data-panel="Account &amp; security"><h2>Account &amp; security</h2><p id="account-info"></p><form id="email-link-form" class="auth-link-form"><h3>Add email login</h3><div class="field"><label for="email-link-email">Email address</label><input id="email-link-email" type="email" autocomplete="username" maxlength="254" required></div><div class="field"><label for="email-link-password">Password</label><input id="email-link-password" type="password" autocomplete="new-password" minlength="15" maxlength="128" required></div><div class="field"><label for="email-link-confirm">Confirm password</label><input id="email-link-confirm" type="password" autocomplete="new-password" minlength="15" maxlength="128" required></div><button type="submit">Protect this citizen</button><p class="auth-note">Your current citizen and progress will be kept. Minimum 15 characters.</p></form><div class="buttonrow"><button class="secondary" id="account-prepare">Create recovery code</button><button class="secondary" id="account-logout" hidden>Sign out</button></div><div class="sub" id="account-pending" hidden><p>Save this code somewhere secure. Use it as a backup if you cannot sign in. Never share it.</p><div class="field"><label for="account-code">Your recovery code</label><textarea id="account-code" readonly rows="3" style="width:100%;font:inherit;overflow-wrap:anywhere"></textarea></div><label><input id="account-saved" type="checkbox"> I have saved my recovery code.</label><div class="buttonrow"><button id="account-activate">Activate recovery code</button></div><p>Setup expires in ten minutes. Activating a new code replaces any previous code.</p></div></section><section class="panel" data-area="home" data-panel="Housing &amp; daily needs"><h2>Housing &amp; daily needs</h2><p id="home-info"></p><p id="needs-info"></p><div class="sub"><h3>Wellness</h3><p id="health-info"></p><button class="secondary" data-action="medical-visit">Visit the clinic</button></div><div class="field"><label for="rental">Available rentals</label><select id="rental"></select></div><div class="buttonrow"><button data-action="rent-home">Sign monthly lease</button><button class="secondary" data-action="pay-rent">Pay rent arrears</button><button class="secondary" data-action="leave-home">End lease</button></div></section>
<section class="panel" data-area="money" data-panel="Unemployment support"><h2>Unemployment support</h2><p id="unemployment-info"></p><p>Recent layoffs after at least seven completed employment days may qualify for four treasury-funded weekly benefits, up to $200 each.</p><div class="buttonrow"><button data-action="claim-unemployment">Apply for benefits</button><button class="secondary" data-action="cancel-unemployment">End claim</button></div></section>
<section class="panel" data-area="money" data-panel="Credit &amp; loans"><h2>Credit &amp; loans</h2><p id="credit-info"></p><div class="field"><label for="lender">Lender</label><select id="lender"></select></div><div class="field"><label for="loan-amount">Requested principal ($100 minimum)</label><input id="loan-amount" inputmode="decimal" placeholder="500.00"></div><div class="field"><label for="loan-term">Term</label><select id="loan-term"><option value="3">3 months</option><option value="6">6 months</option><option value="12">12 months</option></select></div><p>Requires a bank account, sufficient simulated credit, 7 completed employment days and qualifying income. Monthly installments are automatically charged to cash.</p><button data-action="apply-loan">Apply for personal loan</button><div class="sub"><h3>Loans and payment history</h3><div id="loan-list" class="list"></div><div class="field"><label for="loan-select">Outstanding loan</label><select id="loan-select"></select></div><div class="field"><label for="repay-amount">Manual repayment ($)</label><input id="repay-amount" inputmode="decimal"></div><button class="secondary" data-action="repay-loan">Make payment</button></div></section>
<section class="panel" data-area="money" data-panel="Investments"><h2>Investments</h2><p>City bonds mature in 30 days at a simulated 3% return, subject to treasury funding.</p><div class="field"><label for="bond-amount">Invest from cash ($100 minimum)</label><input id="bond-amount" inputmode="decimal" placeholder="100.00"></div><button data-action="buy-bond">Subscribe to city bond</button><div class="sub"><div id="bond-list" class="list"></div><div class="field"><label for="bond-select">Outstanding bond</label><select id="bond-select"></select></div><button class="secondary" data-action="redeem-bond">Redeem matured bond</button></div></section>
<section class="panel" data-area="government" data-panel="Residency &amp; immigration"><h2>Residency &amp; immigration</h2><p id="residency-info"></p><div class="field"><label for="destination">Destination city</label><select id="destination"></select></div><p>Filing fees and processing times depend on the destination’s enacted residency law and international agreements. <button class="secondary" id="residency-quote" type="button">Check current terms</button> <span id="residency-quote-info"></span> Move after approval and resolution of local obligations.</p><div class="buttonrow"><button data-action="apply-residency">Apply for residency</button><button class="secondary" data-action="cancel-residency">Cancel application</button><button class="secondary" data-action="relocate">Relocate with approved permit</button></div><div class="sub"><button class="secondary" data-action="naturalize">Apply for citizenship ($100, after 30 days abroad)</button></div></section>
<section class="panel wide" data-area="government" data-panel="State &amp; national government"><div class="section-heading"><div><h2>State &amp; national government</h2><p>Vote alongside citizens in other cities. State residents elect governors; national citizens elect presidents and vote on immigration laws and treaties.</p></div><button class="secondary" id="civic-refresh">Connect / refresh</button></div><div id="civic-content" hidden><div id="civic-jurisdictions" class="overview-grid"></div><div class="sub"><h3>Introduce a ballot</h3><div class="field"><label for="civic-scope">Your eligible jurisdiction</label><select id="civic-scope"></select></div><div class="buttonrow"><button id="civic-election">Call election</button></div><div class="field"><label for="civic-policy">Residency law</label><select id="civic-policy"></select></div><button id="civic-residency" class="secondary">Propose residency law</button><div class="field"><label for="civic-partner">Foreign treaty partner</label><select id="civic-partner"></select></div><div class="field"><label for="civic-decision">Treaty action</label><select id="civic-decision"><option value="ratify">Ratify mobility agreement</option><option value="withdraw">Withdraw from agreement</option></select></div><button class="secondary" id="civic-treaty">Propose treaty vote</button></div><div class="sub"><h3>International agreements</h3><div id="civic-treaties" class="communication-list"></div></div><div class="sub"><h3>Ballots &amp; election results</h3><div id="civic-ballots" class="communication-list"></div></div></div></section><section class="panel" data-area="government" data-panel="City government"><h2>City government</h2><p id="government-info"></p><div class="field"><label for="tax-percent">Proposed payroll tax (%)</label><input id="tax-percent" type="number" min="5" max="25" value="10"></div><div class="buttonrow"><button data-action="propose-tax">Start tax referendum</button><button class="secondary" data-action="start-election">Call mayoral election</button></div><div class="sub"><h3>Ballots &amp; results</h3><div id="ballot-list" class="list"></div><div class="field"><label for="ballot">Active ballot</label><select id="ballot"></select></div><div class="buttonrow"><button class="secondary" data-action="vote-yes">Vote yes</button><button class="secondary" data-action="vote-no">Vote no</button><button class="secondary" data-action="join-election">Declare candidacy</button></div><div class="field"><label for="candidate">Election candidate</label><select id="candidate"></select></div><div class="buttonrow"><button class="secondary" data-action="vote-election">Vote for candidate</button><button class="secondary" data-action="finalize-ballot">Finalize closed ballot</button></div></div></section>
<section class="panel" data-area="family" data-panel="Family &amp; legal life"><h2>Family &amp; legal life</h2><p id="family-info"></p><div class="field"><label for="person">Local citizen</label><select id="person"></select></div><button data-action="propose-marriage">Propose marriage</button><div class="sub"><h3>Pending marriage proposals</h3><div id="marriage-list" class="list"></div><div class="field"><label for="marriage-request">Incoming proposal</label><select id="marriage-request"></select></div><div class="buttonrow"><button class="secondary" data-action="accept-marriage">Accept</button><button class="secondary" data-action="decline-marriage">Decline</button><button class="secondary" data-action="divorce">End marriage</button></div></div><div class="sub"><h3>Will</h3><p id="will-info"></p><div class="field"><label for="will-percent">Share for selected citizen (%)</label><input id="will-percent" type="number" min="1" max="100" value="100"></div><div class="buttonrow"><button class="secondary" data-action="set-will">Register will</button><button class="secondary" data-action="revoke-will">Revoke will</button></div></div><div class="sub"><h3>Civil claims</h3><div class="field"><label for="claim-kind">Claim type against selected citizen</label><select id="claim-kind"><option value="debt">Debt</option><option value="contract">Contract</option><option value="property">Property</option></select></div><div class="field"><label for="claim-amount">Claimed amount ($), $5 filing fee</label><input id="claim-amount" inputmode="decimal"></div><button class="secondary" data-action="file-claim">File civil claim</button><div id="claim-list" class="list"></div><div class="field"><label for="claim">Open case</label><select id="claim"></select></div><div class="buttonrow"><button class="secondary" data-action="settle-claim">Voluntarily settle</button><button class="secondary" data-action="contest-claim">Contest claim</button><button class="secondary" data-action="withdraw-claim">Withdraw claim</button></div></div></section>
<section class="panel" data-area="home" data-panel="Personal stats &amp; life journal"><h2>Personal stats &amp; life journal</h2><div id="stats" class="list"></div><div class="sub"><h3>Daily life</h3><p id="rest-info"></p><button class="secondary" data-action="rest" style="margin-top:10px">Rest at home</button></div><div class="sub"><h3>Recent activity</h3><ul id="activity" class="activity"></ul></div></section>
</div></div></div><nav class="mobile-dock" aria-label="Quick navigation"><button data-view="overview" aria-label="Life hub"><span>⌂</span>Home</button><button data-view="street" aria-label="Explore streets"><span>⌖</span>Explore</button><button data-view="world-map" aria-label="World map"><span>◈</span>Map</button><button data-view="phone" aria-label="Phone"><span>▣</span>Phone</button><button data-view="calendar" aria-label="Calendar"><span>▦</span>Agenda</button><button data-view="services" aria-label="Services"><span>▤</span>More</button></nav></section></main>
<footer>Powered by FlowEngine · All payroll, banking, education and money are fictional. City-local institutions share finite simulated economies linked by inter-city commerce.</footer>
<script nonce="${nonce}">
'use strict';
${agendaSource}
const byId=id=>document.getElementById(id);
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
const date=n=>n?new Date(n).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}):'—';
const dayNames=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
let world={},citizen=null,busy=false,offset=0,marketData=null,accountProtected=false,accountDetails=null;
// Extension panels share the normal authenticated API, no separate session or
// raw HTML insertion. Each domain describes bounded controls; server parsers
// are authoritative and may reject a displayed action.
let extensionPanels=[],activeView='overview',activePanel='',extensionId=0,selectedCity='',selectedDistrict='center',selectedDate=null,selectedPhoneApp='messages';
function pathAt(obj,path){for(const k of String(path||'').split('.').filter(Boolean)){if(!obj||!Object.hasOwn(obj,k))return undefined;obj=obj[k];}return obj;}
function extensionSource(layer,source){
 if(!source)return undefined;
 const [root,...path]=source.split('.');
 if(root==='world')return pathAt({state:citizen,market:marketData,catalog:world},path.join('.'));
 if(root==='citizen')return pathAt(citizen,path.join('.'));
 return pathAt(root==='state'?citizen?.extensions?.[layer]:root==='market'?marketData?.extensions?.[layer]:null,path.join('.'));
}
function extensionLineList(container,items){
 container.replaceChildren();
 for(const item of Array.isArray(items)?items:[]){
  if(typeof item!=='string')continue;
  const p=document.createElement('p');p.className='extension-summary-line';p.textContent=item;container.append(p);
 }
}
function refreshExtensionOptions(record,initial=false){
 for(const entry of record.inputs){
  const {field,input}=entry;if(field.type!=='select')continue;
  const previous=input.value;
  const from=field.source?extensionSource(record.layer,field.source):field.options;
  const choices=Array.isArray(from)?from:[];
  input.replaceChildren();input.flowOptionTypes=new Map();
  option(input,'',field.placeholder||'Choose…');
  for(const choice of choices.slice(0,150)){
   const value=['string','number','boolean'].includes(typeof choice)?choice:pathAt(choice,field.valueKey||'value')??choice?.id??choice?.handle;
   const label=['string','number','boolean'].includes(typeof choice)?choice:pathAt(choice,field.labelKey||'label')??choice?.name??choice?.title??value;
   if(!['string','number','boolean'].includes(typeof value))continue;
   input.flowOptionTypes.set(String(value),typeof value);option(input,String(value),String(label));
  }
  const selected=initial?String(field.default??''):previous;
  if(Array.from(input.options).some(o=>o.value===selected))input.value=selected;
  // Automatically select a single valid option only, otherwise require explicit choice.
  else if(input.options.length===2)input.value=input.options[1].value;
 }
}
function renderExtensionFields(record){
 record.fields.replaceChildren();record.inputs=[];
 const command=record.section.actions.find(a=>a.action===record.action.value);
 if(!command){record.form.hidden=true;return;}
 record.form.hidden=false;record.submit.textContent=command.label;
 if(command.description){const hint=document.createElement('p');hint.textContent=command.description;record.fields.append(hint);}
 for(const field of command.fields??[]){
  const wrapper=document.createElement('div');wrapper.className='field';
  const label=document.createElement('label'),input=document.createElement(field.type==='select'?'select':'input');
  input.id='extension-field-'+(++extensionId);label.htmlFor=input.id;label.textContent=field.label;
  input.required=field.required!==false;input.name=field.key;
  if(field.type==='number'||field.type==='money'){
   input.type='number';input.step=field.type==='money'?'0.01':'1';
   if(field.min!==undefined)input.min=String(field.min);
   if(field.max!==undefined)input.max=String(field.max);
  }else if(field.type!=='select'){input.type='text';input.maxLength=field.maxLength??500;}
  if(field.placeholder)input.placeholder=field.placeholder;
  if(field.default!==undefined)input.value=String(field.default);
  wrapper.append(label,input);record.fields.append(wrapper);record.inputs.push({field,input});
 }
 refreshExtensionOptions(record,true);
}
function buildExtensionPanels(){
 const dashboard=byId('game-dashboard');if(!dashboard)return;
 for(const group of world.extensions??[])for(const section of group.sections??[]){
  const panel=document.createElement('section');panel.className='panel extension-panel';panel.dataset.area=section.area||'home';panel.dataset.panel=section.title;panel.hidden=activeView!=='all'&&panel.dataset.area!==activeView;
  const h=document.createElement('h2');h.textContent=section.title;
  const description=document.createElement('p');description.textContent=section.description||'';
  const summary=document.createElement('div');summary.className='extension-summary';
  const market=document.createElement('div');market.className='extension-market';
  panel.append(h,description,summary,market);
  const form=document.createElement('form');form.className='sub extension-form';
  const action=document.createElement('select'),label=document.createElement('label');action.id='extension-command-'+(++extensionId);label.htmlFor=action.id;label.textContent='Choose an action';
  for(const cmd of section.actions??[])option(action,cmd.action,cmd.label);
  const fields=document.createElement('div'),submit=document.createElement('button');submit.type='submit';
  form.append(label,action,fields,submit);
  if(section.actions?.length)panel.append(form);
  const record={layer:group.key,section,panel,summary,market,form,action,fields,submit,inputs:[]};
  action.addEventListener('change',()=>renderExtensionFields(record));
  form.addEventListener('submit',async event=>{
   event.preventDefault();if(busy||!citizen)return;
   const command=section.actions.find(a=>a.action===action.value);if(!command)return;
   const payload={action:command.action};
   for(const {field,input} of record.inputs){
    const value=input.value.trim();
    if(!value&&field.required===false)continue;
    if(!value){setStatus('','Complete '+field.label+'.');return;}
    if(field.type==='money'||field.type==='number'){
     const n=Number(value),amount=field.type==='money'?Math.round(n*100):n;
     if(!Number.isSafeInteger(amount)||!Number.isFinite(n)||field.min!==undefined&&n<field.min||field.max!==undefined&&n>field.max){setStatus('','Enter a valid '+field.label+'.');return;}
     payload[field.key]=amount;
    }else if(field.type==='select'&&(field.valueType==='number'||input.flowOptionTypes?.get(value)==='number')){
     const n=Number(value);if(!Number.isSafeInteger(n)){setStatus('','Choose a valid option.');return;}payload[field.key]=n;
    }else if(field.type==='select'&&(field.valueType==='boolean'||input.flowOptionTypes?.get(value)==='boolean'))payload[field.key]=value==='true';
    else payload[field.key]=value;
   }
   if(command.confirm&&!confirm(command.confirm))return;
   lock(true);setStatus('Updating…');
   try{show((await api('/api/action','POST',payload)).citizen);await loadMarket();setStatus('Progress saved.');}
   catch(e){setStatus('',e.message);}
   finally{lock(false);}
  });
  dashboard.append(panel);extensionPanels.push(record);renderExtensionFields(record);
 }
}
function refreshExtensions(){
 for(const record of extensionPanels){
  const state=citizen?.extensions?.[record.layer],market=marketData?.extensions?.[record.layer];
  extensionLineList(record.summary,pathAt(state,record.section.summaryKey||'summary'));
  extensionLineList(record.market,record.section.marketSummaryKey?pathAt(market,record.section.marketSummaryKey):[]);
  refreshExtensionOptions(record);
 }
}

function line(parent,label,value){const div=document.createElement('div'),a=document.createElement('span'),b=document.createElement('strong');a.textContent=label;b.textContent=value;div.append(a,b);parent.append(div);}
function option(select,value,label){const opt=document.createElement('option');opt.value=value;opt.textContent=label;select.append(opt);}
function setStatus(message,error=''){byId('status').textContent=message;byId('error').textContent=error;}
function lock(value){busy=value;document.querySelectorAll('button').forEach(b=>b.disabled=value);if(!value&&citizen){const e=citizen.employment;for(const action of ['change-pay','resign','advance-pay','train','study','raise','promotion'])document.querySelector('[data-action="'+action+'"]').disabled=!e;document.querySelector('[data-action="approve-schedule"]').disabled=!e?.manager||e.manager.approved;for(const action of ['deposit','withdraw'])document.querySelector('[data-action="'+action+'"]').disabled=!Object.keys(citizen.accounts).length;document.querySelector('[data-action="college-study"]').disabled=!citizen.collegeProgram;document.querySelector('[data-action="cash-check"]').disabled=!citizen.checks.balance;document.querySelector('[data-action="withdraw-card"]').disabled=!citizen.payCard;syncMapControls();if(activeView==='street')streetSync();}}
async function api(path,method='GET',data){
 const payloadData=['/api/action','/api/communications','/api/government'].includes(path)&&method==='POST'&&typeof crypto!=='undefined'&&crypto.randomUUID?{...data,commandId:data?.commandId??crypto.randomUUID()}:data;
 const init={method,headers:method==='POST'?{'Content-Type':'application/json'}:{},body:payloadData===undefined?undefined:JSON.stringify(payloadData),credentials:'same-origin'};
 let response;try{response=await fetch(path,init);}catch(error){if(!payloadData?.commandId)throw error;response=await fetch(path,init);}
 const payload=await response.json();if(!response.ok){if(payload.citizen)show(payload.citizen);throw new Error(payload.error||'Request failed.');}return payload;
}
let tradeCatalog=null,tradeHome=null;
function tradeSelection(){
 const row=tradeCatalog?.listings.find(x=>x.id===byId('trade-supplier').value);
 const valid=tradeCatalog?.buyerCity===citizen?.cityId&&tradeCatalog?.supplierCity===byId('trade-city').value&&tradeCatalog?.quantity===Number(byId('trade-quantity').value);
 return valid?row:null;
}
function showTradeQuote(){
 const listing=tradeSelection(),out=byId('trade-quote');
 if(!listing){out.textContent='Choose a city and quantity, then load current offers.';return;}
 const q=listing.quote;out.textContent=listing.product+' · Goods '+money(q.subtotal)+' + freight '+money(q.fee)+' + import duty '+money(q.tariff)+' = '+money(q.total)+' · Delivery after '+q.duration/3600000+' hours.';
}
function showTrade(state){
 if(tradeHome!==state.cityId){
  tradeHome=state.cityId;tradeCatalog=null;
  fillSelect('trade-city',world.cities.filter(c=>c.id!==state.cityId).map(c=>[c.id,c.name+', '+c.state+' · '+c.country]));
  fillSelect('trade-supplier',[]);showTradeQuote();
 }
 const orders=byId('trade-orders'),sales=byId('trade-sales');orders.replaceChildren();sales.replaceChildren();
 for(const order of state.trade?.orders??[]){
  const city=world.cities.find(c=>c.id===order.supplierCity);
  line(orders,order.name+' · '+(city?.name??order.supplierCity)+' · '+order.quantity+' items',money(order.total)+' · '+order.status+(order.due&&order.status==='in-transit'?' · '+date(order.due):'')+(order.error?' · '+order.error:''));
 }
 if(!(state.trade?.orders??[]).length){const p=document.createElement('p');p.textContent='No orders yet.';orders.append(p);}
 for(const sale of state.trade?.sales??[])line(sales,sale.name+' · '+sale.quantity+' items to '+(world.cities.find(c=>c.id===sale.buyerCity)?.name??sale.buyerCity),money(sale.subtotal)+' · '+date(sale.at));
 if(!(state.trade?.sales??[]).length){const p=document.createElement('p');p.textContent='No remote customer sales yet.';sales.append(p);}
}
async function getTradeCatalog(){
 if(!citizen)return;
 const supplierCity=byId('trade-city').value,quantity=Number(byId('trade-quantity').value);
 if(!supplierCity||!Number.isSafeInteger(quantity)||quantity<1||quantity>20)throw Error('Choose a supplier city and quantity from 1 to 20.');
 const data=await api('/api/trade/catalog?buyerCity='+encodeURIComponent(citizen.cityId)+'&supplierCity='+encodeURIComponent(supplierCity)+'&quantity='+quantity);
 tradeCatalog=data;
 fillSelect('trade-supplier',data.listings.map(x=>[x.id,x.name+' · '+x.product+' · '+x.stock+' in stock · '+money(x.quote.total)+' total']));
 showTradeQuote();
 if(!data.listings.length)byId('trade-quote').textContent='No businesses in this city have enough stock for this order.';
}

function employerOptions(){
 const select=byId('employer'),previous=select.value,job=byId('job').value;
 select.replaceChildren();option(select,'','City employer');
 for(const b of marketData?.businesses??[])if(b.industry===job&&(b.positions>b.employees||b.id===citizen?.employerId))option(select,b.id,b.name+' · '+Math.max(0,b.positions-b.employees)+' openings');
 if(Array.from(select.options).some(o=>o.value===previous))select.value=previous;
 else if(Array.from(select.options).some(o=>o.value===citizen?.employerId))select.value=citizen.employerId;
}
function jobInfo(){
 if(!citizen)return;employerOptions();const job=world.jobs.find(j=>j.id===byId('job').value),city=world.cities.find(c=>c.id===citizen.cityId),profile=citizen.careerProfiles[job.id],role=job.roles[profile?.level??0],hourly=Math.floor((role.hourly+(profile?.raises??0)*role.raiseStep)*city.wageIndex/100),degree=world.college.find(p=>p.id===job.degree);
 byId('job-info').textContent=role.title+' · '+(job.basis==='salary'?money(hourly*40)+'/week salary':money(hourly)+'/hour')+' · '+(job.payDays===7?'Weekly':'Biweekly')+(job.bonus&&!profile?.bonusClaimed?' · '+money(job.bonus)+' sign-on bonus':'')+(degree?' · '+degree.degree+(citizen.college[degree.id]?.graduatedAt?' earned':' required'):'');
}
function productInfo(){const product=world.bankProducts.find(p=>p.id===byId('product').value);byId('product-info').textContent=product.type+' · Opening deposit '+money(product.minimum)+' · '+(product.payroll?'Direct deposit accepted':'Savings only in this preview');}
function programInfo(){const p=world.college.find(p=>p.id===byId('program').value);byId('program-info').textContent=p.degree+' · '+p.sessions+' study days · '+money(p.tuition)+' tuition per day';}
function populateAccounts(){
 const account=byId('account'),selected=account.value,paymethod=byId('paymethod');account.replaceChildren();paymethod.replaceChildren();
 for(const a of Object.values(citizen.accounts)){option(account,a.id,a.bank+' — '+a.name);if(a.payroll)option(paymethod,'bank:'+a.id,a.bank+' — '+a.name);}
 option(paymethod,'card','Payroll card');option(paymethod,'check','Paper check');
 if(Object.hasOwn(citizen.accounts,selected))account.value=selected;
 paymethod.value=citizen.payMethod.kind==='bank'?'bank:'+citizen.payMethod.accountId:citizen.payMethod.kind;
 const list=byId('accounts');list.replaceChildren();for(const a of Object.values(citizen.accounts))line(list,a.bank+' · '+a.name,money(a.balance));if(!Object.keys(citizen.accounts).length){const p=document.createElement('p');p.textContent='No bank accounts yet.';list.append(p);}
}
function fillSelect(id,values){
 const s=byId(id),old=s.value;s.replaceChildren();for(const [value,label] of values)option(s,value,label);
 if(Array.from(s.options).some(o=>o.value===old))s.value=old;
}
function shopInfo(){const b=marketData?.businesses.find(x=>x.id===byId('shop-business').value);byId('shop-info').textContent=b?b.product+' · '+money(b.price)+' each · '+b.stock+' in stock':'No stocked local businesses currently available.';}
function candidateOptions(){const b=marketData?.ballots.find(x=>x.id===byId('ballot').value);fillSelect('candidate',(b?.candidates??[]).map(x=>[x.handle,x.name]));}
function showLife(state){
 const l=state.life;
 if(!l)return;
 const finance=state.finance;
 if(finance){
  byId('credit-info').textContent='Simulated credit score: '+finance.score+' / 850 · '+finance.loans.length+' active loans';
  const list=byId('loan-list');list.replaceChildren();
  for(const loan of finance.loans)line(list,loan.lender+' · '+money(loan.remaining)+' remaining · '+money(loan.arrears)+' overdue',money(loan.installment)+' due '+date(loan.nextPaymentAt));
  for(const loan of finance.closed)line(list,loan.lender+' · '+money(loan.principal)+' principal','Paid off '+date(loan.closedAt));
  fillSelect('loan-select',finance.loans.map(x=>[x.id,x.lender+' · '+money(x.remaining)]));
 }
 const place=world.cities.find(c=>c.id===state.cityId);
 const permit=l.permit;
 byId('residency-info').textContent='Citizenship: '+(l.citizenship||place.country)+' · Resident since '+date(l.residenceSince)+(permit?' · Application to '+world.cities.find(c=>c.id===permit.destination)?.name+' · '+(permit.readyAt<=state.serverNow?'Processing complete; eligible to relocate':'Processing until '+date(permit.readyAt)):'');
 fillSelect('destination',world.cities.filter(c=>c.id!==state.cityId).map(c=>[c.id,[c.name,c.state,c.country,c.region].join(' · ')]));
 if(permit)byId('destination').value=permit.destination;
 byId('home-info').textContent=l.home?l.home.name+' · '+money(l.home.rent)+'/month · Next rent '+date(l.home.nextRentAt)+' · Arrears '+money(l.arrears):(state.extensions?.propertyWorld?.properties?.some(p=>p.residential)?'Owned residence registered · See real estate panel':'No rental lease')+' · Arrears '+money(l.arrears);
 byId('needs-info').textContent='Hunger: '+l.hunger+'/100 · Hygiene: '+l.hygiene+'/100';
 byId('health-info').textContent='Wellness: '+(l.health??100)+'/100 · '+((state.healthCoverageUntil??0)>=state.serverNow?'Covered clinic visit: $20 copay':'Uninsured clinic visit: $60');
 const u=l.unemployment;byId('unemployment-info').textContent=u?.active?money(u.weekly)+' weekly · '+u.remaining+' payments left · Next '+date(u.nextDue):state.lastTermination?'Last employment ended: '+state.lastTermination.reason+' · No active claim':'No active claim.';

 const inventory=byId('inventory');inventory.replaceChildren();
 const items=Object.entries(l.inventory).filter(([k,n])=>n>0);
 for(const [key,n] of items)line(inventory,world.jobs.find(j=>j.id===key)?.name??key,String(n));
 fillSelect('inventory-item',items.map(([k,n])=>[k,(world.jobs.find(j=>j.id===k)?.name??k)+' ('+n+')']));
 const bonds=byId('bond-list');bonds.replaceChildren();
 for(const b of l.bonds)line(bonds,money(b.principal)+' principal · Matures '+date(b.maturesAt),money(b.returnAmount));
 fillSelect('bond-select',l.bonds.map(b=>[b.id,money(b.principal)+' · '+date(b.maturesAt)]));
 byId('family-info').textContent=l.spouse?'Married to '+l.spouse.name:'Unmarried';
 byId('will-info').textContent=l.will?l.will.percent+'% designated for '+l.will.beneficiary.name+' · Eligible voluntary legacy cash allocation is available in Family & law.':'No registered will.';
 const requests=byId('marriage-list');requests.replaceChildren();
 for(const r of l.marriageRequests)line(requests,r.incoming?'Proposal from '+r.from.name:'Proposal to '+r.to.name,'Pending');
 fillSelect('marriage-request',l.marriageRequests.filter(r=>r.incoming).map(r=>[r.id,r.from.name]));
 const claims=byId('claim-list');claims.replaceChildren();
 for(const r of l.claims)line(claims,r.kind+' · '+r.claimant.name+' vs '+r.respondent.name+' · '+money(r.amount),r.status);
 fillSelect('claim',l.claims.filter(r=>['filed','contested'].includes(r.status)).map(r=>[r.id,r.kind+' · '+money(r.amount)+' · '+(r.incoming?'Respondent':'Claimant')]));
}
function updateBusinessStaff(){
 const b=citizen?.businesses?.find(x=>x.id===byId('owned-business').value),staff=b?.staff??[];
 const list=byId('business-staff');list.replaceChildren();
 for(const row of staff)line(list,row.name+' · '+row.title+' · '+row.attendanceWarnings+' warnings',row.performance+'% performance');
 fillSelect('employee-select',staff.map(x=>[x.handle,x.name+' · '+x.title]));
}
function showBusinesses(state){
 const list=byId('owned-businesses'),select=byId('owned-business'),selected=select.value;
 list.replaceChildren();select.replaceChildren();
 for(const b of state.businesses??[]){line(list,b.name+' · '+b.employees+'/'+b.positions+' employees · Payroll buffer '+money(b.payrollBuffer)+' · '+b.stock+' '+b.product+' @ '+money(b.price),money(b.balance));option(select,b.id,b.name);}
 if(!select.options.length){const p=document.createElement('p');p.textContent='You do not own a company yet.';list.append(p);}
 if(Array.from(select.options).some(o=>o.value===selected))select.value=selected;updateBusinessStaff();
}
async function loadMarket(){
 if(!citizen)return;
 const market=await api('/api/market?city='+encodeURIComponent(citizen.cityId));marketData=market;employerOptions();
 fillSelect('shop-business',market.businesses.filter(b=>b.stock>0).map(b=>[b.id,b.name+' · '+b.product]));shopInfo();
 fillSelect('lender',market.lenders.map(b=>[b.id,b.name+' · credit '+b.minScore+' · annual flat rate '+b.annualRate+'% · savings '+(b.savingsBps/100).toFixed(2)+'% nominal/yr']));
 fillSelect('rental',market.rentals.filter(r=>r.available>0).map(r=>[r.id,r.name+' · '+money(r.rent)+'/mo + '+money(r.deposit)+' deposit']));
 fillSelect('person',market.directory.filter(p=>p.handle!==citizen.life?.person?.handle).map(p=>[p.handle,p.name+' · '+p.handle.slice(0,6)]));
 fillSelect('ballot',market.ballots.filter(b=>!b.result).map(b=>[b.id,b.kind==='tax'?'Tax '+b.value+'%':'Mayoral election']));candidateOptions();
 const ballots=byId('ballot-list');ballots.replaceChildren();for(const b of market.ballots)line(ballots,(b.kind==='tax'?'Tax '+b.value+'%':'Mayoral election')+' · '+b.totalVotes+' votes',b.result??'Closes '+date(b.closes));
 byId('government-info').textContent='Payroll tax: '+market.taxPercent+'% · '+(market.mayor?'Mayor '+market.mayor.name:'No sitting mayor');
 byId('city-economy-status').textContent=market.citizens+' registered citizens · Treasury '+money(market.treasury);
 const employers=byId('employer-market'),businesses=byId('business-market');employers.replaceChildren();businesses.replaceChildren();
 for(const e of market.employers)line(employers,e.name+' · '+Math.max(0,e.capacity-e.employees)+' openings',money(e.budget));
 for(const b of market.businesses)line(businesses,b.name,world.jobs.find(j=>j.id===b.industry).name+' · '+Math.max(0,b.positions-b.employees)+' openings');
 refreshExtensions();renderAgenda();streetSync();
}
let civic=null,civicIdentity=null;
function renderCivic(){
 const key=citizen?citizen.life.person.handle+':'+citizen.cityId+':'+citizen.life.citizenship:null;
 if(key!==civicIdentity){civic=null;civicIdentity=key;}
 byId('civic-content').hidden=!civic;if(!civic)return;
 const cards=byId('civic-jurisdictions');cards.replaceChildren();
 for(const j of civic.jurisdictions){
  const p=civic.policies.find(x=>x.id===j.policy),card=document.createElement('div');card.className='overview-card';
  const title=document.createElement('h3');title.textContent=j.level==='country'?'Country':'State';
  const name=document.createElement('strong');name.textContent=j.name;
  const leader=document.createElement('p');leader.textContent=j.leader?j.leader.title+' '+j.leader.name+' · term ends '+date(j.leader.termEnds):'No elected leader';
  const law=document.createElement('p');law.textContent=p.name+' · '+money(j.level==='country'?p.countryFee:p.stateFee)+' · '+(j.level==='country'?p.countryDays:p.stateDays)+' days';
  card.append(title,name,leader,law);if(j.eligible){const note=document.createElement('small');note.textContent='You may participate';card.append(note);}cards.append(card);
 }
 fillSelect('civic-scope',civic.jurisdictions.filter(x=>x.eligible).map(j=>[j.id,j.name+' · '+j.level]));
 fillSelect('civic-policy',civic.policies.map(p=>[p.id,p.name+' — domestic '+money(p.stateFee)+' / '+p.stateDays+'d; foreign '+money(p.countryFee)+' / '+p.countryDays+'d']));
 updateTreatyPartners();
 const treaties=byId('civic-treaties');treaties.replaceChildren();
 for(const t of civic.treaties)commCard(treaties,t.a+' ↔ '+t.b,t.active?'Mobility agreement active: reduced residency fee and shorter processing.':'Awaiting ratification by both countries.',t.a+' '+(t.aApproved?'ratified':'not ratified')+' · '+t.b+' '+(t.bApproved?'ratified':'not ratified'));
 const ballots=byId('civic-ballots');ballots.replaceChildren();
 for(const b of civic.ballots){
  const j=civic.jurisdictions.find(x=>x.id===b.scope),caption=b.kind==='election'?j.office+' election':b.kind==='residency'?'Residency law: '+b.value:'Treaty: '+b.value.decision+' '+b.value.partner;
  const info=b.result?'Result: '+b.result+(b.tally.length?' · '+b.tally.map(t=>(b.candidates.find(c=>c.handle===t.choice)?.name??t.choice)+': '+t.votes).join(' · '):''):b.phase==='nominations'?'Nominations close '+date(b.voteOpens):'Voting closes '+date(b.closes)+' · '+b.totalVotes+' votes';
  const buttons=commCard(ballots,j.name+' · '+caption,info,b.myVote?'Your vote is recorded.':b.eligible?'Eligible to participate':'Not in your electorate');
  if(!b.eligible||b.result)continue;
  if(b.kind==='election'&&b.phase==='nominations')commButton(buttons,'Run for office',()=>{void civicAction({action:'wg-nominate',ballot:b.id});});
  else if(b.phase==='voting'&&!b.myVote){
   if(b.kind==='election')for(const c of b.candidates)commButton(buttons,'Vote for '+c.name,()=>{if(confirm('Cast your vote for '+c.name+'?'))void civicAction({action:'wg-vote',ballot:b.id,choice:c.handle});});
   else for(const choice of ['yes','no'])commButton(buttons,'Vote '+choice,()=>{if(confirm('Cast your '+choice+' vote?'))void civicAction({action:'wg-vote',ballot:b.id,choice});});
  }
 }
 if(!civic.ballots.length)commCard(ballots,'No state or national ballots yet','Eligible citizens may introduce a new ballot.');renderAgenda();
}
function updateTreatyPartners(){
 if(!civic)return;const selected=civic.jurisdictions.find(j=>j.id===byId('civic-scope').value);
 fillSelect('civic-partner',civic.jurisdictions.filter(j=>j.level==='country'&&j.country!==selected?.country).map(j=>[j.country,j.name]));
 byId('civic-treaty').hidden=selected?.level!=='country';
}
async function connectCivic(){
 if(busy||!citizen)return;lock(true);try{const data=await api('/api/government');civicIdentity=citizen.life.person.handle+':'+citizen.cityId+':'+citizen.life.citizenship;civic=data.government;renderCivic();setStatus('Government registry updated.');}catch(e){setStatus('',e.message);}finally{lock(false);}
}
async function civicAction(action){
 if(busy||!citizen)return;lock(true);try{civic=(await api('/api/government','POST',action)).government;renderCivic();setStatus('Civic action recorded.');}catch(e){setStatus('',e.message);}finally{lock(false);}
}
let communications=null;
function applyView(){
 for(const button of document.querySelectorAll('[data-view]'))button.setAttribute('aria-pressed',String(button.dataset.view===activeView&&(!button.dataset.focus||!activePanel||button.dataset.focus===activePanel)));
 const panels=Array.from(document.querySelectorAll('[data-area]'));
 for(const panel of panels)panel.hidden=activeView!=='all'&&(panel.dataset.area!==activeView||!!activePanel&&panel.dataset.panel!==activePanel);
 const tabs=byId('service-tabs');tabs.replaceChildren();
 const scoped=['work','money','business','home','government','family','phone','street'].includes(activeView);
 tabs.hidden=!scoped;
 if(scoped){
  const labels=[['','All sections'],...panels.filter(p=>p.dataset.area===activeView&&p.dataset.panel).map(p=>[p.dataset.panel,p.dataset.panel])];
  for(const [value,label] of labels){const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=label;b.setAttribute('aria-pressed',String(activePanel===value));b.addEventListener('click',()=>{activePanel=value;applyView();});tabs.append(b);}
 }
}
function navigate(view,panel=''){
 if(activeView==='street'&&view!=='street')streetStop();activeView=view;activePanel=panel;
 applyView();
 if(activeView==='phone'&&citizen?.extensions?.mobile?.active&&!communications)void connectPhone();
 if(activeView==='government'&&!civic)void connectCivic();
 if(activeView==='world-map')renderMap();
 if(activeView==='street')streetSync();
 if(activeView==='calendar')renderAgenda();
 if(typeof window!=='undefined')window.scrollTo({top:0,behavior:'instant'});
}
${visualPortal}
const streetFootprints=${JSON.stringify(BUILDINGS)},streetDefaultAvatar=${JSON.stringify(DEFAULT_AVATAR)},streetDefaultCatalog=${JSON.stringify(explorationMarket())};
${streetPortal}
function showOverview(state){
 const e=state.employment,home=state.life?.home,m=state.extensions?.mobile,c=world.cities.find(x=>x.id===state.cityId);
 byId('overview-date').textContent=date(state.serverNow);
 byId('hero-title').textContent='Welcome, '+state.name;
 byId('hero-place').textContent=(c?.name??state.cityId)+' · '+(c?.country??'')+' · '+(marketData?.extensions?.propertyWorld?.weather??'Your new day');
 for(const [id,v] of [['energy',state.energy],['food',100-(state.life?.hunger??0)],['health',state.life?.health??100]]){
  const bar=byId(id+'-meter'),value=Math.max(0,Math.min(100,v));if(bar.style)bar.style.width=value+'%';bar.className=value<30?'low':'';byId(id+'-meter-value').textContent=value+'%';
 }
 renderStarter();
 byId('overview-job').textContent=e?e.title:'Looking for work';
 byId('overview-pay').textContent=e?'Next payday: '+date(state.payroll?.nextPayAt):'Explore available entry-level jobs.';
 byId('overview-home').textContent=home?home.name||'Rented home':state.extensions?.propertyWorld?.properties?.length?'Property owner':'No current lease';
 byId('overview-needs').textContent='Energy '+state.energy+'% · Hunger '+(state.life?.hunger??0)+'%';
 byId('overview-phone').textContent=m?.device?.name??'No phone';
 byId('overview-mobile-plan').textContent=m?.active?'Service active':'Visit the phone shop';
 byId('overview-location').textContent=c?.name??state.cityId;
 byId('overview-city').textContent=[c?.state,c?.country].filter(Boolean).join(' · ');
 const list=byId('overview-activity');list.replaceChildren();
 for(const a of (state.activity??[]).slice(0,5)){const li=document.createElement('li'),t=document.createElement('small'),p=document.createElement('span');t.textContent=date(a.at);p.textContent=a.text;li.append(t,p);list.append(li);}
}
function commButton(parent,label,handler){
 const b=document.createElement('button');b.className='secondary';b.type='button';b.textContent=label;b.addEventListener('click',handler);parent.append(b);return b;
}
function commCard(parent,heading,body,meta,style=''){
 const el=document.createElement('div');el.className='message-card '+style;const h=document.createElement('strong');h.textContent=heading;el.append(h);
 if(body){const p=document.createElement('p');p.textContent=body;el.append(p);}
 if(meta){const m=document.createElement('small');m.textContent=meta;el.append(m);}
 const buttons=document.createElement('div');buttons.className='buttonrow';el.append(buttons);parent.append(el);return buttons;
}
function reportControls(parent,action,target){
 const pick=document.createElement('select');pick.setAttribute('aria-label','Report reason');for(const [value,label] of [['spam','Spam'],['harassment','Harassment'],['privacy','Privacy'],['other','Other']])option(pick,value,label);parent.append(pick);
 commButton(parent,'Report',()=>{if(confirm('Submit this item for game moderation review?'))void commAction({action,target,reason:pick.value});});
}
function renderCommunications(){
 const m=citizen?.extensions?.mobile,active=!!m?.active;
 if(!active||communications?.number!==m?.number)communications=null;
 byId('phone-number-box').hidden=!m?.number;byId('phone-number').textContent=m?.number??'';
 byId('phone-info').textContent=active?m.plan.name+' · Active until '+date(m.plan.paidThrough):m?.device?'Mobile service inactive.':'No smartphone owned.';
 byId('phone-quota').textContent=communications?communications.remainingMessages+' messages · '+communications.remainingPosts+' posts · '+(communications.remainingCalls??0)+' call invitations remaining.':'';
 byId('phone-apps').hidden=!communications;byId('phone-disconnected').hidden=!!communications;
 byId('phone-disconnected').textContent=active?'Connect to check messages and open Commonline.':'Buy a phone and activate a prepaid plan in the phone shop below.';
 renderPhoneTabs();renderCalls();renderAgenda();if(!communications)return;
 const data=communications;byId('message-privacy').value=data.messagePrivacy;byId('phone-unread').textContent=data.unread?'· '+data.unread+' unread':'';
 const list=byId('message-list');list.replaceChildren();
 for(const m of data.messages){
  const peer=m.outgoing?m.recipient:m.sender,contact=data.contacts.find(c=>c.number===peer),buttons=commCard(list,(m.outgoing?'To ':'From ')+(contact?.alias??peer),m.text,date(m.at)+(m.readAt?' · Read':m.outgoing?' · Sent':' · Unread'),m.outgoing?'outgoing':'');
  if(m.hasImage)attachImageControl(buttons,m.id);commButton(buttons,'Reply',()=>{byId('message-number').value=peer;});
  if(!m.outgoing&&!m.readAt)commButton(buttons,'Mark read',()=>{void commAction({action:'read-message',target:m.id});});
  if(!m.outgoing)reportControls(buttons,'report-message',m.id);
 }
 if(!data.messages.length)commCard(list,'No messages yet','Enter another citizen’s virtual number to start a conversation.');
 const contacts=byId('contact-list');contacts.replaceChildren();
 for(const c of data.contacts){const b=commCard(contacts,c.alias,c.number);commButton(b,'Message',()=>{byId('message-number').value=c.number;});commButton(b,'Remove',()=>{void commAction({action:'remove-contact',number:c.number});});}
 const blocks=byId('block-list');blocks.replaceChildren();
 for(const b of data.blocks){const buttons=commCard(blocks,'Blocked',b.number??'@'+b.username);commButton(buttons,'Unblock',()=>{void commAction(b.number?{action:'unblock-number',number:b.number}:{action:'unblock-user',username:b.username});});}
 byId('social-registration').hidden=!!data.profile;byId('social-account').hidden=!data.profile;
 if(!data.profile)return;
 byId('social-profile').textContent='@'+data.profile.username+' · '+data.profile.followers+' followers · '+data.profile.following.length+' following';
 byId('social-profile-bio').textContent=data.profile.bio;
 byId('social-new-bio').value=data.profile.bio;
 const follows=byId('following-list');follows.replaceChildren();
 for(const username of data.profile.following){const b=commCard(follows,'@'+username);commButton(b,'Unfollow',()=>{void commAction({action:'unfollow',username});});}
 const feed=byId('social-feed');feed.replaceChildren();
 for(const p of data.feed){
  const thread=document.createElement('div');thread.className='post-thread';feed.append(thread);const b=commCard(thread,'@'+p.username,p.text,date(p.at)+' · '+p.visibility+' · '+p.likes+' likes');
  if(p.hasImage)attachImageControl(b,p.id);commButton(b,p.liked?'Unlike':'Like',()=>{void commAction({action:p.liked?'unlike-post':'like-post',target:p.id});});
  if(p.own)commButton(b,'Delete',()=>{if(confirm('Delete this post?'))void commAction({action:'delete-post',target:p.id});});
  else{
   if(!data.profile.following.includes(p.username))commButton(b,'Follow',()=>{void commAction({action:'follow',username:p.username});});
   commButton(b,'Block',()=>{if(confirm('Block this social account?'))void commAction({action:'block-user',username:p.username});});reportControls(b,'report-post',p.id);
  }
  for(const c of p.comments??[]){
   const buttons=commCard(thread,'@'+c.username,c.text,date(c.at),'comment');
   if(c.own)commButton(buttons,'Delete comment',()=>{if(confirm('Delete this comment?'))void commAction({action:'delete-comment',target:c.id});});
   else reportControls(buttons,'report-comment',c.id);
  }
  const reply=document.createElement('textarea');reply.rows=2;reply.maxLength=280;reply.placeholder='Write a comment';reply.setAttribute('aria-label','Comment on post by '+p.username);
  const controls=document.createElement('div');controls.className='comment-compose';controls.append(reply);
  commButton(controls,'Reply',()=>{if(reply.value.trim())void commAction({action:'comment-post',target:p.id,text:reply.value});});thread.append(controls);
 }
 if(!data.feed.length)commCard(feed,'No visible posts yet','Share your first update or follow another citizen.');
}
async function connectPhone(){
 if(busy||!citizen)return;
 lock(true);try{const result=await api('/api/communications');communications=result.communications;renderCommunications();setStatus('Mobile network connected.');}catch(e){communications=null;renderCommunications();setStatus('',e.message);}finally{lock(false);}
}
async function commAction(action){
 if(busy||!citizen)return false;lock(true);try{const result=await api('/api/communications','POST',action);communications=result.communications;renderCommunications();setStatus('Saved.');return true;}catch(e){setStatus('',e.message);return false;}finally{lock(false);}
}
function showAccount(state){
 const signed=!!accountDetails?.signedIn;
 byId('auth-options').hidden=signed;byId('auth-signed').hidden=!signed;byId('account-recover-form').hidden=signed;
 byId('auth-signed-info').textContent=signed?'Signed in'+(accountDetails.email?' as '+accountDetails.email:'')+'. Create your citizen below.':'';
 if(!state){accountProtected=signed;byId('account-pending').hidden=true;byId('account-code').value='';return;}
 if(typeof state.accountProtected==='boolean')accountProtected=state.accountProtected;
 byId('account-info').textContent=accountDetails?.email?'Email login: '+accountDetails.email+' (not verified). '+(accountDetails.hasRecovery?'Recovery code enabled.':'Create a backup recovery code.') : accountProtected?'Protected account. Sign in using your saved recovery code, or add email login below.':'Guest account. Add an email login to keep your citizen across devices.';
 byId('email-link-form').hidden=!!accountDetails?.email;
 byId('account-prepare').textContent=accountDetails?.hasRecovery?'Replace recovery code':'Create recovery code';
 byId('account-logout').hidden=!accountProtected;
}
async function reloadCitizen(){
 const result=await api('/api/citizen');accountDetails=result.account??null;show(result.citizen);
}
function show(state){
 citizen=state;byId('onboarding').hidden=!!state;byId('game').hidden=!state;showAccount(state);if(!state){communications=null;civic=null;civicIdentity=null;activeView='overview';activePanel='';selectedCity='';selectedDate=null;streetStop();streetKey='';streetCatalog=null;return;}offset=state.serverNow-Date.now();
 const city=world.cities.find(c=>c.id===state.cityId),e=state.employment;
 byId('citizen-name').textContent=state.name;byId('citizen-place').textContent=[city.name,city.state,city.country,city.region].join(' · ');byId('cash').textContent=money(state.cash);byId('bank').textContent=money(state.bank);byId('energy').textContent=state.energy+'%';byId('rep').textContent=state.reputation;
 byId('career-title').textContent=e?e.title:'Unemployed';byId('career-pay').textContent=e?(state.employerName||e.occupation)+' · '+(e.basis==='salary'?money(e.weeklySalary)+'/week salary':money(e.hourly)+'/hour'):'Choose an entry-level job.';
 byId('career-performance').textContent=e?'Performance: '+e.performance+'/100':'';
 byId('career-gains').textContent=e?'Daily stats: '+Object.entries(e.gains).map(([k,v])=>world.stats[k]+' +'+v).join(' · '):'';
 if(e)byId('job').value=e.jobId;jobInfo();populateAccounts();
 for(let i=0;i<7;i++)byId('avail'+i).value=state.availability[i];
 const week=byId('week');week.replaceChildren();
 byId('schedule-info').textContent=e?e.weeklyHours+' scheduled hours this week · '+e.hoursWorked+' completed hours. Overtime after 40 hours for hourly jobs.':'Availability determines future scheduled hours.';
 if(e)for(let i=0;i<7;i++){const d=document.createElement('div'),label=document.createElement('small'),value=document.createElement('b');label.textContent=dayNames[new Date(e.weekStartAt+i*86400000).getUTCDay()];value.textContent=e.schedule[i]+'h';d.append(label,value);week.append(d);}
 byId('payroll-empty').hidden=!!e;byId('payroll').hidden=!e;
 if(e){byId('payroll-frequency').textContent=(e.payDays===7?'Weekly':'Biweekly')+' · '+state.payMethodLabel;byId('payroll-date').textContent='Next paycheck: '+date(e.nextPayAt);byId('accrual-date').textContent='Next earnings accrual: '+date(e.nextAccrualAt);byId('earned').textContent=money(e.earnedNet);byId('advance').textContent=money(e.advanceAvailable);byId('advanced').textContent=money(e.advanced);byId('remaining').textContent=money(e.earnedNet-e.advanced);byId('advance-destination').textContent='Advance delivery: '+(state.payMethod.kind==='check'?'Payroll card':state.payMethodLabel);}
 const pending=byId('pending-list');pending.replaceChildren();byId('pending').hidden=!state.pendingPayroll.length;for(const p of state.pendingPayroll)line(pending,date(p.dueAt),money(p.net-p.advanced));
 byId('attendance-panel').hidden=!e;
 const attendance=e?.attendance;
 byId('attendance-info').textContent=attendance?'Current mode: '+attendance.mode+' · Next workday: '+attendance.nextMode:'Choose a job first.';
 if(attendance){byId('shift-info').textContent=attendance.scheduledMinutes?(attendance.scheduledMinutes/60)+'h scheduled · '+date(attendance.startsAt)+' to '+date(attendance.endsAt)+(attendance.day?' · '+attendance.day.kind:''):'No shift scheduled on this workday.';
 byId('leave-info').textContent='PTO: '+(attendance.ptoMinutes/60).toFixed(2)+'h · Sick leave: '+(attendance.sickMinutes/60).toFixed(2)+'h · Callouts: '+attendance.callouts+' · Missed shifts: '+attendance.noShows+' · Warnings: '+attendance.warnings;
 byId('attendance-mode').textContent=attendance.nextMode==='manual'?'Use automatic attendance next workday':'Use manual timecards next workday';}
 byId('retirement-info').textContent='Vested retirement account: '+money(state.retirement??0)+' · '+((state.healthCoverageUntil??0)>=state.serverNow?'Health coverage through '+date(state.healthCoverageUntil):'No active health coverage');
 byId('benefit-controls').hidden=!e;
 if(e){byId('retirement-rate').value=String(e.benefits.retirementRate);byId('health-plan').value=e.benefits.healthPlan?'yes':'no';byId('deduction-info').textContent='This pay period: '+money(e.earnedGross)+' gross · '+money(e.earnedTax)+' taxes · '+money(e.employeeRetirement)+' retirement · '+money(e.healthPremium)+' health premium · '+money(e.employerMatch)+' employer match';}
 const stubs=byId('paystubs');stubs.replaceChildren();
 for(const p of state.paystubs??[])line(stubs,date(p.at)+' · '+p.description+' · '+p.method+' · '+(p.gross===null?'Legacy pay':'Gross '+money(p.gross)+' · tax '+money(p.tax)+' · deductions '+money(p.employeeRetirement+p.healthPremium))+' · advanced '+money(p.advanced),money(p.paid)+' paid');
 byId('career-empty').hidden=!!e;byId('career-progress').hidden=!e;byId('manager').hidden=!e?.manager;
 if(e){
 byId('career-experience').textContent=e.totalDays+' credited employment days · Rank '+(e.level+1)+'/'+e.levels;
 byId('career-training').textContent='Job training: '+e.training+'/'+e.trainingCap+' · included in regular pay';
 byId('career-school').textContent=e.credential+': '+e.education+'/'+e.schoolSessions+' · '+money(e.tuition)+' per lesson';
 byId('career-raise').textContent='Raises: '+e.raises+'/'+e.raiseLimit+' · '+e.daysSinceRaise+'/'+e.raiseDays+' days and '+e.raisePerformance+' performance required';
 const p=e.promotion;byId('career-promotion').textContent=p?'Next: '+p.title+' · '+e.daysAtLevel+'/'+p.days+' days, '+e.training+'/'+p.training+' training, '+e.education+'/'+p.education+' qualification credits, '+p.performance+' performance':'Highest preview rank.';
 byId('review-date').textContent='Next review opportunity: '+date(e.nextReviewAt);
 if(e.manager){byId('manager-info').textContent=(e.manager.approved?'Approved':'Approval due '+date(e.manager.deadline))+' · '+(e.manager.actualEmployees??0)+' actual colleagues shown · Missed deadline penalty: '+e.manager.penalty+' points';const body=byId('roster'),head=byId('roster-header');body.replaceChildren();head.replaceChildren();for(const name of ['Staff',...Array.from({length:7},(_,i)=>dayNames[new Date(e.manager.deadline+i*86400000).getUTCDay()])]){const th=document.createElement('th');th.textContent=name;head.append(th);}for(const staff of e.manager.roster){const tr=document.createElement('tr');for(const value of [staff.name,...staff.hours]){const td=document.createElement('td');td.textContent=value;tr.append(td);}body.append(tr);}}
 }
 if(state.collegeProgram)byId('program').value=state.collegeProgram;programInfo();productInfo();const degrees=byId('degrees');degrees.replaceChildren();for(const [id,c] of Object.entries(state.college)){const program=world.college.find(p=>p.id===id);line(degrees,program.degree,c.graduatedAt?'Graduated':c.credits+'/'+program.sessions);}
 byId('card-balance').textContent='Payroll card: '+money(state.payCard);byId('check-balance').textContent=state.checks.count+' outstanding checks · '+money(state.checks.balance);
 const stats=byId('stats');stats.replaceChildren();for(const [k,v] of Object.entries(state.stats))line(stats,world.stats[k]||k,String(v));if(!Object.keys(state.stats).length){const p=document.createElement('p');p.textContent='Your job-related stats develop each employment day.';stats.append(p);}
 byId('rest-info').textContent=money(city.rest)+' · Restore up to 50% energy.';
 const activity=byId('activity');activity.replaceChildren();for(const event of state.activity){const li=document.createElement('li'),text=document.createElement('span'),time=document.createElement('small');text.textContent=event.text;time.textContent=date(event.at);li.append(text,time);activity.append(li);}
 showBusinesses(state);showLife(state);showTrade(state);showOverview(state);renderCommunications();renderCivic();refreshExtensions();renderMap();renderAgenda();streetSync();applyView();if(!busy)lock(false);
}
async function initialize(){
 try{world=await api('/api/world');buildExtensionPanels();for(const c of world.cities){option(byId('city'),c.id,c.name+', '+c.state);const row=document.createElement('div');row.className='cityline';const title=document.createElement('strong'),p=document.createElement('p');title.textContent=c.name+', '+c.state;p.textContent=c.description+' · '+c.wageIndex+'% wage index · '+c.taxPercent+'% tax';row.append(title,p);byId('city-list').append(row);}
 for(const job of world.jobs){option(byId('job'),job.id,job.name);option(byId('industry'),job.id,job.name);}for(const p of world.college)option(byId('program'),p.id,p.name);for(const p of world.bankProducts)option(byId('product'),p.id,p.bank+' — '+p.name);
 for(let i=0;i<7;i++){const label=document.createElement('label'),input=document.createElement('input');label.textContent=dayNames[i];input.id='avail'+i;input.type='number';input.min=0;input.max=8;input.step=1;label.append(input);byId('availability').append(label);}
 await reloadCitizen();if(citizen)await loadMarket();setStatus('');}catch(e){setStatus('','Unable to connect. Refresh to try again.');}
}
byId('account-prepare').addEventListener('click',async()=>{
 if(busy||!citizen)return;lock(true);try{
  const result=await api('/api/account/prepare','POST',{});byId('account-code').value=result.code;byId('account-saved').checked=false;byId('account-pending').hidden=false;
  setStatus('Save your recovery code before activating it.');
 }catch(e){setStatus('',e.message);}finally{lock(false);}
});
byId('account-activate').addEventListener('click',async()=>{
 if(busy||!citizen)return;if(!byId('account-saved').checked){setStatus('','Confirm that you saved your recovery code.');return;}
 lock(true);try{await api('/api/account/activate','POST',{code:byId('account-code').value});byId('account-pending').hidden=true;byId('account-code').value='';await reloadCitizen();setStatus('Your citizen is now protected.');}catch(e){setStatus('',e.message);}finally{lock(false);}
});
byId('account-recover-form').addEventListener('submit',async event=>{
 event.preventDefault();if(busy)return;lock(true);try{await api('/api/account/recover','POST',{code:byId('account-recovery-code').value.trim()});await reloadCitizen();if(citizen)await loadMarket();setStatus('Welcome back. Your citizen has been recovered.');}catch(e){setStatus('',e.message);}finally{byId('account-recovery-code').value='';lock(false);}
});
async function signOut(){
 if(busy||!accountProtected||!confirm('Sign out? Return using your email password or saved recovery code.'))return;
 lock(true);try{await api('/api/account/logout','POST',{});marketData=null;tradeHome=null;accountDetails=null;show(null);setStatus('Signed out.');}catch(e){setStatus('',e.message);}finally{lock(false);}
}
byId('account-logout').addEventListener('click',signOut);
byId('auth-onboarding-logout').addEventListener('click',signOut);
for(const prefix of ['email-register','email-login','email-link']){
 byId(prefix+'-form').addEventListener('submit',async event=>{
  event.preventDefault();if(busy)return;
  const email=byId(prefix+'-email').value,password=byId(prefix+'-password').value,login=prefix==='email-login';
  if(!login&&password!==byId(prefix+'-confirm').value){setStatus('','Passwords do not match.');return;}
  lock(true);setStatus(login?'Signing in…':'Creating account…');
  try{
   await api('/api/account/'+(login?'login':'register'),'POST',{email,password});
   await reloadCitizen();if(citizen)await loadMarket();
   setStatus(login?'Welcome back.':citizen?'Email login added. Your progress is protected.':'Account created. Choose your citizen below.');
  }catch(e){setStatus('',e.message);}finally{byId(prefix+'-password').value='';if(!login)byId(prefix+'-confirm').value='';lock(false);}
 });
}
byId('register').addEventListener('submit',async event=>{event.preventDefault();if(busy)return;lock(true);setStatus('Registering…');try{await api('/api/citizen','POST',{name:byId('name').value,cityId:byId('city').value});await reloadCitizen();await loadMarket();setStatus('Welcome to FlowEarth.');}catch(e){setStatus('',e.message);}finally{lock(false);}});
byId('owned-business').addEventListener('change',updateBusinessStaff);byId('shop-business').addEventListener('change',shopInfo);byId('ballot').addEventListener('change',candidateOptions);byId('job').addEventListener('change',jobInfo);byId('program').addEventListener('change',programInfo);byId('product').addEventListener('change',productInfo);
byId('refresh').addEventListener('click',async()=>{if(busy)return;lock(true);try{await reloadCitizen();await loadMarket();setStatus('State refreshed.');}catch(e){setStatus('',e.message);}finally{lock(false);}});
byId('refresh-market').addEventListener('click',async()=>{try{await loadMarket();}catch(e){setStatus('',e.message);}});
for(const id of ['trade-city','trade-quantity'])byId(id).addEventListener('change',()=>{tradeCatalog=null;fillSelect('trade-supplier',[]);showTradeQuote();});
byId('trade-supplier').addEventListener('change',showTradeQuote);
byId('trade-load').addEventListener('click',async()=>{if(busy||!citizen)return;lock(true);setStatus('Loading offers…');try{await getTradeCatalog();setStatus('Supplier offers updated.');}catch(e){setStatus('',e.message);}finally{lock(false);}});
byId('trade-order').addEventListener('click',async()=>{
 if(busy||!citizen)return;
 const listing=tradeSelection();if(!listing){setStatus('','Load a current offer first.');return;}
 if(!confirm('Order '+tradeCatalog.quantity+' items from '+listing.name+' for '+money(listing.quote.total)+' including freight and tariff?'))return;
 lock(true);setStatus('Placing order…');
 try{const result=await api('/api/action','POST',{action:'order-intercity',supplierCity:tradeCatalog.supplierCity,businessId:listing.id,industry:listing.industry,price:listing.price,quantity:tradeCatalog.quantity,total:listing.quote.total});show(result.citizen);tradeCatalog=null;fillSelect('trade-supplier',[]);showTradeQuote();await loadMarket();setStatus('Order placed. Check your shipment history.');}catch(e){setStatus('',e.message);}finally{lock(false);}
});

for(const tab of document.querySelectorAll('[data-view]'))tab.addEventListener('click',()=>navigate(tab.dataset.view,tab.dataset.focus||''));
byId('street-canvas').addEventListener('click',streetClick);
byId('street-canvas').addEventListener('keydown',ev=>{const d={ArrowUp:[0,-1],ArrowRight:[1,0],ArrowDown:[0,1],ArrowLeft:[-1,0]}[ev.key];if(d){ev.preventDefault();streetStep(...d);}});
for(const b of document.querySelectorAll('[data-step]'))b.addEventListener('click',()=>streetStep(...b.dataset.step.split(',').map(Number)));
byId('street-enter').addEventListener('click',()=>{if(!streetAtDoor()||busy||streetPath.length)return;const p=streetScenes[streetPlace].places[streetSelection];navigate(p[2],p[3]);});
byId('street-save').addEventListener('click',async()=>{if(streetPath.length||busy)return;await portalAction({action:'street-save',district:streetPlace,x:streetPoint.x,y:streetPoint.y});});
for(const id of ['avatar-skin','avatar-hair','avatar-hair-color'])byId(id).addEventListener('change',previewAvatar);
byId('avatar-style-form').addEventListener('submit',async ev=>{ev.preventDefault();await portalAction({action:'avatar-style',skin:byId('avatar-skin').value,hair:byId('avatar-hair').value,hairColor:byId('avatar-hair-color').value});});
for(const tab of document.querySelectorAll('[data-phone-tab]'))tab.addEventListener('click',()=>{selectedPhoneApp=(tab.dataset.phoneTab??tab.dataset['phone-tab']);renderPhoneTabs();if(!communications&&citizen?.extensions?.mobile?.active)void connectPhone();});
byId('call-form').addEventListener('submit',async event=>{event.preventDefault();await commAction({action:'call-start',number:byId('call-number').value.trim().toUpperCase()});});
byId('map-current').addEventListener('click',()=>{selectedCity=citizen.cityId;renderMap();});
byId('map-residency').addEventListener('click',()=>{if(selectedCity!==citizen.cityId){navigate('government','Residency & immigration');byId('destination').value=selectedCity;}});
byId('map-trade').addEventListener('click',()=>{if(selectedCity!==citizen.cityId){navigate('business','Inter-city marketplace');byId('trade-city').value=selectedCity;tradeCatalog=null;fillSelect('trade-supplier',[]);showTradeQuote();}});
byId('map-mode').addEventListener('change',syncMapControls);byId('map-vehicle').addEventListener('change',syncMapControls);
byId('map-trip-form').addEventListener('submit',async event=>{event.preventDefault();if(selectedDistrict===(citizen.extensions?.propertyWorld?.location??'home'))return;const mode=byId('map-mode').value;await portalAction({action:'local-trip',destination:selectedDistrict,mode,...(mode==='vehicle'?{assetId:byId('map-vehicle').value}:{})});});
byId('appointment-form').addEventListener('submit',async event=>{event.preventDefault();const at=new Date(byId('appointment-at').value).getTime();if(!Number.isFinite(at)){setStatus('','Choose an appointment date.');return;}if(await portalAction({action:'planner-add',title:byId('appointment-title').value,at})){byId('appointment-title').value='';byId('appointment-at').value='';}});
byId('calendar-refresh').addEventListener('click',async()=>{if(busy||!citizen)return;lock(true);try{await reloadCitizen();await loadMarket();}catch(e){setStatus('',e.message);}finally{lock(false);}if(citizen)await connectCivic();});
if(typeof window!=='undefined')window.setInterval(()=>{if(activeView==='phone'&&selectedPhoneApp==='calls'&&!document.hidden&&!busy&&citizen?.extensions?.mobile?.active)void connectPhone();},15000);

byId('civic-refresh').addEventListener('click',connectCivic);
byId('civic-scope').addEventListener('change',updateTreatyPartners);
byId('civic-election').addEventListener('click',()=>{if(confirm('Open a three-day election in this jurisdiction?'))void civicAction({action:'wg-call-election',scope:byId('civic-scope').value});});
byId('civic-residency').addEventListener('click',()=>{if(confirm('Introduce a residency referendum?'))void civicAction({action:'wg-propose-residency',scope:byId('civic-scope').value,policy:byId('civic-policy').value});});
byId('civic-treaty').addEventListener('click',()=>{if(confirm('Introduce a bilateral mobility treaty referendum?'))void civicAction({action:'wg-propose-treaty',scope:byId('civic-scope').value,partner:byId('civic-partner').value,decision:byId('civic-decision').value});});
byId('residency-quote').addEventListener('click',async()=>{if(busy||!citizen)return;lock(true);try{const t=(await api('/api/residency-terms?from='+encodeURIComponent(citizen.cityId)+'&to='+encodeURIComponent(byId('destination').value))).terms;byId('residency-quote-info').textContent=money(t.fee)+' filing fee · '+t.days+' day(s) · '+t.policy+(t.treaty?' · Treaty discount':'');}catch(e){setStatus('',e.message);}finally{lock(false);}});
byId('destination').addEventListener('change',()=>{byId('residency-quote-info').textContent='';});
byId('phone-refresh').addEventListener('click',connectPhone);
byId('message-privacy-save').addEventListener('click',()=>{void commAction({action:'message-privacy',policy:byId('message-privacy').value});});
byId('mark-all-read').addEventListener('click',()=>{void commAction({action:'mark-all-read'});});
byId('message-form').addEventListener('submit',async event=>{
 event.preventDefault();try{const image=await encodePhoto(byId('message-image'));if(await commAction({action:'send-message',number:byId('message-number').value.trim().toUpperCase(),text:byId('message-text').value,...(image?{image}:{})})){byId('message-text').value='';byId('message-image').value='';}}catch(e){setStatus('',e.message);}
});
byId('contact-form').addEventListener('submit',async event=>{event.preventDefault();await commAction({action:'save-contact',number:byId('contact-number').value.trim().toUpperCase(),alias:byId('contact-alias').value});});
byId('block-number').addEventListener('click',()=>{if(confirm('Block this number?'))void commAction({action:'block-number',number:byId('contact-number').value.trim().toUpperCase()});});
byId('social-registration').addEventListener('submit',async event=>{event.preventDefault();await commAction({action:'create-profile',username:byId('social-username').value,bio:byId('social-bio').value});});
byId('social-edit').addEventListener('submit',async event=>{event.preventDefault();await commAction({action:'edit-profile',bio:byId('social-new-bio').value});});
byId('post-form').addEventListener('submit',async event=>{event.preventDefault();try{const image=await encodePhoto(byId('post-image'));if(await commAction({action:'publish-post',text:byId('post-text').value,visibility:byId('post-visibility').value,...(image?{image}:{})})){byId('post-text').value='';byId('post-image').value='';}}catch(e){setStatus('',e.message);}});
byId('follow-form').addEventListener('submit',async event=>{event.preventDefault();await commAction({action:'follow',username:byId('follow-username').value.trim()});});

for(const button of document.querySelectorAll('[data-action]'))button.addEventListener('click',async()=>{if(busy||!citizen)return;const action=button.dataset.action,payload={action};
 if(['deposit','withdraw','advance-pay','withdraw-card'].includes(action)){const value=byId(action==='advance-pay'?'advanceamount':'amount').value;if(!/^\\d+(?:\\.\\d{1,2})?$/.test(value)){setStatus('','Enter a positive amount with up to two decimal places.');return;}payload.amount=Math.round(Number(value)*100);if(!Number.isSafeInteger(payload.amount)||payload.amount<=0){setStatus('','Enter a positive amount.');return;}}
 if(['found-business','business-contribute','business-draw'].includes(action)){
 const value=byId('business-amount').value; if(!/^\\d+(?:\\.\\d{1,2})?$/.test(value)){setStatus('','Enter a valid capital amount.');return;}payload.amount=Math.round(Number(value)*100);
 if(action==='found-business'){payload.name=byId('business-name').value;payload.industry=byId('industry').value;}else payload.businessId=byId('owned-business').value;
 }
 if(['stock-business','price-business'].includes(action)){payload.businessId=byId('owned-business').value;if(action==='stock-business')payload.quantity=Number(byId('stock-quantity').value);else payload.price=Math.round(Number(byId('store-price').value)*100);}
 if(action==='buy-goods'){const b=marketData?.businesses.find(x=>x.id===byId('shop-business').value);if(!b){setStatus('','Choose a shop.');return;}payload.businessId=b.id;payload.quantity=Number(byId('shop-quantity').value);payload.price=b.price;}
 if(action==='buy-meal'||action==='buy-supplies'){payload.action='buy-essential';payload.industry=action==='buy-meal'?'hospitality':'retail';payload.quantity=1;}
 if(action==='consume-goods')payload.industry=byId('inventory-item').value;
 if(action==='rent-home')payload.home=byId('rental').value;
 if(action==='apply-loan'){payload.bankId=byId('lender').value;payload.months=Number(byId('loan-term').value);payload.amount=Math.round(Number(byId('loan-amount').value)*100);}
 if(action==='repay-loan'){payload.loanId=byId('loan-select').value;payload.amount=Math.round(Number(byId('repay-amount').value)*100);}
 if(action==='buy-bond')payload.amount=Math.round(Number(byId('bond-amount').value)*100);
 if(action==='redeem-bond')payload.bondId=byId('bond-select').value;
 if(action==='apply-residency')payload.destination=byId('destination').value;
 if(action==='relocate'){if(!citizen.life.permit){setStatus('','Apply for residency first.');return;}if(!confirm('Relocate to the destination on your permit? You must have resolved local obligations.'))return;payload.destination=citizen.life.permit.destination;}
 if(action==='propose-tax')payload.percent=Number(byId('tax-percent').value);
 if(['vote-yes','vote-no','join-election','vote-election','finalize-ballot'].includes(action)){payload.ballotId=byId('ballot').value;if(action==='vote-yes'||action==='vote-no'){payload.action='vote-tax';payload.choice=action==='vote-yes'?'yes':'no';}if(action==='vote-election')payload.candidate=byId('candidate').value;}
 if(['propose-marriage','set-will','file-claim'].includes(action))payload.person=byId('person').value;
 if(['accept-marriage','decline-marriage'].includes(action)){payload.action='answer-marriage';payload.requestId=byId('marriage-request').value;payload.accept=action==='accept-marriage';}
 if(action==='divorce'&&!confirm('End this simulated marriage? Personal balances remain separate.'))return;
 if(action==='set-will')payload.percent=Number(byId('will-percent').value);
 if(action==='file-claim'){payload.claimType=byId('claim-kind').value;payload.amount=Math.round(Number(byId('claim-amount').value)*100);}
 if(['settle-claim','contest-claim','withdraw-claim'].includes(action)){payload.claimId=byId('claim').value;if(action!=='withdraw-claim'){payload.action='answer-claim';payload.choice=action==='settle-claim'?'settle':'contest';}}
 if(action==='set-benefits'){payload.retirementRate=Number(byId('retirement-rate').value);payload.healthPlan=byId('health-plan').value==='yes';}
 if(action==='business-terminate'){if(!confirm('End this citizen’s employment? Their earned final wages remain reserved.'))return;payload.businessId=byId('owned-business').value;payload.person=byId('employee-select').value;payload.reason=byId('termination-reason').value;}
 if(action==='attendance-mode')payload.manual=citizen.employment.attendance.nextMode!=='manual';
 if(action==='business-hiring'){payload.businessId=byId('owned-business').value;payload.positions=Number(byId('business-positions').value);}
 if(action==='business-close'){if(!confirm('Close this company and return its remaining capital? Companies with employees cannot be closed.'))return;payload.businessId=byId('owned-business').value;}
 if(action==='choose-job'){payload.jobId=byId('job').value;payload.employerId=byId('employer').value||null;}if(action==='choose-job'||action==='change-pay')payload.payMethod=byId('paymethod').value;if(action==='college-enroll')payload.programId=byId('program').value;if(action==='open-account')payload.productId=byId('product').value;if(action==='deposit'||action==='withdraw')payload.accountId=byId('account').value;if(action==='set-availability')payload.availability=Array.from({length:7},(_,i)=>Number(byId('avail'+i).value));
 lock(true);setStatus('Updating…');try{show((await api('/api/action','POST',payload)).citizen);await loadMarket();setStatus('Progress saved.');}catch(e){setStatus('',e.message);}finally{lock(false);}
});
initialize();
</script></body></html>`;
}
