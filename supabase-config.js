// Browser-safe values only; never place a service-role key or webhook here.
window.RSC_SUPABASE=Object.freeze({
  url:"https://hwyhiooyhsamzibbyega.supabase.co",
  publishableKey:"sb_publishable_kHPE5oo2v0NLNXZtpbdC-A_a0nd8V9s"
});
// Shared browser session storage for employee and management pages.
// "Remember me" opts into browser-persistent storage; default is tab-scoped.
window.RSCStorage=(()=>{
 const preference="rsc.remember.v1",provider="rsc.discord.provider";
 function remember(){try{return localStorage.getItem(preference)==="yes"}catch{return false}}
 function storage(){return remember()?localStorage:sessionStorage}
 function remove(key){try{sessionStorage.removeItem(key)}catch{}try{localStorage.removeItem(key)}catch{}}
 return {
  remember,setRemember(value){try{if(value)localStorage.setItem(preference,"yes");else localStorage.removeItem(preference)}catch{}},
  adapter:{getItem:k=>storage().getItem(k),setItem:(k,v)=>storage().setItem(k,v),removeItem:remove},
  saveProvider(session){if(session?.provider_token&&session?.user?.id)storage().setItem(provider,JSON.stringify({uid:session.user.id,token:session.provider_token}))},
  getProvider(session){if(session?.provider_token)return session.provider_token;try{const p=JSON.parse(storage().getItem(provider)||"null");return p?.uid===session?.user?.id?p.token:null}catch{return null}},
  clearProvider(){remove(provider)}
 };
})();
window.rscSessionRequest=async function(sb,action,data={},protectedCall=true){
 const cfg=window.RSC_SUPABASE,headers={"Content-Type":"application/json",apikey:cfg.publishableKey};
 let session=null;
 if(protectedCall){
  const {data:{session:s},error}=await sb.auth.getSession();
  if(error||!s){const e=Error("Sign in with Discord.");e.status=401;throw e}
  session=s;window.RSCStorage.saveProvider(s);
  headers.Authorization="Bearer "+s.access_token;
 }
 const request=async extra=>{
  const response=await fetch(cfg.url+"/functions/v1/rsc-admin",{method:"POST",cache:"no-store",...(action==="site_status"&&typeof AbortSignal!=="undefined"?{signal:AbortSignal.timeout(8000)}:{}),headers:{...headers,...extra},body:JSON.stringify({...data,action})});
  let value;try{value=await response.json()}catch{throw Error("Supabase returned an invalid response. Check that rsc-admin is deployed.")}
  return {response,value};
 };
 let result=await request({});
 // A 428 is emitted BEFORE the original protected action executes, so retrying is safe.
 // The Discord token is sent only when the server needs a fresh verification.
 if(protectedCall&&result.response.status===428){
  const token=window.RSCStorage.getProvider(session);
  if(!token){const e=Error("Discord permission verification has expired. Sign in again.");e.status=401;throw e}
  result=await request({"x-discord-token":token});
 }
 if(!result.response.ok){const e=Error(result.value.error||"Request failed (HTTP "+result.response.status+").");e.status=result.response.status;e.joinRequired=result.value.join_required===true;throw e}
 return result.value;
};
// Apply the maintenance screen on every customer/employee page, including static-only tools.
(()=>{
 if(typeof document==="undefined"||!document.body||!document.documentElement||!document.head||!document.body.dataset||document.getElementById("admin-shell")||!["public","employee"].includes(document.body.dataset.access))return;
 if(document.body.dataset.community==="shifts")return; // Duty clock-out must remain accessible during maintenance.
 const scope=document.body.dataset.access==="public"?"customer":"employee";
 const css=document.createElement("style");css.textContent="html.rsc-site-checking body>:not(#rsc-preloader){visibility:hidden!important}html.rsc-site-paused body>#rsc-site-pause{display:grid!important;position:fixed;inset:0;z-index:2147483647;background:#101014;color:#f4f4f6;place-items:center;padding:24px;overflow:auto}html.rsc-site-paused body>:not(#rsc-site-pause){display:none!important}#rsc-site-pause .rsc-pause-card{width:min(100%,540px);background:#19191f;border:1px solid #353540;border-top:3px solid #ec3845;padding:36px;text-align:center;border-radius:8px;font-family:system-ui,sans-serif;display:grid;gap:16px;justify-items:center}#rsc-site-pause img{width:100px;height:100px;object-fit:contain}#rsc-site-pause h1,#rsc-site-pause p{margin:0;color:inherit}#rsc-site-pause p{color:#b8b8c4;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.5}#rsc-site-pause a,#rsc-site-pause button{color:#fff;border:1px solid #54545e;background:#282831;padding:10px 16px;border-radius:5px;font:600 14px system-ui;cursor:pointer;text-decoration:none}#rsc-site-pause .rsc-pause-actions{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}";document.head.append(css);
 const html=document.documentElement,overlay=document.createElement("section");overlay.id="rsc-site-pause";overlay.setAttribute("role","status");overlay.style.display="none";const card=document.createElement("div");card.className="rsc-pause-card";
 const logo=document.createElement("img");logo.src="/rsc-logo.png";logo.alt="Rising Sun Customs";const title=document.createElement("h1"),msg=document.createElement("p"),until=document.createElement("p"),actions=document.createElement("div");actions.className="rsc-pause-actions";const retry=document.createElement("button");retry.textContent="Check again";retry.type="button";const admin=document.createElement("a");admin.href="/admin/";admin.textContent="Management login";const home=document.createElement("a");home.href=scope==="customer"?"/":"/dashboard/";home.textContent="Back to "+(scope==="customer"?"home":"dashboard");actions.append(retry,home,admin);card.append(logo,title,msg,until,actions);overlay.append(card);document.body.append(overlay);
 let wasPaused=false,checking=false,initial=true;
 const featureByPath={"/pricing/":"public-pricing","/memberships/":"public-memberships","/roster/":"public-roster","/faq/":"public-faq","/inventory/":"inventory","/service-history/":"service-history","/employee-profiles/":"employee-profiles","/membership-lookup/":"membership-lookup","/promotions/":"promotions","/shop-status/":"shop-status","/account/":"customer-account","/applications/":"career-applications","/employee-report/":"customer-support","/customer-complaints/":"customer-support","/customer-suggestions/":"customer-support","/forms/":"custom-applications","/events/":"public-events","/auctions/":"auctions","/polls/":"polls","/giveaways/":"giveaways"};
 const path=location.pathname.endsWith("/")?location.pathname:location.pathname.replace(/index\.html$/,"").replace(/\/$/,"")+"/",feature=featureByPath[path];
 function publicStatus(d){
  if(scope!=="customer")return;
  const host=document.querySelector(".header-actions");
  if(!host)return;
  let chip=document.getElementById("rsc-shop-state");
  if(!d.shop){chip?.remove();return}
  if(!chip){chip=document.createElement("a");chip.id="rsc-shop-state";chip.href="/shop-status/";chip.className="button secondary";chip.style.whiteSpace="nowrap";chip.style.fontSize="12px";host.prepend(chip)}
  chip.textContent=({open:"● Shop open",closed:"● Shop closed",busy:"● Shop busy","mobile-only":"● Mobile repairs"})[d.shop.status]||"Shop status";chip.style.color=d.shop.status==="open"?"#76dba4":d.shop.status==="closed"?"#ff929c":"#ffcb87";
 }
 function show(t,m,u){html.classList.add("rsc-site-paused");title.textContent=t;msg.textContent=m;until.textContent=u||""}
 html.classList.add("rsc-site-checking");
 async function check(){if(checking)return;checking=true;try{
  const d=await window.rscSessionRequest(null,"site_status",{},false);
  if(typeof d[scope]!=="boolean")throw Error("Invalid status response");
  publicStatus(d);
  if(d[scope]){wasPaused=true;show("Under maintenance",d.message||"Please check back soon.",d.until?"Expected reopening: "+new Date(d.until).toLocaleString():"");}
  else if(feature&&d.features?.[feature]===false){wasPaused=true;show("Feature unavailable","This part of Rising Sun Customs is temporarily disabled.","");}
  else if(wasPaused){location.reload()}
  else html.classList.remove("rsc-site-paused");
 }catch(e){wasPaused=true;show("Temporarily unavailable","We couldn't verify site availability. Try again shortly.","")}
 finally{html.classList.remove("rsc-site-checking");initial=false;checking=false}}
 retry.onclick=check;check();setInterval(check,30000);document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!initial)check()});
})();
