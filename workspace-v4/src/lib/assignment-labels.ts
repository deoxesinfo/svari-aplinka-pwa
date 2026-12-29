export const DAYS=["Pr","An","Tr","Kt","Pn","Št","Sk"] as const;
export const travelModes={self:"Vyksta savarankiškai",public:"Viešasis transportas",company:"Įmonės automobilis"} as const;
export const formatDays=(days:number[])=>days.map(d=>DAYS[d-1]).join(", ");

export function formatRecurrence(r:{recurrence:"once"|"weekly"|"biweekly"|"monthly";single_date:string|null;start_date:string;service_types:("laiptine"|"teritorija"|"kita")[];stair_days:number[];yard_days:number[]}){
 if(r.recurrence==="once")return "Vienkartinis – "+r.single_date;
 if(r.recurrence==="monthly")return "Kas mėnesį · "+Number(r.start_date.slice(-2))+" d. (nuo "+r.start_date+")";
 const days=[r.service_types.includes("laiptine")?"Laiptinės: "+formatDays(r.stair_days):"",r.service_types.includes("teritorija")?"Teritorija: "+formatDays(r.yard_days):"",r.service_types.includes("kita")?"Kitas darbas: "+formatDays(r.yard_days):""].filter(Boolean).join(" · ");
 return (r.recurrence==="biweekly"?"Kas dvi savaites (nuo "+r.start_date+") · ":"Kiekvieną savaitę · ")+days;
}
