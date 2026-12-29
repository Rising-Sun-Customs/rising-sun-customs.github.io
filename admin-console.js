"use strict";
const openStatus=x=>badge(cap(x),["new","pending","reviewing","unknown"].includes(x)?"warn":["accepted","resolved","sent","published","active"].includes(x)?"good":["declined","failed","revoked","expired"].includes(x)?"bad":"blue");
function refreshAction(fn){$("admin-actions").append(button("Refresh",fn))}
function alive(run){return run===viewId}
function shortDate(x){return x?new Date(x).toLocaleDateString(undefined,{month:"short",day:"numeric"}):"—"}
function activityRow(a){const r=el("div","activity-row"),w=el("div","activity-main");w.append(el("strong","",a.actor_name+" · "+cap(a.action)),el("p","",a.target));r.append(el("div","activity-icon","↻"),w,el("time","activity-time",shortDate(a.created_at)));return r}
async function overview(out,run){
 refreshAction(()=>go("overview"));const result=await api("admin_overview");if(!alive(run))return;overviewMetrics=result;renderNav();out.replaceChildren();out.className="";
 const stats=el("div","stat-grid");
 function stat(title,value,sub,icon,target,preset){const c=el("div","card stat-card"),top=el("div","stat-top");top.append(el("span","",title),el("span","stat-icon",icon));c.append(top,el("div","stat-value",Number(value??0).toLocaleString()),el("p","stat-bottom",sub));if(adminCan(target)){c.tabIndex=0;c.style.cursor="pointer";c.setAttribute("role","button");c.setAttribute("aria-label",title+": "+value);c.onclick=()=>go(target,preset);c.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();c.click()}}}stats.append(c)}
 const s=result.submissions;stat("New submissions",s.new,s.reviewing+" currently being reviewed","✉","submissions",{status:"new"});stat("Open applications",s.applications,"Awaiting decision","▧","submissions",{kind:"application"});stat("Published guides",result.guides.published,result.guides.drafts+" drafts","▤","guides");stat("Active sessions",result.sessions.active,"Verified portal sessions","◉","sessions");
 out.append(stats);
 const grid=el("div","dashboard-grid"),queue=card("Open submission queue","New and reviewing cases by type"),qpad=el("div","card-pad");const values=[["Applications",s.applications,"application"],["Employee reports",s.reports,"employee_report"],["Complaints",s.complaints,"customer_complaint"],["Suggestions",s.suggestions,""]],max=Math.max(1,...values.map(x=>x[1]));
 for(const [label,n,kind] of values){const row=el("div","queue-row"),track=el("div","queue-track"),fill=el("div","queue-fill");fill.style.width=(n/max*100)+"%";track.append(fill);const a=el("button","btn subtle",label);a.style.justifyContent="flex-start";a.onclick=()=>go("submissions",{kind});row.append(a,track,el("strong","",n));qpad.append(row)}qpad.append(el("p","inline-note",s.total+" total submissions across all statuses"));queue.append(qpad);const quick=card("Quick actions","Common management workflows"),qg=el("div","card-pad quick-grid");for(const [label,icon,target,preset] of [["Review inbox","✉","submissions",{status:"new"}],["Publish announcement","◉","announcements",{create:true}],["Create guide","▤","guides",{create:true}],["Add event","▦","events"],["Edit service pricing","▱","catalog"],["Manage sessions","♙","sessions"]]){if(!adminCan(target))continue;const b=el("button","quick-link");b.type="button";b.append(el("span","",icon),document.createTextNode(label));b.onclick=()=>go(target,preset);qg.append(b)}quick.append(qg);grid.append(queue,quick);out.append(grid);
 const lower=el("div","dashboard-lower"),recent=card("Recent submissions","Latest customer and employee requests"),t=table(["Request","Status","Received"]);for(const row of result.recent_submissions){const tr=el("tr"),a=el("button","btn subtle",row.name||"Anonymous");a.onclick=()=>go("submissions",{search:row.id});const title=el("div");title.append(a,el("small","",cap(row.kind)+(row.subject?" · "+row.subject:"")));cell(tr,title);cell(tr,openStatus(row.status));cell(tr,shortDate(row.created_at));t.body.append(tr)}if(!t.body.children.length)noRows(t,"No submissions yet.");recent.append(t.wrap);const activity=card("Recent activity","Latest management changes"),ap=el("div","card-pad activity-list");for(const a of result.recent_activity)ap.append(activityRow(a));if(!ap.children.length)ap.append(el("p","empty-state","No management activity yet."));ap.append(button("View activity log",()=>go("audit")));activity.append(ap);lower.append(recent,activity);out.append(lower);
 if(result.announcements.failed)out.append(el("p","inline-note",result.announcements.failed+" announcements have failed, pending or uncertain Discord delivery. Review the announcement history before reposting."))
}
function remoteTable(out,{run,title,description,headers,controls=[],fetchPage,drawRow,empty="No results.",initialSearch=""}){
 out.replaceChildren();const c=card(title,description),bar=el("div","panel-toolbar"),t=table(headers),footer=el("div","table-footer"),count=el("span"),prev=button("Previous",()=>{offset=Math.max(0,offset-50);load()}),next=button("Next",()=>{offset+=50;load()});let offset=0,search=initialSearch,seq=0,timer;
 const input=searchBox("Search records…",v=>{search=v;offset=0;clearTimeout(timer);timer=setTimeout(load,250)});input.value=search;
 bar.append(input,...controls.map(x=>x.element),button("Refresh",()=>load()));for(const x of controls)x.onChange=()=>{offset=0;load()};footer.append(count,actions(prev,next));c.append(bar,t.wrap,footer);out.append(c);
 async function load(){const id=++seq;prev.disabled=next.disabled=true;t.body.replaceChildren();noRows(t,"Loading…");try{const result=await fetchPage({offset,search});if(!alive(run)||id!==seq)return;t.body.replaceChildren();for(const x of result.entries)t.body.append(drawRow(x,result,load));if(!t.body.children.length)noRows(t,empty);const total=result.total??result.entries.length;count.textContent=total?Math.min(offset+1,total)+"–"+Math.min(offset+result.entries.length,total)+" of "+total:"0 records";prev.disabled=offset===0;next.disabled=offset+50>=total;if(!result.entries.length&&offset>0){offset=Math.max(0,offset-50);return load()}}
 catch(e){if(alive(run)&&id===seq){t.body.replaceChildren();noRows(t,e.message);count.textContent="Unable to load records";status(e.message,"error")}}}
 load();return {load}
}
function filterControl(options,value,label){const obj={};obj.element=selectBox(options,value,()=>obj.onChange?.(),label);return obj}
const kinds=[["","All request types"],["application","Career applications"],["custom_application","Custom applications"],["employee_report","Employee reports"],["customer_complaint","Customer complaints"],["customer_suggestion","Customer suggestions"],["employee_suggestion","Employee suggestions"]];
function inbox(out,run,preset={}){
 const kind=filterControl(kinds,preset?.kind||"","Submission type"),state=filterControl([["","All statuses"],...["new","reviewing","accepted","declined","resolved"].map(x=>[x,cap(x)])],preset?.status||"","Submission status");
 remoteTable(out,{run,title:"Submission inbox",description:"Search all submissions and filter by workflow status.",headers:["Applicant / customer","Type","Status","Received","Action"],controls:[kind,state],initialSearch:preset?.search||"",fetchPage:args=>api("submissions",{...args,kind:kind.element.value,status:state.element.value}),drawRow:(x,result,reload)=>{
  const r=el("tr");cell(r,titleCell(x.payload?.name||"Anonymous",x.payload?.subject||x.discord_name));cell(r,x.kind==="application"?"Career application":x.kind==="custom_application"?"Custom application":cap(x.kind));cell(r,openStatus(x.status));cell(r,date(x.created_at));cell(r,actions(button("Open review",()=>review(x,reload),"small primary")));return r
 }})
 function review(x,reload){openModal("Review "+cap(x.kind).toLowerCase(),"Submitted "+date(x.created_at)+" · "+x.id,body=>{
  for(const [key,v] of Object.entries(x.payload||{})){if(key==="answers"&&v&&typeof v==="object"){for(const a of Object.values(v)){body.append(el("h3","form-section",a.question||"Question"),el("div","detail-block",a.answer||""))}}else{body.append(el("h3","form-section",cap(key)),el("div","detail-block",typeof v==="object"?JSON.stringify(v):v))}}
  if(x.kind==="application")body.append(el("p","inline-note","Management alert: "+(x.webhook_delivery||"not recorded")+" · Decision DM: "+(x.decision_dm_delivery||"not recorded")));
  body.append(el("h3","form-section","Management review"));const f=fields(body,x,[["status","Status",{type:"select",options:["new","reviewing","accepted","declined","resolved"]}],["notes","Private management notes",{type:"textarea",maxLength:4000,full:true,rows:5}]]);body.append(button("Export submission JSON",()=>downloadJSON(x,x.id+".json"),"small secondary"));return f.get
 },async v=>{const saved=await api("review_submission",{id:x.id,status:v.status,notes:v.notes,updatedAt:x.updated_at});status("Review saved."+(x.kind==="application"&&["accepted","declined"].includes(v.status)?" Discord DM: "+(saved.decision_dm_delivery||"not recorded")+".":""));await reload()},{saveLabel:"Save review",wide:true})}
}
async function guides(out,run,preset,restricted=false){
 const noun=restricted?"document":"guide",plural=noun+"s",base=restricted?"/documents/":"/guides/";
 const result=await api(restricted?"admin_staff_documents":"guides");if(!alive(run))return;let rows=restricted?result.documents:result.guides,q="",visibility="all";out.replaceChildren();const c=card(restricted?"Restricted documents":"Training guides",restricted?"Only authorized Supervisor+ roles can read published documents.":"Published guides appear in the protected employee portal."),bar=el("div","panel-toolbar"),t=table([restricted?"Document":"Guide","Category","Status","Updated","Actions"]);
 $("admin-actions").append(button("+ New "+noun,()=>edit(null),"primary"));bar.append(searchBox("Search "+plural+"…",v=>{q=v;draw()}),selectBox([["all","All "+plural],["published","Published"],["draft","Drafts"]],visibility,v=>{visibility=v;draw()},"Filter "+plural));c.append(bar,t.wrap);out.append(c);
 function draw(){t.body.replaceChildren();for(const g of rows.filter(x=>matches([x.title,x.slug,x.category,x.summary],q)&&(visibility==="all"||x.published===(visibility==="published")))){const r=el("tr");cell(r,titleCell(g.title,base+g.slug));cell(r,g.category);cell(r,badge(g.published?"Published":"Draft",g.published?"good":"warn"));cell(r,date(g.updated_at));const btns=[button("Edit",()=>edit(g),"small secondary")];if(g.published){const link=el("a","btn small secondary","Open");link.href=base+encodeURIComponent(g.slug);link.target="_blank";link.rel="noopener noreferrer";btns.push(link)}cell(r,actions(...btns));t.body.append(r)}if(!t.body.children.length)noRows(t)}
 function edit(original){const g=copy(original||{slug:"",title:"",summary:"",category:"",body:"",published:false,revision:0});openModal(original?"Edit "+noun:"Create "+noun,"Write Markdown, preview the article, then publish or save it as a draft.",body=>{
  const f=fields(body,g,[["title","Title",{required:true,maxLength:160}],["category","Category",{required:true,maxLength:80}],["slug","URL slug",{required:true,maxLength:100,pattern:"[a-z0-9]+(?:-[a-z0-9]+)*",readOnly:!!g.revision,full:true}],["summary","Summary",{type:"textarea",required:true,maxLength:400,full:true}],["published",restricted?"Publish to restricted library":"Publish to employee guides",{type:"checkbox",full:true}]]);
  let edited=!!g.revision;f.map.slug.input.addEventListener("input",()=>edited=true);f.map.title.input.addEventListener("input",()=>{if(!edited)f.map.slug.input.value=f.map.title.get().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,100).replace(/-$/,"")});
  const md=el("div","md-grid"),source=field("Markdown content",g.body,{type:"textarea",required:true,maxLength:100000,rows:18}),right=el("div"),preview=el("div","markdown-content md-preview guide-preview");right.append(el("p","section-label","Live preview"),preview);md.append(source.wrap,right);body.append(md);const render=()=>renderRscMarkdown(source.get(),preview);source.input.oninput=render;render();return ()=>({...g,...f.get(),body:source.get()})
 },async value=>{const saved=await api(restricted?"save_staff_document":"save_guide",restricted?{document:value}:{guide:value});rows=rows.filter(x=>x.slug!==saved.slug);rows.push(saved);rows.sort((a,b)=>a.title.localeCompare(b.title));draw();status(saved.published?(restricted?"Document published.":"Guide published."):"Draft saved.")},{wide:true,saveLabel:"Save "+noun})}
 draw();if(preset?.create)edit(null)
}
async function announcements(out,run,preset){
 const data=await api("announcements");if(!alive(run))return;let rows=data.announcements,q="";out.replaceChildren();const c=card("Announcement history","Latest 100 notices and their Discord delivery state."),bar=el("div","panel-toolbar"),t=table(["Announcement","Published","Discord delivery","Actions"]);$("admin-actions").append(button("+ Compose announcement",compose,"primary"));
 const notice=el("p","inline-note",webhookConfigured?"Discord webhook configured. You can publish to Discord and the portal, or the portal only.":"Discord webhook is not configured. Portal-only announcements remain available.");c.append(notice);bar.append(searchBox("Search announcements…",v=>{q=v;draw()}));c.append(bar,t.wrap);out.append(c);
 function draw(){t.body.replaceChildren();for(const a of rows.filter(x=>matches(x,q))){const r=el("tr");cell(r,titleCell(a.title,a.author));cell(r,date(a.createdAt));cell(r,openStatus(a.delivery));cell(r,actions(button("View",()=>openModal(a.title,date(a.createdAt)+" · "+a.author,body=>{body.append(el("div","detail-block",a.body),button("Export JSON",()=>downloadJSON(a,a.id+".json")))},()=>{}, {readOnly:true}),"small secondary")));t.body.append(r)}if(!t.body.children.length)noRows(t,"No announcements yet.")}
 function compose(){openModal("Publish announcement","This creates a new notice. Discord delivery may fail independently of the saved portal record.",body=>{
  const f=fields(body,{title:"",body:"",destination:webhookConfigured?"both":"site"},[["title","Title",{required:true,maxLength:256,full:true}],["body","Message",{type:"textarea",required:true,maxLength:4000,rows:8,full:true}],["destination","Publish to",{type:"select",full:true,options:webhookConfigured?[["both","Employee portal and Discord"],["site","Employee portal only"]]:[["site","Employee portal only"]]}]]);return f.get
 },async v=>{const result=await api("publish",{title:v.title,body:v.body,siteOnly:v.destination==="site"});rows.unshift(result);draw();status("Announcement saved · Discord delivery: "+result.delivery+(result.delivery==="unknown"?"; check before reposting.":""))},{saveLabel:"Publish announcement"})}
 draw();if(preset?.create)compose()
}
function sessions(out,run){
 const state=filterControl([["active","Active sessions"],["all","All sessions"]],"active","Session status");
 remoteTable(out,{run,title:"Authorization sessions",description:"Employee sessions: 24h / 30m checks. Management: 12h / 5m checks. Revocation forces a new sign-in.",headers:["Account","Access","Last activity","Expiry / recheck","Status","Actions"],controls:[state],fetchPage:args=>api("sessions",{...args,active:state.element.value==="active"}),drawRow:(x,result,reload)=>{
  const r=el("tr"),self=x.session_id===result.currentSession,ended=x.revoked_at||Date.parse(x.expires_at)<=Date.now();cell(r,titleCell(x.display_name||"Unverified",x.discord_id||x.user_id));cell(r,badge(x.is_admin?"Management":"Employee",x.is_admin?"blue":""));cell(r,date(x.last_seen_at));cell(r,titleCell(date(x.expires_at),"Recheck: "+date(x.recheck_at)));cell(r,badge(x.revoked_at?"Revoked":ended?"Expired":!x.verified_at?"Unverified":Date.parse(x.recheck_at)<=Date.now()?"Check due":self?"Current":"Active",ended?"bad":self?"good":""));
  const revoke=async(all,b)=>{if(!confirm(all?"Revoke every session for this account?":"Revoke this session?"))return;b.disabled=true;try{const result2=await api("revoke_session",all?{userId:x.user_id}:{sessionId:x.session_id});status(result2.count+" session(s) revoked.");if(self){await signout(true);return}await reload()}catch(e){status(e.message,"error")}finally{b.disabled=false}};
  const b=button("Revoke",()=>revoke(false,b),"small danger"),a=button("Revoke all",()=>revoke(true,a),"small secondary");cell(r,actions(...(ended?[]:[b]),a));return r
 }})
}
function auditPage(out,run){remoteTable(out,{run,title:"Activity log",description:"Search management actions, actors or affected records.",headers:["Actor","Action","Target","Date"],fetchPage:args=>api("audit",args),drawRow:x=>{const r=el("tr");cell(r,x.actor_name);cell(r,cap(x.action));cell(r,x.target);cell(r,date(x.created_at));return r}})}
async function renderSpecial(section,out,run,preset){out.className="";switch(section){case "applicationBuilder":return applicationBuilder(out,run);case "roles":return rbac(out,run);case "overview":return overview(out,run);case "submissions":return inbox(out,run,preset);case "guides":return guides(out,run,preset);case "staffDocuments":return guides(out,run,preset,true);case "announcements":return announcements(out,run,preset);case "sessions":return sessions(out,run);case "audit":return auditPage(out,run);default:loading(out,"Unknown section.")}}
initAdmin();

