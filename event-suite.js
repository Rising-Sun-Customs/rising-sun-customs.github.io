"use strict";
(async()=>{
const root=document.getElementById("community-content"),staff=document.body.dataset.access==="employee";
const el=(t,c="",s)=>{const n=document.createElement(t);if(c)n.className=c;if(s!==undefined)n.textContent=s;return n};
const add=(parent,...nodes)=>{parent.append(...nodes);return parent},panel=(title)=>add(el("section","es-panel"),el("h2","",title)),note=s=>el("p","muted",s);
const btn=(s,fn,primary=false)=>{const b=el("button","button "+(primary?"primary":"secondary"),s);b.type="button";b.onclick=fn;return b};
const link=(s,href)=>{const a=el("a","button secondary",s);a.href=href;return a};
const dollars=n=>n?new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(n):"FREE";
const date=x=>[x.date,x.time,x.location].filter(Boolean).join(" · ");
const split=s=>s.split("\n").map(x=>x.trim()).filter(Boolean);
const status=el("p","es-status");status.setAttribute("role","status");const wrap=el("div","es"+(staff?"":" es-public"));
function report(s,error=false){status.textContent=s;status.classList.toggle("error",error)}
const heading=(k,t,d,actions=[])=>add(el("header","es-head"),add(el("div"),el("p","es-kicker",k),el("h1","",t),note(d)),add(el("div","es-actions"),...actions));
const label=(s,input,wide=false)=>add(el("label","es-field"+(wide?" wide":"")),el("span","",s),input);
function input(type,value="",min,max){const n=el("input");n.type=type;n.value=value;if(min!==undefined)n.min=min;if(max!==undefined)n.max=max;return n}
function textArea(value="",placeholder=""){const n=el("textarea");n.value=value;n.placeholder=placeholder;return n}
function check(s,value){const n=input("checkbox");n.checked=!!value;return {n,node:add(el("label","es-check"),n,el("span","",s))}}
function select(values,value){const n=el("select");for(const [k,v] of values)n.append(new Option(v,k));n.value=value;return n}
function table(headers,rows){const t=el("table","es-table"),h=el("thead"),r=el("tr");headers.forEach(x=>r.append(el("th","",x)));h.append(r);const b=el("tbody");rows.forEach(values=>{const tr=el("tr");values.forEach(x=>{const td=el("td");if(x instanceof Node)td.append(x);else td.textContent=String(x??"");tr.append(td)});b.append(tr)});return add(el("div","es-scroll"),add(t,h,b))}
function tag(c){return el("span","es-tag "+c.phase,c.phase)}
function actionBar(...nodes){return add(el("div","es-actions"),...nodes)}
function metric(s,v){return add(el("div","es-metric"),note(s),el("strong","",String(v)))}
function dump(name,data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));const a=el("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
const defaultConfig=()=>({title:"",date:new Date().toLocaleDateString("en-CA"),time:"",location:"Postal 865",body:"",rules:"",public:true,phase:"draft",mode:"individual",min:2,max:4,capacity:50,fee:0,feePerPerson:true,ticketFee:0,publishResults:false});
let row=null,tab="Overview",busy=false,canManage=false,displayTimer=null;
const request=(action,data={},auth=staff)=>RSCAuth.applicationApi(action,data,auth);
async function guarded(fn){if(busy)return;busy=true;report("Working…");try{await fn();report("")}catch(e){report(e.message,true)}finally{busy=false}}
function readConfigForm(c,onSave,disabled=false){
 const f=el("form","es-form"),fields={};
 const put=(k,s,n,wide=false)=>{fields[k]=n;f.append(label(s,n,wide));n.disabled=disabled};
 const opts=(a)=>a.map(x=>[x,x[0].toUpperCase()+x.slice(1)]);
 put("title","Event name",input("text",c.title),true);fields.title.required=true;
 put("date","Date",input("date",c.date));fields.date.required=true;put("time","Time and timezone",input("text",c.time));
 put("location","Location",input("text",c.location));put("phase","Status",select(opts(["draft","registration","closed","live","completed","cancelled"]),c.phase));
 put("body","Description",textArea(c.body),true);put("rules","Rules and prize details",textArea(c.rules),true);
 put("mode","Registration type",select([["individual","Individual"],["team","Teams"]],c.mode));
 put("capacity","Maximum registrations (teams or individuals)",input("number",c.capacity,1,250));
 put("min","Minimum team size",input("number",c.min,1,20));put("max","Maximum team size",input("number",c.max,1,20));
 put("fee","Entry fee (in-game dollars)",input("number",c.fee,0,100000000));put("ticketFee","Raffle price per ticket (in-game)",input("number",c.ticketFee,0,100000000));
 for(const [k,s] of [["public","Visible on customer website"],["feePerPerson","Entry fee applies per player"],["publishResults","Publish standings and raffle winners publicly"]]){const x=check(s,c[k]);fields[k]=x.n;x.n.disabled=disabled;f.append(x.node)}
 function sync(){for(const k of ["min","max"])fields[k].disabled=disabled||fields.mode.value==="individual"} fields.mode.onchange=sync;sync();
 if(!disabled){const b=btn("Save event",()=>{},true);b.type="submit";f.append(b);f.onsubmit=e=>{e.preventDefault();const v={};for(const [k,n] of Object.entries(fields))v[k]=n.type==="checkbox"?n.checked:n.type==="number"?Number(n.value):n.value;if(v.mode==="individual"){v.min=1;v.max=1}onSave(v)}}
 return f;
}
async function publicScreen(){
 wrap.replaceChildren(heading("Rising Sun Customs","Community events","Find upcoming events, register your team and see published results."),status);
 const [events,old]=await Promise.all([request("events_public",{},false),request("public_content",{},false).catch(()=>({events:[]}))]);
 const id=new URLSearchParams(location.search).get("event"),event=events.find(x=>x.id===id);
 if(id&&!event){report("Event unavailable.",true);wrap.append(link("All events","/events/"));return}
 if(event){publicDetail(event);return}
 const g=el("div","es-grid");
 for(const c of [...events].sort((a,b)=>Number(a.phase==="completed")-Number(b.phase==="completed")||a.date.localeCompare(b.date))){const card=panel(c.title);card.prepend(tag(c));card.append(el("p","es-stamp",date(c)),el("p","es-copy",c.body),note(c.registered+" / "+c.capacity+" registrations · "+dollars(c.fee)+(c.feePerPerson?" per player":" per entry")),link(c.phase==="registration"?"View & register":"View event","/events/?event="+c.id));g.append(card)}
 for(const c of (old.events||[]).filter(x=>!x.eventId)){const card=panel(c.title);card.append(el("p","es-stamp",date(c)),el("p","es-copy",c.body));g.append(card)}
 if(!g.children.length)g.append(note("No events announced."));wrap.append(g);
}
function publicDetail(c){
 wrap.replaceChildren(heading("Community event",c.title,date(c),[link("All events","/events/")]),status);
 const overview=panel("Event details");overview.prepend(tag(c));overview.append(el("p","es-copy",c.body),el("h3","","Rules & prizes"),el("p","es-copy",c.rules||"No additional rules listed."),note(c.registered+" / "+c.capacity+" registrations · "+(c.mode==="team"?c.min+"–"+c.max+" players per team":"Individual")),note("Entry fee: "+dollars(c.fee)+(c.feePerPerson?" per player":" per entry")+" · Raffle ticket: "+dollars(c.ticketFee)));
 const reg=panel("Registration");
 if(c.phase!=="registration")reg.append(note("Registration is closed."));
 else if(c.registered>=c.capacity)reg.append(note("Registration is full."));
 else{
  const f=el("form","es-form"),name=input("text"),members=textArea("","One character name per line");members.required=true;
  if(c.mode==="team"){name.required=true;f.append(label("Team name",name,true))}
  else {members.placeholder="Your character name";members.rows=1}
  f.append(label(c.mode==="team"?"Player names ("+c.min+"–"+c.max+")":"Character name",members,true),note("Your Discord sign-in identifies the registration. Entry fees and raffle tickets are collected in-game; no online payment."));const submit=btn("Register",()=>{},true);submit.type="submit";f.append(submit);reg.append(f);
  f.onsubmit=e=>{e.preventDefault();guarded(async()=>{try{await request("event_register",{id:c.id,name:name.value,members:split(members.value)},true);f.replaceChildren(el("p","","Registration confirmed. Check in with staff at the event."));sessionStorage.removeItem("rsc.event.registration")}catch(err){if(err.status===401){sessionStorage.setItem("rsc.event.registration",JSON.stringify({id:c.id,name:name.value,members:members.value}));await RSCAuth.eventSignin();return}throw err}})};
  try{const pending=JSON.parse(sessionStorage.getItem("rsc.event.registration")||"null");if(pending?.id===c.id){name.value=pending.name;members.value=pending.members;reg.append(note("Continue by submitting your registration."))}}catch{}
 }
 wrap.append(add(el("div","es-grid"),overview,reg));
 if(c.results){const p=panel("Published results");p.append(table(["Name","Points","Wins"],c.results.standings.map(x=>[x.name,x.score,x.wins])),el("h3","","Raffle winners"),table(["Winner","Prize"],c.results.draws.map(x=>[x.name,x.prize||"—"])),el("h3","","Competition awards"),table(["Recipient","Award"],(c.results.awards||[]).map(x=>[x.name,x.prize])));wrap.append(p)}
}
async function listStaff(){
 if(displayTimer){clearInterval(displayTimer);displayTimer=null}
 row=null;wrap.replaceChildren(heading("Event operations","Event Management","Create, run and track RSC events.",canManage?[btn("+ New event",createScreen,true)]:[]),status);
 const list=await request("events_staff"),g=el("div","es-grid");wrap.append(g);
 if(!list.length)g.append(note("No events yet. Create your first event to get started."));
 for(const x of list){const c=x.config,p=panel(c.title);p.prepend(tag(c));p.append(el("p","es-stamp",date(c)),note((c.public?"Public":"Internal")+" · "+x.count+" / "+c.capacity+" registered"),btn("Open event",()=>guarded(async()=>{row=await request("event_staff",{id:x.id});tab="Overview";renderStaff()}),true));g.append(p)}
}
function createScreen(){wrap.replaceChildren(heading("Event operations","Create an event","Start as a draft or open registration.",[btn("Back",()=>guarded(listStaff))]),status);const p=panel("Event settings");p.append(readConfigForm(defaultConfig(),config=>guarded(async()=>{row=await request("event_create",{config});tab="Overview";renderStaff()})));wrap.append(p)}
async function update(action,data={},render=true){row=await request(action,{...data,id:row.id,revision:row.revision});if(render)renderStaff();return row}
const active=d=>d.entries.filter(x=>!x.withdrawn),nameOf=(d,id)=>d.entries.find(x=>x.id===id)?.name||"Bye";
function eligible(d){return active(d).filter(x=>x.checked&&(!d.config.fee||x.paid)&&(!d.config.ticketFee||x.ticketsPaid)&&x.tickets>0&&(!d.removeWinner||!d.draws.some(y=>y.entryId===x.id)))}
function standings(d){return active(d).map(x=>({name:x.name,score:x.score,wins:d.matches.filter(m=>m.a&&m.b&&m.winner===x.id).length})).sort((a,b)=>b.score-a.score||b.wins-a.wins||a.name.localeCompare(b.name))}
function renderStaff(){
 if(displayTimer){clearInterval(displayTimer);displayTimer=null}
 const d=row.data,c=d.config,entries=active(d),fees=entries.filter(x=>x.paid).reduce((n,x)=>n+c.fee*(c.feePerPerson?x.members.length:1),0),tickets=entries.filter(x=>x.ticketsPaid).reduce((n,x)=>n+x.tickets*c.ticketFee,0);
 const actions=[btn("All events",()=>guarded(listStaff)),btn("Refresh",()=>guarded(async()=>{row=await request("event_staff",{id:row.id});renderStaff()}))];
 if(c.public&&c.phase!=="draft"&&c.phase!=="cancelled")actions.push(link("Customer page","/events/?event="+row.id));if(canManage)actions.push(btn("Export records",()=>dump("rsc-event-"+row.id+".json",row)));
 wrap.replaceChildren(heading("Event operations",c.title,date(c),actions),status,tag(c),add(el("div","es-metrics"),metric("Registrations",entries.length+" / "+c.capacity),metric("Players",entries.reduce((n,x)=>n+x.members.length,0)),metric("Checked in",entries.filter(x=>x.checked).length),metric("Fees recorded",dollars(fees+tickets)),metric("Eligible tickets",eligible(d).reduce((n,x)=>n+x.tickets,0))));
 const nav=el("div","es-tabs");for(const s of ["Overview","Registrations","Raffle & prizes","Tournament","Teams","Scoreboard","Live display"]){const b=btn(s,()=>{tab=s;renderStaff()});b.setAttribute("aria-selected",String(s===tab));nav.append(b)}wrap.append(nav);
 if(tab==="Overview"){const p=panel("Event settings");p.append(readConfigForm(c,config=>guarded(()=>update("event_settings",{config})),!canManage));wrap.append(p)}
 if(tab==="Registrations")registrationPanel(d);
 if(tab==="Raffle & prizes")rafflePanel(d);
 if(tab==="Tournament")tournamentPanel(d);
 if(tab==="Teams")teamsPanel(d);
 if(tab==="Scoreboard"){const p=panel("Current standings");p.append(note("Points are edited per entrant in Registrations. Wins come from recorded tournament matches."),table(["Place","Entrant","Points","Match wins"],standings(d).map((x,i)=>[i+1,x.name,x.score,x.wins])));wrap.append(p)}
 if(tab==="Live display")livePanel(d);
}
function registrationPanel(d){
 const p=panel("Registrations & check-in");p.append(note("Record in-game payments, attendance, raffle tickets and custom event points. Save changes per row."));
 p.append(table(["Entrant","Team members","Entry paid","Checked in","Tickets","Tickets paid","Points","Status",""],d.entries.map(x=>{
 const paid=check("Paid",x.paid).n,checked=check("Present",x.checked).n,tp=check("Paid",x.ticketsPaid).n,t=input("number",x.tickets,0,10000),score=input("number",x.score,0,100000000);[paid,checked,tp,t,score].forEach(n=>n.disabled=!canManage||x.withdrawn);
 for(const [n,l] of [[paid,"Entry paid"],[checked,"Checked in"],[tp,"Tickets paid"],[t,"Tickets"],[score,"Points"]])n.setAttribute("aria-label",l+" — "+x.name);
 const save=withdrawn=>guarded(()=>update("event_entry",{entryId:x.id,paid:paid.checked,checked:checked.checked,tickets:Number(t.value),ticketsPaid:tp.checked,score:Number(score.value),withdrawn}));
 const controls=actionBar();if(canManage&&!x.withdrawn)controls.append(btn("Save",()=>save(false)),btn("Withdraw",()=>{if(confirm("Withdraw "+x.name+"?"))save(true)}));
 return [x.name,x.members.join(", "),paid,checked,t,tp,score,x.withdrawn?"Withdrawn":x.discordId?"Discord":"Manual",controls]
 })));wrap.append(p);
 if(canManage&&!["completed","cancelled"].includes(d.config.phase)){const addp=panel("Add a walk-in"),f=el("form","es-form"),n=input("text"),m=textArea("","One name per line");m.required=true;if(d.config.mode==="team"){n.required=true;f.append(label("Team name",n,true))}f.append(label("Player name(s)",m,true));const b=btn("Add registration",()=>{},true);b.type="submit";f.append(b);f.onsubmit=e=>{e.preventDefault();guarded(()=>update("event_add",{name:n.value,members:split(m.value)}))};addp.append(f);wrap.append(addp)}
}
function wheel(pool){
 const shell=el("div","es-wheel-shell"),disc=el("div","es-wheel-disc"),canvas=el("canvas");canvas.width=800;canvas.height=800;disc.append(canvas);
 const hub=el("div","es-wheel-logo"),img=el("img");img.src="/rsc-logo.png";img.alt="";hub.append(img);shell.append(disc,hub,el("span","es-pointer"));
 const ctx=canvas.getContext("2d"),total=pool.reduce((n,x)=>n+x.tickets,0),colors=["#ba263d","#43434f","#eb4952","#626273","#842239","#b2b4c0"];let angle=-Math.PI/2;
 if(total){pool.forEach((x,i)=>{const span=x.tickets/total*Math.PI*2,mid=angle+span/2;ctx.fillStyle=colors[i%colors.length];ctx.beginPath();ctx.moveTo(400,400);ctx.arc(400,400,400,angle,angle+span);ctx.fill();if(span>.06){ctx.save();ctx.translate(400+Math.cos(mid)*270,400+Math.sin(mid)*270);ctx.rotate(mid+(Math.cos(mid)<0?Math.PI:0));ctx.fillStyle=i%colors.length===5?"#15151a":"#fff";ctx.font="bold "+Math.min(25,Math.max(12,span*150))+"px system-ui";ctx.textAlign="center";ctx.fillText(x.name.slice(0,24),0,0,185);ctx.restore()}angle+=span})}
 return {shell,disc,total};
}
function rafflePanel(d){
 const left=panel("Event raffle"),right=panel("Prize queue & settings"),pool=eligible(d),w=wheel(pool),result=el("div","es-winner",d.draws.at(-1)?.name||"Ready to draw"),attach=check("Attach next prize",true);
 left.append(note(pool.length+" eligible entrants · "+w.total+" tickets. Checked in, entry paid (if required), raffle tickets paid (if required)."),w.shell,result);
 if(canManage){const spin=btn("Spin raffle wheel",()=>guarded(async()=>{spin.disabled=true;try{const r=await update("event_draw",{attachPrize:attach.n.checked},false),winner=r.data.draws.at(-1);let offset=0;for(const x of pool){if(x.id===winner.entryId){offset+=x.tickets/2;break}offset+=x.tickets}w.disc.style.transform="rotate("+(360*7+360-offset/w.total*360)+"deg)";result.textContent="Drawing…";await new Promise(resolve=>setTimeout(resolve,matchMedia("(prefers-reduced-motion: reduce)").matches?180:4150));result.textContent=winner.name+(winner.prize?" — "+winner.prize:"");await new Promise(resolve=>setTimeout(resolve,650));renderStaff()}finally{spin.disabled=false}}),true);spin.disabled=!w.total||d.config.phase!=="live";left.append(attach.node,spin);if(d.config.phase!=="live")left.append(note("Set the event status to Live to run the raffle."))}
 const prizes=textArea(d.prizes.join("\n"),"One prize per draw"),remove=check("Remove winners for subsequent draws",d.removeWinner);prizes.disabled=remove.n.disabled=!canManage;right.append(label("Prizes in draw order",prizes,true),remove.node);if(canManage)right.append(btn("Save queue",()=>guarded(()=>update("event_prizes",{prizes:split(prizes.value),removeWinner:remove.n.checked})),true));
 wrap.append(add(el("div","es-wheel-layout"),left,right));
 const h=panel("Draw history & prize fulfillment");h.append(table(["Winner","Prize","Odds","Date","Prize status"],d.draws.map(x=>[x.name,x.prize||"—",x.tickets+" / "+x.total,new Date(x.at).toLocaleString(),x.prize?(canManage?btn(x.delivered?"Mark pending":"Mark delivered",()=>guarded(()=>update("event_deliver",{drawId:x.id,delivered:!x.delivered}))):x.delivered?"Delivered":"Pending"):"—"])));wrap.append(h);
 const a=panel("Competition prizes");a.append(note("Assign placement or participation prizes separately from raffle drawings."),table(["Recipient","Prize","Fulfillment"],(d.awards||[]).map(x=>[x.name,x.prize,canManage?btn(x.delivered?"Mark pending":"Mark delivered",()=>guarded(()=>update("event_award_deliver",{awardId:x.id,delivered:!x.delivered}))):x.delivered?"Delivered":"Pending"])));
 if(canManage&&active(d).length){const entrant=select(active(d).map(x=>[x.id,x.name]),active(d)[0].id),prize=input("text");const f=el("form","es-form");prize.required=true;f.append(label("Recipient",entrant),label("Prize",prize));const b=btn("Assign prize",()=>{},true);b.type="submit";f.append(b);f.onsubmit=e=>{e.preventDefault();guarded(()=>update("event_award",{entryId:entrant.value,prize:prize.value}))};a.append(f)}wrap.append(a);
}
function tournamentPanel(d){
 const p=panel("Tournament bracket");p.append(note("Seed from checked-in entrants. Single and double elimination assign byes where needed; round robin generates each pairing once. Double elimination eliminates players on their second loss."));
 if(!d.matches.length&&canManage)p.append(actionBar(btn("Single elimination",()=>guarded(()=>update("event_tournament",{format:"single"})),true),btn("Double elimination",()=>guarded(()=>update("event_tournament",{format:"double"}))),btn("Round robin",()=>guarded(()=>update("event_tournament",{format:"round"})))));
 if(d.matches.length){const g=el("div","es-grid");for(const round of [...new Set(d.matches.map(x=>x.round))]){const col=add(el("div","es-round"),el("h3","",d.format==="round"?"All matchups":"Round "+round));for(const m of d.matches.filter(x=>x.round===round)){const c=add(el("div","es-match"),el("p","",(m.bracket?m.bracket+" · ":"")+nameOf(d,m.a)+" vs "+nameOf(d,m.b)));if(m.winner)c.append(el("strong","","Winner: "+nameOf(d,m.winner)));else if(canManage)c.append(actionBar(...[m.a,m.b].map(id=>btn(nameOf(d,id)+" wins",()=>guarded(()=>update("event_match",{matchId:m.id,winner:id}))))));col.append(c)}g.append(col)}p.append(g);if(["single","double"].includes(d.format)&&d.matches.every(x=>x.winner)){const last=Math.max(...d.matches.map(x=>x.round));let remaining=d.matches.filter(x=>x.round===last).map(x=>x.winner);if(d.format==="double"){remaining=d.tournamentSeeds.filter(id=>d.matches.filter(m=>m.a&&m.b&&[m.a,m.b].includes(id)&&m.winner!==id).length<2)}if(remaining.length>1){if(canManage)p.append(btn("Generate next round",()=>guarded(()=>update("event_advance")),true))}else p.append(el("h3","","Champion: "+nameOf(d,remaining[0])))}}wrap.append(p);
}
function teamsPanel(d){const p=panel("Random team generator");p.append(note("Balanced random teams from checked-in player names. Generating teams does not change registration or tournament records."));if(canManage){const size=input("number",4,2,20);p.append(label("Maximum team size",size),btn("Generate teams",()=>guarded(()=>update("event_teams",{size:Number(size.value)})),true))}const g=el("div","es-grid");d.teams.forEach((team,i)=>{const t=panel("Team "+(i+1));team.forEach(n=>t.append(el("p","",n)));g.append(t)});p.append(g);wrap.append(p)}
function livePanel(d){const p=panel("Live event display"),display=el("section","es-display"),content=el("div");p.append(btn("Fullscreen",async()=>{try{await display.requestFullscreen()}catch(e){report(e.message,true)}}));display.append(content);p.append(display);wrap.append(p);const id=row.id;function paint(data){const s=standings(data),last=data.draws.at(-1);content.replaceChildren(el("p","es-kicker","Rising Sun Customs · Live event"),el("h1","",data.config.title),el("p","","Latest draw: "+(last?last.name+(last.prize?" — "+last.prize:""):"Awaiting first draw")),table(["Place","Entrant","Points","Wins"],s.slice(0,20).map((x,i)=>[i+1,x.name,x.score,x.wins])))}paint(d);displayTimer=setInterval(async()=>{try{const current=await request("event_staff",{id});if(tab==="Live display"&&row?.id===id){row=current;paint(current.data)}}catch(e){report("Live refresh: "+e.message,true)}},8000)}
try{
 if(staff){const actor=await RSCAuth.requireEmployee();canManage=actor.owner||actor.permissions.includes("manage.events");await listStaff()}
 else{
  let pending;try{pending=JSON.parse(sessionStorage.getItem("rsc.event.registration")||"null")}catch{}if(pending?.id&&new URLSearchParams(location.search).has("code")){await RSCAuth.eventSession();history.replaceState(null,"","/events/?event="+encodeURIComponent(pending.id))}await publicScreen();
 }
 root.replaceChildren(wrap);
}catch(e){report(e.message,true);if(!status.parentNode)wrap.append(status);root.replaceChildren(wrap)}
})();
