"use strict";
(async()=>{
const kind=document.body.dataset.community,staff=document.body.dataset.access==="employee",root=document.getElementById("community-content");
const labels={auctions:["Auctions","Auction","Auction Manager","Place bid"],polls:["Live Voting & Polls","Poll","Live Voting & Polls","Submit vote"],giveaways:["Giveaways","Giveaway","Giveaway Manager","Enter giveaway"]};
if(!labels[kind]||!root)return;
const [plural,singular,managerTitle,submitTitle]=labels[kind],scope=staff?"staff":"public";
const e=(tag,cl="",t)=>{const n=document.createElement(tag);if(cl)n.className=cl;if(t!==undefined)n.textContent=String(t);return n},add=(p,...n)=>{p.append(...n);return p},note=t=>e("p","muted",t),panel=t=>add(e("section","es-panel"),e("h2","",t)),actions=(...n)=>add(e("div","es-actions"),...n);
const btn=(t,fn,primary=false)=>{const n=e("button","button "+(primary?"primary":"secondary"),t);n.type="button";n.onclick=fn;return n},link=(t,href)=>{const a=e("a","button secondary",t);a.href=href;return a};
const money=n=>"$"+Number(n).toLocaleString("en-US",{maximumFractionDigits:0}),local=v=>{const d=new Date(v);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)},dt=v=>new Date(v).toLocaleString();
const wrap=e("div","es"+(staff?"":" es-public")),status=e("p","es-status");status.setAttribute("role","status");
const heading=(title,sub,...buttons)=>add(e("header","es-head"),add(e("div"),e("p","es-kicker",staff?"COMMUNITY OPERATIONS":"RISING SUN CUSTOMS"),e("h1","",title),note(sub)),actions(...buttons));
const tag=phase=>e("span","es-tag "+(phase==="open"?"registration":phase),phase);
let canManage=false,row=null,busy=false,timer=null,clock=null,view=0;
const publicPath="/"+kind+"/",staffPath={auctions:"/auction-manager/",polls:"/poll-manager/",giveaways:"/giveaway-manager/"}[kind];
const request=(action,data={},auth=staff)=>RSCAuth.applicationApi(action,{kind,...data},auth);
function report(t,error=false){status.textContent=t;status.classList.toggle("error",error)}
function clearTimers(){if(timer)clearInterval(timer);if(clock)clearInterval(clock);timer=clock=null}
async function guarded(fn){if(busy)return;busy=true;report("Working…");try{await fn();if(status.textContent==="Working…")report("")}catch(err){report(err.message,true)}finally{busy=false}}
const label=(t,n,wide=false)=>add(e("label","es-field"+(wide?" wide":"")),e("span","",t),n);
function input(type,v="",min,max){const n=e("input");n.type=type;n.value=v;if(min!==undefined)n.min=min;if(max!==undefined)n.max=max;return n}
function textarea(v=""){const n=e("textarea");n.value=v;return n}
function select(opts,v){const n=e("select");opts.forEach(([value,title])=>n.append(new Option(title,value)));n.value=v;return n}
function check(t,v){const n=input("checkbox");n.checked=!!v;return {n,node:add(e("label","es-check"),n,e("span","",t))}}
function table(head,rows){const t=e("table","es-table"),h=e("thead"),hr=e("tr"),b=e("tbody");head.forEach(x=>hr.append(e("th","",x)));h.append(hr);for(const r of rows){const tr=e("tr");for(const v of r){const td=e("td");if(v instanceof Node)td.append(v);else td.textContent=v==null?"—":String(v);tr.append(td)}b.append(tr)}return add(e("div","es-scroll"),add(t,h,b))}
function defaults(){const now=Date.now();return {title:"",body:"",phase:"draft",public:true,startsAt:new Date(now).toISOString(),endsAt:new Date(now+86400000).toISOString(),start:1000,increment:100,item:"",options:["Option A","Option B"],maxChoices:1,change:false,results:true,prize:"",winnerCount:1}}
function editor(c,onSave){
 const f=e("form","es-form"),m={};
 const field=(key,t,n,wide=false)=>{m[key]=n;f.append(label(t,n,wide));return n};
 const flag=(key,t)=>{const x=check(t,c[key]);m[key]=x.n;f.append(x.node)};
 field("title",singular+" title",input("text",c.title),true).required=true;
 field("body","Description and rules",textarea(c.body),true);
 field("startsAt","Starts (your local time)",input("datetime-local",local(c.startsAt))).required=true;
 field("endsAt","Ends (your local time)",input("datetime-local",local(c.endsAt))).required=true;
 field("phase","Status",select([["draft","Draft"],["open","Open / scheduled"],["closed","Closed"],["cancelled","Cancelled"]],c.phase));
 flag("public","Visible on customer website");
 if(kind==="auctions"){
  field("item","Item / vehicle being auctioned",input("text",c.item),true).required=true;
  field("start","Starting bid (in-game dollars)",input("number",c.start,1,1000000000)).required=true;
  field("increment","Minimum bid increment",input("number",c.increment,1,1000000000)).required=true;
 }else if(kind==="polls"){
  field("options","Choices (one per line, 2–12)",textarea(c.options.join("\n")),true).required=true;
  field("maxChoices","Maximum selections per voter",input("number",c.maxChoices,1,12)).required=true;
  flag("change","Allow voters to change their answer");flag("results","Show results while voting is open");
 }else{
  field("prize","Prize description",input("text",c.prize),true).required=true;
  field("winnerCount","Number of unique winners",input("number",c.winnerCount,1,25)).required=true;
 }
 const b=btn("Save "+singular.toLowerCase(),()=>{},true);b.type="submit";f.append(b);
 f.onsubmit=ev=>{ev.preventDefault();guarded(async()=>{const data={};for(const [key,n] of Object.entries(m)){data[key]=n.type==="checkbox"?n.checked:n.type==="number"?Number(n.value):n.value}data.startsAt=new Date(data.startsAt).toISOString();data.endsAt=new Date(data.endsAt).toISOString();if(data.options)data.options=data.options.split("\n").map(x=>x.trim()).filter(Boolean);await onSave(data)})};return f;
}
function listURL(id){return (staff?staffPath:publicPath)+"?activity="+encodeURIComponent(id)}
function setURL(id){history.replaceState(null,"",id?listURL(id):(staff?staffPath:publicPath))}
async function getDetail(id){return staff?request("engagement_detail",{id}):(await request("engagement_public",{id},false))[0]}
async function loadList(){
 clearTimers();view++;row=null;setURL(null);
 wrap.replaceChildren(heading(staff?managerTitle:plural,staff?"Create and manage community activities.":"Browse current and past RSC activities.",...(canManage?[btn("+ Create "+singular,createScreen,true)]:[])),status);
 const list=await request(staff?"engagement_staff":"engagement_public",{},staff);
 const g=e("div","es-grid eg-list");
 for(const x of [...list].sort((a,b)=>Number(a.phase==="closed")-Number(b.phase==="closed")||Date.parse(a.config.endsAt)-Date.parse(b.config.endsAt))){
  const c=x.config,p=panel(c.title);p.classList.add("eg-record");p.prepend(tag(x.phase));p.append(note((staff?(c.public?"Public":"Employee only")+" · ":"")+"Ends "+dt(c.endsAt)),e("p","es-copy",c.body));
  if(kind==="auctions")p.append(e("p","eg-amount",money(x.highest?.amount??c.start)),note(x.count+" bids"));
  else if(kind==="polls")p.append(note(x.count+" voters · "+c.options.length+" choices"));
  else p.append(e("h3","",c.prize),note(x.count+" entries · "+c.winnerCount+" winner(s)"));
  p.append(btn("Open "+singular.toLowerCase(),()=>guarded(async()=>{const data=await getDetail(x.id);if(!data)throw Error("Activity unavailable.");row=data;setURL(row.id);detail()}),true));g.append(p);
 }
 if(!g.children.length)g.append(note("No activities at the moment."));wrap.append(g);
}
function createScreen(){clearTimers();view++;wrap.replaceChildren(heading("Create "+singular,"Set up an activity before publishing.",btn("Back",()=>guarded(loadList))),status);const p=panel("Settings");p.append(editor(defaults(),async config=>{row=await request("engagement_create",{config});setURL(row.id);detail()}));wrap.append(p)}
function countdown(x){const at=Date.parse(x.phase==="scheduled"?x.config.startsAt:x.config.endsAt),ms=at-Date.now();if(!["open","scheduled"].includes(x.phase)||ms<=0)return x.phase==="scheduled"?"Opening soon":x.phase==="open"?"Ending now":x.phase;const secs=Math.ceil(ms/1000),days=Math.floor(secs/86400),h=Math.floor(secs%86400/3600),m=Math.floor(secs%3600/60),s=secs%60;return (x.phase==="scheduled"?"Opens in ":"Ends in ")+(days?days+"d ":"")+String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")+":"+String(s).padStart(2,"0")}
function detail(){
 clearTimers();const current=++view,c=row.config,id=row.id,editorSnapshot=JSON.stringify(row.config);
 const buttons=[btn("All "+plural,()=>guarded(loadList)),btn("Refresh",()=>guarded(async()=>{row=await getDetail(id);detail()}))];
 if(staff&&c.public&&!["draft","cancelled"].includes(c.phase))buttons.push(link("Customer page",publicPath+"?activity="+id));
 wrap.replaceChildren(heading(c.title,"Starts "+dt(c.startsAt)+" · Ends "+dt(c.endsAt),...buttons),status);
 const p=panel("Activity details"),meta=e("div"),desc=e("p","es-copy",c.body),count=e("p","eg-countdown");
 meta.append(tag(row.phase));p.append(meta,desc,count);
 if(kind==="auctions")p.append(e("h3","",c.item),note("Minimum increment "+money(c.increment)+". All bids and settlement are in-game; no online payments."));
 if(kind==="giveaways")p.append(e("h3","",c.prize),note("Free entry, one per Discord account · "+c.winnerCount+" randomly selected winner(s)."));
 if(kind==="polls")p.append(note("Select up to "+c.maxChoices+" choice(s). "+(c.change?"You may change your vote.":"One vote submission per account.")+" Individual selections are not shown to staff."));
 const result=panel(kind==="auctions"?"Auction results":kind==="polls"?"Live results":"Giveaway results"),resultContent=e("div","eg-result");
 result.classList.add("eg-results-wrap");result.append(resultContent);
 if(kind==="polls")result.append(btn("Fullscreen results",async()=>{try{await result.requestFullscreen()}catch(err){report(err.message,true)}}));
 const formPanel=panel(kind==="auctions"?"Place your bid":kind==="polls"?"Cast your vote":"Enter giveaway");
 const form=e("form","es-form"),submit=btn(submitTitle,()=>{},true);submit.type="submit";let name,amount,choices=[];
 if(kind==="auctions"||kind==="giveaways"){name=input("text");name.required=true;name.maxLength=100;form.append(label("Character name",name,true));if(kind==="auctions"){amount=input("number",row.minimum,row.minimum,1000000000);amount.required=true;form.append(label("Bid amount (in-game)",amount,true))}}
 else for(const [i,option] of c.options.entries()){const n=input(c.maxChoices===1?"radio":"checkbox",i);if(c.maxChoices===1)n.name="poll-choice";choices.push(n);form.append(add(e("label","eg-choice"),n,e("span","",option)))}
 const participationHint=note("");form.append(submit,participationHint);formPanel.append(form);
 try{const draft=JSON.parse(sessionStorage.getItem("rsc.engagement.return")||"null");if(draft?.kind===kind&&draft.id===id){if(name)name.value=draft.name||"";if(amount)amount.value=draft.amount||row.minimum;for(const i of draft.choices||[])if(choices[i])choices[i].checked=true;report("Continue by submitting your "+singular.toLowerCase()+" entry.")}}catch{}
 form.onsubmit=ev=>{ev.preventDefault();guarded(async()=>{
  const data={id,scope};if(name)data.name=name.value;if(amount)data.amount=Number(amount.value);if(choices.length){data.choices=choices.flatMap((n,i)=>n.checked?[i]:[]);data.optionLabels=c.options;}
  try{await request("engagement_participate",data,true);sessionStorage.removeItem("rsc.engagement.return");report(kind==="auctions"?"Bid recorded.":kind==="polls"?"Vote recorded.":"Giveaway entry confirmed.");row=await getDetail(id);paint(row);if(kind==="auctions")amount.value=row.minimum}
  catch(err){if(err.status===401&&!staff){sessionStorage.setItem("rsc.engagement.return",JSON.stringify({kind,...data}));await RSCAuth.engagementSignin(kind);return}throw err}
 })};
 wrap.append(add(e("div","eg-layout"),add(e("div","es-grid"),p,formPanel),result));
 const managerPanel=canManage?panel("Management controls"):null,managerResults=canManage?e("div","es-grid"):null;
 if(managerPanel){managerPanel.append(editor(c,async config=>{if(JSON.stringify(row.config)!==editorSnapshot)throw Error("Settings changed while editing. Refresh before saving.");row=await request("engagement_save",{id,revision:row.revision,config});detail()}),managerResults);wrap.append(managerPanel)}
 function paint(x){
  meta.replaceChildren(tag(x.phase));count.textContent=countdown(x);submit.disabled=x.phase!=="open";participationHint.textContent=x.phase==="open"?(staff?"Submit using your signed-in account.":"Discord sign-in required to submit."):"Participation is "+x.phase+".";
  if(amount){amount.min=x.minimum;if(Number(amount.value)<x.minimum&&document.activeElement!==amount)amount.value=x.minimum}
  resultContent.replaceChildren(e("h3","",c.title));
  if(kind==="auctions"){
   resultContent.append(note(x.highest?"Highest bid":"Starting bid"),e("p","eg-amount",money(x.highest?.amount??c.start)),note(x.highest?"Leading bidder: "+x.highest.name:"No bids yet."),note(x.count+" bids · Next minimum "+money(x.minimum)));
   if(x.winner)resultContent.append(e("h3","","Winner: "+x.winner.name),note(money(x.winner.amount)+" · "+(x.winner.delivered?"Completed":"Awaiting settlement")));
  }else if(kind==="polls"){
   resultContent.append(note(x.count+" total voters"));
   if(!x.results)resultContent.append(note("Results will be available when voting closes."));
   else for(const r of x.results){const pct=x.count?Math.round(r.count/x.count*100):0,fill=e("span");fill.style.width=pct+"%";resultContent.append(add(e("div","eg-poll-line"),add(e("div"),e("strong","",r.name),e("span","",r.count+" · "+pct+"%")),add(e("div","eg-track"),fill)))}
  }else{
   resultContent.append(e("p","eg-amount",x.count+" entries"));
   if(x.winners?.length){resultContent.append(e("h3","","Winners"));for(const w of x.winners)resultContent.append(e("p","",w.name+" · "+(w.delivered?"Prize delivered":"Awaiting prize")))}else resultContent.append(note("Winners have not been drawn yet."));
  }
  if(managerResults){
   managerResults.replaceChildren();
   if(kind!=="polls"){
    const final=panel(kind==="auctions"?"Finalize auction":"Draw giveaway winners");
    const finalized=!!x.winners?.length;
    const b=btn(kind==="auctions"?"Confirm winning bid":"Draw unique winners",()=>guarded(async()=>{if(!confirm("Finalize now? Results cannot be redrawn."))return;row=await request("engagement_finalize",{id,revision:row.revision});paint(row)}),true);b.disabled=x.phase!=="closed"||!x.count||finalized;final.append(note("Close the activity or let its end time pass before finalizing."),b);
    const wins=x.winners||[];if(wins.length)final.append(table(["Winner","Discord ID","Fulfillment"],wins.map(w=>[w.name,w.discordId,btn(w.delivered?"Mark pending":"Mark delivered",()=>guarded(async()=>{row=await request("engagement_deliver",{id,revision:row.revision,winnerId:w.id,delivered:!w.delivered});paint(row)}))])));
    managerResults.append(final);
    if(x.entries){const entries=panel(kind==="auctions"?"Bid history":"Entry list");entries.append(table(kind==="auctions"?["Character","Discord ID","Amount","Time"]:["Character","Discord ID","Time"],x.entries.slice().reverse().map(r=>kind==="auctions"?[r.name,r.discordId,money(r.amount),dt(r.at)]:[r.name,r.discordId,dt(r.at)])));managerResults.append(entries)}
   }
  }
 }
 paint(row);
 clock=setInterval(()=>{if(view===current)count.textContent=countdown(row)},1000);
 timer=setInterval(async()=>{if(busy||view!==current)return;try{const x=await getDetail(id);if(view!==current||busy)return;if(!x){report("Activity no longer available.",true);submit.disabled=true;return}if(!staff&&JSON.stringify(x.config)!==JSON.stringify(c)){row=x;detail();return}row=x;paint(x)}catch(err){report("Refresh: "+err.message,true)}},8000);
}
try{
 if(staff){const a=await RSCAuth.requireEmployee();canManage=a.owner||a.permissions.includes("manage."+kind)}
 let id=new URLSearchParams(location.search).get("activity");
 if(!staff&&new URLSearchParams(location.search).has("code")){const pending=JSON.parse(sessionStorage.getItem("rsc.engagement.return")||"null");await RSCAuth.eventSession();if(pending?.kind===kind){id=pending.id;setURL(id)}}
 if(id){row=await getDetail(id);if(!row)throw Error("Activity unavailable.");detail()}else await loadList();
 root.replaceChildren(wrap);
}catch(err){wrap.replaceChildren(heading(plural,"Activity unavailable.",link("Back to activities",staff?staffPath:publicPath)),status);report(err.message,true);root.replaceChildren(wrap)}
})();
