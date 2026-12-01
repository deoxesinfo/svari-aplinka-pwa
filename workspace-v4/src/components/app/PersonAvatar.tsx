import {UserRound} from "lucide-react";
import type {Person} from "@/lib/types";
export function PersonAvatar({person,size="md"}:{person:Person;size?:"md"|"lg"}){
 return <span aria-label={"Profilio nuotrauka: "+person.name} className={"grid shrink-0 place-items-center overflow-hidden rounded-full border bg-primary/10 text-primary "+(size==="lg"?"size-20":"size-11")}><UserRound className={size==="lg"?"size-10":"size-5"}/></span>;
}
export function PersonAvatarEditor({person}:{person:Person}){return <p className="text-xs text-muted-foreground">Darbuotojo nuotraukų įkėlimas bus įjungtas prijungus privačią Cloudflare R2 saugyklą.</p>;}
