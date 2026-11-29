// One supported transport: Upstash HTTPS REST. Never log credentials or response bodies.
export function redisConfig(env=process.env){
 try{
  const url=new URL(env.UPSTASH_REDIS_REST_URL);
  const token=env.UPSTASH_REDIS_REST_TOKEN;
  if(url.protocol!=='https:'||!/^([a-z0-9-]+\.)+upstash\.io$/i.test(url.hostname)||url.port||url.username||url.password||url.search||url.hash||url.pathname!=='/'||typeof token!=='string'||!token.trim()||/[\s\x00-\x1f\x7f]/.test(token))return null;
  return {url:url.origin,token};
 }catch{return null;}
}
export async function redisCommand(args,{env=process.env,fetcher=fetch,timeoutMs=5000}={}){
 const cfg=redisConfig(env);
 if(!cfg)throw Object.assign(Error('redis_configuration'),{code:'configuration'});
 if(!Array.isArray(args)||!args.length)throw Object.assign(Error('redis_command'),{code:'command'});
 let response;
 try{response=await fetcher(cfg.url,{method:'POST',headers:{Authorization:'Bearer '+cfg.token,'Content-Type':'application/json'},body:JSON.stringify(args),redirect:'error',signal:AbortSignal.timeout(timeoutMs)});}
 catch(e){throw Object.assign(Error('redis_connection'),{code:e?.name==='TimeoutError'||e?.name==='AbortError'?'timeout':'connection_failed'});}
 if(!response.ok)throw Object.assign(Error('redis_http'),{code:[401,403].includes(response.status)?'authentication_or_permission':response.status===429?'rate_limit':'connection_failed'});
 let json;
 try{json=await response.json();}catch{throw Object.assign(Error('redis_response'),{code:'unexpected_reply'});}
 if(!json||typeof json!=='object'||json.error||!Object.hasOwn(json,'result'))throw Object.assign(Error('redis_response'),{code:'unexpected_reply'});
 return json.result;
}
