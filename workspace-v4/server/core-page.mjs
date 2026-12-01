import {CORE_MODULES,CORE_QUERIES,rowOf} from './core-contract.mjs';
export const PAGE_SIZE=100;
export function validCursor(v){return typeof v==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(v);}
export function pageRequest(entries){
 if(!Array.isArray(entries)||entries.some(e=>!Array.isArray(e)||e.length!==2||!["collection","after"].includes(e[0])))throw Error("PAGE_INVALID");
 const collections=entries.filter(e=>e[0]==="collection"),cursors=entries.filter(e=>e[0]==="after");
 if(collections.length!==1||cursors.length>1)throw Error("PAGE_INVALID");
 const kind=collections[0][1],after=cursors.length?cursors[0][1]:null;
 if(!CORE_MODULES.includes(kind)||after!==null&&!validCursor(after))throw Error("PAGE_INVALID");
 return {kind,after};
}
export function collectionQuery(kind,org,after=null){
 if(!CORE_MODULES.includes(kind)||typeof org!=="string"||!org||after!==null&&!validCursor(after))throw Error("PAGE_INVALID");
 const id=kind==="jobs"?"j.id":"id",base=CORE_QUERIES[kind],suffix=" ORDER BY "+id+" LIMIT ?";
 if(!base.endsWith(suffix))throw Error("QUERY_INVALID");
 return {sql:base.slice(0,-suffix.length)+(after===null?"":" AND "+id+" COLLATE BINARY > ?")+" ORDER BY "+id+" COLLATE BINARY LIMIT ?",args:[org,...(after===null?[]:[after]),PAGE_SIZE+1]};
}
export function pageResponse(kind,result,after=null){
 if(!CORE_MODULES.includes(kind)||result?.success!==true||!Array.isArray(result.results)||result.results.length>PAGE_SIZE+1)throw Error("PAGE_UNCONFIRMED");
 const rows=result.results;
 let previous=after;
 for(const row of rows){if(!validCursor(row?.id)||previous!==null&&row.id<=previous)throw Error("PAGE_ORDER_INVALID");previous=row.id;}
 const items=rows.slice(0,PAGE_SIZE).map(r=>rowOf(kind,r));
 return {ok:true,collection:kind,items,next:rows.length>PAGE_SIZE?items.at(-1).id:null};
}
