import {chat,auth,respond} from '../../lib/http.mjs';
import {redisConfig,redisCommand} from '../../lib/redis.mjs';
import {QUOTA_LIMITS} from '../../lib/quota-policy.mjs';
export default async function handler(req,res){
 if(!auth(req,res))return;
 if(req.method!=='GET')return respond(res,405,{error:'method'});
 const status={...chat.status(),connection:'upstash_rest',limits:QUOTA_LIMITS};
 if(req.query?.check==='1'){
  status.redis='unavailable';
  if(!redisConfig())status.redis_detail='configuration';
  else try{
   const result=await redisCommand(['EVAL','return 1',0]);
   if(result===1){status.redis='ready';status.redis_detail='eval_ok';}else status.redis_detail='unexpected_reply';
  }catch(e){status.redis_detail=['configuration','timeout','authentication_or_permission','rate_limit','unexpected_reply','connection_failed'].includes(e?.code)?e.code:'connection_failed';}
  console.log('asil_redis_rest_check',status.redis,status.redis_detail);
 }
 return respond(res,200,status);
}
