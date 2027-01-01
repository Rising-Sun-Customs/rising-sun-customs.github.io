"use strict";
let activeCategory=null;
let bulkCatalogDraft=null;
const bulkCatalogSelection=new Set();
const uid=prefix=>prefix+"-"+crypto.randomUUID().slice(0,8);
const today=()=>new Date().toLocaleDateString("en-CA");
function refreshDocument(){changed();renderDocument(current,$("admin-content"))}
function editRecord(title,record,specs,onApply,description="Changes are held as a draft until you click Save changes."){
 openModal(title,description,body=>{const f=fields(body,record,specs);return ()=>({...record,...f.get()})},onApply);
}
function removeRecord(list,index,name,onDraw=refreshDocument){if(!confirm("Remove "+(name||"this entry")+" from the draft?"))return;list.splice(index,1);changed();onDraw()}
function reorder(list,index,delta,onDraw){const next=index+delta;if(next<0||next>=list.length)return;[list[index],list[next]]=[list[next],list[index]];changed();onDraw()}
function checkRules(body,values,discounts,title="Discount exclusions"){
 body.append(el("h3","form-section",title));const g=el("div","check-grid"),selected=new Set(values||[]);for(const [id,text] of [["*","All discounts"],...discounts.filter(x=>x.id!=="none").map(x=>[x.id,x.name])]){const l=el("label"),c=el("input");c.type="checkbox";c.checked=selected.has(id);c.onchange=()=>{if(c.checked)selected.add(id);else selected.delete(id)};l.append(c,document.createTextNode(text));g.append(l)}body.append(g);return ()=>[...selected]
}
// Selection belongs to the current editable draft, not to the persisted catalog.
function catalogBulkTargets(data){
 return data.categories.flatMap(category=>category.items.filter(item=>bulkCatalogSelection.has(item.id)).map(item=>({category,item})));
}
function catalogBulkExclusions(existing,mode,rules,discounts){
 const current=new Set(existing||[]), chosen=new Set(rules);
 if(mode==="keep")return [...current];
 if(mode==="clear")return [];
 if(mode==="replace")return chosen.has("*")?["*"]:[...chosen];
 if(mode==="add"){
  if(current.has("*")||chosen.has("*"))return ["*"];
  return [...new Set([...current,...chosen])];
 }
 if(mode==="remove"){
  if(chosen.has("*"))return [];
  // A wildcard blocks every discount; expand it before allowing specific rules.
  if(current.has("*")&&chosen.size){current.delete("*");for(const d of discounts)if(d.id!=="none")current.add(d.id)}
  for(const id of chosen)current.delete(id);
  return [...current];
 }
 return [...current];
}
function applyCatalogBulk(targets,values,discounts){
 for(const {item} of targets){
  if(values.quantity!=="keep")item.quantity=values.quantity==="yes";
  if(values.invoiceSection!=="keep")item.invoiceSection=values.invoiceSection;
  if(values.exclusionMode!=="keep")item.blockedDiscounts=catalogBulkExclusions(item.blockedDiscounts,values.exclusionMode,values.rules,discounts);
 }
}
function catalogEditor(out){
 const data=draft;out.replaceChildren();
 if(bulkCatalogDraft!==data){bulkCatalogSelection.clear();bulkCatalogDraft=data}
 const validIds=new Set(data.categories.flatMap(group=>group.items.map(item=>item.id)));
 for(const id of bulkCatalogSelection)if(!validIds.has(id))bulkCatalogSelection.delete(id);
 if(!data.categories.some(x=>x.id===activeCategory))activeCategory=data.categories[0]?.id;
 const split=el("div","split-catalog"),side=card("Categories","Select a service group"),list=el("div","category-list"),create=button("+ Add category",()=>editCategory(null),"primary");list.append(create);
 side.append(list);const tableCard=card("Services","Choose a category to view and edit its services.");split.append(side,tableCard);out.append(split);
 function editCategory(c){const source=c?copy(c):{id:uid("category"),name:"",items:[],blockedDiscounts:[]};openModal(c?"Edit category":"New category","Discount exclusions apply to all services in this category.",body=>{const f=fields(body,source,[["name","Category name",{required:true,full:true}],["id","Category ID",{readOnly:true,full:true}]]);const rules=checkRules(body,source.blockedDiscounts,data.discounts);return ()=>({...source,...f.get(),blockedDiscounts:rules()})},v=>{if(c)Object.assign(c,v);else data.categories.push(v);activeCategory=v.id;refreshDocument()})}
 for(const c of data.categories){const row=el("div","category-row"),b=el("button","category-item"+(activeCategory===c.id?" active":""));b.type="button";b.append(el("strong","",c.name),el("small","",c.items.length+" services"));b.onclick=()=>{activeCategory=c.id;catalogEditor(out)};row.append(b,button("Edit",()=>editCategory(c),"small subtle"));list.append(row)}
 const c=data.categories.find(x=>x.id===activeCategory);if(!c){tableCard.append(el("p","empty-state","Create a category to start adding services."));return}
 tableCard.querySelector(".card-head h2").textContent=c.name;tableCard.querySelector(".card-head p").textContent=c.items.length+" services · "+(c.blockedDiscounts?.length?"Category exclusions configured":"All categories use catalog discount rules");
 const toolbar=el("div","panel-toolbar"),t=table(["","Catalog item","Invoice section","Discount type","Base price","Discounts","Actions"]);let q="";
 t.wrap.classList.add("catalog-bulk-table");
 const selectAll=el("input","catalog-select");selectAll.type="checkbox";selectAll.setAttribute("aria-label","Select all visible services");selectAll.title="Select all visible services";
 t.wrap.querySelector("th").append(selectAll);
 const selectionBar=el("div","catalog-selection-bar"),selectionCount=el("span","catalog-selection-count"),selectionHint=el("small","catalog-selection-hint");
 const editSelected=button("Edit selected",bulkEdit,"small primary"),removeSelected=button("Remove selected",bulkRemove,"small danger"),clearSelected=button("Clear selection",()=>{bulkCatalogSelection.clear();syncSelection()},"small subtle");
 const selectionMeta=el("div","catalog-selection-meta");selectionMeta.append(selectionCount,selectionHint);selectionBar.append(selectionMeta,editSelected,removeSelected,clearSelected);
 const search=searchBox("Search items, services or aliases…",v=>{q=v;draw()});toolbar.append(search,button("+ Add service",()=>editItem(null),"primary"),button("Category settings",()=>editCategory(c)),button("↑",()=>reorder(data.categories,data.categories.indexOf(c),-1,refreshDocument),"small"),button("↓",()=>reorder(data.categories,data.categories.indexOf(c),1,refreshDocument),"small"),button("Remove group",()=>{if(data.categories.length===1){status("Keep at least one category.","error");return}removeRecord(data.categories,data.categories.indexOf(c),c.name)},"danger small"));tableCard.append(toolbar,selectionBar,t.wrap);
 let visibleRows=[];
 function syncSelection(){
  const selected=bulkCatalogSelection.size,visible=visibleRows.filter(r=>bulkCatalogSelection.has(r.item.id)).length,elsewhere=selected-visible;
  for(const r of visibleRows){r.check.checked=bulkCatalogSelection.has(r.item.id);r.row.classList.toggle("catalog-selected",r.check.checked)}
  selectAll.checked=visibleRows.length>0&&visible===visibleRows.length;selectAll.indeterminate=visible>0&&visible<visibleRows.length;selectAll.disabled=!visibleRows.length;
  selectionCount.textContent=selected+" selected";
  selectionHint.textContent=elsewhere?elsewhere+" selected outside this view":"Select rows or use the header checkbox.";
  editSelected.disabled=removeSelected.disabled=clearSelected.disabled=!selected;
 }
 selectAll.onchange=()=>{for(const r of visibleRows)if(selectAll.checked)bulkCatalogSelection.add(r.item.id);else bulkCatalogSelection.delete(r.item.id);syncSelection()};
 function bulkEdit(){
  const targets=catalogBulkTargets(data);if(!targets.length)return;
  openModal("Edit "+targets.length+" selected service"+(targets.length===1?"":"s"),"Only chosen settings will change. Category discount exclusions still apply.",body=>{
   const f=fields(body,{quantity:"keep",invoiceSection:"keep",exclusionMode:"keep"},[
    ["quantity","Allow quantity selection",{type:"select",options:[["keep","Leave unchanged"],["yes","Allow"],["no","Do not allow"]]}],
    ["invoiceSection","Invoice section",{type:"select",options:[["keep","Leave unchanged"],["service","Services"],["parts","Parts & tools"]]}],
    ["exclusionMode","Discount exclusions",{type:"select",full:true,options:[["keep","Leave unchanged"],["add","Add selected exclusions"],["remove","Remove selected exclusions"],["replace","Replace with selected exclusions"],["clear","Clear all item exclusions"]]}]
   ]);
   const rulesWrap=el("div"),rules=checkRules(rulesWrap,[],data.discounts,"Discount rules");
   rulesWrap.append(el("p","inline-note","All discounts overrides individual rules. Removing a specific rule from All discounts converts it to exclusions for the other current discounts. Category rules are not changed."));
   body.append(rulesWrap);
   const toggle=()=>{rulesWrap.hidden=!["add","remove","replace"].includes(f.map.exclusionMode.get())};
   f.map.exclusionMode.input.onchange=toggle;toggle();
   const details=el("details","catalog-bulk-targets"),heading=el("summary","",targets.length+" selected items across "+new Set(targets.map(x=>x.category.id)).size+" categories"),names=el("ul");
   for(const {category,item} of targets)names.append(el("li","",category.name+" — "+item.name));
   details.append(heading,names);body.append(details);
   return ()=>{const v={...f.get(),rules:rules()};if(v.quantity==="keep"&&v.invoiceSection==="keep"&&v.exclusionMode==="keep")throw Error("Choose at least one setting to change.");if(["add","remove"].includes(v.exclusionMode)&&!v.rules.length)throw Error("Select at least one discount rule.");return v}
  },v=>{applyCatalogBulk(targets,v,data.discounts);changed();draw();status("Updated "+targets.length+" selected items in the draft. Click Save changes to publish.","info")},{wide:true});
 }
 function bulkRemove(){
  const targets=catalogBulkTargets(data);if(!targets.length)return;
  const groups=[...new Set(targets.map(x=>x.category.name))];
  if(!confirm("Remove "+targets.length+" selected item"+(targets.length===1?"":"s")+" from the draft?\nCategories: "+groups.join(", ")+"\nThis will not be published until you click Save changes."))return;
  for(const group of data.categories)group.items=group.items.filter(item=>!bulkCatalogSelection.has(item.id));
  bulkCatalogSelection.clear();refreshDocument();status("Removed "+targets.length+" selected items from the draft. Click Save changes to publish.","info");
 }
 function editItem(item){const src=item?copy(item):{id:uid("service"),name:"",description:"",price:0,type:"repair",invoiceSection:["kits","misc"].includes(c.id)?"parts":"service",usedItems:[],quantity:true,blockedDiscounts:[],discountPrices:{}};openModal(item?"Edit service":"New service", "Base prices use whole dollars. Leave the price blank for a quote. Listed discount prices are optional.",body=>{
  const f=fields(body,{...src,invoiceSection:src.invoiceSection??(["kits","misc"].includes(c.id)?"parts":"service"),usedItemsText:(src.usedItems||[]).join("\n")},[["name","Service name",{required:true,full:true}],["description","Description",{type:"textarea",full:true}],["price","Base price (USD)",{type:"number",min:0,step:1,hint:"Blank = ask for quote"}],["invoiceSection","Invoice section",{type:"select",options:[["service","Services"],["parts","Parts & tools"]],hint:"Controls where the item appears in the invoice preview."}],["type","Discount type",{required:true,hint:"Existing discount type: repair, mobile, performance, cosmetic, etc."}],["usedItemsText","Associated item names / inventory aliases",{type:"textarea",full:true,rows:4,hint:"One name per line. Enables searching by items used in this service. Does not add a charge or consume inventory."}],["quantity","Allow quantity selection",{type:"checkbox",full:true}],["id","Service ID",{readOnly:true,full:true}]]);
  const exclusions=checkRules(body,src.blockedDiscounts,data.discounts);const rates=el("div","form-grid"),map={};body.append(el("h3","form-section","Listed discount prices"));for(const d of data.discounts.filter(x=>x.listed||Object.hasOwn(src.discountPrices||{},x.id))){const f=field(d.name,src.discountPrices?.[d.id],{type:"number",min:0,step:1,hint:"Blank = standard price"});rates.append(f.wrap);map[d.id]=f}if(!Object.keys(map).length)rates.append(el("p","inline-note","No listed pricing discounts configured."));body.append(rates);
  return ()=>{const p={...(src.discountPrices||{})};for(const [id,f] of Object.entries(map)){const x=f.get();if(x===null)delete p[id];else p[id]=x}const {usedItemsText,...values}=f.get();return {...src,...values,usedItems:[...new Set(usedItemsText.split(/\r?\n/).map(x=>x.trim()).filter(Boolean))],blockedDiscounts:exclusions(),discountPrices:p}}
 },v=>{if(item)Object.assign(item,v);else c.items.push(v);refreshDocument()},{wide:true})}
 function draw(){
  t.body.replaceChildren();visibleRows=[];
  for(const i of c.items.filter(x=>matches(x,q))){
   const row=el("tr"),check=el("input","catalog-select");check.type="checkbox";check.setAttribute("aria-label","Select "+i.name);check.onchange=()=>{if(check.checked)bulkCatalogSelection.add(i.id);else bulkCatalogSelection.delete(i.id);syncSelection()};
   visibleRows.push({item:i,row,check});cell(row,check,"catalog-select-cell");
   cell(row,titleCell(i.name,[i.description,(i.usedItems||[]).join(", ")].filter(Boolean).join(" · ")));
   cell(row,titleCell(i.invoiceSection==="parts"||(!i.invoiceSection&&["kits","misc"].includes(c.id))?"Parts & tools":"Services",i.quantity?"Quantity allowed":"Single quantity"));
   cell(row,cap(i.type));cell(row,money(i.price));cell(row,badge(i.blockedDiscounts?.includes("*")?"Excluded":i.blockedDiscounts?.length?i.blockedDiscounts.length+" excluded":"Eligible",i.blockedDiscounts?.length?"warn":"good"));
   cell(row,actions(button("Edit",()=>editItem(i),"small secondary"),button("↑",()=>reorder(c.items,c.items.indexOf(i),-1,refreshDocument),"small subtle"),button("↓",()=>reorder(c.items,c.items.indexOf(i),1,refreshDocument),"small subtle"),button("Remove",()=>removeRecord(c.items,c.items.indexOf(i),i.name),"small danger")));
   t.body.append(row)
  }
  if(!t.body.children.length)noRows(t,"No matching services.");syncSelection();
 }draw()
}
function discountsEditor(out){
 const d=draft.discounts;out.replaceChildren();const c=card("Discount rules","The No discount rule is required. Listed prices are set in the service catalog."),toolbar=el("div","panel-toolbar"),t=table(["Rule","Mode","Rate","Actions"]);let q="";toolbar.append(searchBox("Search discounts…",v=>{q=v;draw()}),button("+ New discount",()=>edit(null),"primary"));c.append(toolbar,t.wrap);out.append(c);
 function edit(row){if(row?.id==="none"){status("The required No discount rule is locked.","info");return}const src=row?copy(row):{id:uid("discount"),name:"",percent:0};let mode=src.listed?"listed":src.rates?"rates":src.percent===null?"custom":"percent";openModal(row?"Edit discount":"New discount","Configure the pricing method. Existing IDs are fixed to preserve service exclusions.",body=>{
  const f=fields(body,{...src,mode},[["name","Name",{required:true,full:true}],["id","Discount ID",{readOnly:true,full:true}],["mode","Pricing method",{type:"select",options:[["percent","Fixed percentage"],["listed","Listed prices per service"],["rates","Percentage by service type"],["custom","Custom percentage at invoice"]]}]]);
  const ratesWrap=el("div"),pct=field("Percentage",src.percent??0,{type:"number",min:0,max:100,step:".01",required:true});body.append(pct.wrap,ratesWrap);
  const types=[...new Set([...draft.categories.flatMap(x=>x.items.map(i=>i.type)),...Object.keys(src.rates||{})])],rates={};ratesWrap.append(el("h3","form-section","Rate by service type"));const g=el("div","form-grid");for(const type of types){const a=field(cap(type),src.rates?.[type]??0,{type:"number",min:0,max:100,step:".01"});rates[type]=a;g.append(a.wrap)}ratesWrap.append(g);
  function toggle(){const v=f.map.mode.get();pct.wrap.hidden=v!=="percent";pct.input.disabled=v!=="percent";ratesWrap.hidden=v!=="rates";for(const a of Object.values(rates))a.input.disabled=v!=="rates"}f.map.mode.input.onchange=toggle;toggle();
  return ()=>{const {mode,...rest}=f.get(),v={...src,...rest};delete v.listed;delete v.rates;delete v.percent;if(mode==="listed")v.listed=true;else if(mode==="rates")v.rates=Object.fromEntries(Object.entries(rates).map(([k,f])=>[k,f.get()??0]));else v.percent=mode==="custom"?null:pct.get();return v}
 },v=>{if(row){d[d.indexOf(row)]=v}else d.push(v);refreshDocument()})}
 function remove(row){if(row.id==="none")return;if(!confirm("Remove this discount and its service pricing/exclusion references?"))return;d.splice(d.indexOf(row),1);for(const c of draft.categories){c.blockedDiscounts=(c.blockedDiscounts||[]).filter(x=>x!==row.id);for(const i of c.items){i.blockedDiscounts=(i.blockedDiscounts||[]).filter(x=>x!==row.id);if(i.discountPrices)delete i.discountPrices[row.id]}}refreshDocument()}
 function draw(){t.body.replaceChildren();for(const row of d.filter(x=>matches(x,q))){const tr=el("tr");cell(tr,titleCell(row.name,row.id));cell(tr,row.listed?"Listed prices":row.rates?"By service type":row.percent===null?"Custom":"Fixed percentage");cell(tr,row.listed?"Per item":row.rates?Object.keys(row.rates).length+" rates":row.percent===null?"At checkout":row.percent+"%");cell(tr,row.id==="none"?badge("Required","good"):actions(button("Edit",()=>edit(row),"small secondary"),button("Remove",()=>remove(row),"small danger")));t.body.append(tr)}if(!t.body.children.length)noRows(t)}draw()
}
const recordConfigs={
 materials:{title:"Materials",key:"materials",new:()=>({name:"",rate:0}),spec:[["name","Material",{required:true}],["rate","Rate per 1,000",{type:"number",min:0,step:1,required:true}]],cols:[["Material",x=>x.name],["Rate / 1,000",x=>money(x.rate)]]},
 partners:{title:"Partner businesses",key:"partners",new:()=>({name:"",tier:"",roster:"",notes:""}),spec:()=>[["name","Business name",{required:true}],["tier","Discount tier",{type:"select",options:[["","Unassigned"],...draft.tiers.map(x=>[x.id,x.name+" · "+x.discount+"%"])]}],["roster","External roster URL",{type:"url",full:true}],["notes","Notes",{type:"textarea",full:true}]],cols:[["Business",x=>titleCell(x.name,x.notes)],["Tier",x=>draft.tiers.find(t=>t.id===x.tier)?.name||"Unassigned"],["Roster",x=>external("Open roster",x.roster)]]},
 tiers:{title:"Partner tiers",key:"tiers",new:()=>({id:uid("tier"),name:"",discount:0}),spec:[["name","Tier name",{required:true}],["discount","Percentage discount",{type:"number",min:0,max:100,step:".01",required:true}],["id","Tier ID",{readOnly:true,full:true}]],cols:[["Tier",x=>titleCell(x.name,x.id)],["Discount",x=>x.discount+"%"]]},
 handbook:{title:"Handbook sections",key:"handbook",new:()=>({title:"",rules:[]}),spec:[["title","Section title",{required:true,full:true}]],list:["rules","Rules and paragraphs"],cols:[["Section",x=>titleCell(x.title,(x.rules||[]).slice(0,1).join(""))],["Entries",x=>x.rules.length]]},
 flyers:{title:"Flyer library",key:"flyers",new:()=>({id:uid("flyer"),name:"",category:"",use:"",image:"",archived:false}),spec:[["name","Flyer name",{required:true}],["category","Category",{required:true}],["image","Image URL",{type:"url",required:true,full:true}],["use","Intended use",{type:"textarea",required:true,full:true}],["archived","Archived",{type:"checkbox"}],["id","Flyer ID",{readOnly:true}]],cols:[["Flyer",x=>{const a=el("div","row-actions");if(safeLink(x.image)){const im=el("img","picture-thumb");im.src=safeLink(x.image);im.loading="lazy";im.alt="";im.referrerPolicy="no-referrer";a.append(im)}a.append(titleCell(x.name,x.category));return a}],["Use",x=>x.use],["Status",x=>badge(x.archived?"Archived":"Current",x.archived?"":"good")],["Image",x=>external("Open",x.image)]]},
 publicRoster:{title:"Public roster fallback",key:"publicRoster",new:()=>({name:"",rank:""}),spec:[["name","Employee name",{required:true,maxLength:120}],["rank","Rank",{required:true,maxLength:120}]],cols:[["Name",x=>x.name],["Rank",x=>x.rank]]},
 leaderboards:{title:"Leaderboard entries",key:"leaderboards",new:()=>({name:"",metric:"",period:"",score:0}),spec:[["name","Employee",{required:true,maxLength:120}],["metric","Metric",{required:true,maxLength:100}],["period","Period",{required:true,maxLength:100}],["score","Score",{type:"number",min:0,step:"any",required:true}]],cols:[["Employee",x=>x.name],["Metric",x=>x.metric],["Period",x=>x.period],["Score",x=>x.score]]},
 vehicles:{title:"Vehicle reference entries",key:"vehicles",new:()=>({title:"",category:"",body:""}),spec:[["title","Title",{required:true,maxLength:160}],["category","Category",{required:true,maxLength:80}],["body","Reference content",{type:"textarea",full:true,required:true,maxLength:10000,rows:8}]],cols:[["Title",x=>titleCell(x.title,x.body.slice(0,130))],["Category",x=>x.category]]},
 events:{title:"Events",key:"events",new:()=>({title:"",date:today(),time:"",location:"",body:"",public:false}),spec:[["title","Event title",{required:true,maxLength:160,full:true}],["date","Date",{type:"date",required:true}],["time","Time or time zone",{maxLength:100}],["location","Location",{maxLength:160,full:true}],["body","Event description",{type:"textarea",full:true,required:true,maxLength:5000}],["public","Show on public customer site",{type:"checkbox",full:true}]],cols:[["Event",x=>titleCell(x.title,x.location)],["Date",x=>x.date],["Time",x=>x.time||"—"],["Visibility",x=>badge(x.public?"Public":"Employees only",x.public?"good":"blue")]]},
 faq:{title:"Frequently asked questions",key:"faq",new:()=>({question:"",answer:"",public:false}),spec:[["question","Question",{required:true,maxLength:240,full:true}],["answer","Answer",{type:"textarea",required:true,maxLength:5000,full:true}],["public","Show on customer FAQ",{type:"checkbox",full:true}]],cols:[["Question",x=>titleCell(x.question,x.answer.slice(0,150))],["Visibility",x=>badge(x.public?"Public":"Employees only",x.public?"good":"blue")]]},
 changelog:{title:"Change history",key:"changelog",new:()=>({title:"",date:today(),body:""}),spec:[["title","Title",{required:true,maxLength:160}],["date","Date",{required:true,type:"date"}],["body","Changes",{type:"textarea",full:true,maxLength:10000,required:true}]],cols:[["Update",x=>titleCell(x.title,x.body.slice(0,150))],["Date",x=>x.date]]},
 applications:{title:"Application questions",key:"applicationQuestions",new:()=>({id:uid("question"),label:""}),spec:[["label","Question",{required:true,maxLength:240,full:true}],["id","Question ID",{readOnly:true,full:true}]],cols:[["Question",x=>x.label],["ID",x=>x.id]]}
};
function recordTable(out,cfg,list,redraw){
 const c=card(cfg.title,cfg.description||"Add, edit or remove entries. Save changes to publish the draft."),bar=el("div","panel-toolbar"),t=table([...cfg.cols.map(x=>x[0]),"Actions"]);let q="";
 function edit(row){const r=row?copy(row):cfg.new();openModal(row?"Edit entry":"Add entry","Apply the edit to your draft, then save the document.",body=>{const f=fields(body,r,typeof cfg.spec==="function"?cfg.spec():cfg.spec);const l=cfg.list?listField(body,cfg.list[1],r[cfg.list[0]]||[],{multiline:true}):null;return ()=>({...r,...f.get(),...(l?{[cfg.list[0]]:l()}: {})})},value=>{if(row)Object.assign(row,value);else{if(cfg.key==="applicationQuestions"&&list.length>=20)throw Error("A maximum of 20 application questions is allowed.");list.push(value)}changed();redraw()})}
 function remove(row){if(cfg.key==="tiers"&&draft.partners.some(x=>x.tier===row.id)){status("Unassign businesses from this tier before removing it.","error");return}removeRecord(list,list.indexOf(row),row.name||row.title||row.label||row.question,redraw)}
 function draw(){t.body.replaceChildren();for(const row of list.filter(x=>matches(x,q))){const r=el("tr");for(const [,formatter] of cfg.cols)cell(r,formatter(row));cell(r,actions(button("Edit",()=>edit(row),"small secondary"),...(cfg.list||cfg.key==="applicationQuestions"?[button("↑",()=>reorder(list,list.indexOf(row),-1,redraw),"small subtle"),button("↓",()=>reorder(list,list.indexOf(row),1,redraw),"small subtle")]:[]),button("Remove",()=>remove(row),"small danger")));t.body.append(r)}if(!t.body.children.length)noRows(t)}bar.append(searchBox("Search "+cfg.title.toLowerCase()+"…",v=>{q=v;draw()}),button("+ Add entry",()=>edit(null),"primary"));c.append(bar,t.wrap);out.append(c);draw()
}
function bindFields(out,obj,spec){const {map}=fields(out,obj,spec);for(const [k,f] of Object.entries(map)){f.input.addEventListener("input",()=>{obj[k]=f.get();changed()});f.input.addEventListener("change",()=>{obj[k]=f.get();changed()})}}
function renderShop(out){
 const s=draft.shop,pad=el("div","card-pad");bindFields(pad,s,[["location","Workshop location",{full:true}],["radio","Shop radio"],["laborMin","Minimum labor fee",{type:"number",min:0,step:1}],["laborMax","Maximum labor fee",{type:"number",min:0,step:1}]]);out.append(card("Shop settings","Internal workshop details and service limits.",pad));const draw=()=>refreshDocument();
 recordTable(out,{title:"Uniforms",new:()=>({name:"",numbers:""}),spec:[["name","Uniform item",{required:true}],["numbers","Numbers"]],cols:[["Item",x=>x.name],["Numbers",x=>x.numbers]]},s.uniforms,draw);
 const pockets=el("div","card-pad");const wrap=el("div");pockets.append(wrap);function drawP(){wrap.replaceChildren();s.pockets.forEach((x,i)=>{const r=el("div","field-row"),inp=el("input","field-input");inp.type="text";inp.value=x;inp.oninput=()=>{s.pockets[i]=inp.value;changed()};r.append(inp,button("Remove",()=>{s.pockets.splice(i,1);changed();drawP()},"small danger"));wrap.append(r)});wrap.append(button("+ Add pocket item",()=>{s.pockets.push("");changed();drawP()}))}drawP();out.append(card("Required pocket items","",pockets));
 recordTable(out,{title:"Material collection locations",new:()=>({name:"",location:""}),spec:[["name","Material or location name",{required:true}],["location","Collection point",{required:true}]],cols:[["Material/location",x=>x.name],["Collection point",x=>x.location]]},s.locations,draw)
}
function renderSheets(out){
 const s=draft.sheets;const p=el("div","card-pad");bindFields(p,s,[["id","Shared membership workbook ID",{required:true,full:true}]]);out.append(card("Membership workbook","Sheet access remains governed by Google Drive sharing permissions.",p));
 for(const k of ["memberships","work-logs","roster"]){const row=s[k],body=el("div","card-pad");bindFields(body,row,[["id","Workbook ID (optional override)",{full:true}],["gid","Tab GID",{required:true}],["range","Read range",{required:true}]]);const list=el("div");body.append(list);function draw(){list.replaceChildren(el("h3","form-section","Column headers"));row.headers.forEach((x,i)=>{const item=el("div","field-row"),f=el("input","field-input");f.type="text";f.value=x;f.oninput=()=>{row.headers[i]=f.value;changed()};item.append(f,button("Remove",()=>{row.headers.splice(i,1);changed();draw()},"small danger"));list.append(item)});list.append(button("+ Add header",()=>{row.headers.push("");changed();draw()}))}draw();const url=()=>("https://docs.google.com/spreadsheets/d/"+encodeURIComponent(row.id||s.id)+"/edit?gid="+encodeURIComponent(row.gid));const visit=button("Open source sheet",()=>window.open(url(),"_blank","noopener,noreferrer"));body.append(visit);out.append(card(cap(k),"Read-only source configuration",body))}
}
function renderMetadata(out){const body=el("div","card-pad");bindFields(body,draft,[["business","Business name",{required:true}],["location","Location",{required:true}],["currency","Currency code",{required:true}],["catalogVersion","Catalog version",{type:"number",step:1,min:1}],["invoiceFeePercent","Included desk fee estimate (%)",{type:"number",step:".01",min:0,max:100,hint:"Shown for reference; does not increase the invoice total."}]]);const f=field("Source metadata (JSON)",JSON.stringify(draft.source??{},null,2),{type:"textarea",rows:7,full:true});const apply=button("Apply source JSON",()=>{try{draft.source=JSON.parse(f.get());changed();status("Source metadata applied to the draft.","info")}catch(e){status("Invalid JSON: "+e.message,"error")}});body.append(f.wrap,apply);out.append(card("Catalog metadata","",body))}
function renderDocument(section,out){out.replaceChildren();out.className="stack";
 if(section==="catalog")return catalogEditor(out);
 if(section==="discounts")return discountsEditor(out);
 if(section==="shop")return renderShop(out);
 if(section==="sheets")return renderSheets(out);
 if(section==="metadata")return renderMetadata(out);
 if(section==="membership"){const p=el("div","card-pad");bindFields(p,draft,[["membershipDescription","Membership description",{type:"textarea",full:true,rows:12,maxLength:5000,required:true}]]);out.append(card("Public membership page","Membership plan prices come from the service catalog; this text explains the benefits.",p));return}
 if(section==="applications"){const p=el("div","card-pad");bindFields(p,draft,[["applicationOpen","Accept employment applications",{type:"checkbox",full:true}]]);p.append(el("p","inline-note","Only questions configured below appear on the career application. Applicants are identified by their verified Discord account. Add 1–20 questions to accept submissions."));out.append(card("Recruitment status","",p))}
 const cfg=recordConfigs[section];if(!cfg){out.append(el("p","empty-state","No editor configured."));return}recordTable(out,cfg,draft[cfg.key],()=>refreshDocument())
}
