// Fixed UTC day and epoch-minute buckets. Preserve v22 Redis keys and counters.
export const QUOTA_LIMITS=Object.freeze({dailyRequests:120,dailyUnits:120000,minuteRequests:10,minuteUnits:7200});
const L=QUOTA_LIMITS;
export const QUOTA_LUA=[
"local dc=tonumber(redis.call('GET',KEYS[1]) or '0')",
"local du=tonumber(redis.call('GET',KEYS[2]) or '0')",
"local mc=tonumber(redis.call('GET',KEYS[3]) or '0')",
"local mu=tonumber(redis.call('GET',KEYS[4]) or '0')",
"local u=tonumber(ARGV[1])",
"if dc>="+L.dailyRequests+" then return 2 end",
"if du+u>"+L.dailyUnits+" then return 3 end",
"if mc>="+L.minuteRequests+" then return 4 end",
"if mu+u>"+L.minuteUnits+" then return 5 end",
"redis.call('INCR',KEYS[1]);redis.call('EXPIRE',KEYS[1],172800)",
"redis.call('INCRBY',KEYS[2],u);redis.call('EXPIRE',KEYS[2],172800)",
"redis.call('INCR',KEYS[3]);redis.call('EXPIRE',KEYS[3],120)",
"redis.call('INCRBY',KEYS[4],u);redis.call('EXPIRE',KEYS[4],120)",
"return 1"].join('\n');
export function quotaKeys(now){const day=new Date(now).toISOString().slice(0,10),minute=Math.floor(now/60000);return ['asil:d:'+day+':c','asil:d:'+day+':u','asil:m:'+minute+':c','asil:m:'+minute+':u'];}
export const QUOTA_REASONS=Object.freeze({0:'unknown_local_limit',2:'daily_requests',3:'daily_estimated_units',4:'minute_requests',5:'minute_estimated_units'});
export function quotaReset(result,now){return result===2||result===3?(Math.floor(now/86400000)+1)*86400000:result===4||result===5?(Math.floor(now/60000)+1)*60000:undefined;}
