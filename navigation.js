"use strict";
(()=>{
 const nav=document.querySelector(".portal-nav");if(!nav)return;
 const groups=[...nav.querySelectorAll("details")],toggle=nav.querySelector(".nav-toggle"),inner=nav.querySelector(".portal-nav-inner");
 const close=except=>groups.forEach(g=>{if(g!==except)g.open=false});
 groups.forEach(g=>g.addEventListener("toggle",()=>{if(g.open)close(g)}));
 document.addEventListener("click",e=>{if(!nav.contains(e.target))close()});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"){const open=groups.find(g=>g.open);close();if(open)open.querySelector("summary").focus();else if(toggle&&toggle.getAttribute("aria-expanded")==="true"){toggle.click();toggle.focus()}}});
 if(toggle)toggle.onclick=()=>{const show=toggle.getAttribute("aria-expanded")!=="true";toggle.setAttribute("aria-expanded",String(show));inner.classList.toggle("mobile-open",show);if(!show)close()};
})();
