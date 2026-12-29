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
async function requireEmployee(){if(!employeePromise)employeePromise=(async()=>{try{const actor=await api("session",{},true);const target=sessionStorage.getItem("rsc.return");if(location.pathname==="/dashboard/"&&target){sessionStorage.removeItem("rsc.return");if(target.startsWith("/")&&!target.startsWith("//")&&target!==location.pathname){location.replace(target);return actor}}
 if(staffNav)staffNav.hidden=actor.documents!==true;document.body.classList.remove("rsc-locked");document.getElementById("rsc-lock")?.remove();const a=document.querySelector("[data-page=admin]");if(a&&!actor.admin)a.hidden=true;const out=document.getElementById("employee-account");if(out){out.textContent=actor.name;const b=document.createElement("button");b.className="button secondary";b.textContent="Sign out";b.onclick=()=>signout();out.after(b)}return actor}catch(e){lockMessage(e.message);throw e}})();return employeePromise}
window.RSCAuth={api,requireEmployee,signin,signout};
window.rscDocument=async key=>{await requireEmployee();return api("employee_document",{key},true)};
window.rscPublic=async(table,query)=>{await requireEmployee();if(table==="rsc_guides"){const slug=new URLSearchParams(query).get("slug");return api("employee_guides",slug?{slug:slug.replace(/^eq\./,"")}: {},true)}if(table==="rsc_announcements")return api("employee_announcements",{},true);throw Error("Access denied")};
if(document.body.classList.contains("rsc-locked"))requireEmployee().catch(()=>{});
window.addEventListener("pageshow",e=>{if(e.persisted&&document.body.dataset.access==="employee")location.reload()});
})();
