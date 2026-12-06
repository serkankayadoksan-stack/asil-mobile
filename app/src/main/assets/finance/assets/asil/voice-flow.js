/* AŞİL v23.10 — explicit voice turn state and duplicate guard. */
(function(root){
'use strict';
const SILENCE_MS=1600, DUPLICATE_MS=2000, ECHO_GUARD_MS=350;
const graph=Object.freeze({idle:['listening','sending','speaking'],listening:['finishing','sending','idle'],finishing:['sending','idle','listening'],sending:['speaking','idle'],speaking:['idle']});
const normalized=t=>String(t||'').normalize('NFKC').toLocaleLowerCase('tr-TR').trim().replace(/\s+/g,' ').replace(/[.!?]+$/,'');
/* v23.10: Uyarlanabilir cümle sonu. İki ekran (Eon Finans Aşil Talk ve Aşil sohbet) aynı kuralı kullanır.
   Bağlaç / sayı ile biten cümlede daha uzun beklenir (devamı gelir), soru ve bitmiş komutta daha kısa. */
const SILENCE_MIN=1000, SILENCE_MAX=2600;
const LONG_TAIL=/^(ve|veya|yahut|ile|için|ama|fakat|ancak|çünkü|ki|diye|gibi|kadar|sonra|önce|yani|hem|ya|şey|eee+|ıı+|hmm+)$/;
const NUMBER_WORD=/^(\d+([.,]\d+)?|bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz|on|yirmi|otuz|kırk|elli|altmış|yetmiş|seksen|doksan|yüz|bin|milyon|milyar|buçuk)$/;
const QUESTION_TAIL=/^(mi|mı|mu|mü|misin|mısın|musun|müsün|miyim|mıyım|muyum|müyüm|miyiz|mıyız|nedir|ne|nasıl|nerede|nereye|kaç|kim|hangi|neden|niye|niçin)$|(mısın|misin|musun|müsün|mıyım|miyim)$/;
const DONE_TAIL=/^(ara|aç|kapat|çal|durdur|yaz|gönder|göster|söyle|anlat|oku|bul|ayarla|hatırlat|kaydet|ekle|sil|iptal|sonlandır|bitir|tamam|evet|hayır|olur|teşekkürler|sağol|eyvallah)$/;
const VERB_TAIL=/(dım|dim|dum|düm|tım|tim|tum|tüm|dık|dik|duk|dük|tık|tik|tuk|tük|yorum|yoruz|yor|acağım|eceğim|acağız|eceğiz|malıyım|meliyim|ıyım|iyim|sın|sin|sun|sün|lım|lim|alım|elim|dı|di|du|dü|tı|ti|tu|tü)$/;
function silenceFor(text){
 const t=normalized(text);if(!t)return SILENCE_MS;
 const words=t.split(' '),last=words[words.length-1].replace(/['’].*$/,'');
 const prev=words.length>1?words[words.length-2]:'';
 if(last==='kadar'&&/^(ne|bu|şu|o)$/.test(prev))return SILENCE_MIN; // "ne kadar" sorusu
 if(LONG_TAIL.test(last))return SILENCE_MAX;
 if(NUMBER_WORD.test(last))return SILENCE_MAX-400;
 if(DONE_TAIL.test(last)||QUESTION_TAIL.test(last))return SILENCE_MIN;
 if(words.length>=2&&VERB_TAIL.test(last))return 1200;
 if(words.length===1)return SILENCE_MS+300;
 return SILENCE_MS;
}
function create({now=()=>Date.now(),onChange=()=>{}}={}){
 let phase='idle',generation=0,last=null;
 function move(next){if(next===phase)return true;if(!graph[phase]?.includes(next))return false;phase=next;onChange(phase);return true;}
 function reset(){generation++;phase='idle';onChange(phase);return generation;}
 function accept(text){const key=normalized(text),at=now();if(!key)return false;if(last&&last.key===key&&at-last.at>=0&&at-last.at<DUPLICATE_MS)return false;last={key,at};return true;}
 return Object.freeze({move,reset,accept,phase:()=>phase,generation:()=>generation,valid:g=>generation===g,canListen:()=>phase==='idle'||phase==='listening'});
}
Object.defineProperty(root,'ASILVoiceFlow',{value:Object.freeze({create,silenceFor,SILENCE_MS,SILENCE_MIN,SILENCE_MAX,DUPLICATE_MS,ECHO_GUARD_MS}),writable:false,configurable:false});
})(globalThis);
