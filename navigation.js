"use strict";
(()=>{
 const nav=document.querySelector(".portal-nav");if(!nav)return;
 if(document.body.dataset.access==="public"){
 const current=nav.querySelector('a[data-page="events"]');if(current){const group=document.createElement("details");group.className="nav-group";const summary=document.createElement("summary");summary.textContent="Community";const arrow=document.createElement("span");arrow.className="nav-chevron";summary.append(arrow);const list=document.createElement("div");list.className="nav-dropdown";current.replaceWith(group);list.append(current);for(const [key,label] of [["auctions","Auctions"],["polls","Live polls"],["giveaways","Giveaways"]]){const a=document.createElement("a");a.href="/"+key+"/";a.dataset.page=key;a.textContent=label;if(document.body.dataset.community===key){a.classList.add("active");a.setAttribute("aria-current","page");group.classList.add("active")}list.append(a)}if(current.classList.contains("active"))group.classList.add("active");group.append(summary,list)}
 }
 const groups=[...nav.querySelectorAll("details")],toggle=nav.querySelector(".nav-toggle"),inner=nav.querySelector(".portal-nav-inner");
 const close=except=>groups.forEach(g=>{if(g!==except)g.open=false});
 groups.forEach(g=>g.addEventListener("toggle",()=>{if(g.open)close(g)}));
 document.addEventListener("click",e=>{if(!nav.contains(e.target))close()});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"){const open=groups.find(g=>g.open);close();if(open)open.querySelector("summary").focus();else if(toggle&&toggle.getAttribute("aria-expanded")==="true"){toggle.click();toggle.focus()}}});
 if(toggle)toggle.onclick=()=>{const show=toggle.getAttribute("aria-expanded")!=="true";toggle.setAttribute("aria-expanded",String(show));inner.classList.toggle("mobile-open",show);if(!show)close()};
})();
