// Browser-safe values only; never place a service-role key or webhook here.
window.RSC_SUPABASE=Object.freeze({
  url:"https://hwyhiooyhsamzibbyega.supabase.co",
  publishableKey:"sb_publishable_kHPE5oo2v0NLNXZtpbdC-A_a0nd8V9s"
});
// Shared browser session storage for employee and management pages.
// "Remember me" opts into browser-persistent storage; default is tab-scoped.
window.RSCStorage=(()=>{
 const preference="rsc.remember.v1",provider="rsc.discord.provider";
 function remember(){try{return localStorage.getItem(preference)==="yes"}catch{return false}}
 function storage(){return remember()?localStorage:sessionStorage}
 function remove(key){try{sessionStorage.removeItem(key)}catch{}try{localStorage.removeItem(key)}catch{}}
 return {
  remember,setRemember(value){try{if(value)localStorage.setItem(preference,"yes");else localStorage.removeItem(preference)}catch{}},
  adapter:{getItem:k=>storage().getItem(k),setItem:(k,v)=>storage().setItem(k,v),removeItem:remove},
  saveProvider(session){if(session?.provider_token&&session?.user?.id)storage().setItem(provider,JSON.stringify({uid:session.user.id,token:session.provider_token}))},
  getProvider(session){if(session?.provider_token)return session.provider_token;try{const p=JSON.parse(storage().getItem(provider)||"null");return p?.uid===session?.user?.id?p.token:null}catch{return null}},
  clearProvider(){remove(provider)}
 };
})();
window.rscSessionRequest=async function(sb,action,data={},protectedCall=true){
 const cfg=window.RSC_SUPABASE,headers={"Content-Type":"application/json",apikey:cfg.publishableKey};
 let session=null;
 if(protectedCall){
  const {data:{session:s},error}=await sb.auth.getSession();
  if(error||!s){const e=Error("Sign in with Discord.");e.status=401;throw e}
  session=s;window.RSCStorage.saveProvider(s);
  headers.Authorization="Bearer "+s.access_token;
 }
 const request=async extra=>{
  const response=await fetch(cfg.url+"/functions/v1/rsc-admin",{method:"POST",cache:"no-store",headers:{...headers,...extra},body:JSON.stringify({...data,action})});
  let value;try{value=await response.json()}catch{throw Error("Supabase returned an invalid response. Check that rsc-admin is deployed.")}
  return {response,value};
 };
 let result=await request({});
 // A 428 is emitted BEFORE the original protected action executes, so retrying is safe.
 // The Discord token is sent only when the server needs a fresh verification.
 if(protectedCall&&result.response.status===428){
  const token=window.RSCStorage.getProvider(session);
  if(!token){const e=Error("Discord permission verification has expired. Sign in again.");e.status=401;throw e}
  result=await request({"x-discord-token":token});
 }
 if(!result.response.ok){const e=Error(result.value.error||"Request failed (HTTP "+result.response.status+").");e.status=result.response.status;e.joinRequired=result.value.join_required===true;throw e}
 return result.value;
};
