/* AŞİL v23.8 — explicit voice turn state and duplicate guard. */
(function(root){
'use strict';
const SILENCE_MS=1600, DUPLICATE_MS=2000, ECHO_GUARD_MS=350;
const graph=Object.freeze({idle:['listening','sending','speaking'],listening:['finishing','sending','idle'],finishing:['sending','idle','listening'],sending:['speaking','idle'],speaking:['idle']});
const normalized=t=>String(t||'').normalize('NFKC').toLocaleLowerCase('tr-TR').trim().replace(/\s+/g,' ').replace(/[.!?]+$/,'');
function create({now=()=>Date.now(),onChange=()=>{}}={}){
 let phase='idle',generation=0,last=null;
 function move(next){if(next===phase)return true;if(!graph[phase]?.includes(next))return false;phase=next;onChange(phase);return true;}
 function reset(){generation++;phase='idle';onChange(phase);return generation;}
 function accept(text){const key=normalized(text),at=now();if(!key)return false;if(last&&last.key===key&&at-last.at>=0&&at-last.at<DUPLICATE_MS)return false;last={key,at};return true;}
 return Object.freeze({move,reset,accept,phase:()=>phase,generation:()=>generation,valid:g=>generation===g,canListen:()=>phase==='idle'||phase==='listening'});
}
Object.defineProperty(root,'ASILVoiceFlow',{value:Object.freeze({create,SILENCE_MS,DUPLICATE_MS,ECHO_GUARD_MS}),writable:false,configurable:false});
})(globalThis);
