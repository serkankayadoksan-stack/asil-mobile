(()=>{
'use strict';
const el=document.getElementById('eon-asil'),img=el?.querySelector('img');
if(!el||!img)return;
const folder=new URL('.',document.currentScript.src),src=n=>new URL((n==='speakClosed'?'speakClosed-v16':n)+'.webp',folder).href;
const assets=['idle','stand','turn','walk','walkMotion','greetMotion','speak','speakClosed','think','sleep','approveMotion','directMotion','writeMotion','present','byeMotion'];
assets.forEach(n=>{const i=new Image();i.src=src(n)});
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let active=false,serious=false,working=false,approval=false,taskHold=false,shown=true,phase='idle',pose='idle',corner=2,token=0,roamTimer=null,holdTimer=null,mouthTimer=null,gestureTimer=null,moving=false,dockStage=null,priorTabIndex=null,mood='normal',gesture=null;
const wait=ms=>new Promise(r=>setTimeout(r,reduced.matches?0:ms));
function setPose(p){if(!assets.includes(p))p='stand';if(pose===p&&img.src===src(p))return;pose=p;el.dataset.pose=p;img.src=src(p);}
function bounds(){
 const vv=window.visualViewport,ox=vv?.offsetLeft||0,oy=vv?.offsetTop||0,w=vv?.width||innerWidth,h=vv?.height||innerHeight,r=el.getBoundingClientRect();
 const top=Math.max(oy+8,Math.min(oy+h-r.height-8,document.querySelector('.top')?.getBoundingClientRect().bottom||oy+8));
 const bar=document.querySelector('.bar')?.getBoundingClientRect(),bottom=bar&&bar.top>top&&bar.top<oy+h?bar.top:oy+h-8;
 const left=ox+10,right=Math.max(left,ox+w-r.width-10),low=Math.max(top,bottom-r.height-8);
 return [[left,top],[right,top],[right,low],[left,low]];
}
function place(i,ms=0){if(dockStage)return;corner=i;const [x,y]=bounds()[i];el.style.setProperty('--ad',(reduced.matches?0:ms)+'ms');el.style.setProperty('--ax',x+'px');el.style.setProperty('--ay',y+'px');}
function clearMouth(){if(mouthTimer!==null)clearInterval(mouthTimer);mouthTimer=null;}
function clearHold(){if(holdTimer!==null)clearTimeout(holdTimer);holdTimer=null;if(gestureTimer!==null)clearTimeout(gestureTimer);gestureTimer=null;gesture=null;}
function clearRoam(){if(roamTimer!==null)clearTimeout(roamTimer);roamTimer=null;}
function cancelMove(){token++;clearRoam();clearHold();moving=false;approval=false;if(!dockStage){const r=el.getBoundingClientRect();el.style.setProperty('--ad','0ms');el.style.setProperty('--ax',r.left+'px');el.style.setProperty('--ay',r.top+'px');}}
function base(){
 if(working||approval||moving||!shown||document.hidden)return;
 clearMouth();
 if(taskHold){setPose('writeMotion');return;}
 if(phase==='speaking'){setPose('speakClosed');if(!reduced.matches)mouthTimer=setInterval(()=>setPose(pose==='speak'?'speakClosed':'speak'),210);return;}
 if(gesture){setPose(gesture);return;}
 if(phase==='thinking'){setPose('think');return;}
 if(phase==='listening'||phase==='reconnecting'){setPose('stand');return;}
 if(phase==='writing'){setPose('writeMotion');return;}
 if(phase==='paused'){setPose('idle');return;}
 setPose(active||serious?'stand':'idle');
}
function canRoam(){return !dockStage&&!active&&!working&&!approval&&!taskHold&&!moving&&shown&&!document.hidden&&!reduced.matches;}
async function travel(i,v){
 if(dockStage)return v===token;
 const r=el.getBoundingClientRect(),target=bounds()[i],dx=target[0]-r.left,dy=target[1]-r.top,dist=Math.hypot(dx,dy);
 if(dist<12){place(i);return v===token;}
 moving=true;el.style.setProperty('--af',dx<0?-1:dx>0?1:(corner===0||corner===3?1:-1));setPose('turn');await wait(240);
 if(v!==token)return false;
 setPose('walkMotion');const ms=Math.max(1000,Math.min(4200,dist*5));place(i,ms);await wait(ms);
 if(v!==token)return false;
 moving=false;setPose('stand');return true;
}
function schedule(delay=6500){
 if(!canRoam()||roamTimer!==null)return;
 roamTimer=setTimeout(async()=>{roamTimer=null;if(!canRoam())return;const v=++token;const next=(corner+1)%4;
 if(await travel(next,v)&&v===token){base();schedule(6500);}
 },delay);
}
function flash(p,ms=850){
 if(!shown||document.hidden||working||approval||taskHold||moving||phase==='speaking'||phase==='listening')return;
 if(gestureTimer!==null)clearTimeout(gestureTimer);gesture=p;setPose(p);
 gestureTimer=setTimeout(()=>{gestureTimer=null;gesture=null;base();},reduced.matches?0:ms);
}
function session(value){
 active=!!value;el.setAttribute('aria-pressed',String(active));el.setAttribute('aria-label',active?'Aşil Talk — sohbeti kapat':'Aşil Talk — sohbeti aç');
 clearMouth();cancelMove();working=false;taskHold=false;phase='idle';mood='normal';el.dataset.mood='normal';
 if(active){flash('greetMotion',900);}
 else{serious=false;el.dataset.serious='false';base();schedule(1500);}
}
function setPhase(p){
 if(phase===p&&(gesture||p==='speaking'&&mouthTimer!==null))return;
 if(gestureTimer!==null){clearTimeout(gestureTimer);gestureTimer=null;gesture=null;}
 phase=p;el.dataset.phase=p;
 if(!working&&!approval){base();if(!active)schedule();}
}
function talk(on){if(on){setPhase('speaking');}else if(phase==='speaking'){setPhase(active?'reconnecting':'idle');}}
function boundary(){if(!working&&!approval&&!taskHold&&phase==='speaking'&&!reduced.matches)setPose('speak');}
function reaction(kind){
 mood=['warm','calm','question','serious','normal'].includes(kind)?kind:'normal';el.dataset.mood=mood;
 if(!shown||document.hidden||moving||working||approval||reduced.matches)return;
 if(mood!=='normal'&&img.animate){const sign=Number(getComputedStyle(el).getPropertyValue('--af'))||1;const angle=mood==='warm'?3:mood==='question'?2:mood==='calm'?-2:1;
 img.animate([{transform:'scaleX('+sign+') rotate(0deg)'},{transform:'scaleX('+sign+') rotate('+angle+'deg) translateY(-2px)'},{transform:'scaleX('+sign+') rotate(0deg)'}],{duration:650,easing:'ease-in-out'});}
}
function readIntent(text){const t=String(text||'').toLocaleLowerCase('tr');return /üzgün|üzüldüm|kötü|endişe|yorgun|zor oldu|moral/.test(t)?'calm':/teşekkür|harika|bravo|tebrik|sevindim|süper|espri|komik|güzel/.test(t)?'warm':/hata|iptal|sil|onay|tutar|kayıt|fatura|ödeme|tahsilat|gider|gelir/.test(t)?'serious':/\?|nasıl|neden|ne kadar|nedir|hangisi|ne durumda/.test(t)?'question':'normal';}
function respond(text){reaction(readIntent(text));}
function holdTask(value){taskHold=!!value;if(taskHold){clearRoam();if(!approval)clearHold();clearMouth();if(!working&&!approval&&!moving&&shown&&!document.hidden)setPose('writeMotion');}else{base();schedule();}}
function note(){if(!working&&!approval&&!taskHold){clearMouth();if(!reduced.matches)flash('writeMotion',1150);}}
async function work(){cancelMove();clearMouth();working=true;const v=token;if(!dockStage){await travel(3,v);if(v!==token||!working)return false;}setPose('writeMotion');await wait(800);return v===token&&working&&!document.hidden&&shown;}
function result(ok){if(!working)return;working=false;clearMouth();if(!ok){base();schedule();return;}approval=true;setPose('approveMotion');const v=token;holdTimer=setTimeout(()=>{holdTimer=null;if(v!==token)return;approval=false;base();schedule();},reduced.matches?0:950);}
function dock(root){
 if(dockStage||!root?.isConnected)return false;
 const log=root.querySelector('.voice-conversation');
 if(!log)return false;
 cancelMove();clearMouth();dockStage=document.createElement('div');dockStage.className='asil-talk-stage';dockStage.setAttribute('aria-hidden','true');
 log.before(dockStage);priorTabIndex=el.getAttribute('tabindex');el.tabIndex=-1;dockStage.append(el);el.style.setProperty('--af','1');el.hidden=false;shown=true;base();return true;
}
function undock(){
 if(!dockStage)return;
 cancelMove();clearMouth();const stage=dockStage;dockStage=null;document.body.prepend(el);stage.remove();
 if(priorTabIndex===null)el.removeAttribute('tabindex');else el.setAttribute('tabindex',priorTabIndex);
 priorTabIndex=null;place(corner);fit();base();
}
function fit(){
 const modal=document.querySelector('#sheetWrap'),visible=!modal||modal.hidden;
 if(!visible){if(shown){shown=false;el.hidden=true;cancelMove();clearMouth();working=false;approval=false;}return;}
 const changed=!shown;shown=true;el.hidden=false;
 if(!dockStage&&!moving&&!working&&!approval)place(corner);
 if(changed||!moving&&!working&&!approval&&!gesture&&phase!=='speaking')base();
 schedule(changed?1500:6500);
}
window.addEventListener('resize',fit);window.visualViewport?.addEventListener('resize',fit);window.visualViewport?.addEventListener('scroll',fit);
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelMove();clearMouth();working=false;approval=false;}else{fit();base();schedule(1500);}});
const modal=document.getElementById('sheetWrap');if(modal)new MutationObserver(fit).observe(modal,{attributes:true,attributeFilter:['hidden']});
window.EonAsil={dock,undock,session,phase:setPhase,talk,boundary,work,result,holdTask,note,respond,reactToUser:respond,reaction,serious(v){serious=!!v;el.dataset.serious=String(serious);base();},getState:()=>({active,working,approval,taskHold,phase,pose,corner,moving,docked:!!dockStage,mood})};
place(corner);base();schedule(1800);
})();