import { SA_API_MODULES as MODULES, type AccessLevel, type ApiModule } from "./authorization.ts";
export function normalizePermissions(role:unknown,input:unknown,defaults:boolean):{module:ApiModule;access:AccessLevel}[]{
 if(role!=="manager"&&role!=="worker")throw Error("ROLE_INVALID");
 if(input===undefined&&defaults)input=Object.fromEntries((role==="manager"?["overview","calendar","jobs","addresses","messages","photos"]:["overview","calendar","jobs"]).map(k=>[k,"view"]));
 if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!(MODULES as readonly string[]).includes(k)))throw Error("PERMISSIONS_INVALID");
 const values=input as Record<string,unknown>;
 return MODULES.map(module=>{
  const value=Object.hasOwn(values,module)?values[module]:"none";
  if(value!=="none"&&value!=="view"&&value!=="edit")throw Error("PERMISSIONS_INVALID");
  return {module,access:module==="account"?"view":value};
 });
}
