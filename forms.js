"use strict";
(()=>{
const root=document.getElementById("community-content"),e=(tag,cl,text)=>{const x=document.createElement(tag);if(cl)x.className=cl;if(text!==undefined)x.textContent=text;return x};
let query=location.search;
if(!new URLSearchParams(query).has("form")){const stored=sessionStorage.getItem("rsc.form.return");if(stored&&/^\?form=/.test(stored)){query=stored}}

const slug=new URLSearchParams(query).get("form")||"";
function showError(message,login=false,allowJoin=false){root.replaceChildren(e("h1","","Application"),e("p","community-status",message));if(login){const b=e("button","button primary","Sign in with Discord");b.onclick=()=>{sessionStorage.setItem("rsc.form.return","?form="+encodeURIComponent(slug));RSCAuth.applicationSignin(allowJoin).catch(err=>showError(err.message,true,allowJoin))};root.append(b)}const a=e("a","button secondary","Customer website");a.href="/";root.append(a)}
async function load(){
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)){showError("Open a valid application link.");return}
 let form,protectedCall=false;
 try{form=await RSCAuth.applicationApi("get_form",{slug},false)}
 catch(err){if(err.status!==401){showError(err.message);return}try{form=await RSCAuth.applicationApi("get_form",{slug},true);protectedCall=true}catch(auth){showError(auth.message+(err.joinRequired?" This application requires joining RSC Discord.":""),true,err.joinRequired);return}}
 history.replaceState(null,"","/forms/?form="+encodeURIComponent(slug));sessionStorage.removeItem("rsc.form.return");
 document.title="RSC | "+form.title;root.replaceChildren();const intro=e("section","intro"),div=e("div");div.append(e("p","eyebrow","APPLICATION"),e("h1","",form.title),e("p","",form.description));intro.append(div);root.append(intro);
 if(form.membership_required&&(!form.membership?.joined||form.membership.pending)){RSCAuth.applicationJoinGate(root,{kind:"custom",slug,membership:form.membership});return}
 const f=e("form","community-card community-form"),name=e("input");name.required=true;name.maxLength=120;const nameLabel=e("label","","Character name");nameLabel.append(name);if(form.decision_notifications)f.append(e("p","community-note","Application decisions will be sent to your signed-in Discord account when possible."));f.append(nameLabel);
 const controls={};
 for(const q of form.fields){
  const label=e(q.type==="multiple"?"fieldset":"label","",q.type==="multiple"?undefined:q.label+(q.required?" *":""));
  if(q.type==="multiple"){label.append(e("legend","",q.label+(q.required?" *":"")));const checks=[];for(const option of q.options){const item=e("label"),box=e("input");box.type="checkbox";item.append(box,document.createTextNode(option));label.append(item);checks.push([box,option])}controls[q.id]=()=>checks.filter(([box])=>box.checked).map(([,option])=>option)}
  else {const field=e(q.type==="textarea"?"textarea":["select","yesno"].includes(q.type)?"select":"input");if(q.type==="number"){field.type="number";field.step="any";}if(q.type==="text")field.maxLength=500;if(q.type==="textarea")field.maxLength=4000;
   if(["select","yesno"].includes(q.type)){field.append(new Option("Choose an answer",""));for(const option of q.type==="yesno"?["Yes","No"]:q.options)field.append(new Option(option,option))}
   field.required=q.required;label.append(field);controls[q.id]=()=>field.value
  }f.append(label)
 }
 const trap=e("input","trap");trap.tabIndex=-1;trap.setAttribute("aria-hidden","true");const submit=e("button","button primary","Submit application"),status=e("p","community-status");status.setAttribute("role","status");submit.type="submit";trap.autocomplete="off";f.append(trap,e("p","hint","Submissions are visible to authorized reviewers. Do not include passwords or unnecessary real-life personal information."),submit,status);root.append(f);
 f.onsubmit=async ev=>{ev.preventDefault();submit.disabled=true;status.textContent="Submitting…";try{const result=await RSCAuth.applicationApi("submit_form",{slug,revision:form.revision,payload:{name:name.value,answers:Object.fromEntries(Object.entries(controls).map(([id,get])=>[id,get()]))},website:trap.value},protectedCall);f.reset();status.textContent="Successfully submitted. Reference: "+result.id+(result.receipt?" · Keep this private tracking code: "+result.receipt:"");if(result.receipt){status.style.overflowWrap="anywhere";const copy=e("button","button secondary","Copy tracking code");copy.type="button";copy.onclick=()=>navigator.clipboard.writeText(result.receipt).catch(()=>{});const track=e("a","button secondary","Track submission");track.href="/account/";status.append(copy,track)}}catch(err){status.textContent=err.message;submit.disabled=false}}
}load();
})();
