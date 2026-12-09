import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {pushAccordionSummary} from "../src/lib/push-accordion-summary.mjs";
const read=p=>readFileSync(new URL("../src/"+p,import.meta.url),"utf8");
test("subscription summary reflects actual readiness, never claims delivery",()=>{
 const base={data:{enabled:true,registered:false},active:false,match:null,hasLocal:false,needsRepair:false,busy:false};
 assert.equal(pushAccordionSummary({...base,data:null}).label,"Prenumeratos būsena nepatvirtinta");
 assert.equal(pushAccordionSummary({...base,data:{enabled:false}}).label,"Push siuntimas neaktyvuotas");
 assert.equal(pushAccordionSummary(base).label,"Pranešimai neįjungti");
 const subscribed={...base,data:{enabled:true,registered:true},active:true,hasLocal:true};
 assert.equal(pushAccordionSummary(subscribed).tone,"active");
 for(const changes of [{match:false},{needsRepair:true},{active:false}])assert.equal(pushAccordionSummary({...subscribed,...changes}).tone,"warning");
 assert.equal(pushAccordionSummary({...subscribed,busy:true}).tone,"neutral");
});
test("both settings sections default closed; stable accessible controls preserve mounted children",()=>{
 const card=read("components/app/CompactSettingsCard.tsx");
 for(const s of ["useState(false)","useId()","aria-expanded={expanded}","aria-controls={bodyId}","hidden={!expanded}","{children}",'type="button"'])assert.ok(card.includes(s),s);
 const page=read("routes/people-candidate.tsx");
 for(const s of ['title="Darbo skelbimų nuorodos"','onSubmit={addAd}','value={adTitle}','value={adUrl}','value={adNotes}','Pridėti nuorodą','url.protocol!=="https:"'])assert.ok(page.includes(s),s);
 const push=read("components/app/PushDeviceSettings.tsx");
 for(const s of ['compact=false','title="Pranešimai telefone"','subtitle={summary.label}','action:"subscribe"','action:"unsubscribe"','action:"test"','toggle(true)','copyDiagnostic()','navigator.serviceWorker','{content}'])assert.ok(push.includes(s),s);
 assert.ok(read("components/app/AdReminderCards.tsx").includes("<PushDeviceSettings compact/>"));
});
