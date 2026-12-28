"use strict";
(()=>{
const root=document.getElementById("guide-page"),e=(tag,cl,text)=>{const x=document.createElement(tag);if(cl)x.className=cl;if(text!==undefined)x.textContent=text;return x};
const slugPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const route=()=>{let p=location.pathname.replace(/\/+$/,"");if(p==="/guides")return {kind:"list"};const m=p.match(/^\/guides\/([a-z0-9]+(?:-[a-z0-9]+)*)$/);return m?{kind:"guide",slug:m[1]}:{kind:"not-found"}};
const href=slug=>"/guides/"+slug;
function go(path){history.pushState({}, "",path);window.scrollTo(0,0);load()}
function internal(text,path,cl){const a=e("a",cl,text);a.href=path;a.addEventListener("click",ev=>{if(ev.button!==0||ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey)return;ev.preventDefault();go(path)});return a}
function error(msg){root.replaceChildren(e("div","guide-error",msg),internal("Back to guides","/guides/","button secondary"))}
let request=0;
async function load(){const id=++request,r=route();root.replaceChildren(e("p","hint","Loading guides…"));
 if(r.kind==="not-found"){document.title="RSC | Page not found";root.replaceChildren(e("h1","","Page not found"),e("p","hint","The requested page does not exist."));const home=e("a","button secondary","Return to invoice builder");home.href="/dashboard/";root.append(home);return}
 try{
 await RSCAuth.requireEmployee();
 if(r.kind==="list"){const rows=await rscPublic("rsc_guides","select=slug,title,summary,category,updated_at&published=eq.true&order=category.asc,title.asc");if(id!==request)return;directory(rows)}
 else{if(!slugPattern.test(r.slug))return error("Guide not found.");const rows=await rscPublic("rsc_guides","select=slug,title,summary,category,body,updated_at&published=eq.true&slug=eq."+encodeURIComponent(r.slug));if(id!==request)return;if(!rows.length)return error("Guide not found or not published.");article(rows[0])}
 }catch(err){if(id===request)error("Guides are unavailable: "+err.message)}
}
function directory(rows){document.title="RSC | Guides";root.replaceChildren();const intro=e("section","intro guide-intro");const wrap=e("div");wrap.append(e("p","eyebrow","KNOWLEDGE BASE"),e("h1","","Guides."),e("p","","Workshop procedures, billing instructions and employee training."));intro.append(wrap);root.append(intro);
 const toolbar=e("div","guide-toolbar"),search=e("input");search.type="search";search.placeholder="Search guides…";search.setAttribute("aria-label","Search guides");const select=e("select");select.setAttribute("aria-label","Filter by category");let all=e("option","","All categories");all.value="";select.append(all);for(const c of [...new Set(rows.map(x=>x.category))].sort()){const o=e("option","",c);o.value=c;select.append(o)}const count=e("span","text-muted"),grid=e("div","guide-grid");toolbar.append(search,select,count);root.append(toolbar,grid);
 function draw(){const q=search.value.toLowerCase().trim(),filtered=rows.filter(x=>(!select.value||x.category===select.value)&&[x.title,x.summary,x.category].join(" ").toLowerCase().includes(q));count.textContent=filtered.length+" guide"+(filtered.length===1?"":"s");grid.replaceChildren();for(const g of filtered){const a=internal("",href(g.slug),"guide-card");a.append(e("span","guide-tag",g.category),e("h2","",g.title),e("p","",g.summary),e("span","guide-open","Read guide"));grid.append(a)}if(!filtered.length)grid.append(e("p","guide-error","No guides found."))}
 search.oninput=draw;select.onchange=draw;draw();
}
function article(g){document.title="RSC | "+g.title;root.replaceChildren();const crumb=e("div","guide-breadcrumb");crumb.append(internal("Guides","/guides/"),e("span","","/"),e("span","",g.title));root.append(crumb);
 const layout=e("div","guide-article-layout"),a=e("article","guide-article"),md=e("div","markdown-content");a.append(e("span","guide-tag",g.category),e("h1","",g.title),e("p","guide-summary",g.summary),md);
 renderRscMarkdown(g.body,md);const toc=e("aside","guide-toc");toc.append(e("h2","","On this page"));const seen={};for(const h of md.querySelectorAll("h1,h2,h3")){const base=h.textContent.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"section";const n=seen[base]=(seen[base]||0)+1;h.id="guide-"+base+(n>1?"-"+n:"");const l=e("a","",h.textContent);l.href="#"+h.id;toc.append(l)}
 if(toc.children.length<2)toc.hidden=true;
 a.append(e("p","guide-meta","Last updated "+new Date(g.updated_at).toLocaleDateString()));layout.append(a,toc);root.append(layout);
}
window.addEventListener("popstate",load);load();
})();
