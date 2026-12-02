import {Dialog,DialogContent,DialogTitle,DialogDescription,DialogFooter} from "@/components/ui/dialog";
import {Button} from "@/components/ui/button";
import {MapPinOff} from "lucide-react";
import {GPS_HELP} from "@/lib/object-gps-flow.mjs";
const guides=[
 {name:"Samsung / Galaxy",text:"Nustatymai → Vieta → įjunkite. Vieta → Programėlių leidimai → Chrome arba Samsung Internet → Leisti naudojant. Jei siūloma, įjunkite tikslią vietą.",url:"https://www.samsung.com/ae/support/mobile-devices/how-to-activate-my-location-and-change-settings-for-location-permissions/"},
 {name:"Android / Chrome",text:"Telefono nustatymuose įjunkite Vietą ir suteikite Chrome vietos leidimą. Chrome → svetainės informacija prie adreso → Leidimai → Vieta → Leisti. Arba Chrome → Nustatymai → Svetainių nustatymai → Vieta.",url:"https://support.google.com/chrome/answer/142065?co=GENIE.Platform%3DAndroid"},
 {name:"iPhone / Safari",text:"Nustatymai → Privatumas ir sauga → Vietos nustatymo paslaugos → įjunkite. Safari svetainės arba naudojamos naršyklės vietos leidimas → naudojant. Įjunkite tikslią vietą, jei rodoma. Svetainės nustatymuose leiskite vietos prieigą.",url:"https://support.apple.com/en-gb/guide/personal-safety/ips9bf20ad2f/web"}
];
export function GpsHelpDialog({code,onClose,onRetry,busy=false}:{code:string|null;onClose:()=>void;onRetry:()=>void;busy?:boolean}){
 return <Dialog open={Boolean(code)} onOpenChange={open=>{if(!open&&!busy)onClose()}}><DialogContent className="max-h-[90dvh] overflow-y-auto"><MapPinOff className="size-8 text-primary"/><DialogTitle>GPS patikra nepavyko</DialogTitle><DialogDescription>{GPS_HELP[code??""]??GPS_HELP.GPS_POSITION_UNAVAILABLE}</DialogDescription>
 <p className="text-sm">Šiam objektui įjungta GPS apsauga. Nuotraukoms ir darbų užbaigimui reikalinga vieta iki 50 m nuo objekto.</p>
 {code!=="GPS_OBJECT_PIN_REQUIRED"&&<div className="space-y-2">{guides.map(g=><details key={g.name} className="rounded-lg border p-3"><summary className="cursor-pointer text-sm font-semibold">{g.name}</summary><p className="mt-2 text-sm">{g.text}</p><a className="mt-2 inline-block text-sm text-primary underline" href={g.url} target="_blank" rel="noopener noreferrer">Oficiali instrukcija</a></details>)}<p className="text-xs text-muted-foreground">Meniu pavadinimai priklauso nuo telefono ir programinės įrangos versijos. Programėlė pati negali įjungti telefono lokacijos.</p></div>}
 <DialogFooter><Button variant="outline" disabled={busy} onClick={onClose}>Atšaukti</Button><Button disabled={busy} onClick={onRetry}>Bandyti dar kartą</Button></DialogFooter></DialogContent></Dialog>;
}
