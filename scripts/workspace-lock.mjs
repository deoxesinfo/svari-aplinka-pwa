import {createHash} from "node:crypto";
export const lockDigest=bytes=>createHash("sha256").update(bytes).digest("hex");
const sameMap=(a,b)=>JSON.stringify(Object.entries(a??{}).sort())===JSON.stringify(Object.entries(b??{}).sort());
export function inspectWorkspaceLock(bytes,manifest){
 const lock=JSON.parse(bytes.toString("utf8")),root=lock?.packages?.[""];
 if(lock.lockfileVersion!==3||!root||root.name!==manifest.name||!sameMap(root.dependencies,manifest.dependencies)||!sameMap(root.devDependencies,manifest.devDependencies))throw Error("WORKSPACE_LOCK_MANIFEST_MISMATCH");
 const entries=Object.entries(lock.packages).filter(([name])=>name!=="");
 if(!entries.length||entries.length>2000)throw Error("WORKSPACE_LOCK_PACKAGE_COUNT_INVALID");
 for(const [name,entry] of entries){
  if(!name.startsWith("node_modules/")||!entry.version||entry.link||typeof entry.resolved!=="string"||typeof entry.integrity!=="string"||!/^sha(?:512|1)-[A-Za-z0-9+/=]+(?: sha(?:512|1)-[A-Za-z0-9+/=]+)*$/.test(entry.integrity))throw Error("WORKSPACE_LOCK_PACKAGE_INVALID:"+name);
  const url=new URL(entry.resolved);
  if(url.origin!=="https://registry.npmjs.org"||url.username||url.password||url.search||url.hash||!url.pathname.endsWith(".tgz"))throw Error("WORKSPACE_LOCK_SOURCE_INVALID:"+name);
  const shortName=name.slice(name.lastIndexOf("node_modules/")+13);
  if(manifest.overrides?.[shortName]&&entry.version!==manifest.overrides[shortName])throw Error("WORKSPACE_LOCK_OVERRIDE_MISMATCH:"+shortName);
 }
 for(const [name,version] of Object.entries({...manifest.dependencies,...manifest.devDependencies})){
  if(lock.packages["node_modules/"+name]?.version!==version)throw Error("WORKSPACE_LOCK_DIRECT_VERSION_MISMATCH:"+name);
 }
 return {sha256:lockDigest(bytes),packageCount:entries.length};
}
export function lockLogLines(bytes,manifest){
 const {sha256}=inspectWorkspaceLock(bytes,manifest);
 if(bytes.length>262144)throw Error("WORKSPACE_LOCK_EXPORT_TOO_LARGE");
 const chunks=bytes.toString("base64").match(/.{1,1024}/g);
 return [`SA_LOCK_BEGIN ${sha256} ${bytes.length} ${chunks.length}`,...chunks.map((s,i)=>`SA_LOCK_CHUNK ${i+1}/${chunks.length} ${s}`),`SA_LOCK_END ${sha256}`];
}
