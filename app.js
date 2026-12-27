"use strict";
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const clone=x=>JSON.parse(JSON.stringify(x));
const money=x=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",minimumFractionDigits:0,maximumFractionDigits:0}).format(x);
const itemPrice=x=>x===0?"FREE":money(x);
const round=x=>Math.round(x+Number.EPSILON);
let catalog,defaults,draft,category="all",selected=new Map(),editorTab="services",ruleId="*",ruleOpen=new Set();
const all=()=>catalog.categories.flatMap(c=>c.items);
const INVOICE_STATE_KEY="rsc.invoice.session.v1";
function saveInvoiceState(){
 try{sessionStorage.setItem(INVOICE_STATE_KEY,JSON.stringify({selected:[...selected],discount:$("discount").value,custom:customPercent()}))}catch{}
}
function restoreInvoiceState(){
 let state={};
 try{state=JSON.parse(sessionStorage.getItem(INVOICE_STATE_KEY)||"{}")||{}}catch{}
 selected=new Map((Array.isArray(state.selected)?state.selected:[]).filter(v=>Array.isArray(v)&&typeof v[0]==="string"&&get(v[0])&&Number.isFinite(v[1])&&v[1]>=1&&v[1]<=999).map(([id,qty])=>[id,Math.floor(qty)]));
 renderDiscounts(false);
 if(catalog.discounts.some(d=>d.id===state.discount))$("discount").value=state.discount;
 $("custom-percent").value=Math.max(0,Math.min(100,Number(state.custom)||0));
}
function categoryHref(id){
 if(id==="all")return "index.html";
 return defaults.categories.some(c=>c.id===id)&&/^[a-z0-9-]+$/.test(id)?"invoice-"+id+".html":"index.html?category="+encodeURIComponent(id);
}
function getPageCategory(){
 const id=document.body.dataset.category||new URLSearchParams(location.search).get("category")||"all";
 return catalog.categories.some(c=>c.id===id)?id:"all";
}
const get=id=>all().find(x=>x.id===id);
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
  for(const i of c.items){if(typeof i.id!=="string"||!i.id||ids.has(i.id)||typeof i.name!=="string"||!i.name.trim()||!validPrice(i.price)||typeof i.type!=="string")throw Error("Invalid or duplicate service.");if(i.discountPrices&&(!Object.values(i.discountPrices).every(n=>n===null||validPrice(n))))throw Error("Invalid listed price.");if(!validBlocks(i.blockedDiscounts))throw Error("Invalid service discount exclusions.");if(i.price!==null)i.price=round(i.price);if(i.discountPrices)for(const k of Object.keys(i.discountPrices))if(i.discountPrices[k]!==null)i.discountPrices[k]=round(i.discountPrices[k]);ids.add(i.id)}
 }
 for(const d of data.discounts){if(typeof d.id!=="string"||!d.id||discounts.has(d.id)||typeof d.name!=="string"||!d.name.trim()||(!d.listed&&!d.rates&&d.percent!==null&&!validPct(d.percent))||(d.rates&&(typeof d.rates!=="object"||Object.values(d.rates).some(n=>!validPct(n)))))throw Error("Invalid discount.");if(d.id==="*")throw Error("Reserved discount ID.");discounts.add(d.id)}
 if(!data.discounts.some(d=>d.id==="none"&&d.percent===0))throw Error("The catalog must include a no-discount option.");
 return data;
}
function persist(){try{localStorage.setItem("rsc.catalog.v2",JSON.stringify(catalog));return true}catch{return false}}
function tabs(){
 $("tabs").replaceChildren();
 for(const c of [{id:"all",name:"All services"},...catalog.categories]){
  const b=el("a","tab"+(category===c.id?" active":""),c.name);b.href=categoryHref(c.id);if(category===c.id)b.setAttribute("aria-current","page");$("tabs").append(b)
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
  const list=c.items.filter(i=>(i.name+" "+(i.description||"")+" "+c.name).toLowerCase().includes(query));if(!list.length)continue;
  shown+=list.length;
  const group=el("section","group"),head=el("div","group-header");head.append(el("h3","",c.name),el("small","",list.length+" services"));group.append(head);
  for(const i of list){
   const row=el("div","service-row"+(selected.has(i.id)?" selected":"")), label=el("label"),check=el("input");
   check.type="checkbox";check.checked=selected.has(i.id);check.setAttribute("aria-label",c.name+": "+i.name);
   check.onchange=()=>{if(check.checked)selected.set(i.id,1);else selected.delete(i.id);renderServices();renderInvoice();};
   const details=el("span","service-details");details.append(el("span","service-name",i.name));if(i.description&&i.description!==i.name)details.append(el("small","service-description",i.description));label.append(check,details);row.append(label);
   if(i.quantity){const qty=el("input","qty");qty.type="number";qty.min="1";qty.max="999";qty.value=selected.get(i.id)||1;qty.setAttribute("aria-label",i.name+" quantity");qty.onchange=()=>{const n=Math.max(1,Math.min(999,Math.floor(Number(qty.value)||1)));selected.set(i.id,n);renderServices();renderInvoice()};row.append(qty)}
   if(i.price===null){const b=el("button","price-button","Set price");b.onclick=()=>openEditor(i.id);row.append(b)}else {const pricing=el("div","service-price"),unit=unitPrice(i,activeDiscount()); if(unit!==i.price) pricing.append(el("small","old-price",itemPrice(i.price)));pricing.append(el("span",unit===0?"price free-price":"price",itemPrice(unit)));if(blockedBy(i,activeDiscount()))pricing.append(el("small","excluded-label","Excluded"));else if(unit>i.price)pricing.append(el("small","rate-warning","Check rate"));row.append(pricing)}
   group.append(row);
  }
  root.append(group);
 }
 if(serviceCardObserver&&category==="all"){
  for(const card of root.querySelectorAll(".group")){sizeServiceCard(card);serviceCardObserver.observe(card)}
  root.classList.add("masonry");
 }
 $("catalog-count").textContent=shown+" of "+all().length+" services";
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
async function copyValue(value,button){
 const status=$("copy-status");
 try{
  try { await navigator.clipboard.writeText(value); }
  catch {
   const input=el("textarea");input.value=value;input.setAttribute("readonly","");input.style.position="fixed";input.style.opacity="0";document.body.append(input);input.select();
   try { if(!document.execCommand("copy"))throw Error("Clipboard unavailable"); } finally {input.remove()}
  }
  status.textContent="Copied: "+value;
  const original=button.dataset.label;
  button.textContent="Copied!";
  clearTimeout(button.copyTimer);
  button.copyTimer=setTimeout(()=>{button.textContent=original},1400);
 }catch{status.textContent="Clipboard unavailable. Copy manually: "+value;window.prompt("Copy this value:",value)}
}
function copyButton(label,value,accessibleLabel){
 const b=el("button","item-copy",label);b.type="button";b.dataset.label=label;b.setAttribute("aria-label",accessibleLabel);
 if(value===null)b.disabled=true;else b.onclick=()=>copyValue(value,b);
 return b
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
  const actions=el("div","line-actions");
  actions.append(copyButton("Copy name",i.name,"Copy name of "+i.name),copyButton("Copy price",i.net===null?null:String(i.net),"Copy price of "+i.name));
  line.append(name,cost,rm,actions);$("selected-list").append(line);
 }
 $("custom-wrap").hidden=d.listed||d.percent!==null;
 $("discount-hint").textContent=d.listed?"Applies listed prices. Excluded services and services without a listed rate use regular prices.":d.percent===null?"Enter the applicable discount percentage. Excluded services retain regular prices.":"";
 $("subtotal").textContent=money(subtotal);$("savings").textContent=(savings<0?"+":"−")+money(Math.abs(savings));$("savings").classList.toggle("rate-warning",savings<0);$("adjustment-label").textContent=savings<0?"Price adjustment":"Discount";$("total").textContent=missing?"—":money(total);
 const warnings=lines.filter(i=>i.off<0).map(i=>i.priceNote||i.name+" has a listed price above the regular price. Verify the rate.");
 $("missing").hidden=!missing&&!warnings.length;$("missing").textContent=[missing?missing+" selected service(s) need a price before the invoice can be finalized.":"",...warnings].filter(Boolean).join(" ");
 $("copy-status").textContent="";
 saveInvoiceState();
}
function refresh(){selected=new Map([...selected].filter(([id])=>get(id)));if(category!=="all"&&!catalog.categories.some(c=>c.id===category))category="all";tabs();renderDiscounts();renderServices();renderInvoice()}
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
async function init(){
 try{const r=await fetch("catalog.json");if(!r.ok)throw Error("Could not load catalog.json");defaults=validate(await r.json());catalog=clone(defaults);
 try{const saved=localStorage.getItem("rsc.catalog.v2");if(saved)catalog=validate(JSON.parse(saved))}catch{}
 category=getPageCategory();
 if(category!=="all"){
  const name=catalog.categories.find(c=>c.id===category).name;
  document.title="RSC | "+name;
  const heading=document.querySelector(".intro h1");heading.replaceChildren(document.createTextNode(name),el("span","","."));
 }
 restoreInvoiceState();refresh();
 window.addEventListener("pageshow",e=>{if(e.persisted){try{const saved=localStorage.getItem("rsc.catalog.v2");if(saved)catalog=validate(JSON.parse(saved))}catch{}category=getPageCategory();restoreInvoiceState();refresh()}});
 $("search").oninput=renderServices;$("discount").onchange=()=>{renderServices();renderInvoice()};$("custom-percent").oninput=()=>{renderServices();renderInvoice()};
 $("reset").onclick=()=>{selected.clear();$("discount").value="none";$("custom-percent").value="0";$("search").value="";refresh()};
 $("catalog-btn").onclick=()=>openEditor();
 $("services-tab").onclick=()=>switchEditorTab("services");$("discounts-tab").onclick=()=>switchEditorTab("discounts");
 $("rule-select").onchange=()=>{ruleId=$("rule-select").value;renderDiscountEditor()};$("rule-search").oninput=renderDiscountEditor;
 $("save-catalog").onclick=()=>{try{catalog=clone(validate(draft));const saved=persist();refresh();$("editor").close();if(!saved)$("copy-status").textContent="Catalog updated for this session only. Browser storage is unavailable."}catch(e){$("editor-status").textContent=e.message}};
 $("export").onclick=()=>{try{download(validate(draft));$("editor-status").textContent="Catalog JSON exported."}catch(e){$("editor-status").textContent=e.message}};
 $("import-btn").onclick=()=>$("import").click();$("import").onchange=async()=>{try{const file=$("import").files[0];if(!file)return;draft=validate(JSON.parse(await file.text()));ruleId="*";ruleOpen.clear();renderEditor();$("editor-status").textContent="JSON loaded. Save changes to apply."}catch(e){$("editor-status").textContent="Import failed: "+e.message}finally{$("import").value=""}};
 $("restore-catalog").onclick=()=>{if(confirm("Restore the original catalog? Save changes to apply.")){draft=clone(defaults);ruleId="*";ruleOpen.clear();renderEditor();$("editor-status").textContent="Defaults restored in editor."}};
 $("add-service").onclick=()=>{const c=draft.categories.find(c=>c.id===category)||draft.categories[0];let id;do{id="custom-"+Math.random().toString(36).slice(2)}while(draft.categories.some(c=>c.items.some(i=>i.id===id)));c.items.push({id,name:"New service",price:null,type:c.id==="repairs"?"repair":c.id==="cosmetics"?"cosmetic":"performance",quantity:true});renderEditor();const target=[...$("edit-list").querySelectorAll("[data-price]")].find(x=>x.dataset.price===id);target?.previousElementSibling?.focus()};
 }catch(e){$("service-groups").replaceChildren(el("p","warning","Unable to load the service catalog. "+e.message));}
}
init();
