import {createHmac,timingSafeEqual} from 'node:crypto';
import {authorized,createChat} from './chat.mjs';
import {publicOrigin} from './origin.mjs';
export const chat=createChat({env:{...process.env,ASIL_PUBLIC_ORIGIN:publicOrigin()}});
const TTL=43200;
const sign=(expiry,password)=>createHmac('sha256',password).update('asil-session-v1:'+expiry).digest('hex');
export function validSession(cookie,password,now=Math.floor(Date.now()/1000)){
 if(!password||password.length<16)return false;
 const token=String(cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('asil_session='))?.slice(13)||'';
 const m=/^(\d{10})\.([a-f0-9]{64})$/.exec(token);
 if(!m||Number(m[1])<=now||Number(m[1])>now+TTL)return false;
 return timingSafeEqual(Buffer.from(m[2],'hex'),Buffer.from(sign(m[1],password),'hex'));
}
export function respond(res,status,body){res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');return res.status(status).json(body);}
export function auth(req,res){const password=process.env.ASIL_APP_PASSWORD; if(authorized(req.headers.authorization,password)){const expiry=Math.floor(Date.now()/1000)+TTL;res.setHeader('Set-Cookie','asil_session='+expiry+'.'+sign(expiry,password)+'; Path=/api/asil-chat; Max-Age='+TTL+'; HttpOnly; Secure; SameSite=Strict');return true;}if(validSession(req.headers.cookie,password))return true;console.warn('asil_auth_required');res.setHeader('WWW-Authenticate','Basic realm="EON Finance test", charset="UTF-8"');respond(res,401,{error:'unauthorized'});return false;}
