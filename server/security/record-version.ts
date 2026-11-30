/** Version binds the exact persisted JSON and timestamp, not browser fields. */
export const RECORD_VERSION=/^v1:[a-f0-9]{64}$/;
export async function recordVersion(updatedAt:string,dataJson:string):Promise<string>{
 const bytes=new TextEncoder().encode(JSON.stringify([updatedAt,dataJson]));
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 return 'v1:'+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}
