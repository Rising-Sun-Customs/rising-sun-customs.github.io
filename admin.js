"use strict";
const BASE=new URL(".",document.currentScript.src);
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
function link(label,url,primary=false){const a=el("a","button "+(primary?"primary":"secondary"),label);a.href=url;a.target="_blank";a.rel="noopener noreferrer";return a}
const groups=[
 {title:"Catalog & prices",detail:"Edit categories, item names, descriptions, whole-dollar prices and quantities.",file:"catalog.json",section:"categories"},
 {title:"Discounts",detail:"Manage discount rates, listed prices, and item or category exclusions.",file:"catalog.json",section:"discounts / blockedDiscounts"},
 {title:"Employee handbook",detail:"Change handbook sections, rules, benefits and policies.",file:"portal-data.json",section:"handbook"},
 {title:"Partners & tiers",detail:"Update partner names, discounts and external roster URLs.",file:"portal-data.json",section:"partners / tiers"},
 {title:"Materials calculator",detail:"Update the rates used to calculate material payouts.",file:"portal-data.json",section:"materials"},
 {title:"Shop information",detail:"Manage radio, uniforms, required items, labor fees and collection locations.",file:"portal-data.json",section:"shop"},
 {title:"Flyers",detail:"Manage image URLs, categories, usage and archive status.",file:"portal-data.json",section:"flyers"},
 {title:"Spreadsheet sources",detail:"Update Google Sheets source IDs, tab IDs, ranges and column headers. Sheets remain read-only in the portal.",file:"portal-data.json",section:"sheets"}
];
async function init(){try{
 const res=await fetch(new URL("github-config.json",BASE),{cache:"no-store"});if(!res.ok)throw Error("Repository configuration is unavailable.");
 const cfg=await res.json();if(!/^[\w.-]+\/[\w.-]+$/.test(cfg.repository)||!cfg.branch||!/^[-\w./]+\.yml$/.test(cfg.workflow))throw Error("Invalid repository configuration.");
 const repo="https://github.com/"+cfg.repository;
 const branch=encodeURIComponent(cfg.branch);
 const edit=f=>repo+"/edit/"+branch+"/"+f;
 const content=$("admin-content");content.replaceChildren();
 $("repo-action").append(link("Open repository",repo));
 const publish=el("section","portal-card admin-tile admin-publish");publish.append(el("p","eyebrow","ANNOUNCEMENTS"),el("h2",null,"Publish an announcement"),el("p","hint","Open the workflow, select Run workflow, choose announce, enter the title and message, then run it. GitHub publishes an individual JSON file and sends the message to Discord."));
 const actions=el("div","admin-link-actions");actions.append(link("Publish via GitHub Actions",repo+"/actions/workflows/"+cfg.workflow,true),link("Manage announcement files",repo+"/tree/"+branch+"/announcements"),link("View announcements",new URL("announcements/",BASE).href));publish.append(actions);content.append(publish);
 for(const g of groups){const c=el("section","portal-card admin-tile");c.append(el("h2",null,g.title),el("p","hint",g.detail),el("p","admin-file",g.file+" · "+g.section));c.append(link("Edit on GitHub",edit(g.file),true));content.append(c)}
 const setup=el("section","portal-card admin-tile");setup.append(el("h2",null,"Repository settings"),el("p","hint","Edit this dashboard’s repository and branch settings, configure workflows or manage GitHub access. Only authorized GitHub users can change the repository."));const row=el("div","admin-link-actions");row.append(link("Edit configuration",edit("github-config.json")),link("Actions secrets",repo+"/settings/secrets/actions"),link("Manage access",repo+"/settings/access"));setup.append(row);content.append(setup)
 }catch(e){$("admin-status").textContent=e.message;$("admin-content").replaceChildren(el("p","hint","Check github-config.json and refresh."))}}
init();
