import {normalizeEntranceDetails,MAX_ENTRANCE_ROWS} from "./address-extensions.mjs";
export const addressKey=v=>String(v??"").toLocaleLowerCase("lt").normalize("NFD").replace(/[^a-z0-9]/g,"");
// Only remove the explicit street suffix; never fuzzy-match a misspelled street or house number.
export const addressStreetStem=v=>addressKey(String(v??"").replace(/\s+g\.?\s*(?=\d)/i," "));
const nonempty=v=>typeof v==="string"&&v.trim()!=="";
const fields=["code","waterLocation","toolLocation","notes"];
const label={code:"Durų kodas",waterLocation:"Vandens vieta",toolLocation:"Įrankių vieta",notes:"Pastabos"};
function clean(v,max){if(v===undefined)return "";if(typeof v!=="string"||v.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v))throw Error("ACCESS_IMPORT_INVALID");return v.trim();}
export function classifyWater(value){
 const note=clean(value,2000),key=addressKey(note);
 if(!note)return {};
 // Preserve source wording; do not extract or infer door codes from free text.
 const tool=/irank/.test(key),water=/vanduo|vandens|rusy|rusio|rusije|silumosmazg|kambariuk|sandeliuk|polaipt|nusileidus|spintoje|wcpatalpoje/.test(key);
 const unrelated=/siurb|plovim|kart|cipas|slaubaum/.test(key);
 if(tool&&water&&/vanduo|vandens/.test(key))return {waterLocation:note,toolLocation:note};
 if(tool&&water&&!unrelated)return {toolLocation:note};
 if(tool&&!water)return {notes:note};
 if(water&&!unrelated&&!tool||/^\d+\s*laipt\.?$/i.test(note))return {waterLocation:note};
 return {notes:note};
}
export function normalizeSourceRows(sheets){
 const rows=[];
 for(const sheet of sheets){
  const codesOnly=addressKey(sheet.name)==="visulaiptiniukodai";
  for(const entry of sheet.rows){
   const c=entry.cells;
   for(const [a,b,d] of codesOnly?[["A","B","C"],["D","E","F"]]:[["A","B","C"]]){
    const street=String(c[a]??"").trim();if(!/\d/.test(street)||/^viso\b/i.test(street))continue;
    const stair=String(c[b]??"").trim(),number=/^\d+(?:\.0+)?$/.test(stair)?Number(stair):null;
    const code=String(c[d]??"").trim();
    rows.push({street,number,source:sheet.name+"!"+entry.row+(a==="D"?" (D–F)":""),...code?{code}:{},...codesOnly?{}:classifyWater(String(c.E??""))});
   }
  }
 }
 return rows;
}
export function planAccessImport(rows,addresses){
 if(!Array.isArray(rows)||!rows.length||rows.length>1000||!Array.isArray(addresses))throw Error("ACCESS_IMPORT_INVALID");
 const notices=[],groups=new Map(),matched=new Set(),proposals=new Map();
 const byField=()=>({code:0,waterLocation:0,toolLocation:0,notes:0,territoryAccessCode:0});
 const counts={rows:rows.length,matchedAddresses:0,changedAddresses:0,matchedFields:0,addedFields:0,conflicts:0,duplicates:0,unresolved:0,matchedByField:byField(),addedByField:byField()};
 const counted=(kind,field)=>{counts[kind+"Fields"]++;counts[kind+"ByField"][field]++;};
 const issue=(row,reason,field)=>{notices.push({street:row.street,number:row.number,source:row.source,reason,...field?{field:label[field]}:{}});counts[reason==="conflict"?"conflicts":"unresolved"]++;};
 const lookup=new Map(),stems=new Map();for(const a of addresses){const k=addressKey(a.street),s=addressStreetStem(a.street);if(!lookup.has(k))lookup.set(k,[]);lookup.get(k).push(a);if(!stems.has(s))stems.set(s,[]);stems.get(s).push(a);}
 for(const raw of rows){
  if(!raw||typeof raw!=="object"||Object.keys(raw).some(k=>!["street","number","source",...fields].includes(k)))throw Error("ACCESS_IMPORT_INVALID");
  const row={street:clean(raw.street,250),source:clean(raw.source,150),number:raw.number};
  for(const k of fields){const v=clean(raw[k],k==="code"?250:2000);if(v)row[k]=v;}
  const exact=lookup.get(addressKey(row.street))??[],candidates=exact.length?exact:stems.get(addressStreetStem(row.street))??[];
  if(candidates.length!==1){issue(row,candidates.length?"ambiguous-address":"unmatched-address");continue;}
  const a=candidates[0];matched.add(a.id);
  if(a.archivedAt||a.deletedAt||!["laiptine","abu","teritorija"].includes(a.type)||!["aktyvus","naujas"].includes(a.status)){issue(row,"inactive-address");continue;}
  if(!Number.isSafeInteger(row.number)||row.number<1||row.number>10000){issue(row,"unknown-entrance");continue;}
  if(a.type==="teritorija"){
   // Only an explicitly numbered first entrance can supply the territory access field.
   if(row.number!==1){issue(row,"territory-first-only");continue;}
   if(row.code&&/[\x00-\x1f\x7f]/.test(row.code)){issue(row,"invalid-code");delete row.code;}
   if(fields.some(k=>k!=="code"&&nonempty(row[k])))issue(row,"territory-info-review");
   if(!nonempty(row.code))continue;
   const key=a.id+"|territory";if(!groups.has(key))groups.set(key,{a,row,values:new Map(),territory:true});
   const group=groups.get(key),values=group.values.get("code")??new Map();
   if(values.has(row.code))counts.duplicates++;else values.set(row.code,row);group.values.set("code",values);continue;
  }
  const available=Array.isArray(a.entranceDetails)?a.entranceDetails.map(x=>x.number):Number.isSafeInteger(a.entrances)&&a.entrances>0&&a.entrances<=MAX_ENTRANCE_ROWS?Array.from({length:a.entrances},(_,i)=>i+1):[];
  if(!available.includes(row.number)){issue(row,"unknown-entrance");continue;}
  if(Array.isArray(a.entranceDetails)){try{normalizeEntranceDetails(a.entranceDetails);}catch{issue(row,"invalid-existing");continue;}if(a.entranceDetails.length!==a.entrances){issue(row,"invalid-existing");continue;}}
  if(row.code&&/[\u0000-\u001f\u007f]/.test(row.code)){issue(row,"invalid-code");delete row.code;}
  const k=a.id+"|"+row.number;if(!groups.has(k))groups.set(k,{a,row,values:new Map()});
  const group=groups.get(k);
  for(const field of fields){if(!nonempty(row[field]))continue;const values=group.values.get(field)??new Map();if(values.has(row[field]))counts.duplicates++;else values.set(row[field],row);group.values.set(field,values);}
 }
 for(const {a,row,values,territory} of groups.values()){
  if(territory){
   const options=values.get("code");if(options.size!==1){issue(row,"conflict","code");continue;}
   const value=options.keys().next().value,explicit=a.territoryAccessCode,first=Array.isArray(a.entranceDetails)?a.entranceDetails.find(r=>r.number===1)?.code:undefined;
   const existing=[explicit,first,a.accessCode].filter(nonempty).map(v=>v.trim());
   if(existing.some(v=>v!==value)){issue(row,"conflict","code");continue;}
   if(nonempty(explicit)||nonempty(first)){counted("matched","territoryAccessCode");continue;}
   if(nonempty(a.accessCode)){counted("matched","territoryAccessCode");issue(row,"territory-info-review");continue;}
   proposals.set(a.id,{id:a.id,street:a.street,city:a.city,revision:a.updatedAt,territoryAccessCode:value,fields:1});counted("added","territoryAccessCode");continue;
  }
  const original=Array.isArray(a.entranceDetails)?a.entranceDetails.find(x=>x.number===row.number):null;
  const patch={};
  for(const [field,options] of values){
   if(options.size!==1){issue(row,"conflict",field);continue;}
   const value=options.keys().next().value,current=original?.[field];
   if(nonempty(current)){if(current.trim()===value)counted("matched",field);else issue(row,"conflict",field);continue;}
   // Existing shared access code is not silently overridden by an individual code.
   if(field==="code"&&nonempty(a.accessCode)&&a.accessCode.trim()!==value){issue(row,"conflict",field);continue;}
   patch[field]=value;counted("added",field);
  }
  if(!Object.keys(patch).length)continue;
  if(!proposals.has(a.id)){const existing=Array.isArray(a.entranceDetails)?a.entranceDetails:Array.from({length:a.entrances},(_,i)=>({number:i+1,code:""}));proposals.set(a.id,{id:a.id,street:a.street,city:a.city,revision:a.updatedAt,entranceDetails:existing.map(x=>({...x})),fields:0});}
  const target=proposals.get(a.id);Object.assign(target.entranceDetails.find(x=>x.number===row.number),patch);target.fields+=Object.keys(patch).length;
 }
 const changes=[...proposals.values()].sort((a,b)=>a.id.localeCompare(b.id));
 for(const c of changes)if(c.entranceDetails!==undefined)normalizeEntranceDetails(c.entranceDetails);
 counts.matchedAddresses=matched.size;counts.changedAddresses=changes.length;
 return {counts,notices,changes};
}
