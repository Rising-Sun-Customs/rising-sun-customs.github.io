"use strict";
const SITE_BASE = new URL(".", document.currentScript.src);
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const clone=x=>JSON.parse(JSON.stringify(x));
const money=x=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",minimumFractionDigits:0,maximumFractionDigits:0}).format(x);
const itemPrice=x=>x===0?"FREE":money(x);
const round=x=>Math.round(x+Number.EPSILON);
let catalogRevision=0;
let catalog,defaults,draft,category="all",selected=new Map(),editorTab="services",ruleId="*",ruleOpen=new Set();
const all=()=>catalog.categories.flatMap(c=>c.items);
const INVOICE_STATE_KEY="rsc.invoice.session.v1";
function saveInvoiceState(){
 try{sessionStorage.setItem(INVOICE_STATE_KEY,JSON.stringify({selected:[...selected],discount:$("discount").value,custom:customPercent()}))}catch{}
}
function restoreInvoiceState(){
 let state={};
 try{state=JSON.parse(sessionStorage.getItem(INVOICE_STATE_KEY)||"{}")||{}}catch{}
 selected=new Map((Array.isArray(state.selected)?state.selected:[]).filter(v=>Array.isArray(v)&&typeof v[0]==="string"&&get(v[0])&&Number.isFinite(v[1])&&v[1]>=1&&v[1]<=999).map(([id,qty])=>[id,get(id).quantity?Math.floor(qty):1]));
 renderDiscounts(false);
 if(catalog.discounts.some(d=>d.id===state.discount))$("discount").value=state.discount;
 $("custom-percent").value=Math.max(0,Math.min(100,Number(state.custom)||0));
}
function categoryHref(id){
 if(id==="all")return "/invoice/";
 return defaults.categories.some(c=>c.id===id)&&/^[a-z0-9-]+$/.test(id)?"/invoice/?category="+encodeURIComponent(id):"/invoice/?category="+encodeURIComponent(id);
}
function getPageCategory(){
 const id=document.body.dataset.category||new URLSearchParams(location.search).get("category")||"all";
 return catalog.categories.some(c=>c.id===id)?id:"all";
}
const get=id=>all().find(x=>x.id===id);
const invoiceSection=(i,c)=>i.invoiceSection??(["kits","misc"].includes(c.id)?"parts":"service");
const normalizeSearch=s=>String(s??"").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
function matchesCatalog(i,c,q){const hay=normalizeSearch([i.name,i.description,c.name,...(i.usedItems||[])].filter(Boolean).join(" "));return normalizeSearch(q).split(/\s+/).every(term=>hay.includes(term))}
const validPrice=n=>n===null||(typeof n==="number"&&Number.isFinite(n)&&n>=0);
const validPct=n=>typeof n==="number"&&Number.isFinite(n)&&n>=0&&n<=100;
const validBlocks=b=>b===undefined||(Array.isArray(b)&&b.every(v=>typeof v==="string"&&v.length>0));
const ownBlock=(entity,id)=>entity?.blockedDiscounts?.includes(id)===true;
function blockedBy(i,d,source=catalog){
 if(d.id==="none")return null;
 const group=source.categories.find(c=>c.items.some(x=>x.id===i.id));
 if(ownBlock(group,"*")||ownBlock(group,d.id))return "category";
 if(ownBlock(i,"*")||ownBlock(i,d.id))return "service";
 return null
}
function setBlock(entity,id,block){
 const set=new Set(entity.blockedDiscounts||[]);
 if(block)set.add(id);else set.delete(id);
 entity.blockedDiscounts=[...set]
}
function validate(data){
 if(!data||!Array.isArray(data.categories)||!data.categories.length||!Array.isArray(data.discounts)||!data.discounts.length)throw Error("Invalid catalog structure.");
 const ids=new Set(),cats=new Set(),discounts=new Set();
 for(const c of data.categories){
  if(typeof c.id!=="string"||!c.id||cats.has(c.id)||typeof c.name!=="string"||!c.name.trim()||!Array.isArray(c.items))throw Error("Invalid or duplicate category.");
  if(!validBlocks(c.blockedDiscounts))throw Error("Invalid category discount exclusions.");cats.add(c.id);
  for(const i of c.items){if(typeof i.id!=="string"||!i.id||ids.has(i.id)||typeof i.name!=="string"||!i.name.trim()||!validPrice(i.price)||typeof i.type!=="string")throw Error("Invalid or duplicate service.");if(i.discountPrices&&(!Object.values(i.discountPrices).every(n=>n===null||validPrice(n))))throw Error("Invalid listed price.");if(!validBlocks(i.blockedDiscounts))throw Error("Invalid service discount exclusions.");if(i.price!==null)i.price=round(i.price);if(i.discountPrices)for(const k of Object.keys(i.discountPrices))if(i.discountPrices[k]!==null)i.discountPrices[k]=round(i.discountPrices[k]);i.invoiceSection=invoiceSection(i,c);if(!["service","parts"].includes(i.invoiceSection))throw Error("Invalid invoice section.");i.usedItems??=[];if(!Array.isArray(i.usedItems)||i.usedItems.some(x=>typeof x!=="string"))throw Error("Invalid associated item names.");ids.add(i.id)}
 }
 for(const d of data.discounts){if(typeof d.id!=="string"||!d.id||discounts.has(d.id)||typeof d.name!=="string"||!d.name.trim()||(!d.listed&&!d.rates&&d.percent!==null&&!validPct(d.percent))||(d.rates&&(typeof d.rates!=="object"||Object.values(d.rates).some(n=>!validPct(n)))))throw Error("Invalid discount.");if(d.id==="*")throw Error("Reserved discount ID.");discounts.add(d.id)}
 if(!data.discounts.some(d=>d.id==="none"&&d.percent===0))throw Error("The catalog must include a no-discount option.");
 data.invoiceFeePercent??=1;if(!validPct(data.invoiceFeePercent))throw Error("Invalid invoice fee percentage.");return data;
}
function persist(){try{localStorage.setItem("rsc.catalog.v2",JSON.stringify(catalog));return true}catch{return false}}
function tabs(){
 $("tabs").replaceChildren();
 for(const c of [{id:"all",name:"All services"},...catalog.categories]){
  const b=el("button","tab"+(category===c.id?" active":""),c.name);b.type="button";b.setAttribute("aria-pressed",String(category===c.id));b.onclick=()=>{category=c.id;tabs();renderServices()};$("tabs").append(b)
 }
}
// Size grid spans by the cards' natural height so each column can stack independently.
const serviceCardObserver=typeof ResizeObserver==="function"?new ResizeObserver(entries=>{
 for(const {target} of entries)sizeServiceCard(target);
}):null;
function sizeServiceCard(card){
 const span=Math.ceil(card.getBoundingClientRect().height)+16;
 if(card.style.getPropertyValue("--masonry-span")!==String(span))card.style.setProperty("--masonry-span",span);
}
function renderServices(){
 const root=$("service-groups");serviceCardObserver?.disconnect();root.classList.remove("masonry");root.classList.toggle("single-category",category!=="all");root.replaceChildren();
 const query=$("search").value.trim().toLowerCase();
 let shown=0;
 for(const c of catalog.categories){
  if(category!=="all"&&category!==c.id)continue;
  const list=c.items.filter(i=>matchesCatalog(i,c,query));if(!list.length)continue;
  shown+=list.length;
  const group=el("section","group"),head=el("div","group-header");head.append(el("h3","",c.name),el("small","",list.length+" items"));group.append(head);
  for(const i of list){
   const row=el("div","service-row"+(selected.has(i.id)?" selected":"")), label=el("label"),check=el("input");
   check.type="checkbox";check.checked=selected.has(i.id);check.setAttribute("aria-label",c.name+": "+i.name);
   check.onchange=()=>{if(check.checked)selected.set(i.id,1);else selected.delete(i.id);renderServices();renderInvoice();};
   const details=el("span","service-details");details.append(el("span","service-name",i.name));if(i.description&&i.description!==i.name)details.append(el("small","service-description",i.description));if(i.usedItems?.length&&query&&!normalizeSearch(i.name+" "+(i.description||"")+" "+c.name).includes(normalizeSearch(query)))details.append(el("small","service-description","Associated items: "+i.usedItems.join(", ")));label.append(check,details);row.append(label);
   if(i.quantity){const qty=el("input","qty");qty.type="number";qty.min="1";qty.max="999";qty.value=selected.get(i.id)||1;qty.setAttribute("aria-label",i.name+" quantity");qty.onchange=()=>{const n=Math.max(1,Math.min(999,Math.floor(Number(qty.value)||1)));selected.set(i.id,n);renderServices();renderInvoice()};row.append(qty)}
   if(i.price===null){const b=el("button","price-button","Set price");b.onclick=()=>location.href=new URL("admin/",SITE_BASE).href;row.append(b)}else {const pricing=el("div","service-price"),unit=unitPrice(i,activeDiscount()); if(unit!==i.price) pricing.append(el("small","old-price",itemPrice(i.price)));pricing.append(el("span",unit===0?"price free-price":"price",itemPrice(unit)));if(blockedBy(i,activeDiscount()))pricing.append(el("small","excluded-label","Excluded"));else if(unit>i.price)pricing.append(el("small","rate-warning","Check rate"));row.append(pricing)}
   group.append(row);
  }
  root.append(group);
 }
 if(serviceCardObserver&&category==="all"){
  for(const card of root.querySelectorAll(".group")){sizeServiceCard(card);serviceCardObserver.observe(card)}
  root.classList.add("masonry");
 }
 $("catalog-count").textContent=shown+" of "+all().length+" items";
 if(!shown)root.append(el("p","empty","No matching services."));
}
function renderDiscounts(preserve=true){
 const old=preserve?$("discount").value:"none";$("discount").replaceChildren();
 for(const d of catalog.discounts){const opt=el("option","",d.name);opt.value=d.id;$("discount").append(opt)}
 $("discount").value=catalog.discounts.some(d=>d.id===old)?old:"none";
}
function activeDiscount(){return catalog.discounts.find(x=>x.id===$("discount").value)||catalog.discounts[0]}
function customPercent(){return Math.max(0,Math.min(100,Number($("custom-percent").value)||0))}
function unitPrice(i,d){
 if(i.price===null)return null;
 if(blockedBy(i,d))return i.price;
 if(d.listed)return i.discountPrices?.[d.id]??i.price;
 const pct=d.rates?(d.rates[i.type]??0):(d.percent===null?customPercent():d.percent);
 return round(i.price*(1-pct/100));
}
function calculate(){
 const d=activeDiscount(),custom=customPercent();
 const lines=all().filter(i=>selected.has(i.id)).map(i=>{
  const qty=selected.get(i.id),base=i.price===null?null:round(i.price*qty);
  const unit=unitPrice(i,d),net=unit===null?null:round(unit*qty);
  return {...i,qty,base,off:base===null?0:round(base-net),net}
 });
 const subtotal=round(lines.reduce((a,i)=>a+(i.base??0),0)), savings=round(lines.reduce((a,i)=>a+i.off,0));
 return {d,lines,subtotal,savings,total:round(subtotal-savings),missing:lines.filter(i=>i.base===null).length,custom};
}
function renderInvoice(){
 const {d,lines,subtotal,savings,total,missing,custom}=calculate();
 $("selected-count").textContent=lines.length+" "+(lines.length===1?"item":"items");
 $("selected-list").replaceChildren();
 if(!lines.length){const empty=el("div","empty");empty.append(el("div","empty-icon","≡"),el("strong","","No services selected"),el("span","","Select services from the catalog to get started."));$("selected-list").append(empty)}
 for(const i of lines){
  const line=el("div","line"),name=el("div","line-name");
  name.append(el("span","",i.name+(i.qty>1?" ×"+i.qty:"")));
  const c=catalog.categories.find(c=>c.items.some(x=>x.id===i.id));name.append(el("small","",c.name));
  if(blockedBy(i,d))name.append(el("small","excluded-label","Discount excluded"));
  if(i.off>0)name.append(el("small","","Discount: −"+money(i.off)));
  if(i.off<0)name.append(el("small","rate-warning","Listed adjustment: +"+money(-i.off)));
  const cost=el("strong",i.net===0?"line-price free-price":"line-price",i.net===null?"Price needed":itemPrice(i.net));
  const rm=el("button","remove","×");rm.type="button";rm.setAttribute("aria-label","Remove "+i.name);rm.onclick=()=>{selected.delete(i.id);renderServices();renderInvoice()};
  line.append(name,cost,rm);$("selected-list").append(line);
 }
 $("custom-wrap").hidden=d.listed||d.percent!==null;
 $("discount-hint").textContent=d.listed?"Applies listed prices. Excluded services and services without a listed rate use regular prices.":d.percent===null?"Enter the applicable discount percentage. Excluded services retain regular prices.":"";
 $("subtotal").textContent=money(subtotal);$("savings").textContent=(savings<0?"+":"−")+money(Math.abs(savings));$("savings").classList.toggle("rate-warning",savings<0);$("adjustment-label").textContent=savings<0?"Price adjustment":"Discount";$("total").textContent=missing?"—":money(total);
 const warnings=lines.filter(i=>i.off<0).map(i=>i.priceNote||i.name+" has a listed price above the regular price. Verify the rate.");
 $("missing").hidden=!missing&&!warnings.length;$("missing").textContent=[missing?missing+" selected service(s) need a price before the invoice can be finalized.":"",...warnings].filter(Boolean).join(" ");
 $("preview-invoice").disabled=!lines.length;
 saveInvoiceState();
}
function refresh(){selected=new Map([...selected].filter(([id])=>get(id)).map(([id,qty])=>[id,get(id).quantity?qty:1]));if(category!=="all"&&!catalog.categories.some(c=>c.id===category))category="all";tabs();renderDiscounts();renderServices();renderInvoice()}
function openEditor(focusId){draft=clone(catalog);editorTab="services";ruleId="*";ruleOpen.clear();$("rule-search").value="";$("editor-status").textContent="";renderEditor();$("editor").showModal();if(focusId){const target=[...$("edit-list").querySelectorAll("input[data-price]")].find(e=>e.dataset.price===focusId);target?.focus();target?.scrollIntoView({block:"center"})}}
function switchEditorTab(tab){
 editorTab=tab;
 $("services-panel").hidden=tab!=="services";$("discounts-panel").hidden=tab!=="discounts";
 for(const name of ["services","discounts"]){const active=name===tab;$(name+"-tab").classList.toggle("active",active);$(name+"-tab").setAttribute("aria-pressed",String(active))}
 if(tab==="discounts")renderDiscountEditor();
}
function renderEditor(){
 const root=$("edit-list");root.replaceChildren();
 for(const c of draft.categories){const group=el("div","editor-group");group.append(el("h3","",c.name));for(const i of c.items){
  const row=el("div","editor-row"),name=el("input"),price=el("input"),remove=el("button","remove","×");name.type="text";name.value=i.name;name.setAttribute("aria-label","Service name");name.oninput=()=>i.name=name.value;
  price.type="number";price.min="0";price.step="1";price.placeholder="Set price";price.value=i.price??"";price.dataset.price=i.id;price.setAttribute("aria-label",i.name+" price");price.oninput=()=>i.price=price.value===""?null:Number(price.value);price.onchange=()=>{if(i.price!==null&&validPrice(i.price)){i.price=round(i.price);price.value=i.price}};
  remove.setAttribute("aria-label","Delete "+i.name);remove.onclick=()=>{c.items=c.items.filter(x=>x.id!==i.id);renderEditor()};row.append(name,price,remove);group.append(row);
  const details=el("details","rate-editor"),summary=el("summary","","Description");details.append(summary);
  const desc=el("input");desc.type="text";desc.value=i.description||"";desc.placeholder="Service description";desc.setAttribute("aria-label",i.name+" description");desc.oninput=()=>i.description=desc.value;details.append(desc);group.append(details)
 }root.append(group)}
 switchEditorTab(editorTab);
}
function renderDiscountEditor(){
 const disc=$("discount-editor"),select=$("rule-select"),rules=draft.discounts.filter(d=>d.id!=="none");
 disc.replaceChildren();
 if(ruleId!=="*"&&!rules.some(d=>d.id===ruleId))ruleId="*";
 select.replaceChildren();for(const d of [{id:"*",name:"All discounts — exclusions"},...rules]){const option=el("option","",d.name);option.value=d.id;select.append(option)}select.value=ruleId;
 const rule=rules.find(d=>d.id===ruleId);
 $("rule-hint").textContent=ruleId==="*"?"Exclude a category or service from every discount, including custom discounts.":"Exclude categories or services from this discount only."+(rule?.listed?" Edit the listed item price here too. Blank uses the regular price.":"");
 if(rule&&!rule.listed&&!rule.rates&&rule.id!=="custom"){
  const row=el("div","discount-row"),input=el("input");input.type="number";input.min="0";input.max="100";input.step=".01";input.placeholder="%";input.value=rule.percent??"";input.setAttribute("aria-label",rule.name+" percentage");input.oninput=()=>rule.percent=input.value===""?null:Number(input.value);row.append(el("span","","Discount percentage"),input);disc.append(row)
 }
 const q=$("rule-search").value.trim().toLowerCase();let matched=0;
 for(const c of draft.categories){
  const categoryMatch=c.name.toLowerCase().includes(q);
  const items=c.items.filter(i=>categoryMatch||(i.name+" "+(i.description||"")).toLowerCase().includes(q));if(q&&!items.length&&!categoryMatch)continue;
  matched++;
  const group=el("section","discount-group");
  const inherited=ruleId!=="*"&&ownBlock(c,"*");
  const categoryExcluded=inherited||ownBlock(c,ruleId);
  const top=el("div","discount-group-head"),label=el("label","block-choice"),check=el("input");check.type="checkbox";check.checked=categoryExcluded;check.disabled=inherited;check.setAttribute("aria-label","Exclude category "+c.name+" from "+(rule?.name||"all discounts"));
  check.onchange=()=>{setBlock(c,ruleId,check.checked);ruleOpen.add(c.id);renderDiscountEditor()};
  label.append(check,el("span","",ruleId==="*"?"Block all":"Block discount"));
  const title=el("div","discount-group-title");title.append(el("strong","",c.name));
  const count=c.items.filter(i=>categoryExcluded||ownBlock(i,"*")||ownBlock(i,ruleId)).length;title.append(el("small","",count+" of "+c.items.length+" excluded"));
  top.append(title,label);group.append(top);
  const details=el("details","discount-items"),summary=el("summary","","Individual services ("+items.length+")");details.append(summary);details.open=ruleOpen.has(c.id)||!!q;
  details.ontoggle=()=>{if(details.open)ruleOpen.add(c.id);else ruleOpen.delete(c.id)};
  if(inherited)details.append(el("p","hint","This category is blocked from all discounts. Change that under All discounts."));
  for(const i of items){
   const row=el("div","rule-item"),meta=el("div","rule-item-name");meta.append(el("strong","",i.name));if(i.description&&i.description!==i.name)meta.append(el("small","",i.description));
   meta.append(el("small","","Regular price: "+(i.price===null?"Not set":money(i.price))));
   const inheritedItem=categoryExcluded||(ruleId!=="*"&&ownBlock(i,"*")),itemExcluded=inheritedItem||ownBlock(i,ruleId);
   const cb=el("input");cb.type="checkbox";cb.checked=itemExcluded;cb.disabled=inheritedItem;cb.setAttribute("aria-label","Exclude "+c.name+" "+i.name+" from "+(rule?.name||"all discounts"));cb.onchange=()=>{setBlock(i,ruleId,cb.checked);ruleOpen.add(c.id);renderDiscountEditor()};
   const block=el("label","block-choice");block.append(cb,el("span","",categoryExcluded?"Category blocked":inheritedItem?"All discounts blocked":"Block"));
   if(rule?.listed){const price=el("input");price.type="number";price.min="0";price.step=".01";price.value=i.discountPrices?.[ruleId]??"";price.placeholder="Regular price";price.setAttribute("aria-label",i.name+" listed "+rule.name+" price");price.oninput=()=>{i.discountPrices??={};if(price.value==="")delete i.discountPrices[ruleId];else i.discountPrices[ruleId]=Number(price.value)};price.onchange=()=>{const v=i.discountPrices?.[ruleId];if(typeof v==="number"&&validPrice(v)){i.discountPrices[ruleId]=round(v);price.value=i.discountPrices[ruleId]}};const priceLabel=el("label","rule-price-label","Listed price");priceLabel.append(price);row.append(meta,priceLabel,block)}else row.append(meta,block);
   if(i.priceNote&&ruleId==="emergency")row.append(el("p","warning rule-warning",i.priceNote));details.append(row)
  }
  if(!items.length)details.append(el("p","hint","No services in this category."));
  group.append(details);disc.append(group)
 }
 if(!matched)disc.append(el("p","empty","No matching categories or services."));
}
function download(data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+"\n"],{type:"application/json"}));const a=el("a");a.href=url;a.download="catalog.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
// Billing-desk worksheet. Nothing here issues a game invoice or charges the customer.
let previewMode="draft",previewSaved=null,previewBusy=false,previewRequest=null,previewLastSavedKey="",historyLoad=0;
let previewFields={name:"",id:"",payment:"bank"};
function draftSnapshot(){
 const {d,lines,subtotal,savings,total,missing,custom}=calculate();
 const normalized=lines.map(i=>({id:i.id,name:i.name,category:catalog.categories.find(c=>c.items.some(x=>x.id===i.id)).name,invoiceSection:i.invoiceSection,usedItems:i.usedItems,qty:i.qty,base:i.base,net:i.net,off:i.off}));
 const sum=section=>normalized.filter(i=>i.invoiceSection===section).reduce((n,i)=>n+(i.net??0),0);
 return {lines:normalized,subtotal,savings,total,missing,services:sum("service"),parts:sum("parts"),discountName:d.name,discountId:d.id,customPercent:custom,feePercent:catalog.invoiceFeePercent,fee:round(total*catalog.invoiceFeePercent/100),customer:{name:previewFields.name,id:previewFields.id},payment:previewFields.payment};
}
function previewStatus(text,error=false){$("preview-status").textContent=text;$("preview-status").classList.toggle("error",error)}
function previewKey(){const x=draftSnapshot();return JSON.stringify({revision:catalogRevision,lines:x.lines.map(i=>[i.id,i.qty]),discount:x.discountId,custom:x.customPercent,customer:x.customer,payment:x.payment})}
function resetPreviewFields(){previewFields={name:"",id:"",payment:"bank"};previewRequest=null;previewLastSavedKey=""}
function updatePreviewSave(){
 const x=draftSnapshot(),saved=previewLastSavedKey!==""&&previewLastSavedKey===previewKey();
 $("preview-save").disabled=previewMode!=="draft"||previewBusy||!x.lines.length||!!x.missing||saved;
 $("preview-save").textContent=previewBusy?"Saving…":saved?"Preview saved":"Save preview";
}
function previewLines(target,lines){
 const box=$(target);box.replaceChildren();
 if(!lines.length){box.append(el("p","ip-empty",target==="preview-services"?"No services selected":"No parts or tools selected"));return}
 for(const i of lines){
  const item=el("div","ip-line"),name=el("div","ip-line-name");
  name.append(el("strong","",i.name),el("span","",i.category));
  if(i.usedItems?.length)name.append(el("span","","Items: "+i.usedItems.join(", ")));
  if(i.off>0)name.append(el("span","","Discount: −"+money(i.off)));
  if(i.off<0)name.append(el("span","","Price adjustment: +"+money(-i.off)));
  item.append(name,el("span","ip-qty","×"+i.qty),el("strong","ip-price"+(i.net===0?" ip-free":""),i.net===null?"Price needed":itemPrice(i.net)));box.append(item);
 }
}
function renderPreviewData(data,saved=false){
 $("preview-history-panel").hidden=true;$("preview-body").hidden=false;
 $("preview-title").textContent=saved?"Saved invoice preview":"Invoice preview";
 const services=data.lines.filter(i=>i.invoiceSection==="service"),parts=data.lines.filter(i=>i.invoiceSection==="parts");
 previewLines("preview-services",services);previewLines("preview-parts",parts);
 $("preview-service-count").textContent=services.length+" line"+(services.length===1?"":"s");
 $("preview-part-count").textContent=parts.length+" line"+(parts.length===1?"":"s");
 const serviceMissing=services.some(i=>i.net===null),partsMissing=parts.some(i=>i.net===null),missing=serviceMissing||partsMissing;
 $("preview-services-total").textContent=serviceMissing?"—":money(data.services);
 $("preview-parts-total").textContent=partsMissing?"—":money(data.parts);
 $("preview-subtotal").textContent=missing?"—":money(data.subtotal);
 $("preview-adjustment-label").textContent=data.savings<0?"Price adjustment":"Discount";
 $("preview-savings").textContent=missing?"—":(data.savings<0?"+":"−")+money(Math.abs(data.savings));
 $("preview-fee-rate").textContent=data.feePercent+"% · included, not added";
 $("preview-fee").textContent=missing?"—":money(data.fee);
 $("preview-total").textContent=missing?"—":money(data.total);
 $("preview-discount").textContent=data.discountName+(data.discountId==="custom"?" · "+data.customPercent+"%":"");
 $("preview-customer").value=data.customer?.name||"";$("preview-customer-id").value=data.customer?.id||"";
 $("preview-bank").checked=data.payment!=="cash";$("preview-cash").checked=data.payment==="cash";
 for(const id of ["preview-customer","preview-customer-id","preview-bank","preview-cash"])$(id).disabled=saved;
 $("preview-note").textContent=missing?"Set all item prices before saving.":saved?"Saved worksheet. Does not represent a payment or an issued in-game invoice.":"This is a worksheet for the in-game billing desk. It does not issue or collect payment.";
 $("preview-save").hidden=saved;
 if(!saved)updatePreviewSave();
}
function openPreview(){
 if(!catalog)return;
 previewMode="draft";previewSaved=null;historyLoad++;previewStatus("");
 renderPreviewData(draftSnapshot());
 if(!$("invoice-preview").open)$("invoice-preview").showModal();
}
async function openPreviewHistory(){
 if(!catalog)return;
 previewMode="history";previewSaved=null;previewStatus("");$("preview-title").textContent="Saved previews";$("preview-body").hidden=true;$("preview-history-panel").hidden=false;
 const list=$("preview-history-list"),load=++historyLoad;list.replaceChildren(el("p","ip-empty","Loading saved previews…"));
 if(!$("invoice-preview").open)$("invoice-preview").showModal();
 try{
  const rows=await RSCAuth.api("invoice_preview_list",{},true);
  if(load!==historyLoad||previewMode!=="history")return;
  list.replaceChildren();
  if(!rows.length){list.append(el("p","ip-empty","You have no saved previews yet."));return}
  for(const r of rows){
   const line=el("div","ip-history-record"),meta=el("div"),b=el("button","button secondary","View");
   meta.append(el("strong","",(r.data.customer?.name||"Unnamed customer")+" · "+money(r.data.total)),el("small","",new Date(r.created_at).toLocaleString()+" · "+r.data.lines.length+" items"));
   b.type="button";b.onclick=()=>{previewMode="saved";previewSaved=r;renderPreviewData(r.data,true);previewStatus("Saved "+new Date(r.created_at).toLocaleString())};
   line.append(meta,b);list.append(line);
  }
 }catch(err){if(load===historyLoad)list.replaceChildren(el("p","warning",err.message))}
}
async function savePreview(){
 if(previewBusy||previewMode!=="draft")return;
 const x=draftSnapshot();if(!x.lines.length||x.missing)return;
 const key=previewKey();if(key===previewLastSavedKey)return;
 if(!previewRequest||previewRequest.key!==key)previewRequest={key,id:crypto.randomUUID()};
 previewBusy=true;previewStatus("Saving worksheet…");updatePreviewSave();
 try{
  const result=await RSCAuth.api("invoice_preview_save",{catalogRevision,requestId:previewRequest.id,selection:x.lines.map(i=>({id:i.id,qty:i.qty})),discountId:x.discountId,customPercent:x.customPercent,customer:x.customer,payment:x.payment,expectedTotal:x.total},true);
  previewLastSavedKey=key;
  previewStatus("Saved to your invoice previews.");
 }catch(err){previewStatus(err.message,true)}
 finally{previewBusy=false;if(previewMode==="draft")updatePreviewSave()}
}
function setupPreview(){
 $("saved-invoices").onclick=openPreviewHistory;$("preview-history").onclick=openPreviewHistory;$("preview-return").onclick=openPreview;
 $("preview-close").onclick=$("preview-edit").onclick=()=>{$("invoice-preview").close();historyLoad++};
 $("preview-save").onclick=savePreview;
 for(const [id,key] of [["preview-customer","name"],["preview-customer-id","id"]])$(id).oninput=()=>{if(previewMode==="draft"){previewFields[key]=$(id).value;previewStatus("");updatePreviewSave()}};
 for(const [id,v] of [["preview-bank","bank"],["preview-cash","cash"]])$(id).onchange=()=>{if(previewMode==="draft"&&$(id).checked){previewFields.payment=v;previewStatus("");updatePreviewSave()}};
}

async function init(){
 try{await RSCAuth.requireEmployee();const response=await RSCAuth.api("invoice_catalog",{},true);catalogRevision=response.revision;defaults=validate(response.data);catalog=clone(defaults);

 category=getPageCategory();

 restoreInvoiceState();refresh();
 window.addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
 $("search").oninput=renderServices;$("discount").onchange=()=>{renderServices();renderInvoice()};$("custom-percent").oninput=()=>{renderServices();renderInvoice()};
 $("preview-invoice").onclick=openPreview;setupPreview();
 $("reset").onclick=()=>{resetPreviewFields();selected.clear();$("discount").value="none";$("custom-percent").value="0";$("search").value="";refresh()};
 }catch(e){$("service-groups").replaceChildren(el("p","warning","Unable to load the service catalog. "+e.message));}
}
init();
