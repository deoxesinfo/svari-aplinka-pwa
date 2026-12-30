import {useId,useState,type ReactNode} from "react";
import {ChevronDown,type LucideIcon} from "lucide-react";
// Presentation only: keep children mounted so forms and in-flight operations survive collapse.
export function CompactSettingsCard({title,subtitle,icon:Icon,children,className="",tone="neutral",onExpand}:{title:string;subtitle:string;icon:LucideIcon;children:ReactNode;className?:string;tone?:"neutral"|"active"|"warning";onExpand?:()=>void}){
 const [expanded,setExpanded]=useState(false),bodyId=useId();
 return <section className={"card-surface overflow-hidden "+className}>
  <h2><button type="button" className="flex w-full min-w-0 items-center gap-3 rounded-lg p-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:p-4" aria-expanded={expanded} aria-controls={bodyId} onClick={()=>{if(!expanded)onExpand?.();setExpanded(!expanded)}}>
   <Icon className="size-5 shrink-0" aria-hidden="true"/>
   <span className="min-w-0 flex-1 space-y-1"><strong className="block break-words">{title}</strong><span className={"block break-words text-xs font-medium "+(tone==="active"?"text-primary":tone==="warning"?"text-destructive":"text-muted-foreground")}>{subtitle}</span></span>
   <ChevronDown className={"size-5 shrink-0 text-muted-foreground transition-transform "+(expanded?"rotate-180":"")} aria-hidden="true"/>
  </button></h2>
  <div id={bodyId} hidden={!expanded} className="space-y-3 border-t px-3 pb-4 pt-3 sm:px-4">{children}</div>
 </section>;
}
