import {inspectImage,stageTestPhoto} from './r2-stage.mjs';
import {PHOTO_TARGET_SQL,RESERVE_VERIFIED_PHOTO_SQL,FINALIZE_VERIFIED_GUARD_SQL,FINALIZE_META_SQL,FINALIZE_PROOF_SQL,FINALIZE_STATE_SQL} from './photo-intent-sql.mjs';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const MAX=7*1024*1024;
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const fail=(status,code)=>({status,body:{ok:false,code}});
async function parse(request){
 const type=request.headers.get('content-type')||'',length=request.headers.get('content-length');
 if(!/^multipart\/form-data\s*;\s*boundary=/i.test(type)||!request.body|| (length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX)))throw Error('INVALID_UPLOAD_BODY');
 const reader=request.body.getReader(),parts=[];let total=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX){await reader.cancel();throw Error('INVALID_UPLOAD_BODY')}parts.push(value)}}finally{reader.releaseLock()}
 const form=await new Response(new Blob(parts),{headers:{'content-type':type}}).formData();
 const keys=['jobId','addressId','tag','full','thumb','gpsLatitude','gpsLongitude','gpsAccuracy','width','height'];
 if([...form.keys()].some(k=>!keys.includes(k))||keys.some(k=>form.getAll(k).length!==1))throw Error('INVALID_UPLOAD_FIELDS');
 const str=k=>{const v=form.get(k);if(typeof v!=='string'||!v.trim()||v.length>100)throw Error('INVALID_FIELD');return v};
 const jobId=str('jobId'),addressId=str('addressId'),tag=str('tag');
 const width=Number(str('width')),height=Number(str('height'));
 if(!UUID.test(jobId)||!UUID.test(addressId)||!['pries','po','problema'].includes(tag)||![width,height].every(x=>Number.isInteger(x)&&x>=1&&x<=2000))throw Error('INVALID_FIELD');
 const full=form.get('full'),thumb=form.get('thumb');
 if(!(full instanceof Blob)||!(thumb instanceof Blob)||full.size>3*1024*1024||thumb.size>512*1024)throw Error('INVALID_IMAGE');
 const a={bytes:new Uint8Array(await full.arrayBuffer()),mime:full.type},b={bytes:new Uint8Array(await thumb.arrayBuffer()),mime:thumb.type};
 if(!inspectImage(a.bytes,a.mime)||!inspectImage(b.bytes,b.mime,true))throw Error('INVALID_IMAGE');
 return {jobId,addressId,tag,full:a,thumb:b,reading:{latitude:Number(str('gpsLatitude')),longitude:Number(str('gpsLongitude')),accuracy:Number(str('gpsAccuracy'))}};
}
/** Only called by trusted same-origin server handler. No provider retry or delete.
 * evaluateGps is an imported server function, never request-controlled.
 * Dimensions are bounded input only; actual image decode/metadata parity remain gated.
 */
export async function uploadTestPhoto({request,db,bucket,enabled,org,sessionHash,evaluateGps}){
 if(enabled!=='true'||!db||typeof db.batch!=='function'||!bucket||typeof bucket.put!=='function')return fail(503,'UPLOAD_DISABLED');
 if(!UUID.test(org)||!/^[a-f0-9]{64}$/.test(sessionHash))return fail(400,'INVALID_SCOPE');
 let input;try{input=await parse(request)}catch{return fail(400,'INVALID_UPLOAD')}
 let id;
 try{
 const t=await db.prepare(PHOTO_TARGET_SQL).bind(sessionHash,org,input.jobId).first();
 if(!t||t.address_id!==input.addressId||t.organization_id!==org)return fail(403,'PHOTO_TARGET_DENIED');
 const address=JSON.parse(t.snapshot),radius=t.radius;
 const gps=evaluateGps(input.reading,address,radius,new Date());
 if(!gps?.passed||!Number.isFinite(input.reading.accuracy)||input.reading.accuracy>Math.min(radius,50))return fail(409,'GPS_PROOF_DENIED');
 const a=await hash(input.full.bytes),b=await hash(input.thumb.bytes);
 id=crypto.randomUUID();
 const reserved=await db.prepare(RESERVE_VERIFIED_PHOTO_SQL).bind(sessionHash,org,input.jobId,id,a,b,input.full.mime,input.thumb.mime,input.full.bytes.length,input.tag,gps.distanceMeters,gps.accuracyMeters,radius,t.snapshot,radius,a).first();
 if(reserved?.id!==id)return fail(409,'PHOTO_RESERVATION_DENIED');
 const written=await stageTestPhoto(bucket,enabled,org,id,input.full,input.thumb);
 if(written.fullSha256!==a||written.thumbSha256!==b)throw Error('CHECKSUM_MISMATCH');
 const result=await db.batch([
 db.prepare(FINALIZE_VERIFIED_GUARD_SQL).bind(sessionHash,org,input.jobId,id,a,b,crypto.randomUUID(),org,id),
 ...[FINALIZE_META_SQL,FINALIZE_PROOF_SQL,FINALIZE_STATE_SQL].map(sql=>db.prepare(sql).bind(org,id))]);
 if(result.length!==4||result.some(r=>r.success!==true||r.meta?.changes!==1))throw Error('FINALIZE_UNCONFIRMED');
 return {status:201,body:{ok:true,id,addressId:input.addressId,jobId:input.jobId,tag:input.tag}};
 }catch{return {status:503,body:{ok:false,code:'UPLOAD_UNCONFIRMED',...(id?{reconciliationId:id}:{})}}}
}
