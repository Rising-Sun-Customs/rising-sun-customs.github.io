// Browser-safe values only; never place a service-role key or webhook here.
window.RSC_SUPABASE=Object.freeze({
  url:"https://hwyhiooyhsamzibbyega.supabase.co",
  publishableKey:"sb_publishable_kHPE5oo2v0NLNXZtpbdC-A_a0nd8V9s"
});
window.rscPublic=async function(table,query){
  const cfg=window.RSC_SUPABASE;
  const r=await fetch(cfg.url+"/rest/v1/"+table+"?"+query,{headers:{apikey:cfg.publishableKey},cache:"no-store"});
  if(!r.ok)throw Error("Shared data unavailable (HTTP "+r.status+"). Check Supabase setup.");
  return r.json();
};
window.rscDocument=async function(key){
  const rows=await window.rscPublic("rsc_documents","select=data&key=eq."+encodeURIComponent(key));
  if(!rows.length)throw Error("Shared settings not initialized. Run the Supabase SQL setup.");
  return rows[0].data;
};
