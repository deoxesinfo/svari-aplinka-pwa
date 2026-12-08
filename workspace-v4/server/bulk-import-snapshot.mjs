import {CORE_QUERIES,rowOf} from "./core-contract.mjs";
const MAX=10000;
const keys=["people","addresses","schedules"];
export function importSnapshotQueries(org){
 if(typeof org!=="string"||!org)throw Error("IMPORT_SNAPSHOT_INVALID");
 return keys.map(kind=>({kind,sql:CORE_QUERIES[kind].replace(" AND deleted_at IS NULL",""),args:[org,MAX+1]}));
}
export function unpackImportSnapshot(results){
 if(!Array.isArray(results)||results.length!==keys.length)throw Error("IMPORT_SNAPSHOT_INVALID");
 return Object.fromEntries(keys.map((kind,i)=>{
  const r=results[i];if(r?.success!==true||!Array.isArray(r.results)||r.results.length>MAX)throw Error("IMPORT_SNAPSHOT_UNCONFIRMED");
  const rows=r.results.map(raw=>{const row=rowOf(kind,raw);if(kind==="people"&&raw.deleted_at)row.deletedAt=raw.deleted_at;return row;});
  if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error("IMPORT_SNAPSHOT_INVALID");
  return [kind,rows];
 }));
}
export async function loadImportEvidence(db,org){
 const q=importSnapshotQueries(org),results=await db.batch(q.map(s=>db.prepare(s.sql).bind(...s.args)));
 const state=unpackImportSnapshot(results);
 // Keep full original personnel JSON, not the UI projection, for backup and rollback.
 const raw=Object.fromEntries(keys.map((kind,i)=>[kind,results[i].results]));
 return {state,raw};
}
export async function loadImportSnapshot(db,org){return (await loadImportEvidence(db,org)).state;}
