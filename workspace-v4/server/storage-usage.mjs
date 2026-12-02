// Read only: exact organization prefix, bounded scan, unknown if incomplete. No account-wide billing inference.
export function databaseSize(meta){const n=meta?.size_after;return Number.isSafeInteger(n)&&n>=0?n:null;}
export async function scopedR2Usage(bucket,prefix,maxPages=4){
 if(typeof bucket?.list!=="function"||typeof prefix!=="string"||!/^sa-v3-(prod|test)\/[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\/$/i.test(prefix))return null;
 let cursor,bytes=0,objects=0;const seen=new Set();
 try{for(let n=0;n<maxPages;n++){
  const r=await bucket.list({prefix,limit:1000,...(cursor?{cursor}:{})});
  if(!Array.isArray(r?.objects)||typeof r.truncated!=="boolean")return null;
  for(const item of r.objects){if(typeof item.key!=="string"||!item.key.startsWith(prefix)||!Number.isSafeInteger(item.size)||item.size<0||seen.has(item.key))return null;seen.add(item.key);bytes+=item.size;objects++;if(!Number.isSafeInteger(bytes))return null;}
  if(!r.truncated)return {bytes,objects};
  if(typeof r.cursor!=="string"||!r.cursor||r.cursor===cursor)return null;cursor=r.cursor;
 }}catch{return null;}return null;
}
