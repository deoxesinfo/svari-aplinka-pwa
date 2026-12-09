import type {ReactNode} from "react";
import {MapPin,UserRound,User,Clock3} from "lucide-react";
import {Pill,ServiceTypePill} from "./ui-bits";
import {ADDRESS_TYPE_LABEL,PERSON_ROLE_LABEL,PERSON_POSITION_LABEL,type AddressType,type PersonRole,type PersonPosition} from "@/lib/types";
export type CalendarDisplayMode="diena"|"savaite"|"menuo";
export function CalendarModeSwitch({mode,onChange}:{mode:CalendarDisplayMode;onChange:(mode:CalendarDisplayMode)=>void}){
 return <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1" role="group" aria-label="Kalendoriaus rodinys">{(["diena","savaite","menuo"] as const).map(m=><button key={m} type="button" onClick={()=>onChange(m)} aria-pressed={mode===m} className={"min-h-10 rounded-lg px-1 text-sm font-semibold transition-colors "+(mode===m?"bg-primary text-primary-foreground shadow-sm":"text-muted-foreground hover:bg-card")}>{m==="diena"?"Diena":m==="savaite"?"Savaitė":"Mėnuo"}</button>)}</div>;
}
type PersonnelIdentity={name:string;employeeCode?:string;role?:PersonRole;position?:PersonPosition;positionTitle?:string;showPersonnelGroup?:boolean;status?:string};
export function PersonnelIdentity({person:p,avatar,children}:{person:PersonnelIdentity;avatar?:ReactNode;children?:ReactNode}){
 const position=p.position==="valytojas_kiemsargis"?PERSON_POSITION_LABEL.valytojas_kiemsargis:p.positionTitle?.trim()||(p.position===""?"":PERSON_POSITION_LABEL[p.position||(p.role==="vadybininkas"?"vadybininkas":"kita")]);
 const group=p.showPersonnelGroup!==false&&p.role?PERSON_ROLE_LABEL[p.role]:undefined;
 const status=p.status?({aktyvus:"Aktyvus",atostogos:"Atostogauja",nebedirba:"Nebedirba",kandidatas:"Kandidatas"} as Record<string,string>)[p.status]:undefined;
 return <div className="flex min-w-0 items-start gap-3">{avatar??<span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full border bg-primary/10 text-primary"><UserRound className="size-5"/></span>}<div className="min-w-0 flex-1 space-y-1"><p className="break-words text-base font-semibold leading-snug">{p.name}</p>{p.employeeCode&&<p className="text-xs text-muted-foreground">Darbuotojo kodas: {p.employeeCode}</p>}<div className="flex flex-wrap gap-1.5">{position&&<Pill>{position}</Pill>}{group&&<Pill>{group}</Pill>}{status&&<Pill tone={p.status==="aktyvus"?"success":p.status==="nebedirba"?"danger":"neutral"}>{status}</Pill>}</div>{children}</div></div>;
}
export function AddressIdentity({street,city,title}:{street:string;city?:string;title?:ReactNode}){
 return <div className="min-w-0 flex-1">{title??<p className="break-words text-base font-semibold text-foreground">{street}</p>}{city&&<p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground"><MapPin className="size-4 shrink-0"/><span className="min-w-0 break-words">{city}</span></p>}</div>;
}
export function AddressService({type}:{type:string}){return <ServiceTypePill type={type} label={ADDRESS_TYPE_LABEL[type as AddressType]}/>;}

export function JobIdentity({street,city,done=false}:{street?:string;city?:string;done?:boolean}){
 return <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5"><span className={"break-words font-semibold text-foreground group-hover:text-primary"+(done?" line-through decoration-muted-foreground/50":"")}>{street||"Adresas nepasiekiamas"}</span>{city&&<span className="text-sm text-muted-foreground">{city}</span>}</div>;
}
export function JobWorker({worker}:{worker?:string}){return <span className="inline-flex items-center gap-1"><User className="size-3.5"/>{worker||"Nepriskirta"}</span>;}
export function JobStatusPill({status,overdue=false}:{status:string;overdue?:boolean}){return <Pill tone={status==="atlikta"?"success":overdue?"warning":"neutral"}>{status==="atlikta"?"Atlikta":overdue?"Vėluoja":status==="laukia"?"Laukia":status}</Pill>;}
export function JobDateLine({date,startTime}:{date?:string;startTime?:string}){return date?<span className="inline-flex items-center gap-1"><Clock3 className="size-3.5"/>{date}{startTime?" · "+startTime:""}</span>:null;}
