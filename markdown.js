"use strict";
// Marked parses Markdown; only explicitly allowed nodes/attributes are rebuilt.
(() => {
 const allowed=new Set("H1 H2 H3 H4 H5 H6 P UL OL LI STRONG EM DEL S BLOCKQUOTE PRE CODE HR BR A IMG TABLE THEAD TBODY TR TH TD INPUT".split(" "));
 const blocked=new Set("SCRIPT STYLE IFRAME OBJECT EMBED SVG MATH FORM LINK META BASE NOSCRIPT TEMPLATE".split(" "));
 function safeURL(raw,image=false){if(typeof raw!=="string"||!raw.trim())return null;try{const url=new URL(raw,location.href);if(url.protocol==="https:"||(!image&&["http:","mailto:"].includes(url.protocol)))return url.href;}catch{}return null}
 function clean(n,doc){
  if(n.nodeType===3)return doc.createTextNode(n.textContent);
  if(n.nodeType!==1||blocked.has(n.tagName))return doc.createDocumentFragment();
  const tag=n.tagName;
  if(!allowed.has(tag)||n.namespaceURI!=="http://www.w3.org/1999/xhtml"){const f=doc.createDocumentFragment();for(const c of n.childNodes)f.append(clean(c,doc));return f}
  const e=doc.createElement(tag.toLowerCase());
  if(tag==="A"){const href=safeURL(n.getAttribute("href"));if(href){e.href=href;e.rel="noopener noreferrer";if(new URL(href).origin!==location.origin)e.target="_blank"}}
  if(tag==="IMG"){const src=safeURL(n.getAttribute("src"),true);if(!src)return doc.createTextNode(n.getAttribute("alt")||"");e.src=src;e.alt=n.getAttribute("alt")||"";e.loading="lazy";e.referrerPolicy="no-referrer"}
  if(tag==="INPUT"){if(n.getAttribute("type")!=="checkbox")return doc.createDocumentFragment();e.type="checkbox";e.checked=n.hasAttribute("checked");e.disabled=true;e.setAttribute("aria-label",e.checked?"Completed":"Not completed")}
  if(tag==="OL"){const start=Number(n.getAttribute("start"));if(Number.isInteger(start)&&start>0&&start<10000)e.start=start}
  for(const c of n.childNodes)e.append(clean(c,doc));
  return e;
 }
 window.renderRscMarkdown=(markdown,target)=>{
  const content=document.createElement("template");content.innerHTML=window.marked.parse(String(markdown||""),{gfm:true,breaks:false});
  const fragment=document.createDocumentFragment();for(const n of content.content.childNodes)fragment.append(clean(n,document));target.replaceChildren(fragment);
 };
})();
