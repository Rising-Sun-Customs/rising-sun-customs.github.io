// @ts-nocheck
// Supabase Edge Function: validate the user's Supabase JWT AND their current Discord roles
// on EVERY operation. Only this server uses the service role key.
const SUPABASE_URL=Deno.env.get("SUPABASE_URL")!;
const ANON=Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ORIGIN=Deno.env.get("RSC_ALLOWED_ORIGIN")||"https://rising-sun-customs.github.io";
const GUILD=Deno.env.get("DISCORD_GUILD_ID")||"1577968598880620684";
const ROLES=(Deno.env.get("DISCORD_ADMIN_ROLE_IDS")||"1578547692886298737,1578547685957439531").split(",").map(x=>x.trim()).filter(Boolean);
const headers={"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-discord-token","Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin","Cache-Control":"no-store","Content-Type":"application/json"};
const json=(data:any,status=200)=>new Response(JSON.stringify(data),{status,headers});
class HttpError extends Error{constructor(public status:number,message:string){super(message)}}
async function discord(path:string,token:string){const r=await fetch("https://discord.com/api/v10"+path,{headers:{Authorization:"Bearer "+token},signal:AbortSignal.timeout(8000)});if(r.status===401)throw new HttpError(401,"Discord session expired. Sign in again.");if(r.status===403||r.status===404)throw new HttpError(403,"Discord membership or required role not available.");if(!r.ok)throw new HttpError(503,"Discord role verification unavailable. Try again.");return r.json()}
async function authorize(req:Request){
 const bearer=req.headers.get("Authorization")||"";
 const token=req.headers.get("x-discord-token")||"";
 if(!/^Bearer [-\w.]+$/.test(bearer)||!token||token.length>4096)throw new HttpError(401,"Sign in with Discord first.");
 const r=await fetch(SUPABASE_URL+"/auth/v1/user",{headers:{apikey:ANON,Authorization:bearer},signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw new HttpError(401,"Supabase session expired. Sign in again.");
 const u=await r.json();
 const [profile,member]=await Promise.all([discord("/users/@me",token),discord("/users/@me/guilds/"+GUILD+"/member",token)]);
 const matching=(u.identities||[]).some((i:any)=>i.provider==="discord"&&[i.identity_data?.sub,i.identity_data?.provider_id,i.id].some(v=>String(v)===String(profile.id)));
 if(!matching||!/^\d{17,20}$/.test(String(profile.id)))throw new HttpError(403,"Discord identity does not match the signed-in account.");
 if(!Array.isArray(member.roles)||!member.roles.some((r:string)=>ROLES.includes(r)))throw new HttpError(403,"Access denied: an authorized RSC management role is required.");
 return {id:u.id,discordId:String(profile.id),name:profile.global_name||profile.username||"Discord administrator"};
}
async function db(path:string,method="GET",body?:any){
 const r=await fetch(SUPABASE_URL+"/rest/v1/"+path,{method,headers:{apikey:SERVICE,Authorization:"Bearer "+SERVICE,"Content-Type":"application/json",Prefer:"return=representation"},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
 if(!r.ok){if(r.status===409)throw new HttpError(409,"Settings changed; reload and try again.");throw new HttpError(502,"Database operation failed. Check SQL setup and function logs.")}
 const t=await r.text();return t?JSON.parse(t):null;
}
const isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const str=x=>typeof x==='string'&&x.trim().length>0;
const pct=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=100;
const price=x=>x===null||(typeof x==='number'&&Number.isFinite(x)&&x>=0);
const ids=a=>new Set(a.map(x=>x.id)).size===a.length;
const blocks=x=>x===undefined||(Array.isArray(x)&&x.every(str));
const assert=(b,msg)=>{if(!b)throw Error(msg)};
function safeTree(x){if(Array.isArray(x)){x.forEach(safeTree);return}if(isObj(x))for(const [k,v] of Object.entries(x)){assert(!['__proto__','constructor','prototype'].includes(k),'Reserved field name');safeTree(v)}}
function validateCatalog(d){assert(isObj(d)&&Array.isArray(d.categories)&&d.categories.length&&Array.isArray(d.discounts)&&d.discounts.length,'Invalid catalog');assert(ids(d.categories)&&ids(d.discounts),'Duplicate category or discount ID');const seen=new Set();for(const c of d.categories){assert(str(c.id)&&str(c.name)&&Array.isArray(c.items)&&blocks(c.blockedDiscounts),'Invalid category');for(const i of c.items){assert(str(i.id)&&!seen.has(i.id)&&str(i.name)&&str(i.type)&&price(i.price)&&blocks(i.blockedDiscounts),'Invalid or duplicate service');seen.add(i.id);if(i.price!==null)i.price=Math.round(i.price);if(i.discountPrices!==undefined){assert(isObj(i.discountPrices)&&Object.values(i.discountPrices).every(price),'Invalid discount price');for(const k in i.discountPrices)if(i.discountPrices[k]!==null)i.discountPrices[k]=Math.round(i.discountPrices[k]);}}}for(const x of d.discounts){assert(str(x.id)&&x.id!=='*'&&str(x.name)&&(x.listed||x.rates||x.percent===null||pct(x.percent))&&(!x.rates||isObj(x.rates)&&Object.values(x.rates).every(pct)),'Invalid discount')}assert(d.discounts.some(x=>x.id==='none'&&x.percent===0),'No-discount option is required');return d}
const urlOK=v=>{try{return ['https:','http:'].includes(new URL(v).protocol)}catch{return false}};
function validatePortal(d){assert(isObj(d)&&['handbook','partners','tiers','materials','flyers'].every(k=>Array.isArray(d[k]))&&isObj(d.shop)&&isObj(d.sheets),'Invalid portal data');assert(d.handbook.every(x=>str(x.title)&&Array.isArray(x.rules)&&x.rules.every(v=>typeof v==='string')),'Invalid handbook section');assert(ids(d.tiers)&&d.tiers.every(x=>str(x.id)&&str(x.name)&&pct(x.discount)),'Invalid or duplicate tier');assert(d.partners.every(x=>str(x.name)&&(!x.tier||d.tiers.some(t=>t.id===x.tier))&&(!x.roster||urlOK(x.roster))),'Invalid partner');assert(d.materials.every(x=>str(x.name)&&x.rate!==null&&price(x.rate))&&new Set(d.materials.map(x=>x.name.toLowerCase())).size===d.materials.length,'Invalid or duplicate material');d.materials.forEach(x=>x.rate=Math.round(x.rate));assert(['uniforms','pockets','locations'].every(k=>Array.isArray(d.shop[k]))&&price(d.shop.laborMin)&&price(d.shop.laborMax)&&(d.shop.laborMin===null||d.shop.laborMax===null||d.shop.laborMin<=d.shop.laborMax),'Invalid shop settings');assert(ids(d.flyers)&&d.flyers.every(x=>str(x.id)&&str(x.name)&&str(x.category)&&str(x.use)&&urlOK(x.image)&&typeof x.archived==='boolean'),'Invalid flyer');for(const k of ['memberships','work-logs','roster']){const cfg=d.sheets[k];assert(isObj(cfg)&&/^\d+$/.test(cfg.gid)&&/^[A-Z]+\d*:[A-Z]+\d*$/.test(cfg.range)&&Array.isArray(cfg.headers)&&cfg.headers.length&&cfg.headers.every(str)&&/^[\w-]{20,}$/.test(cfg.id||d.sheets.id),'Invalid Google Sheet settings: '+k)}return d}
function webhook(){try{const u=new URL(Deno.env.get("DISCORD_WEBHOOK_URL")||"");if(u.protocol==="https:"&&u.hostname==="discord.com"&&/^\/api\/(?:v\d+\/)?webhooks\/\d+\/[\w.-]+$/.test(u.pathname)&&!u.username&&!u.password&&!u.port){u.search="?wait=true";u.hash="";return u.href}}catch{}return null}
async function audit(actor:any,action:string,target:string){await db("rsc_audit","POST",{actor_id:actor.discordId,actor_name:actor.name,action,target})}
async function handle(req:Request){
 if(req.headers.get("Origin")&&req.headers.get("Origin")!==ORIGIN)return json({error:"Origin not allowed."},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return json({error:"Method not allowed."},405);
 try{
 const actor=await authorize(req);
 const raw=await req.text();if(raw.length>500000)throw new HttpError(413,"Request too large.");
 const v=JSON.parse(raw);safeTree(v);
 if(v.action==="settings"){const rows=await db("rsc_documents?select=key,data,revision");const catalog=rows.find(x=>x.key==="catalog"),portal=rows.find(x=>x.key==="portal");if(!catalog||!portal)throw new HttpError(503,"Run the Supabase SQL setup first.");return json({catalog,portal,name:actor.name,webhookConfigured:!!webhook()})}
 if(v.action==="save"){
  if(!["catalog","portal"].includes(v.key)||!Number.isSafeInteger(v.revision)||v.revision<1)throw new HttpError(400,"Invalid document or revision.");
  const data=v.key==="catalog"?validateCatalog(v.data):validatePortal(v.data);
  const rows=await db("rpc/rsc_save_document","POST",{p_key:v.key,p_data:data,p_revision:v.revision,p_actor_id:actor.discordId,p_actor_name:actor.name});
  if(!rows||!rows.length)throw new HttpError(409,"Settings changed in another session. Reload before saving.");
  return json(rows[0])
 }
 if(v.action==="guides"){return json({guides:await db("rsc_guides?select=*&order=category.asc,title.asc&limit=1000")})}
 if(v.action==="save_guide"){
  const g=v.guide;
  if(!g||typeof g.slug!=="string"||g.slug.length>100||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(g.slug)||!Number.isSafeInteger(g.revision)||g.revision<0||
  typeof g.published!=="boolean"||!str(g.title)||g.title.trim().length>160||!str(g.summary)||g.summary.trim().length>400||!str(g.category)||g.category.trim().length>80||!str(g.body)||g.body.length>100000)throw new HttpError(400,"Invalid guide. Check the slug, title, summary, category and Markdown.");
  const rows=await db("rpc/rsc_save_guide","POST",{p_slug:g.slug,p_title:g.title.trim(),p_summary:g.summary.trim(),p_category:g.category.trim(),p_body:g.body,p_published:g.published,p_revision:g.revision,p_actor_id:actor.discordId,p_actor_name:actor.name});
  if(!rows?.length)throw new HttpError(409,"This slug is already in use or the guide has changed. Reload before saving.");
  return json(rows[0]);
 }
 if(v.action==="announcements"){const rows=await db("rsc_announcements?select=document,delivery&order=created_at.desc&limit=100");return json({announcements:rows.map(x=>({...x.document,delivery:x.delivery}))})}
 if(v.action==="audit"){return json({entries:await db("rsc_audit?select=actor_name,action,target,created_at&order=created_at.desc&limit=100")})}
 if(v.action==="publish"){
  if(!str(v.title)||v.title.trim().length>256||!str(v.body)||v.body.trim().length>4000)throw new HttpError(400,"Enter a title (1–256 chars) and message (1–4,000 chars).");
  const a={id:crypto.randomUUID(),title:v.title.trim(),body:v.body.trim(),author:actor.name,createdAt:new Date().toISOString()};
  const url=webhook();if(!url)throw new HttpError(503,"Discord webhook not configured. Set DISCORD_WEBHOOK_URL in Edge Function secrets.");
  await db("rpc/rsc_create_announcement","POST",{p_document:a,p_actor_id:actor.discordId,p_actor_name:actor.name});
  let delivery="unknown",messageId=null;
  try{const r=await fetch(url,{method:"POST",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify({embeds:[{title:a.title,description:a.body,color:0xf30100,footer:{text:"Rising Sun Customs"},timestamp:a.createdAt}],allowed_mentions:{parse:[]}}),signal:AbortSignal.timeout(10000)});if(r.ok){delivery="sent";messageId=(await r.json()).id||null}else delivery="failed"}catch{}
  try{await db("rsc_announcements?id=eq."+a.id,"PATCH",{delivery,discord_message_id:messageId})}catch{return json({...a,delivery:"unknown"},201)}
  return json({...a,delivery},201)
 }
 return json({error:"Unknown operation."},400);
 }catch(e){if(e instanceof HttpError)return json({error:e.message},e.status);if(e instanceof SyntaxError)return json({error:"Invalid JSON."},400);return json({error:e instanceof Error?e.message:"Request failed."},400)}
}
Deno.serve(handle);
