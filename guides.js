"use strict";
(()=>{
const root=document.getElementById("guide-page"),e=(tag,cl,text)=>{const x=document.createElement(tag);if(cl)x.className=cl;if(text!==undefined)x.textContent=text;return x};
const restricted=/^\/documents(?:\/|$)/.test(location.pathname);
const base=restricted?"/documents":"/guides",plural=restricted?"Documents":"Guides",singular=restricted?"document":"guide";
const slugPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const initialSlug=new URLSearchParams(location.search).get("article");if(initialSlug&&slugPattern.test(initialSlug)&&location.pathname.replace(/\/+$/,"")===base)history.replaceState(null,"",base+"/"+initialSlug);
const route=()=>{const p=location.pathname.replace(/\/index\.html$/,"").replace(/\/+$/,"");if(p===base)return {kind:"list"};if(p.startsWith(base+"/")){const slug=p.slice(base.length+1);if(slugPattern.test(slug))return {kind:"guide",slug}}return {kind:"not-found"}};
const href=slug=>base+"/"+slug;
function go(path){history.pushState({}, "",path);window.scrollTo(0,0);load()}
function internal(text,path,cl){const a=e("a",cl,text);a.href=path;a.addEventListener("click",ev=>{if(ev.button!==0||ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey)return;ev.preventDefault();go(path)});return a}
function error(msg){root.replaceChildren(e("div","guide-error",msg),internal("Back to "+plural.toLowerCase(),base+"/","button secondary"))}
let request=0;
async function load(){const id=++request,r=route();root.replaceChildren(e("p","hint","Loading "+plural.toLowerCase()+"…"));
 if(r.kind==="not-found"){document.title="RSC | Page not found";root.replaceChildren(e("h1","","Page not found"),e("p","hint","The requested page does not exist."));const home=e("a","button secondary","Return to invoice builder");home.href="/dashboard/";root.append(home);return}
 try{
 const actor=await RSCAuth.requireEmployee();
 if(restricted&&actor.documents!==true){if(id===request){document.title="RSC | Access denied";root.replaceChildren(e("h1","","Access denied"),e("div","guide-error","This section is restricted to Supervisor and higher roles."));const back=e("a","button secondary","Back to dashboard");back.href="/dashboard/";root.append(back)}return}
 const getRows=slug=>restricted?RSCAuth.api("staff_documents",slug?{slug}:{},true):rscPublic("rsc_guides","select=slug,title,summary,category"+(slug?",body":"")+",updated_at&published=eq.true"+(slug?"&slug=eq."+encodeURIComponent(slug):"&order=category.asc,title.asc"));
 if(r.kind==="list"){const rows=await getRows();if(id!==request)return;directory(rows)}
 else{if(!slugPattern.test(r.slug))return error(plural.slice(0,-1)+" not found.");const rows=await getRows(r.slug);if(id!==request)return;if(!rows.length)return error(plural.slice(0,-1)+" not found or not published.");article(rows[0])}
 }catch(err){if(id===request)error(plural+" are unavailable: "+err.message)}
}
function directory(rows){document.title="RSC | "+plural;root.replaceChildren();const intro=e("section","intro guide-intro");const wrap=e("div");wrap.append(e("p","eyebrow",restricted?"SUPERVISOR+ · RESTRICTED":"KNOWLEDGE BASE"),e("h1","",plural+"."),e("p","",restricted?"Internal onboarding, recruitment and supervisory procedures.":"Workshop procedures, billing instructions and employee training."));intro.append(wrap);root.append(intro);
 const toolbar=e("div","guide-toolbar"),search=e("input");search.type="search";search.placeholder="Search "+plural.toLowerCase()+"…";search.setAttribute("aria-label","Search "+plural.toLowerCase());const select=e("select");select.setAttribute("aria-label","Filter by category");let all=e("option","","All categories");all.value="";select.append(all);for(const c of [...new Set(rows.map(x=>x.category))].sort()){const o=e("option","",c);o.value=c;select.append(o)}const count=e("span","text-muted"),grid=e("div","guide-grid");toolbar.append(search,select,count);root.append(toolbar,grid);
 function draw(){const q=search.value.toLowerCase().trim(),filtered=rows.filter(x=>(!select.value||x.category===select.value)&&[x.title,x.summary,x.category].join(" ").toLowerCase().includes(q));count.textContent=filtered.length+" "+singular+(filtered.length===1?"":"s");grid.replaceChildren();for(const g of filtered){const a=internal("",href(g.slug),"guide-card");a.append(e("span","guide-tag",g.category),e("h2","",g.title),e("p","",g.summary),e("span","guide-open","Read "+singular));grid.append(a)}if(!filtered.length)grid.append(e("p","guide-error","No "+plural.toLowerCase()+" found."))}
 search.oninput=draw;select.onchange=draw;draw();
}
function article(g){document.title="RSC | "+g.title;root.replaceChildren();const crumb=e("div","guide-breadcrumb");crumb.append(internal(plural,base+"/"),e("span","","/"),e("span","",g.title));root.append(crumb);
 const layout=e("div","guide-article-layout"),a=e("article","guide-article"),md=e("div","markdown-content");a.append(e("span","guide-tag",g.category),e("h1","",g.title),e("p","guide-summary",g.summary),md);
 renderRscMarkdown(g.body,md);const toc=e("aside","guide-toc");toc.append(e("h2","","On this page"));const seen={};for(const h of md.querySelectorAll("h1,h2,h3")){const base=h.textContent.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"section";const n=seen[base]=(seen[base]||0)+1;h.id="guide-"+base+(n>1?"-"+n:"");const l=e("a","",h.textContent);l.href="#"+h.id;toc.append(l)}
 if(toc.children.length<2)toc.hidden=true;
 a.append(e("p","guide-meta","Last updated "+new Date(g.updated_at).toLocaleDateString()));layout.append(a,toc);root.append(layout);
}
window.addEventListener("popstate",load);load();
})();