async function rbac(out,run){
 let state=await api("rbac");if(!alive(run))return;
 const perms=state.permissions,ownerRoleIds=state.ownerRoleIds;
 const cloneState=()=>copy(state.roles);
 async function save(roles){const row=await api("save_rbac",{roles,revision:state.revision});state={...state,...row};draw();status("Role permissions saved.")}
 function edit(role){const original=role||{id:crypto.randomUUID(),name:"",discordRoleIds:[],allMembers:false,permissions:[]};
  openModal(role?"Edit role":"Create role","Assign one or more Discord role IDs and select their allowed permissions. Users with multiple roles receive the union of their permissions.",body=>{
   const nm=field("Role name",original.name,{required:true,maxLength:100,full:true});
   const ids=field("Discord role IDs (comma or newline separated)",original.discordRoleIds.join(", "),{full:true,type:"textarea",rows:3});
   const all=field("All Discord server members",original.allMembers,{type:"checkbox",full:true,hint:"Only ordinary employee pages may be granted to all members."});
   body.append(nm.wrap,ids.wrap,all.wrap);
   const checks={};for(const [title,prefix] of [["Employee page access","page."],["Management permissions","manage."],["Admin access","admin."]]){
    const group=el("div","card card-pad");group.append(el("h3","",title));for(const [key,label] of Object.entries(perms).filter(([k])=>k.startsWith(prefix))){const f=field(label,original.permissions.includes(key),{type:"checkbox"});checks[key]=f;group.append(f.wrap)}body.append(group)
   }
   return ()=>({id:original.id,name:nm.get(),discordRoleIds:ids.get().split(/[,\s]+/).filter(Boolean),allMembers:all.get(),permissions:Object.keys(checks).filter(k=>checks[k].get())})
  },async value=>{const roles=cloneState().filter(x=>x.id!==value.id);roles.push(value);await save(roles)},{wide:true,saveLabel:"Save role"});
 }
 function editPage(key){openModal("Access: "+perms[key],"Choose which website roles may view this page. Protected owners always retain access.",body=>{
  const choices=state.roles.map(role=>({role,f:field(role.name,role.permissions.includes(key),{type:"checkbox",disabled:role.allMembers&&key==="page.documents"})}));
  for(const x of choices)body.append(x.f.wrap);
  return ()=>choices.filter(x=>x.f.get()).map(x=>x.role.id)
 },async chosen=>{const roles=cloneState();for(const r of roles)r.permissions=[...new Set([...r.permissions.filter(p=>p!==key),...(chosen.includes(r.id)?[key]:[])])];await save(roles)},{saveLabel:"Save page access"})}
 function draw(){out.replaceChildren();$("admin-actions").replaceChildren(button("+ New role",()=>edit(null),"primary"),button("Refresh",()=>go("roles")));
  const protect=card("Protected owners","These Discord roles always retain all permissions and can edit website roles. Configure recovery role IDs in Supabase secrets.");protect.append(el("p","card-pad",ownerRoleIds.join(", ")||"Not configured"));out.append(protect);
  const roleCard=card("Website roles","Map Discord roles to website permissions."),t=table(["Role","Discord mapping","Permissions","Actions"]);
  for(const role of state.roles){const row=el("tr");cell(row,role.name);cell(row,role.allMembers?"All Discord members":role.discordRoleIds.join(", ")||"Not mapped");cell(row,role.permissions.length);cell(row,actions(button("Edit",()=>edit(role),"small secondary"),button("Delete",async()=>{if(!confirm("Delete "+role.name+"?"))return;try{await save(cloneState().filter(x=>x.id!==role.id))}catch(e){status(e.message,"error")}},"small danger")));t.body.append(row)}if(!state.roles.length)noRows(t);roleCard.append(t.wrap);out.append(roleCard);
  const pages=card("Employee page access","Assign roles directly to each page."),pt=table(["Page","Allowed roles","Actions"]);
  for(const [key,label] of Object.entries(perms).filter(([k])=>k.startsWith("page."))){const row=el("tr");cell(row,label);cell(row,state.roles.filter(r=>r.permissions.includes(key)).map(r=>r.name).join(", ")||"Protected owners only");cell(row,button("Assign roles",()=>editPage(key),"small secondary"));pt.body.append(row)}
  pages.append(pt.wrap);out.append(pages);
 }draw();
}

