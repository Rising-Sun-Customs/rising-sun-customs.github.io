/* RSC Studio layout enhancement. Existing data, auth and application scripts remain authoritative. */
(() => {
"use strict";
const body=document.body;
if(!body || document.getElementById("admin-shell") || body.dataset.rscExperience) return;
const role=body.dataset.access;
if(role!=="public"&&role!=="employee")return;
const header=body.querySelector(":scope > .topbar"), nav=body.querySelector(":scope > .portal-nav");
if(!header||!nav)return;
body.dataset.rscExperience=role;
const menu=nav.querySelector(".portal-nav-inner");
const make=(tag,cl,text)=>{const el=document.createElement(tag);if(cl)el.className=cl;if(text)el.textContent=text;return el};
const a=(label,href,cl)=>{const link=make("a",cl,label);link.href=href;return link};
function pageLabel(){
 const active=menu.querySelector("a.active, a[aria-current=page]");
 return active?.textContent.trim() || document.title.replace(/^RSC\s*\|\s*/,"") || "Employee portal";
}
if(role==="public"){
 header.classList.add("studio-public-header");
 header.append(nav);
 // The site's current menu remains the single source of navigation.
} else {
 nav.classList.add("studio-workrail");
 const brand=header.querySelector(".brand");
 if(brand)nav.prepend(brand);
 const active=make("div","studio-current-page");
 active.append(make("span","studio-breadcrumb","Employee portal"),make("strong","",pageLabel()));
 header.prepend(active);
 for(const group of Array.from(menu.querySelectorAll(":scope > details.nav-group"))){
  const section=make("section","studio-nav-section");
  const title=group.querySelector(":scope > summary")?.textContent.trim();
  section.append(make("h2","",title));
  const links=group.querySelector(":scope > .nav-dropdown");
  if(links){links.classList.remove("nav-dropdown");links.classList.add("studio-nav-links");section.append(links);}
  group.replaceWith(section);
 }
 // Brand on the navigation rail + compact page/employee header.
 const home=menu.querySelector('a[data-page="dashboard"]');
 if(home)home.classList.add("studio-nav-home");
 const menuButton=nav.querySelector(".nav-toggle");
 if(menuButton)menuButton.onclick=()=>{
  const open=menu.classList.toggle("mobile-open");
  menuButton.setAttribute("aria-expanded",String(open));
 };
 const menus=nav.querySelectorAll(".studio-nav-section");
 for(const section of menus){
  if(section.querySelector("a.active,a[aria-current=page]"))section.classList.add("current");
 }
}
const root=document.getElementById("community-content");
if(!root||!((role==="public"&&["home","pricing","memberships"].includes(body.dataset.community))||(role==="employee"&&body.dataset.community==="dashboard")))return;
function publicHome(){
 if(root.dataset.studioLayout)return;
 const hero=root.querySelector(":scope > .community-hero"), resources=root.querySelector(":scope > .community-grid");
 if(!hero||!resources)return;
 root.dataset.studioLayout="storefront";
 hero.classList.add("studio-storefront-hero");
 const original=hero.firstElementChild;
 if(original){
  const title=original.querySelector("h1");
  if(title)title.textContent="Built for the road. Tuned for you.";
  const logo=hero.querySelector("img");if(logo)logo.remove();
 }
 const services=make("section","studio-service-band");
 const head=make("div","studio-section-heading");
 head.append(make("h2","","Workshop services"),a("Explore pricing","/pricing/","studio-text-link"));
 services.append(head);
 const grid=make("div","studio-service-grid");
 for(const [name,description] of [
  ["Repairs & servicing","Keep your vehicle road-ready with maintenance and repairs."],
  ["Performance & tuning","Explore performance modifications and tuning options."],
  ["Cosmetics & customization","Make your vehicle your own with cosmetic upgrades."]
 ]){
  const card=a("","/pricing/","studio-service-tile");
  card.append(make("h3","",name),make("p","",description),make("span","studio-service-link","View services"));
  grid.append(card);
 }
 services.append(grid);hero.after(services);
 resources.classList.add("studio-resource-grid");
 const feature=make("section","studio-membership-feature");
 const copy=make("div");copy.append(make("h2","","RSC memberships"),make("p","","Explore the available membership plans and benefits."));
 feature.append(copy,a("View memberships","/memberships/","button primary"));
 services.after(feature);
}
function workDashboard(){
 if(root.dataset.studioLayout)return;
 const hero=root.querySelector(":scope > .community-hero");
 const grids=root.querySelectorAll(":scope > .community-grid");
 if(!hero||grids.length<2)return;
 root.dataset.studioLayout="workboard";
 hero.classList.add("studio-work-welcome");
 hero.querySelector("img")?.remove();
 const board=make("div","studio-workboard"), tools=make("section","studio-work-tools"), updates=make("aside","studio-work-updates");
 tools.append(make("h2","","Workshop tools"),grids[0]);
 updates.append(make("h2","","Latest updates"),grids[1]);
 board.append(tools,updates);hero.after(board);
 grids[0].classList.add("studio-launch-grid");
 grids[1].classList.add("studio-updates-grid");
}
function publicPricing(){
 if(root.dataset.studioLayout)return;
 const toolbar=root.querySelector(":scope > .community-toolbar");
 const grid=root.querySelector(":scope > .community-grid");
 if(!toolbar||!grid)return;
 root.dataset.studioLayout="pricing";
 const layout=make("div","studio-price-layout"), filters=make("aside","studio-price-filters");
 filters.append(make("h2","","Filter services"),toolbar);
 grid.classList.add("studio-price-grid");layout.append(filters,grid);
 root.append(layout);
}
function publicMembership(){
 if(root.dataset.studioLayout)return;
 const grid=root.querySelector(":scope > .community-grid");
 if(!grid)return;
 root.dataset.studioLayout="membership";
 grid.classList.add("studio-plan-grid");
}
function enhance(){
 if(role==="public"&&body.dataset.community==="home")publicHome();
 else if(role==="employee"&&body.dataset.community==="dashboard")workDashboard();
 else if(role==="public"&&body.dataset.community==="pricing")publicPricing();
 else if(role==="public"&&body.dataset.community==="memberships")publicMembership();
 if(root.dataset.studioLayout)watch.disconnect();
}
const watch=new MutationObserver(enhance);
watch.observe(root,{childList:true,subtree:true});
enhance();
})();
