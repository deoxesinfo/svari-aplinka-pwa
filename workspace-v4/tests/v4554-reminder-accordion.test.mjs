import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {orderedReminderLinks,toggleReminderCard,reminderCardSummary} from "../src/lib/reminder-accordion.mjs";
const now=Date.parse("2026-12-09T10:00:00Z");
test("sort by earliest active reminder, stable ties and unscheduled/disabled last, without mutation",()=>{
 const links=["late","disabled","none","due","first","same","invalid"].map(id=>({id}));
 const rows=[{id:"late",enabled:1,nextDue:"2026-12-11T00:00:00Z"},{id:"disabled",enabled:0,nextDue:"2026-12-01T00:00:00Z"},{id:"due",enabled:1,nextDue:"2026-12-09T09:00:00Z"},{id:"first",enabled:1,nextDue:"2026-12-09T11:00:00Z"},{id:"same",enabled:1,nextDue:"2026-12-09T11:00:00Z"},{id:"invalid",enabled:1,nextDue:"invalid"}];
 assert.deepEqual(orderedReminderLinks(links,rows).map(x=>x.id),["due","first","same","late","disabled","none","invalid"]);
 assert.deepEqual(links.map(x=>x.id),["late","disabled","none","due","first","same","invalid"]);
 assert.deepEqual(orderedReminderLinks(links,[]),links);
});
test("one open card at a time, repeat closes; status colors reflect actual due time",()=>{
 assert.equal(toggleReminderCard(null,"a"),"a");assert.equal(toggleReminderCard("a","b"),"b");assert.equal(toggleReminderCard("b","b"),null);
 assert.equal(reminderCardSummary(undefined,now).tone,"neutral");assert.equal(reminderCardSummary({enabled:0,nextDue:"2026-12-01"},now).label,"Sustabdyta");
 assert.equal(reminderCardSummary({enabled:1,nextDue:new Date(now).toISOString()},now).tone,"due");
 assert.equal(reminderCardSummary({enabled:1,nextDue:new Date(now+60000).toISOString()},now).tone,"scheduled");
});
test("accordion keeps existing controls mounted and preserves notification navigation, confirmations and actions",()=>{
 const s=readFileSync(new URL("../src/components/app/AdReminderCards.tsx",import.meta.url),"utf8");
 for(const marker of ['useState<string|null>(null)','aria-expanded={expanded}','aria-controls={"skelbimas-body-"+link.id}','hidden={!expanded}','setExpandedId(target)','sa-notification-open','scrollIntoView','<PushDeviceSettings compact/>','onOpen={()=>{if(link.active!==false){opened.current=link.id;away.current=false}}}','Priminimo nustatymai','Atnaujinimų istorija','action:"configure"','action:"confirmed"','action:"snooze"','action:"schedule"','action:"clear_history"','onClick={onRemove}','vilniusInstant(dateTime)','REMINDER_READBACK_MISMATCH','Kopijuoti diagnostiką','[15,30,60]','Kitas priminimas:'])assert.ok(s.includes(marker),marker);
});