async function applicationBuilder(out,run){
 let state=await api("application_forms");if(!alive(run))return;
 const types=[["text","Short text"],["textarea","Long answer"],["number","Number"],["select","Dropdown"],["multiple","Multiple choice"],["yesno","Yes / no"]];
 const href=slug=>location.origin+"/forms/?form="+encodeURIComponent(slug);
 function draw(){
  out.replaceChildren();$("admin-actions").replaceChildren(button("+ New application",()=>edit(null),"primary"),button("Refresh",()=>go("applicationBuilder")));
  const c=card("Custom applications","Create shareable forms separately from career applications. Drafts are not accessible."),t=table(["Application","Access","Fields","Status","Actions"]);
  for(const f of state.forms){const r=el("tr");cell(r,titleCell(f.title,f.slug));cell(r,cap(f.access));cell(r,f.fields.length);cell(r,badge(f.published?"Published":"Draft",f.published?"good":"warn"));
   const buttons=[button("Edit",()=>edit(f),"small secondary")];if(f.published){const a=el("a","btn small secondary","Open");a.href=href(f.slug);a.target="_blank";a.rel="noopener noreferrer";buttons.push(a,button("Copy link",async()=>{try{await navigator.clipboard.writeText(href(f.slug));status("Link copied.")}catch{prompt("Copy form link",href(f.slug))}},"small secondary"))}cell(r,actions(...buttons));t.body.append(r)}
  if(!state.forms.length)noRows(t,"No custom applications yet.");c.append(t.wrap);out.append(c)
 }
 function edit(original){
  const form=copy(original||{slug:"",title:"",description:"",access:"public",allowed_roles:[],fields:[],published:false,revision:0});
  openModal(original?"Edit application":"Create application","Design fields, set access, and publish a shareable application URL.",body=>{
   const f=fields(body,form,[["title","Application name",{required:true,maxLength:160}],["slug","URL slug",{required:true,pattern:"[a-z0-9]+(?:-[a-z0-9]+)*",readOnly:!!form.revision,maxLength:100}],["description","Description",{type:"textarea",maxLength:4000,full:true}],["access","Submission access",{type:"select",options:[["public","Public / anonymous"],["discord","Discord sign-in"],["roles","Selected website roles"]],full:true}],["published","Published",{type:"checkbox",full:true}]]);
   let manuallyEdited=!!form.revision;f.map.slug.input.oninput=()=>manuallyEdited=true;f.map.title.input.oninput=()=>{if(!manuallyEdited)f.map.slug.input.value=f.map.title.get().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,100).replace(/-$/,"")};
   const acl=el("div","card card-pad");acl.append(el("h3","","Allowed website roles"));const roleChecks=state.roles.map(r=>({id:r.id,f:field(r.name,form.allowed_roles.includes(r.id),{type:"checkbox"})}));for(const r of roleChecks)acl.append(r.f.wrap);body.append(acl);
   const refreshACL=()=>acl.hidden=f.map.access.get()!=="roles";f.map.access.input.onchange=refreshACL;refreshACL();
   const list=el("div","list-editor"),bar=el("div","panel-toolbar");bar.append(el("h3","","Application fields"),button("+ Add field",()=>{if(form.fields.length>=30)return;form.fields.push({id:crypto.randomUUID(),label:"",type:"text",required:true,options:[]});render()}));body.append(bar,list);
   function capture(){for(const x of list.children){if(!x.getValues)continue;const v=x.getValues();Object.assign(form.fields.find(f=>f.id===v.id),v)}}
   function render(){list.replaceChildren();for(const item of form.fields){const row=card("Question "+(form.fields.indexOf(item)+1)),inputs=fields(row,item,[["label","Question label",{required:true,maxLength:240,full:true}],["type","Field type",{type:"select",options:types}],["required","Required",{type:"checkbox"}]]);
    const options=field("Options (one per line)",(item.options||[]).join("\n"),{type:"textarea",full:true,rows:3});row.append(options.wrap);
    const sync=()=>options.wrap.hidden=!["select","multiple"].includes(inputs.map.type.get());inputs.map.type.input.onchange=sync;sync();
    row.getValues=()=>({...item,...inputs.get(),options:options.get().split(/\n/).map(x=>x.trim()).filter(Boolean)});
    const buttons=el("div","row-actions");for(const [label,delta] of [["Move up",-1],["Move down",1]])buttons.append(button(label,()=>{capture();const i=form.fields.indexOf(item),j=i+delta;if(j<0||j>=form.fields.length)return;[form.fields[i],form.fields[j]]=[form.fields[j],form.fields[i]];render()},"small secondary"));buttons.append(button("Remove",()=>{capture();form.fields=form.fields.filter(x=>x.id!==item.id);render()},"small danger"));row.append(buttons);list.append(row)
   }}render();
   // Preserve unsaved question inputs before appending another field.
   bar.children[1].onclick=()=>{capture();if(form.fields.length>=30)return;form.fields.push({id:crypto.randomUUID(),label:"",type:"text",required:true,options:[]});render()};
   return ()=>{capture();return {...form,...f.get(),allowed_roles:roleChecks.filter(x=>x.f.get()).map(x=>x.id)}}
  },async value=>{const saved=await api("save_application_form",{form:value});state.forms=state.forms.filter(x=>x.slug!==saved.slug);state.forms.push(saved);state.forms.sort((a,b)=>a.title.localeCompare(b.title));draw();status(saved.published?"Application published.":"Application draft saved.")},{wide:true,saveLabel:"Save application"})
 }draw()
}
