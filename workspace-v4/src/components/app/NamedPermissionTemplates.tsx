import {SmartSelect} from "@/components/ui/smart-select";
import {inventoryRights} from "@/lib/inventory-permissions.mjs";
import {useEffect,useState} from "react";
import {Button} from "@/components/ui/button";
import {useAppConfirm} from "@/components/app/AppConfirmProvider";
import {Copy,Save,Trash2} from "lucide-react";
import {SA_MODULES,type SAPermissionMap} from "@/lib/sa-access";
export type RouteRights={tabelis?:"none"|"view"|"edit";employeeTabelis?:"none"|"view"|"edit";inventoryVehicles?:"none"|"view"|"edit";inventoryFuel?:"none"|"view"|"edit";inventorySupplies?:"none"|"view"|"edit";inventoryTools?:"none"|"view"|"edit"};
export type NamedPermissionTemplate={id:string;revision:string;name:string;role:"worker"|"manager";permissions:SAPermissionMap;routePermissions?:RouteRights;updatedAt:string};
type SaveCommand={action:"save_named_template";id:string|null;revision:string|null;name:string;role:"worker"|"manager";permissions:SAPermissionMap;routePermissions:RouteRights};
type DeleteCommand={action:"delete_named_template";id:string;revision:string};
type Props={role:"worker"|"manager";rights:SAPermissionMap;routeRights:RouteRights;templates:NamedPermissionTemplate[];ready:boolean;disabled:boolean;supported:(key:string)=>boolean;onApply:(rights:SAPermissionMap,routeRights:RouteRights)=>void;onSave:(command:SaveCommand)=>Promise<NamedPermissionTemplate|undefined>;onDelete:(command:DeleteCommand)=>Promise<boolean>};
export function NamedPermissionTemplates({role,rights,routeRights,templates,ready,disabled,supported,onApply,onSave,onDelete}:Props){
 const ask=useAppConfirm(),[id,setId]=useState(""),[name,setName]=useState("");
 const selected=templates.find(t=>t.id===id&&t.role===role);
 const eligible=templates.filter(t=>t.role===role);
 useEffect(()=>{setId("");setName("")},[role]);
 const choose=(value:string)=>{setId(value);const t=eligible.find(x=>x.id===value);setName(t?.name??"");};
 const clean=()=>Object.fromEntries(SA_MODULES.filter(m=>m.key!=="account").map(m=>[m.key,supported(m.key)?rights[m.key]??"none":"none"])) as SAPermissionMap;
 const excluded=SA_MODULES.some(m=>m.key!=="account"&&!supported(m.key)&&(rights[m.key]??"none")!=="none");
 async function save(copy:boolean){
  if(disabled||!ready||!name.trim()||excluded)return;
  if(!copy&&selected&&!await ask({title:"Atnaujinti šabloną?",text:"Bus pakeistas tik šablonas. Paskyrų teisės automatiškai nekeičiamos.",confirmLabel:"Atnaujinti"}))return;
  const t=await onSave({action:"save_named_template",id:copy?null:selected?.id??null,revision:copy?null:selected?.revision??null,name:name.trim(),role,permissions:clean(),routePermissions:{tabelis:routeRights.tabelis??"none",...inventoryRights(routeRights)}});
  if(t){setId(t.id);setName(t.name);}
 }
 async function remove(){if(!selected||disabled||!ready||!await ask({title:"Pašalinti šabloną?",text:"Paskyrų teisės ir duomenys nebus pakeisti.",confirmLabel:"Pašalinti",confirmVariant:"destructive"}))return;if(await onDelete({action:"delete_named_template",id:selected.id,revision:selected.revision})){setId("");setName("");}}
 return <details className="space-y-2 rounded-lg border p-3"><summary className="cursor-pointer font-semibold text-sm">Išsaugoti vardiniai šablonai ({eligible.length})</summary>
 {!ready?<p className="text-xs text-muted-foreground">Vardinių šablonų saugykla dar neaktyvi.</p>:<div className="space-y-2">
 <SmartSelect aria-label="Vardinis prieigos šablonas" className="w-full min-w-0 rounded-lg border bg-background p-2 text-sm" disabled={disabled} value={id} onChange={e=>choose(e.target.value)}><option value="">Naujas šablonas</option>{eligible.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</SmartSelect>
 {selected&&<Button type="button" variant="outline" size="sm" disabled={disabled} onClick={()=>onApply({...selected.permissions},{...selected.routePermissions})}>Pritaikyti juodraščiui</Button>}
 <label className="block text-sm">Šablono pavadinimas<input className="mt-1 w-full min-w-0 rounded-lg border bg-background p-2" maxLength={80} value={name} onChange={e=>setName(e.target.value)} disabled={disabled} placeholder="Pvz., Direktorė arba Vadybininkas"/></label>
 <p className="text-xs text-muted-foreground">Išsaugomos dabar nustatytos modulių ir submeniu teisės. Šablono pakeitimas neturi įtakos jau sukurtoms paskyroms. Atskiros privačių automobilių, bendrinimo ir jautraus darbuotojų tabelio teisės nekopijuojamos.</p>
 {excluded&&<p role="alert" className="text-xs text-amber-700">Juodraštyje yra papildomų, šablone nepalaikomų teisių. Šablonas neišsaugomas, kol jos neišspręstos.</p>}
 <div className="flex flex-wrap gap-2"><Button type="button" size="sm" disabled={disabled||!name.trim()||excluded} onClick={()=>void save(false)}><Save className="size-4"/>{selected?"Atnaujinti šabloną":"Išsaugoti naują"}</Button>{selected&&<><Button type="button" size="sm" variant="outline" disabled={disabled||!name.trim()||name.trim().toLocaleLowerCase("lt")===selected.name.toLocaleLowerCase("lt")||excluded} onClick={()=>void save(true)}><Copy className="size-4"/> Kopijuoti nauju vardu</Button><Button type="button" size="sm" variant="outline" disabled={disabled} onClick={()=>void remove()}><Trash2 className="size-4"/> Pašalinti</Button></>}</div>
 </div>}</details>;
}
