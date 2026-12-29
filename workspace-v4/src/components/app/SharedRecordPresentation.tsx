import type {ReactNode} from "react";
import {MapPin,UserRound,User,Clock3,Check,AlertTriangle,Star,Camera,MessageSquare,ChevronRight,RotateCw,X} from "lucide-react";
import {cn} from "@/lib/utils";
import {Button} from "@/components/ui/button";
import {fmtShort,overdueLabel} from "@/lib/dates";
import {isCancelledJob} from "@/lib/job-day-outcomes.mjs";
import {Pill,ServiceTypePill} from "./ui-bits";
import {ADDRESS_TYPE_LABEL,PERSON_ROLE_LABEL,PERSON_POSITION_LABEL,type AddressType,type PersonRole,type PersonPosition} from "@/lib/types";
export type CalendarDisplayMode="diena"|"savaite"|"menuo";
export function CalendarModeSwitch({mode,onChange}:{mode:CalendarDisplayMode;onChange:(mode:CalendarDisplayMode)=>void}){
 return <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1" role="group" aria-label="Planavimo rodinys">{(["diena","savaite","menuo"] as const).map(m=><button key={m} type="button" onClick={()=>onChange(m)} aria-pressed={mode===m} className={"min-h-10 rounded-lg px-1 text-sm font-semibold transition-colors "+(mode===m?"bg-primary text-primary-foreground shadow-sm":"text-muted-foreground hover:bg-card")}>{m==="diena"?"Diena":m==="savaite"?"Savaitė":"Mėnuo"}</button>)}</div>;
}
type PersonnelIdentity={name:string;employeeCode?:string;role?:PersonRole;position?:PersonPosition;positionTitle?:string;showPersonnelGroup?:boolean;status?:string};
export function PersonnelIdentity({person:p,avatar,children,driverLicense=false}:{person:PersonnelIdentity;avatar?:ReactNode;children?:ReactNode;driverLicense?:boolean}){
 const position=p.position==="valytojas_kiemsargis"?PERSON_POSITION_LABEL.valytojas_kiemsargis:p.positionTitle?.trim()||(p.position===""?"":PERSON_POSITION_LABEL[p.position||(p.role==="vadybininkas"?"vadybininkas":"kita")]);
 const group=p.showPersonnelGroup!==false&&p.role?PERSON_ROLE_LABEL[p.role]:undefined;
 const status=p.status?({aktyvus:"Aktyvus",atostogos:"Atostogauja",nebedirba:"Nebedirba",kandidatas:"Kandidatas"} as Record<string,string>)[p.status]:undefined;
 return <div className="flex min-w-0 items-start gap-3">{avatar??<span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full border bg-primary/10 text-primary"><UserRound className="size-5"/></span>}<div className="min-w-0 flex-1 space-y-1"><p className="break-words text-base font-semibold leading-snug">{p.name}</p>{p.employeeCode&&<p className="text-xs text-muted-foreground">Darbuotojo kodas: {p.employeeCode}</p>}<div className="flex flex-wrap gap-1.5">{position&&<Pill>{position}</Pill>}{group&&<Pill>{group}</Pill>}{driverLicense&&<Pill className="bg-blue-100 text-blue-800">Teisės</Pill>}{status&&<Pill tone={p.status==="aktyvus"?"success":p.status==="nebedirba"?"danger":"neutral"}>{status}</Pill>}</div>{children}</div></div>;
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

// Original job-card heading, rendered by every authorized data adapter.
export function JobCardHeading({job,street,city,done,overdue,overdueCard,calendarOutcome,showDate,today,priorityObject,managerName,photoCount=null,commentCount,pending=false,serviceBadge}:{job:any;serviceBadge:ReactNode;street?:string;city?:string;done:boolean;overdue:boolean;overdueCard:boolean;calendarOutcome?:string;showDate?:boolean;today:string;priorityObject?:boolean;managerName?:string;photoCount?:number|null;commentCount?:number;pending?:boolean}){return <>
          <span aria-hidden="true" className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border-2",
            done?"border-primary bg-primary text-primary-foreground":"border-input text-transparent")}>
            <Check className="size-4"/>
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <JobIdentity street={street} city={city} done={done}/>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {serviceBadge}{job.type==="kita"&&job.jobName&&<span className="font-semibold text-sm">{job.jobName}</span>}
              {overdue&&!calendarOutcome&&<Pill tone="warning"><AlertTriangle className="size-3"/>{overdueLabel(job.date,today)} · {fmtShort(job.date)}</Pill>}
              {overdueCard?<span className="inline-flex items-center gap-1 rounded-full bg-[#ffead4] px-2 py-1 text-xs font-semibold text-[#9a4108]"><Clock3 className="size-3"/>Vėluojantis (nuo {fmtShort(job.date)})</span>:showDate&&(!overdue||calendarOutcome)&&<Pill>{fmtShort(job.date)}</Pill>}
              {priorityObject&&<Pill tone="warning"><Star className="size-3"/>Prioritetinis objektas</Pill>}
              {job.priority==="auksta"&&!done&&<Pill tone="danger">Skubu</Pill>}
              {job.inspection==="patikrinta"&&<Pill tone="success">Patikrinta</Pill>}
              {job.inspection==="taisyti"&&<Pill tone="danger">Reikia taisyti</Pill>}
              {/* Legacy follow-ups retain their history; do not add a second redundant „Taisymas“ badge. */}
              {job.archivedAt&&<Pill>{isCancelledJob(job)?"Atšaukta":"Archyvuota"}</Pill>}{calendarOutcome==="missed"&&<Pill tone="danger">Neatlikta</Pill>}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <JobWorker worker={job.worker}/>
              {managerName&&<span className="inline-flex items-center gap-1 text-primary"><User className="size-3.5"/>Vadyba: {managerName}</span>}
              <span className="inline-flex items-center gap-1"><Camera className="size-3.5"/>Nuotr. {photoCount===null?"–":photoCount}</span>
              <span className="inline-flex items-center gap-1"><MessageSquare className="size-3.5"/>{commentCount??"–"}</span>
              {done&&<span className="inline-flex items-center gap-1 text-primary"><Check className="size-3.5"/>{job.tabelisCompletion?.partialEntrances||job.tabelisCompletion?.partialTerritory?"Dalinai atlikta":"Atlikta"}</span>}{pending&&<span role="status" className="text-xs text-muted-foreground">Saugoma…</span>}
            </div>
          </div>
          <ChevronRight aria-hidden="true" className="mt-2 size-5 shrink-0 text-muted-foreground"/>

</>;}
export function CalendarOutcomeButtons({overdueCard,disabled,complete,missed,cancel,cancelDisabled,missedDisabled=false,completeDisabled=false,completeTitle="Atlikta"}:{overdueCard:boolean;disabled:boolean;complete?:()=>void;missed?:()=>void;cancel?:()=>void;cancelDisabled?:boolean;missedDisabled?:boolean;completeDisabled?:boolean;completeTitle?:string}){
 const count=Number(!!complete)+Number(!!missed)+Number(!!cancel);
 if(!count)return null;
 return <div className={cn("grid gap-2",count===3?"grid-cols-3":count===2?"grid-cols-2":"grid-cols-1")}>
 {complete&&<Button type="button" className={cn("min-h-11 justify-center bg-[#d0efde] text-[#155b3c] hover:bg-[#bfe6d1]",(overdueCard||count===3)&&"gap-1 px-1 text-xs sm:text-sm")} disabled={disabled||completeDisabled} title={completeTitle} onClick={complete}><Check/>Atlikta</Button>}
 {missed&&<Button type="button" className={cn("min-h-11 justify-center bg-[#fbe4e9] text-[#a73b50] hover:bg-[#f5d6df]",(overdueCard||count===3)&&"gap-1 px-1 text-xs sm:text-sm")} disabled={disabled||missedDisabled} onClick={missed}><RotateCw/>Neatlikta</Button>}
 {cancel&&<Button type="button" variant="outline" className="min-h-11 justify-center gap-1 px-1 text-xs bg-[#edf0ef] text-[#485753] sm:text-sm" disabled={cancelDisabled??disabled} onClick={cancel}><X className="size-4"/>Atšaukti</Button>}
 </div>;
}

// Identical personnel card geometry; only authorized content/actions are supplied.
export function PersonnelCard({toolbar,identity,actions,children}:{toolbar?:ReactNode;identity:ReactNode;actions?:ReactNode;children?:ReactNode}){return <article className="card-surface p-4">{toolbar&&<div className="mb-2 flex flex-wrap items-center justify-between gap-2">{toolbar}</div>}<div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">{identity}{actions&&<div className="grid grid-cols-2 gap-2 pt-1 sm:flex sm:items-start sm:justify-end sm:pt-0">{actions}</div>}</div>{children}</article>;}
export function InspectionSummary({checked,repair}:{checked:number;repair:number}){return <div className="mb-4 flex flex-wrap gap-2"><Pill tone="success">{checked} patikrinta</Pill><Pill tone="danger">{repair} reikia taisyti</Pill></div>;}
