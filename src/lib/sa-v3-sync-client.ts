import type {Address,Job,Person,RecruitmentLink} from "./types";
import type {V3Access} from "./sa-v3-auth-client";
export type V3Collections={addresses:Address;jobs:Job;people:Person;recruitmentLinks:RecruitmentLink;calendar:Job};
type Collection=keyof V3Collections;
export type Versioned<T>=T & {recordVersion:string};
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
type Options={signal?:AbortSignal;range?:{from:string;to:string}};
function record(value:unknown):value is Record<string,unknown>{return !!value&&typeof value==="object"&&!Array.isArray(value)}
/** Only same-origin API. No cache, legacy credentials, demo or partial results. */
export async function readV3Collection<K extends Collection>(organizationId:string,collection:K,options:Options={}):Promise<Versioned<V3Collections[K]>[]>{
 if(!UUID.test(organizationId)||!["addresses","jobs","people","recruitmentLinks","calendar"].includes(collection))throw Error("Neteisinga duomenų užklausa");
 if((collection==="calendar")!==Boolean(options.range))throw Error("Neteisingas datos intervalas");
 const result:Versioned<V3Collections[K]>[]=[];let cursor="";
 for(let page=0;page<500;page++){
 const params=new URLSearchParams({collection});if(cursor)params.set("after",cursor);
 if(options.range){params.set("from",options.range.from);params.set("to",options.range.to)}
 const response=await fetch("/api/v3/sync?"+params.toString(),{method:"GET",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{accept:"application/json","x-organization-id":organizationId},...(options.signal?{signal:options.signal}:{})});
 if(!response.ok)throw Error("Duomenų nuskaitymas nepavyko (HTTP "+response.status+")");
 const body:unknown=await response.json();
 if(!record(body)||body["ok"]!==true||!Array.isArray(body["items"])||body["items"].length>200)throw Error("Neteisingas serverio atsakymas");
 for(const item of body["items"]){
  if(!record(item)||typeof item["id"]!=="string"||!UUID.test(item["id"])||item["id"]<=cursor||typeof item["recordVersion"]!=="string"||!/^v1:[a-f0-9]{64}$/.test(item["recordVersion"]))throw Error("Neteisinga duomenų seka");
  cursor=item["id"];result.push(item as unknown as Versioned<V3Collections[K]>);
 }
 const next=body["nextCursor"];
 if(next===null)return result;
 if(typeof next!=="string"||!body["items"].length||next!==cursor)throw Error("Neteisingas puslapiavimo žymeklis");
 }
 throw Error("Duomenų skaitymo limitas");
}
/** Read-only core workspace; photos and recurring assignment fill are not
 * represented as empty success. Caller must finish those before cutover. */
export async function loadV3Core(access:V3Access,signal?:AbortSignal){
 const org=access.organization.id,opts=signal?{signal}:{};
 const may=(m:"addresses"|"jobs"|"people")=>access.role==="admin"||access.permissions[m]==="view"||access.permissions[m]==="edit";
 const [addresses,jobs,people,recruitmentLinks]=await Promise.all([
  may("addresses")?readV3Collection(org,"addresses",opts):Promise.resolve([]),
  may("jobs")?readV3Collection(org,"jobs",opts):Promise.resolve([]),
  may("people")?readV3Collection(org,"people",opts):Promise.resolve([]),
  access.role==="admin"?readV3Collection(org,"recruitmentLinks",opts):Promise.resolve([]),
 ]);
 return {addresses,jobs,people,recruitmentLinks,workers:people.filter(p=>p.role==="darbuotojas"&&(p.status==="aktyvus"||p.status==="atostogos")).map(p=>p.name)};
}
