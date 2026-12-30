/* Raffle math and event-state helpers. No dependencies or network requests. */
(function(global){
"use strict";
const TAU=Math.PI*2,MAX_ENTRANTS=200,MAX_TICKETS=100000,MAX_PER=10000,MAX_PRIZES=200,MAX_HISTORY=500;
const normalizeAngle=a=>((a%TAU)+TAU)%TAU;
const text=(x,max)=>typeof x==="string"?x.trim().slice(0,max):"";
const key=name=>name.trim().normalize("NFKC").toLocaleLowerCase("en-US");
function initial(){return {version:1,event:"",entries:[],prizes:[],history:[],removeWinner:true,attachPrize:true}}
function count(entries){return entries.reduce((n,e)=>n+e.tickets,0)}
function validateEntries(entries){
 if(!Array.isArray(entries)||entries.length>MAX_ENTRANTS)throw Error("Maximum "+MAX_ENTRANTS+" distinct entrant names.");
 const seen=new Set();
 const cleaned=entries.map(e=>{const name=text(e?.name,100);if(!name||!Number.isSafeInteger(e?.tickets)||e.tickets<1||e.tickets>MAX_PER||seen.has(key(name)))throw Error("Invalid or duplicate entrant. Ticket counts must be whole numbers from 1 to "+MAX_PER.toLocaleString()+".");seen.add(key(name));return {name,tickets:e.tickets}});
 if(count(cleaned)>MAX_TICKETS)throw Error("Maximum "+MAX_TICKETS.toLocaleString()+" total tickets.");
 return cleaned;
}
function addEntries(entries,source){
 const map=new Map(validateEntries(entries).map(x=>[key(x.name),{...x}]));
 for(const raw of String(source).split(/\r?\n/)){
  const line=raw.trim();if(!line)continue;
  const parts=line.split("|");
  if(parts.length>2)throw Error("Use one entrant per line: Name or Name | 5.");
  const name=parts[0].trim(),qty=parts.length===2?Number(parts[1].trim()):1;
  if(!name||name.length>100||!Number.isSafeInteger(qty)||qty<1||qty>MAX_PER)throw Error("Invalid entry: "+line.slice(0,100)+". Use Name | 5 for multiple tickets.");
  const id=key(name),existing=map.get(id);if(existing)existing.tickets+=qty;else map.set(id,{name,tickets:qty});
 }
 return validateEntries([...map.values()]);
}
function addPrizes(prizes,source){
 const extra=String(source).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 if(extra.some(x=>x.length>180))throw Error("Prize names must be 180 characters or fewer.");
 if(prizes.length+extra.length>MAX_PRIZES)throw Error("Maximum "+MAX_PRIZES+" queued prizes.");
 return [...prizes,...extra];
}
function cleanState(v){
 if(!v||v.version!==1)throw Error("This is not a supported RSC raffle event file.");
 const entries=validateEntries(v.entries);
 if(!Array.isArray(v.prizes)||v.prizes.length>MAX_PRIZES||v.prizes.some(x=>typeof x!=="string"||!x.trim()||x.length>180))throw Error("Invalid prize queue.");
 if(!Array.isArray(v.history)||v.history.length>MAX_HISTORY)throw Error("Invalid draw history.");
 const history=v.history.map(x=>{
  if(!x||typeof x.winner!=="string"||!x.winner.trim()||x.winner.length>100||typeof x.prize!=="string"||x.prize.length>180||!Number.isSafeInteger(x.tickets)||x.tickets<1||x.tickets>MAX_PER||!Number.isSafeInteger(x.total)||x.total<x.tickets||x.total>MAX_TICKETS||!Number.isFinite(Date.parse(x.at)))throw Error("Invalid draw history.");
  return {winner:x.winner,prize:x.prize,tickets:x.tickets,total:x.total,at:new Date(x.at).toISOString()};
 });
 return {version:1,event:text(v.event,100),entries,prizes:v.prizes.map(x=>x.trim()),history,removeWinner:v.removeWinner!==false,attachPrize:v.attachPrize!==false};
}
function randomBelow(total,crypto=global.crypto){
 if(!Number.isSafeInteger(total)||total<1||total>MAX_TICKETS)throw Error("No valid tickets to draw.");
 if(!crypto||typeof crypto.getRandomValues!=="function")throw Error("Secure random selection is not available in this browser.");
 const range=0x100000000,limit=range-range%total,buffer=new Uint32Array(1);
 do{crypto.getRandomValues(buffer)}while(buffer[0]>=limit);
 return buffer[0]%total;
}
function segments(entries){
 const total=count(entries);let start=0;
 return entries.map((entry,index)=>{const end=index===entries.length-1?TAU:start+entry.tickets/total*TAU;const seg={...entry,index,start,end,center:(start+end)/2};start=end;return seg});
}
function choose(entries,randomTicket=randomBelow){
 const total=count(entries),ticket=randomTicket(total);if(!Number.isInteger(ticket)||ticket<0||ticket>=total)throw Error("Invalid random ticket.");
 let cursor=0;
 for(const segment of segments(entries)){cursor+=segment.tickets;if(ticket<cursor)return {segment,total,ticket,target:normalizeAngle(-segment.center)}}
 throw Error("No winner selected.");
}
function record(state,draw,now=new Date()){
 const selected=draw.segment,prize=state.attachPrize&&state.prizes.length?state.prizes[0]:"";
 if(state.history.length>=MAX_HISTORY)throw Error("Draw history is full. Export and start a new event.");
 const result={winner:selected.name,prize,tickets:selected.tickets,total:draw.total,at:now.toISOString()};
 return {result,state:{...state,entries:state.removeWinner?state.entries.filter(x=>key(x.name)!==key(selected.name)):state.entries.map(x=>({...x})),prizes:prize?state.prizes.slice(1):state.prizes.slice(),history:[...state.history,result]}};
}
global.RSCRaffleCore=Object.freeze({TAU,MAX_ENTRANTS,MAX_TICKETS,MAX_PER,MAX_PRIZES,MAX_HISTORY,initial,count,key,addEntries,validateEntries,addPrizes,cleanState,normalizeAngle,randomBelow,segments,choose,record});
})(typeof globalThis!=="undefined"?globalThis:window);
