const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
function headers(org:string){if(!UUID.test(org))throw Error('Neteisinga įmonė');return {'x-organization-id':org};}
export async function readV3Photo(org:string,id:string,kind:'full'|'thumb',signal?:AbortSignal):Promise<Blob>{
 if(!UUID.test(id)||(kind!=='full'&&kind!=='thumb'))throw Error('Neteisinga nuotrauka');
 const p=new URLSearchParams({mode:'image',id,kind});
 const r=await fetch('/api/v3/photos/read?'+p,{credentials:'same-origin',cache:'no-store',redirect:'error',headers:headers(org),...(signal?{signal}:{})});
 const mime=r.headers.get('content-type');if(!r.ok||!['image/jpeg','image/webp'].includes(mime||''))throw Error('Nuotrauka nepasiekiama');
 const b=await r.blob();if(b.size<20||b.size>(kind==='full'?3145728:524288))throw Error('Neteisingas failo dydis');
 return b;
}
export type V3StorageSummary={records:number;active:number;trashed:number;recordedFullBytes:number;actualR2Bytes:null};
export async function readV3StorageSummary(org:string):Promise<V3StorageSummary>{
 const r=await fetch('/api/v3/photos/read?mode=summary',{credentials:'same-origin',cache:'no-store',redirect:'error',headers:headers(org)});
 if(!r.ok)throw Error('Saugyklos statistika nepasiekiama');
 const b:unknown=await r.json();if(!b||typeof b!=='object'||Array.isArray(b))throw Error('Neteisinga statistika');
 const v=b as Record<string,unknown>;
 const safe=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
 const records=v['records'],active=v['active'],trashed=v['trashed'],recordedFullBytes=v['recordedFullBytes'];
 if(v['ok']!==true||!safe(records)||!safe(active)||!safe(trashed)||!safe(recordedFullBytes)||active+trashed!==records||v['actualR2Bytes']!==null)throw Error('Neteisinga statistika');
 return {records,active,trashed,recordedFullBytes,actualR2Bytes:null};
}
