"use strict";
const $=id=>document.getElementById(id), el=(tag,cls="",text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=String(text);return x};
const copy=x=>structuredClone(x), money=x=>x===null?"Quote":x===0?"FREE":"$"+Number(x).toLocaleString("en-US",{maximumFractionDigits:0}), date=x=>x?new Date(x).toLocaleString():"—", cap=x=>String(x||"").replaceAll("_"," ").replace(/^./,c=>c.toUpperCase());
const groups=[
 ["Overview",[["overview","Overview","▦"]]],
 ["Operations",[["shifts","Shift management","◷"],["catalog","Service catalog","▤"],["discounts","Discounts","%"],["materials","Material rates","▥"],["shop","Shop information","⚙"],["membership","Membership information","◇"]]],
 ["People & support",[["submissions","Submission inbox","✉"],["applications","Career application settings","▧"],["applicationBuilder","Application builder","▧"],["publicRoster","Public roster","♙"],["partners","Business partners","◈"],["tiers","Partner tiers","▱"],["leaderboards","Leaderboards","▥"]]],
 ["Content",[["guides","Guides","▤"],["staffDocuments","Restricted documents","▤"],["handbook","Employee handbook","▣"],["vehicles","Vehicle reference","▧"],["events","Event calendar","▦"],["announcements","Announcements","◉"],["flyers","Flyers","▧"],["faq","FAQ","?"],["changelog","Changelog","↻"]]],
 ["System",[["maintenance","Maintenance mode","⚙"],["roles","Roles & permissions","♙"],["sessions","Session management","◉"],["audit","Activity log","≡"],["sheets","Google Sheet sources","▦"],["metadata","Catalog metadata","⚙"]]]
];
const desc={shifts:"Monitor duty status, evidence, corrections, configured reminders and payroll review periods.",maintenance:"Control customer and employee site availability independently.",applicationBuilder:"Create custom forms with fields, publish status, and public or role-restricted access.",roles:"Create website roles, map Discord roles, and assign access to each employee page.",overview:"Monitor incoming work, shop content and access from one place.",catalog:"Manage service categories, base prices, quantities and item-level discount rules.",discounts:"Configure pricing rules and discount definitions.",materials:"Set purchasing rates per 1,000 materials.",shop:"Manage workshop information, labor fees, uniforms and material locations.",membership:"Manage the public membership information shown alongside catalog prices.",submissions:"Review applications, employee reports and customer feedback.",applications:"Configure the public application form and recruitment status.",publicRoster:"Manage the public fallback roster. A readable live Google Sheet takes precedence.",partners:"Manage partner businesses and external roster links.",tiers:"Configure business discount tiers.",leaderboards:"Publish management-maintained employee performance results.",guides:"Create and publish Markdown guides for employees.",staffDocuments:"Create and publish Markdown documents for Supervisor and higher roles.",handbook:"Edit policies, expectations and employee benefits.",vehicles:"Manage the vehicle reference library.",events:"Create public or employee-only workshop events.",announcements:"Publish notices to the portal and optionally Discord.",flyers:"Maintain the promotional artwork library.",faq:"Manage public and internal frequently asked questions.",changelog:"Publish updates to the employee portal.",sessions:"Inspect, expire and revoke individual or account-wide portal sessions.",audit:"Review management activity and changes.",sheets:"Configure read-only Google Sheet connections.",metadata:"Manage the catalog name, currency and source metadata."};
const docFor={catalog:"catalog",discounts:"catalog",materials:"portal",shop:"portal",handbook:"portal",partners:"portal",tiers:"portal",flyers:"portal",sheets:"portal",metadata:"catalog",membership:"community",applications:"community",publicRoster:"community",leaderboards:"community",vehicles:"community",events:"community",faq:"community",changelog:"community"};
let adminActor=null;
let sb,docs={},draft=null,current="overview",dirty=false,busy=false,webhookConfigured=false,actorName="",viewId=0,overviewMetrics=null,filterPreset=null;
function button(text,fn,cls="secondary"){const b=el("button","btn "+cls,text);b.type="button";b.onclick=fn;return b}
function badge(text,cl=""){return el("span","badge "+cl,text)}
function status(msg,type="success"){const n=$("admin-status");n.hidden=!msg;n.textContent=msg||"";n.className="notice "+(type==="success"?"":type)}
function resetStatus(){status("")}
function setBusy(v){busy=v;$("admin-content").inert=v;document.querySelectorAll("#admin-actions button,#admin-menu button").forEach(x=>x.disabled=v)}
function changed(v=true){dirty=v;const marker=$("save-marker");if(marker){marker.hidden=!v;marker.textContent="Unsaved changes"}}
function selectedTitle(id){for(const [group,items] of groups)for(const [key,title] of items)if(key===id)return {group,title};return {group:"Overview",title:"Overview"}}
const adminSectionPerm={shifts:"manage.shifts",maintenance:"manage.maintenance",applicationBuilder:"manage.forms",overview:"manage.overview",submissions:"manage.submissions",guides:"manage.guides",staffDocuments:"manage.documents",announcements:"manage.announcements",sessions:"manage.sessions",audit:"manage.audit"};
function adminCan(id){if(!adminActor)return false;if(id==="roles")return adminActor.owner===true;const perm=docFor[id]?"manage."+docFor[id]:adminSectionPerm[id];return !!perm&&adminActor.permissions?.includes(perm)}
function firstAdmin(){return groups.flatMap(g=>g[1]).find(([id])=>adminCan(id))?.[0]||null}
function renderNav(){const n=$("admin-menu");n.replaceChildren();for(const [group,items] of groups){if(!items.some(([id])=>adminCan(id)))continue;n.append(el("p","nav-group-label",group));for(const [id,title,icon] of items){if(!adminCan(id))continue;const b=el("button","nav-item"+(id===current?" active":""));b.type="button";b.append(el("span","glyph",icon),el("span","",title));if(id===current)b.setAttribute("aria-current","page");if(id==="submissions"&&overviewMetrics?.submissions?.new)b.append(el("span","nav-count",overviewMetrics.submissions.new));b.onclick=()=>go(id);b.disabled=busy;n.append(b)}}}
function closeSidebar(){$("sidebar").classList.remove("open");$("sidebar-scrim").hidden=true}
function go(id,preset=null){if(busy)return;if(!adminCan(id))id=firstAdmin();if(!id){loading($("admin-content"),"No management sections are assigned to your website roles.");return}if(dirty&&!confirm("Discard unsaved changes?"))return;dirty=false;filterPreset=preset;current=id;history.replaceState(null,"","#"+id);closeSidebar();loadSection()}
async function api(action,data={}){
 try{return await rscSessionRequest(sb,action,data,true)}catch(e){if((e.status===401||e.status===403&&/management role/i.test(e.message))&&action!=="end_session"){showLogin(e.message)}throw e}
}
async function signin(remember){try{if(!sb)throw Error("Supabase client unavailable. Reload.");try{await api("end_session")}catch{}await sb.auth.signOut({scope:"local"});RSCStorage.clearProvider();RSCStorage.setRemember(remember);const {error}=await sb.auth.signInWithOAuth({provider:"discord",options:{scopes:"identify guilds.members.read",redirectTo:location.origin+"/admin/",queryParams:{prompt:"consent"}}});if(error)throw error}catch(e){$("login-message").textContent=e.message}}
async function signout(force=false){if(dirty&&!force&&!confirm("Discard unsaved changes and sign out?"))return;dirty=false;try{await api("end_session")}catch{}RSCStorage.clearProvider();await sb.auth.signOut({scope:"local"});location.replace("/admin/")}
function showLogin(message){if($("editor-dialog").open)$("editor-dialog").close();$("admin-shell").hidden=true;$("login-screen").hidden=false;$("login-message").textContent=message;const remember=el("label","remember"),check=el("input");check.type="checkbox";check.checked=RSCStorage.remember();remember.append(check,document.createTextNode("Remember me on this device"));$("login-actions").replaceChildren(remember,button("Sign in with Discord",()=>signin(check.checked),"primary"))}
function loading(container=$("admin-content"),msg="Loading…"){container.replaceChildren(el("p","empty-state",msg))}
function card(title,description,content){const c=el("section","card");if(title){const h=el("div","card-head"),w=el("div");w.append(el("h2","",title));if(description)w.append(el("p","",description));h.append(w);c.append(h)}if(content)c.append(content);return c}
function table(headers){const wrap=el("div","table-scroll"),t=el("table","data-table"),head=el("thead"),r=el("tr"),body=el("tbody");for(const h of headers){const th=el("th","",h);th.scope="col";r.append(th)}head.append(r);t.append(head,body);wrap.append(t);return {wrap,body,headers}}
function cell(row,value,cl=""){const n=el("td",cl);if(value instanceof Node)n.append(value);else n.textContent=value??"—";row.append(n);return n}
function titleCell(title,sub){const n=el("div");n.append(el("strong","",title??"Untitled"));if(sub)n.append(el("small","",sub));return n}
function actions(...buttons){const n=el("div","row-actions");n.append(...buttons);return n}
function noRows(t,msg="No records found."){const tr=el("tr"),td=cell(tr,msg,"empty-state");td.colSpan=t.headers.length;t.body.append(tr)}
function searchBox(placeholder,fn){const s=el("input");s.type="search";s.placeholder=placeholder;s.setAttribute("aria-label",placeholder);s.oninput=()=>fn(s.value);return s}
function selectBox(options,value,onchange,label){const s=el("select");for(const option of options){const [v,t]=Array.isArray(option)?option:[option,cap(option)];s.append(new Option(t,v))}s.value=value??"";if(label)s.setAttribute("aria-label",label);s.onchange=()=>onchange(s.value);return s}
function downloadJSON(value,name){const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)+"\n"],{type:"application/json"})),a=el("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function matches(v,q){return JSON.stringify(v).toLowerCase().includes(q.trim().toLowerCase())}
function safeLink(v){try{const u=new URL(v);return ["https:","http:"].includes(u.protocol)?u.href:null}catch{return null}}
function external(label,v){const u=safeLink(v);if(!u)return el("span","muted","Not set");const a=el("a","link-text",label);a.href=u;a.target="_blank";a.rel="noopener noreferrer";return a}
function field(label,initial,opts={}){
 const wrap=el("label","field"+(opts.full?" full":"")+(opts.type==="checkbox"?" checkbox":"")),input=el(opts.type==="textarea"?"textarea":opts.type==="select"?"select":"input","field-input");
 if(opts.type==="select"){for(const x of opts.options||[]){const [v,t]=Array.isArray(x)?x:[x,cap(x)];input.append(new Option(t,v))}input.value=initial??""}
 else if(opts.type==="checkbox"){input.type="checkbox";input.checked=!!initial}
 else {if(opts.type!=="textarea")input.type=opts.type||"text";input.value=initial??"";if(opts.type==="textarea")input.rows=opts.rows||4}
 input.required=!!opts.required;if(opts.maxLength)input.maxLength=opts.maxLength;if(opts.min!==undefined)input.min=opts.min;if(opts.max!==undefined)input.max=opts.max;if(opts.step!==undefined)input.step=opts.step;if(opts.pattern)input.pattern=opts.pattern;if(opts.readOnly)input.readOnly=true;if(opts.placeholder)input.placeholder=opts.placeholder;if(opts.disabled)input.disabled=true;
 if(opts.type==="checkbox")wrap.append(input,document.createTextNode(label));else wrap.append(el("span","",label),input);
 if(opts.hint)wrap.append(el("small","",opts.hint));
 const get=()=>opts.type==="checkbox"?input.checked:opts.type==="number"?(input.value===""?null:Number(input.value)):input.value;
 return {wrap,input,get};
}
function fields(container,initial,specs){const g=el("div","form-grid"),map={};for(const spec of specs){const [key,label,opts={}]=spec;const f=field(label,initial[key],opts);g.append(f.wrap);map[key]=f}container.append(g);return {map,get:()=>Object.fromEntries(Object.entries(map).map(([k,f])=>[k,f.get()]))}}
function openModal(title,description,render,onSave,options={}){
 const modal=$("editor-dialog"),form=$("modal-form"),body=$("modal-body"),submit=$("modal-submit"),error=$("modal-error");if(modal.open)modal.close();modal.classList.toggle("wide",!!options.wide);$("modal-title").textContent=title;$("modal-description").textContent=description||"";body.replaceChildren();error.textContent="";submit.textContent=options.saveLabel||"Apply changes";submit.disabled=false;submit.hidden=!!options.readOnly;
 const close=()=>{if(!submit.disabled)modal.close()};$("modal-close").onclick=close;$("modal-cancel").onclick=close;$("modal-cancel").textContent="Cancel";modal.oncancel=e=>{if(submit.disabled)e.preventDefault()};const getter=render(body);
 form.onsubmit=async ev=>{ev.preventDefault();if(submit.disabled)return;error.textContent="";submit.disabled=true;try{const value=typeof getter==="function"?getter():undefined;await onSave(value);modal.close()}catch(e){error.textContent=e.message||String(e)}finally{submit.disabled=false}};
 modal.showModal();
}
function listField(container,label,values,opts={}){
 const wrap=el("div","list-editor"),rows=el("div"),arr=values.map(x=>String(x??""));wrap.append(el("h3","",label),rows);function draw(){rows.replaceChildren();arr.forEach((v,i)=>{const row=el("div","field-row"),inp=el(opts.multiline?"textarea":"input","field-input");if(!opts.multiline)inp.type="text";inp.value=v;inp.oninput=()=>arr[i]=inp.value;row.append(inp,button("Remove",()=>{arr.splice(i,1);draw()},"small danger"));rows.append(row)})}wrap.append(button("+ Add",()=>{arr.push("");draw()},"small secondary"));container.append(wrap);draw();return ()=>arr.map(x=>x.trim()).filter(Boolean)
}
async function refreshDoc(key){if(key==="community")docs.community=await api("community");else{const r=await api("settings",{key});docs[key]=r[key];webhookConfigured=r.webhookConfigured}return docs[key]}
async function loadSection(){
 const run=++viewId,section=current,t=selectedTitle(section);resetStatus();renderNav();$("breadcrumb").textContent=t.group+" / "+t.title;$("admin-title").textContent=t.title;$("admin-subtitle").textContent=desc[section]||"";$("admin-actions").replaceChildren();loading();draft=null;
 try{const key=docFor[section];if(key){await refreshDoc(key);if(run!==viewId)return;draft=copy(docs[key].data);renderDocActions(key);renderDocument(section,$("admin-content"))}
 else{if(run!==viewId)return;await renderSpecial(section,$("admin-content"),run,filterPreset)}}
 catch(e){if(run===viewId){loading($("admin-content"),e.message);status(e.message,"error")}}
}
function renderDocActions(key){
 const bar=$("admin-actions"),mark=el("span","save-marker","Unsaved changes");mark.id="save-marker";mark.hidden=!dirty;
 bar.append(mark,button("Export JSON",()=>downloadJSON(docs[key].data,key+".json")),button("Import JSON",()=>importDoc(key)),button("Reload",()=>go(current)),button("Save changes",()=>saveDoc(key),"primary"));
}
async function saveDoc(key){if(busy)return;const section=current,id=viewId,payload=copy(draft),revision=docs[key].revision;setBusy(true);status("Saving changes…","info");try{const r=await api(key==="community"?"save_community":"save",{key,data:payload,revision});docs[key]=r;if(id===viewId){draft=copy(r.data);changed(false);renderDocument(section,$("admin-content"));status("Changes saved successfully.")}}catch(e){status(e.message,"error")}finally{setBusy(false)}}
function importDoc(key){openModal("Import "+key+" JSON","Replace the editable draft with a full JSON document. Review before saving to Supabase.",body=>{const f=field("JSON document",JSON.stringify(draft,null,2),{type:"textarea",full:true,rows:18,required:true});f.input.classList.add("json-editor");body.append(f.wrap);const file=el("input");file.type="file";file.accept=".json,application/json";file.onchange=async()=>{if(file.files[0])f.input.value=await file.files[0].text()};body.prepend(file);return ()=>{const data=JSON.parse(f.get());if(!data||Array.isArray(data)||typeof data!=="object")throw Error("A JSON object is required.");for(const [k,v] of Object.entries(docs[key].data)){if(!Object.hasOwn(data,k))throw Error("Missing required document field: "+k);if(Array.isArray(v)&&(!Array.isArray(data[k])||data[k].some(x=>!x||typeof x!=="object")))throw Error("Invalid list: "+k);if(v&&typeof v==="object"&&!Array.isArray(v)&&(!data[k]||typeof data[k]!=="object"||Array.isArray(data[k])))throw Error("Invalid object: "+k)}return data}},data=>{const previous=draft;draft=data;try{renderDocument(current,$("admin-content"));changed()}catch(e){draft=previous;renderDocument(current,$("admin-content"));throw Error("Invalid document structure: "+e.message)}},{wide:true,saveLabel:"Import draft"})}
window.addEventListener("beforeunload",ev=>{if(dirty){ev.preventDefault();ev.returnValue=""}});
$("mobile-menu").onclick=()=>{$("sidebar").classList.toggle("open");$("sidebar-scrim").hidden=!$("sidebar").classList.contains("open")};$("sidebar-scrim").onclick=closeSidebar;$("logout").onclick=()=>signout();
async function initAdmin(){try{
 if(!window.supabase)throw Error("Supabase client unavailable. Reload the page.");
 sb=window.supabase.createClient(RSC_SUPABASE.url,RSC_SUPABASE.publishableKey,{auth:{flowType:"pkce",storage:RSCStorage.adapter,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 sb.auth.onAuthStateChange((event,s)=>{if(s?.provider_token)RSCStorage.saveProvider(s);if(event==="SIGNED_OUT")RSCStorage.clearProvider()});
 const {data:{session},error}=await sb.auth.getSession();if(error)throw error;if(!session){showLogin("Sign in with an authorized RSC management account.");return}
 RSCStorage.saveProvider(session);const r=await api("session");if(!r.admin)throw Error("Access denied: an authorized RSC management role is required.");adminActor=r;actorName=r.name;webhookConfigured=r.webhookConfigured;
 $("profile-name").textContent=actorName;$("profile-avatar").textContent=(actorName||"R").slice(0,1).toUpperCase();$("login-screen").hidden=true;$("admin-shell").hidden=false;
 go(location.hash.slice(1)||"overview");
 }catch(e){showLogin(e.message)}}
