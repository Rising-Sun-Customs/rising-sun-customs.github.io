"use strict";
(()=>{
const cfg=window.RSC_SUPABASE;
let sb,employeePromise;
// A restricted navigation link is created hidden, then revealed only by the authenticated session response.
const onDocuments=/^\/documents(?:\/|$)/.test(location.pathname);
const guideNav=document.querySelector('nav a[data-page="guides"]');
let staffNav=document.querySelector('nav a[data-page="documents"]');
if(guideNav&&!staffNav){staffNav=document.createElement("a");staffNav.href="/documents/";staffNav.dataset.page="documents";staffNav.textContent="Documents";guideNav.after(staffNav)}
if(staffNav){staffNav.hidden=true;if(onDocuments){guideNav?.classList.remove("active");guideNav?.removeAttribute("aria-current");staffNav.classList.add("active");staffNav.setAttribute("aria-current","page");document.body.dataset.page="documents"}}

// The raffle page is standalone but only linked for accounts granted page.raffle.
const raffleNavAnchor=document.querySelector('nav a[data-page="calendar"]');
let raffleNav=document.querySelector('nav a[data-page="raffle"]');
if(raffleNavAnchor&&!raffleNav){raffleNav=document.createElement("a");raffleNav.href="/raffle/";raffleNav.dataset.page="raffle";raffleNav.textContent="Raffle Wheel";raffleNavAnchor.after(raffleNav)}
if(raffleNav){raffleNav.hidden=true;if(/^\/raffle(?:\/|$)/.test(location.pathname)){raffleNav.classList.add("active");raffleNav.setAttribute("aria-current","page");raffleNavAnchor?.classList.remove("active");raffleNavAnchor?.removeAttribute("aria-current")}}
const eventNavAnchor=document.querySelector('nav a[data-page="calendar"]');
let eventNav=document.querySelector('nav a[data-page="event-management"]');
if(document.body.dataset?.access==="employee"&&eventNavAnchor&&!eventNav){eventNav=document.createElement("a");eventNav.href="/event-management/";eventNav.dataset.page="event-management";eventNav.textContent="Event Management";eventNavAnchor.after(eventNav)}
if(eventNav){eventNav.hidden=true;if(/^\/event-management(?:\/|$)/.test(location.pathname)){eventNav.classList.add("active");eventNav.setAttribute("aria-current","page");eventNavAnchor?.classList.remove("active");eventNavAnchor?.removeAttribute("aria-current")}}
const engagementLinks=[["auctions","Auction Manager","/auction-manager/"],["polls","Live Voting & Polls","/poll-manager/"],["giveaways","Giveaway Manager","/giveaway-manager/"]];
if(document.body.dataset?.access==="employee"&&eventNavAnchor){let anchor=eventNav||eventNavAnchor;for(const [key,label,path] of engagementLinks){let a=document.querySelector('nav a[data-page="'+key+'"]');if(!a){a=document.createElement("a");a.href=path;a.dataset.page=key;a.textContent=label;anchor.after(a);}a.hidden=true;if(location.pathname===path){a.classList.add("active");a.setAttribute("aria-current","page");eventNavAnchor.classList.remove("active");eventNavAnchor.removeAttribute("aria-current")}anchor=a}}
// Shift link and persistent status indicator for permitted employee accounts.
const shiftAnchor=document.querySelector('nav a[data-page="dashboard"]');
let shiftNav=document.querySelector('nav a[data-page="shifts"]');
if(shiftAnchor&&!shiftNav){shiftNav=document.createElement("a");shiftNav.href="/shifts/";shiftNav.dataset.page="shifts";shiftNav.textContent="Shift Management";shiftAnchor.after(shiftNav)}
if(shiftNav){shiftNav.hidden=true;if(/^\/shifts(?:\/|$)/.test(location.pathname)){shiftNav.classList.add("active");shiftNav.setAttribute("aria-current","page");shiftAnchor?.classList.remove("active");shiftAnchor?.removeAttribute("aria-current")}}
// Operations tools: add links before the existing role-gated navigation is rendered.
const opsLinks=[["inventory","Inventory","/inventory/"],["service-history","Service history","/service-history/"],["membership-lookup","Membership verification","/membership-lookup/"],["employee-profiles","My employee profile","/employee-profiles/"]];
if(document.body.dataset?.access==="employee"&&shiftAnchor){
 let anchor=shiftNav||shiftAnchor;for(const [key,label,path] of opsLinks){let a=document.querySelector('nav a[data-page="'+key+'"]');if(!a){a=document.createElement("a");a.href=path;a.dataset.page=key;a.textContent=label;anchor.after(a)}a.hidden=true;if(location.pathname===path){a.classList.add("active");a.setAttribute("aria-current","page");shiftAnchor.classList.remove("active");shiftAnchor.removeAttribute("aria-current")}anchor=a}
}
if(document.body.dataset?.access==="public"){
 const anchor=document.querySelector('nav a[data-page="applications"]');if(anchor){let last=anchor;for(const [key,label,path] of [["promotions","Offers","/promotions/"],["shop-status","Shop status","/shop-status/"],["account","My account","/account/"]]){let a=document.querySelector('nav a[data-page="'+key+'"]');if(!a){a=document.createElement("a");a.href=path;a.dataset.page=key;a.textContent=label;last.after(a)}if(location.pathname===path){a.classList.add("active");a.setAttribute("aria-current","page");anchor.classList.remove("active");anchor.removeAttribute("aria-current")}last=a}}
}
let shiftTickerStarted=false;
function startShiftTicker(actor){
 if(shiftTickerStarted||!canPage("shifts",actor))return;shiftTickerStarted=true;
 const host=document.querySelector(".header-actions");if(!host)return;
 const chip=document.createElement("a");chip.href="/shifts/";chip.className="button secondary";chip.style.fontVariantNumeric="tabular-nums";chip.style.whiteSpace="nowrap";chip.hidden=true;host.prepend(chip);
 let active=null,offset=0,reading=false;
 function draw(){chip.hidden=!active;if(!active)return;const t=Math.max(0,Math.floor((Date.now()+offset-Date.parse(active.started_at))/1000)),h=Math.floor(t/3600),m=Math.floor(t%3600/60);chip.textContent=active.reminder_stage?"Confirm duty • "+h+"h "+m+"m":(active.break_started_at?"On break • ":"On duty • ")+h+"h "+m+"m";chip.title="Elapsed shift time including breaks. Open Shift Management."}
 async function poll(){if(reading)return;reading=true;try{const r=await api("shift_status",{},true);active=r.active;offset=Date.parse(r.now)-Date.now();draw()}catch{active=null;draw()}finally{reading=false}}
 poll();setInterval(draw,1000);setInterval(poll,60000);window.addEventListener("focus",poll);window.addEventListener("rsc-shift-change",poll);
}
const routes={inventory:"/inventory/","service-history":"/service-history/","membership-lookup":"/membership-lookup/","employee-profiles":"/employee-profiles/",shifts:"/shifts/",auctions:"/auction-manager/",polls:"/poll-manager/",giveaways:"/giveaway-manager/","event-management":"/event-management/",raffle:"/raffle/",dashboard:"/dashboard/",invoice:"/invoice/",guides:"/guides/",documents:"/documents/",materials:"/materials-calculator/",shop:"/shop-information/",vehicles:"/vehicle-reference/",memberships:"/current-memberships/","work-logs":"/membership-work-logs/",handbook:"/employee-handbook/",roster:"/employee-roster/",partners:"/partners/",leaderboards:"/leaderboards/","employee-suggestions":"/employee-suggestions/",calendar:"/event-calendar/",announcements:"/announcements/",flyers:"/flyers/",changelog:"/changelog/",faq:"/employee-faq/"};
let currentActor=null;
function pageKey(){if(/^\/raffle(?:\/|$)/.test(location.pathname))return "raffle";if(onDocuments)return "documents";if(/^\/invoice(?:\/|$)/.test(location.pathname))return "invoice";if(/^\/guides(?:\/|$)/.test(location.pathname))return "guides";return document.body.dataset.community||document.body.dataset.page||(location.pathname.startsWith("/portal")?(new URLSearchParams(location.search).get("page")||"handbook"):"");}
function canPage(key,actor=currentActor){return !!actor&&(key==="admin"?actor.admin===true:actor.permissions?.includes("page."+key)===true)}
function denied(actor){
 document.body.classList.add("rsc-locked");
 const panel=document.createElement("main");panel.id="rsc-lock";panel.className="workspace";document.getElementById("rsc-lock")?.remove();document.body.prepend(panel);
 const card=document.createElement("section");card.className="auth-card";
 const title=document.createElement("h1");title.textContent="Access denied";const msg=document.createElement("p");msg.textContent="Your assigned website roles do not grant access to this page.";
 const target=Object.keys(routes).find(k=>canPage(k,actor)),a=document.createElement("a");a.className="button primary";a.href=target?routes[target]:actor.admin?"/admin/":"/";a.textContent=target?"Open "+target.replaceAll("-"," "):actor.admin?"Admin panel":"Customer website";
 const b=document.createElement("button");b.className="button secondary";b.textContent="Sign out";b.onclick=()=>signout();card.append(title,msg,a,b);panel.append(card);
}
function client(){if(!window.supabase)throw Error("Discord sign-in unavailable. Reload.");if(!sb){sb=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{flowType:"pkce",storage:RSCStorage.adapter,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});sb.auth.onAuthStateChange((event,s)=>{if(s?.provider_token)RSCStorage.saveProvider(s);if(event==="SIGNED_OUT")RSCStorage.clearProvider()})}return sb}
async function api(action,data={},privateCall=false){
 try{return await rscSessionRequest(privateCall?client():null,action,data,privateCall)}
 catch(e){if(privateCall&&e.status===401&&action!=="end_session")lockMessage(e.message);throw e}
}
async function signin(remember=false){
 const c=client();try{await rscSessionRequest(c,"end_session",{},true)}catch{}
 await c.auth.signOut({scope:"local"});RSCStorage.clearProvider();RSCStorage.setRemember(remember);
 sessionStorage.setItem("rsc.return",location.pathname+location.search);const returnTo=location.origin+"/dashboard/";
 const {error}=await c.auth.signInWithOAuth({provider:"discord",options:{scopes:"identify guilds.members.read",redirectTo:returnTo,queryParams:{prompt:"consent"}}});if(error)throw error;
}
async function signout(){
 try{await rscSessionRequest(client(),"end_session",{},true)}catch{}
 RSCStorage.clearProvider();sessionStorage.removeItem("rsc.invoice.session.v1");sessionStorage.removeItem("rsc.materials.session.v1");
 await client().auth.signOut({scope:"local"});location.replace("/");
}
function lockMessage(message){document.body.classList.add("rsc-locked");let panel=document.getElementById("rsc-lock");if(!panel){panel=document.createElement("main");panel.id="rsc-lock";panel.className="workspace";document.body.prepend(panel)}panel.replaceChildren();const card=document.createElement("section");card.className="auth-card";const img=document.createElement("img");img.src="/rsc-logo.png";img.alt="RSC";const title=document.createElement("h1");title.textContent="Employee access";const p=document.createElement("p");p.textContent=message;const b=document.createElement("button");b.className="button primary";b.textContent="Sign in with Discord";const remember=document.createElement("label");remember.className="remember-option";const checkbox=document.createElement("input");checkbox.type="checkbox";checkbox.checked=RSCStorage.remember();remember.append(checkbox,document.createTextNode(" Remember me on this device"));b.onclick=()=>signin(checkbox.checked).catch(e=>p.textContent=e.message);const a=document.createElement("a");a.href="/";a.className="button secondary";a.textContent="Customer website";card.append(img,title,p,remember,b,a);panel.append(card)}
async function requireEmployee(){if(!employeePromise)employeePromise=(async()=>{try{const actor=await api("session",{},true);currentActor=actor;const target=sessionStorage.getItem("rsc.return");if(location.pathname==="/dashboard/"&&target){sessionStorage.removeItem("rsc.return");if(target.startsWith("/")&&!target.startsWith("//")&&target!==location.pathname){location.replace(target);return actor}}
 for(const link of document.querySelectorAll("nav a[data-page]")){const key=link.dataset.page;if(key!=="customer")link.hidden=!canPage(key,actor);}
 for(const group of document.querySelectorAll("nav .studio-nav-section, nav details.nav-group")){if([...group.querySelectorAll("a")].every(a=>a.hidden))group.hidden=true;}
 const key=pageKey();if(!canPage(key,actor)){denied(actor);const err=Error("Access denied: page permission required.");err.pageDenied=true;throw err;}
 document.body.classList.remove("rsc-locked");document.getElementById("rsc-lock")?.remove();const a=document.querySelector("[data-page=admin]");if(a&&!actor.admin)a.hidden=true;const out=document.getElementById("employee-account");if(out){out.textContent=actor.name;const b=document.createElement("button");b.className="button secondary";b.textContent="Sign out";b.onclick=()=>signout();out.after(b)}startShiftTicker(actor);return actor}catch(e){if(!e.pageDenied)lockMessage(e.message);throw e}})();return employeePromise}
// Public application auth does not require guild membership and does not lock the page.
async function applicationApi(action,data={},protectedCall=true){return rscSessionRequest(protectedCall?client():null,action,data,protectedCall)}
async function applicationSignin(allowJoin=location.pathname.startsWith("/applications")){
 const path=location.pathname.startsWith("/forms")?"/forms/":"/applications/";
 if(path==="/forms/"&&new URLSearchParams(location.search).has("form"))sessionStorage.setItem("rsc.form.return","?form="+encodeURIComponent(new URLSearchParams(location.search).get("form")));
 const {error}=await client().auth.signInWithOAuth({provider:"discord",options:{scopes:"identify guilds.members.read"+(allowJoin?" guilds.join":""),redirectTo:location.origin+path,queryParams:{prompt:"consent"}}});
 if(error)throw error;
}
async function customerSignin(path="/account/"){
 if(!["/account/","/employee-report/","/customer-complaints/","/customer-suggestions/"].includes(path))throw Error("Invalid return page.");
 const {error}=await client().auth.signInWithOAuth({provider:"discord",options:{scopes:"identify",redirectTo:location.origin+path}});if(error)throw error;
}
async function engagementSignin(kind){if(!["auctions","polls","giveaways"].includes(kind))throw Error("Invalid activity.");const {error}=await client().auth.signInWithOAuth({provider:"discord",options:{scopes:"identify guilds.members.read",redirectTo:location.origin+"/"+kind+"/",queryParams:{prompt:"consent"}}});if(error)throw error;}
async function eventSession(){const {data:{session},error}=await client().auth.getSession();if(error)throw error;return session;}
async function eventSignin(){const {error}=await client().auth.signInWithOAuth({provider:"discord",options:{scopes:"identify guilds.members.read",redirectTo:location.origin+"/events/",queryParams:{prompt:"consent"}}});if(error)throw error;}
function applicationJoinGate(host,{kind,slug,membership}){
 const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el};
 const card=make("section","community-card community-form");
 card.append(make("h2","",membership.pending?"Complete Discord membership screening":"Join the Rising Sun Customs Discord"),make("p","",membership.pending?"Discord has added your account to RSC. Complete the server's rules or screening in Discord, then return here.":"This application requires RSC Discord membership so you can receive application updates. By clicking Join RSC Discord and continue, you agree to be added to the server using your signed-in Discord account."));
 const status=make("p","community-status");status.setAttribute("role","status");
 if(membership.pending){
  const link=make("a","button primary","Open RSC Discord");link.href="https://discord.com/channels/"+membership.guild_id;link.target="_blank";link.rel="noopener noreferrer";card.append(link);
  const check=make("button","button secondary","Check membership again");check.type="button";check.onclick=()=>location.reload();card.append(check);
 }else{
  const join=make("button","button primary","Join RSC Discord and continue");join.type="button";
  const authorize=make("button","button secondary","Authorize Discord joining again");authorize.type="button";authorize.hidden=true;
  authorize.onclick=()=>applicationSignin(true).catch(err=>status.textContent=err.message);
  join.onclick=async()=>{join.disabled=true;status.textContent="Joining RSC Discord…";try{const result=await applicationApi("join_application_guild",{kind,slug,consent:true},true);if(result.joined)location.reload();else throw Error("Discord did not confirm membership. Try again.")}catch(err){status.textContent=err.message;join.disabled=false;authorize.hidden=false}};
  card.append(join,authorize);
 }
 card.append(status);host.append(card);
}
window.RSCAuth={customerSignin,api,requireEmployee,signin,signout,canPage,applicationApi,applicationSignin,eventSignin,eventSession,engagementSignin,applicationJoinGate};
window.rscDocument=async key=>{await requireEmployee();return api("employee_document",{key,page:pageKey()},true)};
window.rscPublic=async(table,query)=>{await requireEmployee();if(table==="rsc_guides"){const slug=new URLSearchParams(query).get("slug");return api("employee_guides",slug?{slug:slug.replace(/^eq\./,"")}: {},true)}if(table==="rsc_announcements")return api("employee_announcements",{},true);throw Error("Access denied")};
if(document.body.classList.contains("rsc-locked"))requireEmployee().catch(()=>{});
window.addEventListener("pageshow",e=>{if(e.persisted&&document.body.dataset.access==="employee")location.reload()});
})();
