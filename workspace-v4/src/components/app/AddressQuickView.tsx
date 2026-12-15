import type {ReactNode} from "react";
import {Building2,MapPin,Lock,Droplets,CalendarDays,Info,Star} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from "@/components/ui/dialog";
import {AccessCode,Pill,ServiceTypePill} from "./ui-bits";
import {useCoreData,type CoreAddress} from "@/lib/core-data";
import {ADDRESS_TYPE_LABEL,OBJECT_STATUS_LABEL} from "@/lib/types";
import {formatRecurrence,travelModes} from "@/lib/assignment-labels";
import {commonBuildingFloors,propertyAdministratorLabel} from "@/lib/address-extensions.mjs";
import {TerritoryPlanToggle} from "./ObjectPlanGallery";
import {territoryAccessInfo} from "@/lib/job-entrances.mjs";
import {addressServiceContext} from "@/lib/address-card-access.mjs";
import {todayISO} from "@/lib/dates";
import {useWorkspace} from "@/lib/workspace";
import {applicationView} from "@/lib/application-access.mjs";
const missing="Nenurodyta";
const show=(v:unknown)=>typeof v==="string"&&v.trim()?v:typeof v==="number"&&Number.isFinite(v)?String(v):missing;
function Field({label,value}:{label:string;value:ReactNode}){return <div className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-sm font-medium">{value}</dd></div>;}
function Section({title,icon,children}:{title:string;icon:ReactNode;children:ReactNode}){return <section className="min-w-0 space-y-3 border-t pt-4"><h3 className="flex items-center gap-2 text-sm font-semibold text-foreground"><span className="text-primary">{icon}</span>{title}</h3>{children}</section>;}
const grid="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2";
export function AddressQuickView({addressId,photoCount,open,onOpenChange}:{addressId:string;photoCount:number|null;open:boolean;onOpenChange:(v:boolean)=>void}){
 const {data:{addresses,jobs,people,schedules}}=useCoreData();
 const a=addresses.find(x=>x.id===addressId&&!x.deletedAt);
 return <Dialog open={open&&Boolean(a)} onOpenChange={onOpenChange}><DialogContent className="w-[calc(100vw-1rem)] max-w-2xl max-h-[90dvh] flex flex-col gap-0 overflow-hidden p-0">
 {a&&<QuickViewContent key={a.id} a={a} photoCount={photoCount} jobs={jobs} people={people} schedules={schedules} onClose={()=>onOpenChange(false)}/>}
 </DialogContent></Dialog>;
}
function QuickViewContent({a,photoCount,jobs,people,schedules,onClose}:{a:CoreAddress;photoCount:number|null;jobs:ReturnType<typeof useCoreData>["data"]["jobs"];people:ReturnType<typeof useCoreData>["data"]["people"];schedules:ReturnType<typeof useCoreData>["data"]["schedules"];onClose:()=>void}){
 const addressJobs=jobs.filter(j=>j.addressId===a.id&&!j.deletedAt),rules=schedules.filter(s=>s.address_id===a.id);
 const names=(ids:string[])=>[...new Set(ids)].map(id=>people.find(p=>p.id===id)?.name??"Nežinomas darbuotojas").join(", ")||missing;
 const {session}=useWorkspace(),showPeople=applicationView(session,"people"),showJobs=applicationView(session,"jobs")||applicationView(session,"calendar");
 const serviceInfo=addressServiceContext(people,addressJobs,rules,todayISO(),{showPeople,showJobs}).get(a.id);
 const workers=(service:"laiptine"|"teritorija")=>!showPeople||!showJobs?"Priskyrimų peržiūra neprieinama":serviceInfo?.[service].workers.map(p=>p.name).join(", ")||(serviceInfo?.[service].rules.length?"Darbuotojas nepasiekiamas":"Nepriskirta");
 const managers=names(addressJobs.filter(j=>!j.archivedAt&&j.status==="laukia").flatMap(j=>j.managerId?[j.managerId]:[]));
 const territory=territoryAccessInfo(a,"teritorija",undefined);
 return <>
 <DialogHeader className="shrink-0 space-y-2 border-b px-5 pb-4 pt-5 pr-12">
 <DialogTitle className="break-words text-xl">{a.street}</DialogTitle><DialogDescription className="flex items-center gap-1"><MapPin className="size-4"/>{a.city} · Tik peržiūra</DialogDescription>
 <div className="flex flex-wrap gap-2"><ServiceTypePill type={a.type} label={ADDRESS_TYPE_LABEL[a.type]}/><Pill tone={a.archivedAt?"warning":"neutral"}>{a.archivedAt?"Archyvuotas":OBJECT_STATUS_LABEL[a.status??"aktyvus"]}</Pill>{a.isPriority&&<Pill tone="warning"><Star className="size-3"/>Prioritetinis</Pill>}</div>
 </DialogHeader>
 <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
 <Section title="Pagrindinė informacija" icon={<Info className="size-4"/>}><dl className={grid}><Field label="Darbai" value={addressJobs.length}/><Field label="Nuotraukos" value={photoCount??missing}/><Field label="Laiptinių skaičius" value={a.entranceDetails?.length??a.entrances}/>{commonBuildingFloors(a)!==null&&<Field label="Bendras namo aukštų skaičius" value={commonBuildingFloors(a)??missing}/>}<Field label="Administratorius" value={propertyAdministratorLabel(a)||missing}/><Field label="Aptarnavimo pradžia" value={show(a.serviceStartedAt)}/><Field label="Aptarnavimo pabaiga" value={show(a.serviceEndedAt)}/>{a.type!=="teritorija"&&<Field label="Laiptinių valymas per savaitę" value={show(a.stairwellVisitsPerWeek)}/>}
 {a.type!=="laiptine"&&<Field label="Teritorijos valymas per savaitę" value={show(a.territoryVisitsPerWeek)}/>}<Field label="Teritorijos plotas" value={a.territoryAreaM2==null?missing:a.territoryAreaM2.toLocaleString("lt-LT")+" m²"}/>{a.territoryAreaOutdated&&<Field label="Ploto būsena" value="Senas plotas – reikia atnaujinti"/>}{a.territoryObservations&&<Field label="Pastebėjimai" value={a.territoryObservations}/>}</dl><TerritoryPlanToggle addressId={a.id} archived={Boolean(a.archivedAt)} readOnly/></Section>
 <Section title="Prieiga ir laiptinės" icon={<Lock className="size-4"/>}>
 {a.type!=="laiptine"&&<div className="rounded-lg bg-muted/40 p-3"><p className="mb-1 text-xs font-medium text-muted-foreground">Teritorijos prieiga{a.territoryEntranceNumber!=null?" · "+a.territoryEntranceNumber+" laiptinė":territory?territory.source==="firstEntrance"?" · 1 laiptinė":" · Individualus teritorijos kodas":""}</p>{territory?<AccessCode code={territory.code}/>:<p className="text-sm">{missing}</p>}</div>}
 {(a.entranceDetails??[]).map(r=><article key={r.number} className="min-w-0 space-y-3 rounded-lg border p-3"><strong className="block text-sm">{r.number} laiptinė</strong><dl className="grid min-w-0 grid-cols-1 items-start gap-3 sm:grid-cols-3"><Field label="Vanduo" value={show(r.waterLocation)}/><Field label="Įrankiai" value={show(r.toolLocation)}/><div className="min-w-0"><dt className="text-xs text-muted-foreground">Durų kodas</dt><dd className="mt-1 min-w-0 text-sm font-medium">{r.code?.trim()?<AccessCode code={r.code}/>:<span>Kodo nėra</span>}</dd></div>{r.instructions&&<div className="sm:col-span-3"><Field label="Instrukcijos" value={r.instructions}/></div>}{r.notes&&<div className="sm:col-span-3"><Field label="Pastabos" value={r.notes}/></div>}</dl></article>)}
 {!a.entranceDetails?.length&&a.type!=="teritorija"&&<p className="text-sm text-muted-foreground">Individualių laiptinių informacija neįvesta.</p>}
 {a.accessCode&&<div><p className="mb-1 text-xs text-muted-foreground">Ankstesnis bendras durų kodas</p><AccessCode code={a.accessCode}/></div>}
 </Section>
 <Section title="Vanduo, įrankiai ir instrukcijos" icon={<Droplets className="size-4"/>}><dl className={grid}><Field label="Bendra vandens vieta" value={show(a.waterLocation)}/><Field label="Bendra įrankių vieta" value={show(a.toolLocation)}/>{a.type!=="laiptine"&&<Field label="Teritorijos įrankių vieta" value={show(a.territoryToolsLocation)}/>}</dl><dl className="space-y-3"><Field label="Valymo instrukcijos" value={show(a.instructions)}/>{a.type!=="laiptine"&&<Field label="Teritorijos instrukcijos" value={show(a.territoryInstructions)}/>}<Field label="Objekto pastabos" value={show(a.notes)}/></dl></Section>
 <Section title="Darbuotojai ir grafikai" icon={<CalendarDays className="size-4"/>}><dl className={grid}>{a.type!=="teritorija"&&<Field label="Laiptinių darbuotojai" value={workers("laiptine")}/>}{a.type!=="laiptine"&&<Field label="Teritorijos darbuotojai" value={workers("teritorija")}/>}<Field label="Atsakingi vadybininkai (pagal laukiančius darbus)" value={managers}/></dl>{rules.length?rules.map(s=><article key={s.id} className="space-y-1 rounded-lg border p-3 text-sm break-words"><p className="font-semibold">{names([s.person_id])}</p><ServiceTypePill type={s.service_types.length===2?"abu":s.service_types[0]??""}/><p>{formatRecurrence(s)}</p>{s.stair_entrance_numbers?.length?<p>Laiptinės: {s.stair_entrance_numbers.join(", ")}</p>:null}<p>{travelModes[s.travel_mode]}{s.company_pass?" · įmonės nuolatinis":""}{s.pass_valid_until?" · iki "+s.pass_valid_until:""}{s.start_time?" · "+s.start_time:""}</p>{s.notes&&<p className="whitespace-pre-wrap">{s.notes}</p>}<p className="text-xs text-muted-foreground">{s.active?"Aktyvus":"Sustabdytas"} · nuo {s.start_date}</p></article>):<p className="text-sm text-muted-foreground">Grafikų nėra.</p>}</Section>
 <Section title="Vieta ir GPS" icon={<Building2 className="size-4"/>}><dl className={grid}><Field label="GPS vieta" value={a.gpsLocationConfirmed?"Patvirtinta":"Nepatvirtinta"}/><Field label="GPS apsauga" value={a.gpsProtectionEnabled?"Įjungta":"Išjungta"}/><Field label="Platuma" value={show(a.latitude)}/><Field label="Ilguma" value={show(a.longitude)}/></dl></Section>
 </div>
 <DialogFooter className="shrink-0 border-t px-5 py-3"><Button type="button" className="w-full min-h-11 sm:w-auto" variant="outline" onClick={onClose}>Uždaryti</Button></DialogFooter>
 </>;
}
