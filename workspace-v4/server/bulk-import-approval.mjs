import {buildImportPlan} from "./bulk-import-plan.mjs";
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const hex=/^[a-f0-9]{64}$/;
export const IMPORT_APPROVAL_TEXT="PATVIRTINU IMPORTĄ";
export const IMPORT_TTL_MS=15*60*1000;
const LIMIT=2*1024*1024;
export async function importHash(value){
 const bytes=new TextEncoder().encode(value);
 if(bytes.length>8*1024*1024)throw Error("IMPORT_PAYLOAD_LIMIT");
 return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
}
export function importIds(nonce){
 if(!uuid.test(nonce))throw Error("IMPORT_NONCE_INVALID");
 const map=new Map();
 return (kind,key)=>{const k=JSON.stringify([kind,key]);if(!map.has(k))map.set(k,nonce.slice(0,28)+(map.size+1).toString(16).padStart(8,"0"));return map.get(k);};
}
export async function prepareImportApproval({manifest,options,evidence,org,actor,mode,issuedAt,nonce,today,now}){
 const age=Date.parse(now)-Date.parse(issuedAt);
 if(!org||!actor||!["preview","production"].includes(mode)||!Number.isFinite(age)||age<0||age>IMPORT_TTL_MS||new Date(issuedAt).toISOString()!==issuedAt)throw Error("IMPORT_APPROVAL_EXPIRED");
 const plan=buildImportPlan(manifest,evidence.state,options,{today,now:issuedAt},importIds(nonce));
 if(new TextEncoder().encode(JSON.stringify(plan)).length>LIMIT)throw Error("IMPORT_PAYLOAD_LIMIT");
 const snapshotDigest=await importHash(JSON.stringify(evidence.raw));
 const digest=await importHash(JSON.stringify({version:1,org,actor,mode,issuedAt,nonce,manifest,options,snapshotDigest,plan}));
 return {plan,digest,snapshotDigest};
}
export async function verifyImportBackup(bucket,{org,mode,nonce,approval,evidence,issuedAt}){
 if(!bucket||typeof bucket.put!=="function"||typeof bucket.get!=="function"||!uuid.test(nonce)||!hex.test(approval.digest)||!["preview","production"].includes(mode))throw Error("IMPORT_BACKUP_UNAVAILABLE");
 if(!/^[a-f0-9-]{36}$/i.test(org))throw Error("IMPORT_ORG_INVALID");
 const key="sa-import-backups/v1/"+mode+"/"+org+"/"+nonce+".json";
 const data=JSON.stringify({version:1,org,mode,issuedAt,approvalDigest:approval.digest,snapshotDigest:approval.snapshotDigest,original:evidence.raw,plan:approval.plan});
 const hash=await importHash(data);
 const stored=await bucket.put(key,data,{onlyIf:{etagDoesNotMatch:"*"},httpMetadata:{contentType:"application/json"},customMetadata:{sha256:hash}});
 if(!stored)throw Error("IMPORT_BACKUP_EXISTS");
 const read=await bucket.get(key);
 if(!read||typeof read.text!=="function"||await importHash(await read.text())!==hash)throw Error("IMPORT_BACKUP_UNVERIFIED");
 return {key,hash};
}
export function validateImportApproval(input,approval){
 if(input.confirmation!==IMPORT_APPROVAL_TEXT||!hex.test(input.digest)||input.digest!==approval.digest)throw Error("IMPORT_APPROVAL_MISMATCH");
}

// After exact core environment and admin authorization checks. Explicit false disables TEST.
export function importExecutionBucket(mode,env){
 if(!env)return null;
 const flag=env.SA_IMPORT_EXECUTE_ENABLED;
 const bucket=mode==="preview"&&!env.SA_PHOTOS&&!env.SA_IMPORT_BACKUPS&&(flag===undefined||flag==="true")?env.SA_TEST_R2:mode==="production"&&flag==="true"&&!env.SA_TEST_R2&&env.SA_PHOTOS&&env.SA_IMPORT_BACKUPS!==env.SA_PHOTOS?env.SA_IMPORT_BACKUPS:null;
 return bucket&&typeof bucket.put==="function"&&typeof bucket.get==="function"?bucket:null;
}
