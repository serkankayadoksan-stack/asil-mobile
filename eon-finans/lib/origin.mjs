// The production origin is explicitly configured. Preview uses only Vercel's own deployment hostname.
export function publicOrigin(env=process.env){
 if(env.VERCEL_ENV==='preview'){
  const h=env.VERCEL_URL;
  return typeof h==='string'&&/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.vercel\.app$/i.test(h)?'https://'+h:'';
 }
 return typeof env.ASIL_PUBLIC_ORIGIN==='string'?env.ASIL_PUBLIC_ORIGIN:'';
}
