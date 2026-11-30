import {SA_MODULES,type SARole,type SAPermissionMap} from "./sa-access";
export interface V3Access {user:{id:string;email:string;displayName:string};organization:{id:string;name:string};role:SARole;permissions:SAPermissionMap}
export class V3ApiError extends Error {
 readonly status:number;
 constructor(status:number){super(status===401?"Prisijunkite iš naujo":status===403?"Neturite prieigos":status===429?"Per daug bandymų. Bandykite vėliau.":"Nepavyko susisiekti su ŠA serveriu");this.status=status;}
}
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
function object(value:unknown):value is Record<string,unknown>{return !!value&&typeof value==="object"&&!Array.isArray(value)}
/** Not wired to legacy workspace. Browser-only, fixed relative routes, no
 * Supabase fallback, no credential/token storage in localStorage. */
async function api(path:"/api/v3/auth/access"|"/api/v3/auth/login"|"/api/v3/auth/logout",body?:{email:string;password:string}):Promise<unknown>{
 const method=path==="/api/v3/auth/access"?"GET":"POST";
 const init:RequestInit={method,credentials:"same-origin",cache:"no-store",redirect:"error",headers:{accept:"application/json"}};
 if(body){init.body=JSON.stringify(body);init.headers={accept:"application/json","content-type":"application/json"};}
 const response=await fetch(path,init);
 if(!response.ok)throw new V3ApiError(response.status);
 const value:unknown=await response.json();
 if(!object(value)||value["ok"]!==true)throw new V3ApiError(503);
 return value;
}
export async function getV3Access():Promise<V3Access>{
 const value=await api("/api/v3/auth/access");
 if(!object(value))throw new V3ApiError(503);
 const u=value["user"],o=value["organization"],role=value["role"],p=value["permissions"];
 if(!object(u)||!object(o)||!object(p)||typeof u["id"]!=="string"||!UUID.test(u["id"])||typeof u["email"]!=="string"||typeof u["displayName"]!=="string"||typeof o["id"]!=="string"||!UUID.test(o["id"])||typeof o["name"]!=="string"||(role!=="admin"&&role!=="manager"&&role!=="worker"))throw new V3ApiError(503);
 const permissions:SAPermissionMap={};
 for(const m of SA_MODULES){const v=p[m.key];if(v!=="none"&&v!=="view"&&v!=="edit")throw new V3ApiError(503);permissions[m.key]=v;}
 return {user:{id:u["id"],email:u["email"],displayName:u["displayName"]},organization:{id:o["id"],name:o["name"]},role,permissions};
}
export async function loginV3(email:string,password:string):Promise<V3Access>{
 await api("/api/v3/auth/login",{email,password});return getV3Access();
}
export async function logoutV3():Promise<void>{await api("/api/v3/auth/logout");}
