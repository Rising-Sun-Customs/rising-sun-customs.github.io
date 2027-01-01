"use strict";
// Uses the existing admin helpers, authorization and revision-checked mutation API.
async function shiftAdminPage(out,run){
 const valid=()=>run===viewId&&current==="shifts";
 let data,range={},offset=0,tab="active",q="",selection=new Map(),loadingData=false;
 const dur=n=>{n=Math.max(0,Math.floor(Number(n)||0));return Math.floor(n/3600)+"h "+Math.floor(n%3600/60)+"m"};
 const dateLocal=x=>{const d=new Date(x);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)};
 const valueTime=v=>v?new Date(v).toISOString():null;
 const reportText=(x)=>String(x??"").replace(/^[=+\-@\t\r]/,"'$&");
 async function load(){
  if(loadingData)return;loadingData=true;
  try{const d=await api("shift_admin_list",{...range,offset});if(!valid())return;data=d;range={from:d.from,to:d.to};selection.clear();draw()}
  catch(e){if(valid())status(e.message,"error")}finally{loadingData=false}
 }
 async function mutate(command,payload){
  const r=await api("shift_admin_change",{command,...payload});if(!valid())return r;await load();status("Shift changes saved.");return r;
 }
 function act(command,payload){return mutate(command,payload).catch(e=>status(e.message,"error"))}
 function evidence(row,phase){
  return async()=>{try{const d=await api("shift_admin_evidence",{id:row.id,phase});if(!valid())return;openModal("Shift "+phase+" screenshot","Private link expires after 60 seconds.",body=>{const img=el("img");img.src=d.url;img.alt=phase+" shift screenshot";img.style.maxWidth="100%";img.style.maxHeight="65vh";body.append(img,external("Open original",d.url));return ()=>null},()=>{},{wide:true,readOnly:true})}catch(e){status(e.message,"error")}};
 }
 function evidenceCell(row){
  const v=el("div");v.append(badge(row.missing_evidence?(data.settings.data.requireEvidence?"Missing":"Optional"):"Complete",row.missing_evidence&&data.settings.data.requireEvidence?"warn":"good"));
  const links=actions();if(row.start_image)links.append(button("Start",evidence(row,"start"),"small secondary"));if(row.end_image)links.append(button("End",evidence(row,"end"),"small secondary"));if(row.recording_url)links.append(external("Recording",row.recording_url));v.append(links);return v;
 }
 function adjust(rows){
  const isSingle=rows.length===1;openModal("Adjust "+rows.length+" shift"+(isSingle?"":"s"),"Leave either time blank to keep it unchanged. Times are entered in your browser’s local time. Any adjusted shift returns to pending review.",body=>{
   const f=fields(body,{start:isSingle?dateLocal(rows[0].started_at):"",end:isSingle?dateLocal(rows[0].ended_at):"",note:""},[["start","Correct clock-in",{type:"datetime-local"}],["end","Correct clock-out",{type:"datetime-local"}],["note","Adjustment reason",{type:"textarea",full:true,required:true,maxLength:2000}]]);
   return ()=>{const v=f.get();return {rows:refs(rows),start:valueTime(v.start),end:valueTime(v.end),note:v.note}}
  },v=>mutate("adjust",v));
 }
 function refs(rows){return rows.map(r=>({id:r.id,revision:r.revision}))}
 function review(rows,decision){
  if(!rows.length)return;
  openModal((decision==="approved"?"Approve ":"Reject ")+rows.length+" shift"+(rows.length===1?"":"s"),decision==="approved"?"Approved time counts toward reviewed hours. Verify evidence before approval.":"Rejected time is excluded from worked and approved totals.",body=>{
   const f=field("Review note","",{type:"textarea",rows:4,maxLength:2000,required:decision==="rejected",full:true});body.append(f.wrap);return ()=>({rows:refs(rows),decision,note:f.get()});
  },v=>mutate("review",v));
 }
 function forceEnd(rows){if(rows.length&&confirm("End "+rows.length+" active shift(s) now? All will be flagged for review."))act("force_end",{rows:refs(rows)})}
 function settings(){
  const cfg=data.settings.data;
  openModal("Shift settings","Configure all timing safeguards in minutes. Storm times are daily in the selected shop time zone.",body=>{
   const f=fields(body,{...cfg,stormText:cfg.stormTimes.join("\n")},[
    ["timezone","IANA time zone",{required:true,full:true,hint:"Example: America/Chicago"}],["weeklyMinutes","Weekly requirement (minutes)",{type:"number",min:0,max:10080,step:1,required:true}],
    ["checkMinutes","First activity check (minutes)",{type:"number",min:5,max:1440,step:1,required:true}],["secondMinutes","Second reminder after first (minutes)",{type:"number",min:1,max:120,step:1,required:true}],
    ["timeoutMinutes","Auto clock-out after first (minutes)",{type:"number",min:2,max:240,step:1,required:true}],["maximumMinutes","Maximum shift (minutes)",{type:"number",min:10,max:1440,step:1,required:true}],
    ["stormText","Daily storm times (HH:MM, one per line)",{type:"textarea",full:true,rows:4,hint:"Blank disables scheduled storm clock-outs."}],["requireEvidence","Flag missing start/end screenshots or recording link",{type:"checkbox",full:true}]
   ]);
   return ()=>{const {stormText,...v}=f.get();return {revision:data.settings.revision,data:{...v,stormTimes:stormText.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)}}}
  },v=>mutate("settings",v),{wide:true});
 }
 function editStaff(row){
  openModal(row?"Edit tracked employee":"Add tracked employee","Employees who use Shift Management register automatically. Add other staff here to include them in requirement monitoring.",body=>{
   const f=fields(body,{discordId:row?.discord_id||"",name:row?.name||"",included:row?.included??true},[["discordId","Discord user ID",{required:true,readOnly:!!row,full:true,pattern:"[0-9]{17,20}"}],["name","Employee name",{required:true,full:true,maxLength:120}],["included","Include in weekly requirement monitoring",{type:"checkbox",full:true}]]);
   return f.get;
  },v=>mutate("staff",v));
 }
 function decideCorrection(row,decision){
  openModal((decision==="approved"?"Approve":"Deny")+" correction",row.name+" • "+date(row.proposed_start)+" → "+date(row.proposed_end),body=>{
   body.append(el("p","inline-note",row.reason));const f=field("Decision note","",{type:"textarea",rows:3,required:true,maxLength:2000});body.append(f.wrap);return ()=>({id:row.id,revision:row.revision,decision,note:f.get()});
  },v=>mutate("correction",v))
 }
 function downloadCSV(rows,name){
  const csv=rows.map(row=>row.map(v=>'"'+reportText(v).replaceAll('"','""')+'"').join(",")).join("\r\n");
  const u=URL.createObjectURL(new Blob(["\ufeff",csv],{type:"text/csv;charset=utf-8"})),a=el("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)
 }
 async function exportHistory(){
  if(!data)return;try{
   const snapshot={...range},rows=[];for(let i=0;i<data.count;i+=200){const d=await api("shift_admin_list",{...snapshot,offset:i});rows.push(...d.history);if(i>100000)throw Error("Choose a smaller report period.")}
   downloadCSV([["Employee","Discord ID","Started ISO","Ended ISO","Worked seconds","Break seconds","Method","Review","Missing evidence","Notes"],...rows.map(r=>[r.name,r.discord_id,r.started_at,r.ended_at,r.seconds,r.break_seconds,r.end_method,r.review_status,r.missing_evidence,r.notes])],"rsc-shift-history.csv");
  }catch(e){status(e.message,"error")}
 }
 function exportTotals(){downloadCSV([["Name","Discord ID","Included","Weekly worked seconds","Weekly approved seconds","Monthly worked seconds","Monthly approved seconds","Report worked seconds","Report approved seconds"],...data.staff.map(r=>[r.name,r.discord_id,r.included,r.week.worked,r.week.approved,r.month.worked,r.month.approved,r.report.worked,r.report.approved])],"rsc-shift-hours.csv")}
 function draw(){
  if(!valid())return;out.replaceChildren();out.className="stack";
  const cfg=data.settings.data,tracked=data.staff.filter(x=>x.included),below=tracked.filter(x=>x.week.worked<cfg.weeklyMinutes*60);
  const stats=el("div","shift-metrics");
  for(const [title,value,sub] of [["On duty",data.active.length,"Includes employees on break"],["Below weekly target",below.length,tracked.length+" tracked employees"],["Pending corrections",data.corrections.length,data.delivery.failed+" failed notification deliveries"]]){const c=el("div","shift-metric");c.append(el("span","",title),el("strong","",value),el("small","",sub));stats.append(c)}out.append(stats);
  const tools=card("Shift management","Review shifts, monitor hours, and configure activity reminders.");const tabs=el("div","shift-admin-tools");
  for(const [id,label] of [["active","On duty"],["history","Shift history"],["staff","Employee hours"],["corrections","Corrections"]])tabs.append(button(label,()=>{tab=id;selection.clear();q="";draw()},tab===id?"primary":"secondary"));
  tabs.append(button("Settings",settings),button("Refresh",load));tools.append(tabs);
  const alerts=el("p","shift-admin-note",[
   "Time zone: "+cfg.timezone,"Weekly target: "+dur(cfg.weeklyMinutes*60),"Next review: "+date(data.periods.nextReview),
   "Bot: "+(data.notifications.bot?"configured":"missing"),"Shift webhook: "+(data.notifications.logs?"configured":"missing"),"Alerts webhook: "+(data.notifications.alerts?"configured":"missing"),
   "Scheduler secret: "+(data.notifications.scheduler?"configured":"missing")+" (check Cron deployment separately)"
  ].join("  •  "));tools.append(alerts);out.append(tools);
  if(tab==="history"||tab==="staff"){
   const c=card("Report period","First/third Monday review periods are calculated in the shop time zone. Custom dates use your device’s local time."),p=el("div","shift-admin-tools"),f=field("From",dateLocal(range.from),{type:"datetime-local"}),t=field("To",dateLocal(range.to),{type:"datetime-local"});
   p.append(f.wrap,t.wrap,button("Apply",()=>{try{range={from:valueTime(f.get()),to:valueTime(t.get())};offset=0;load()}catch(e){status(e.message,"error")}},"primary"));
   for(const [label,start,end] of [["This week",data.periods.weekStart,data.periods.now],["This month",data.periods.monthStart,data.periods.now],["Current review period",data.periods.reviewStart,data.periods.now],["Previous review period",data.periods.previousReviewStart,data.periods.reviewStart]])if(start)p.append(button(label,()=>{range={from:start,to:end};offset=0;load()},"small secondary"));
   p.append(button("Export history CSV",exportHistory),button("Export hours CSV",exportTotals));c.append(p);out.append(c);
  }
  if(tab==="staff"){
   const c=card("Employee hours","Employees register on first use. Add staff who have not signed in to include zero-hour employees.");const bar=el("div","panel-toolbar"),t=table(["Employee","Weekly worked","Weekly approved","Monthly worked","Report worked / approved","Requirement","Actions"]);bar.append(button("+ Add employee",()=>editStaff(null),"primary"));
   const drawStaff=()=>{t.body.replaceChildren();for(const row of data.staff.filter(x=>matches(x,q))){const tr=el("tr");cell(tr,titleCell(row.name,row.discord_id));cell(tr,dur(row.week.worked));cell(tr,dur(row.week.approved));cell(tr,dur(row.month.worked));cell(tr,dur(row.report.worked)+" / "+dur(row.report.approved));cell(tr,badge(!row.included?"Not tracked":row.week.worked>=cfg.weeklyMinutes*60?"Met":"Below target",!row.included?"":row.week.worked>=cfg.weeklyMinutes*60?"good":"warn"));cell(tr,button("Edit",()=>editStaff(row),"small secondary"));t.body.append(tr)}if(!t.body.children.length)noRows(t,"No tracked employees.")};
   bar.append(searchBox("Search employees…",v=>{q=v;drawStaff()}));c.append(bar,t.wrap);out.append(c);drawStaff();return;
  }
  if(tab==="corrections"){
   const c=card("Pending shift corrections"),t=table(["Employee","Proposed clock-in","Proposed clock-out","Reason","Actions"]);
   for(const row of data.corrections){const tr=el("tr");cell(tr,row.name);cell(tr,date(row.proposed_start));cell(tr,date(row.proposed_end));cell(tr,row.reason);cell(tr,actions(button("Approve",()=>decideCorrection(row,"approved"),"small primary"),button("Deny",()=>decideCorrection(row,"denied"),"small danger")));t.body.append(tr)}
   if(!t.body.children.length)noRows(t,"No pending correction requests.");c.append(t.wrap);out.append(c);return;
  }
  const active=tab==="active",rows=active?data.active:data.history,c=card(active?"Currently clocked in":"Completed shifts",active?"Force-end forgotten shifts if needed.":"Review auto-ended shifts and missing evidence. Changes use revision checks."),bar=el("div","panel-toolbar"),t=table(["","Employee","Clock in","Clock out","Worked","Method / status","Evidence","Actions"]);
  const header=el("input","shift-admin-selection");header.type="checkbox";header.setAttribute("aria-label","Select visible shifts");t.wrap.querySelector("th").append(header);
  const n=el("span","section-label","0 selected"),clear=button("Clear selection",()=>{selection.clear();drawRows()},"small subtle");
  const bulk=active?[button("End selected",()=>forceEnd([...selection.values()]),"small danger")]:[button("Approve selected",()=>review([...selection.values()],"approved"),"small primary"),button("Reject selected",()=>review([...selection.values()],"rejected"),"small danger"),button("Adjust selected",()=>adjust([...selection.values()]),"small secondary")];
  let visible=[];
  const sync=()=>{const count=visible.filter(x=>selection.has(x.id)).length;header.checked=visible.length>0&&count===visible.length;header.indeterminate=count>0&&count<visible.length;header.disabled=!visible.length;n.textContent=selection.size+" selected";for(const b of [...bulk,clear])b.disabled=!selection.size};
  header.onchange=()=>{for(const x of visible)if(header.checked)selection.set(x.id,x);else selection.delete(x.id);drawRows()};
  const filter=searchBox("Search employee, status or notes…",v=>{q=v;drawRows()});bar.append(filter,n,...bulk,clear);c.append(bar,t.wrap);out.append(c);
  function drawRows(){
   t.body.replaceChildren();visible=rows.filter(x=>matches(x,q));for(const row of visible){const tr=el("tr",selection.has(row.id)?"shift-admin-selected":""),ck=el("input","shift-admin-selection");ck.type="checkbox";ck.checked=selection.has(row.id);ck.setAttribute("aria-label","Select shift of "+row.name);ck.onchange=()=>{if(ck.checked)selection.set(row.id,row);else selection.delete(row.id);tr.classList.toggle("shift-admin-selected",ck.checked);sync()};cell(tr,ck);
    cell(tr,titleCell(row.name,row.notes?.slice(0,120)));cell(tr,date(row.started_at));cell(tr,date(row.ended_at));cell(tr,titleCell(dur(row.seconds),dur(row.break_seconds)+" break"));
    cell(tr,titleCell(active?(row.break_started_at?"On break":"On duty"):cap(row.end_method),active?(row.reminder_stage?"Awaiting activity confirmation":"Last confirmation "+date(row.last_confirmed_at)):row.review_status));
    cell(tr,evidenceCell(row));cell(tr,active?button("End shift",()=>forceEnd([row]),"small danger"):actions(button("Approve",()=>review([row],"approved"),"small secondary"),button("Reject",()=>review([row],"rejected"),"small danger"),button("Adjust",()=>adjust([row]),"small secondary")));t.body.append(tr)}
   if(!t.body.children.length)noRows(t,active?"No active shifts.":"No completed shifts in this period.");sync()
  }drawRows();
  if(!active){const pager=el("div","shift-admin-tools"),prev=button("Previous page",()=>{offset=Math.max(0,offset-200);load()}),next=button("Next page",()=>{offset+=200;load()});prev.disabled=offset===0;next.disabled=offset+200>=data.count;pager.append(prev,el("span","section-label",data.count+" shifts • Page "+(Math.floor(offset/200)+1)),next);c.append(pager)}
 }
 await load();
 const liveTimer=setInterval(()=>{if(!valid()){clearInterval(liveTimer);return}if(tab==="active"&&!selection.size&&!$("editor-dialog").open&&!loadingData)load()},45000);
}
