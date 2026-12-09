// Presentation only: never changes reminder state or schedules.
function nextDue(row){const ms=row?.enabled===0||!row?.nextDue?NaN:Date.parse(row.nextDue);return Number.isFinite(ms)?ms:Infinity;}
export function orderedReminderLinks(links,rows){
 const byId=new Map(rows.map(row=>[row.id,row]));
 // Stable order on equal dates, disabled or unscheduled cards at the end.
 return [...links].sort((a,b)=>{const x=nextDue(byId.get(a.id)),y=nextDue(byId.get(b.id));return x===y?0:x<y?-1:1;});
}
export function toggleReminderCard(openId,id){return openId===id?null:id;}
export function reminderCardSummary(row,now){
 if(row?.enabled===0)return {tone:"neutral",label:"Sustabdyta"};
 const due=nextDue(row);
 if(due<=now)return {tone:"due",label:"Laikas atnaujinti"};
 if(Number.isFinite(due))return {tone:"scheduled",label:"Priminimas suplanuotas"};
 return {tone:"neutral",label:"Atnaujinimas dar nepažymėtas"};
}
