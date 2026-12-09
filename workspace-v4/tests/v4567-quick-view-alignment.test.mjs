import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const s=readFileSync(new URL("../src/components/app/AddressQuickView.tsx",import.meta.url),"utf8");
test("entrance code aligns with water and tools; no edit or destructive control",()=>{const block=s.slice(s.indexOf("{(a.entranceDetails??[]).map"),s.indexOf("{!a.entranceDetails?.length"));assert.ok(block.includes("grid-cols-1 items-start gap-3 sm:grid-cols-3"));assert.ok(block.indexOf('label="Vanduo"')<block.indexOf('label="Įrankiai"'));assert.ok(block.indexOf('label="Įrankiai"')<block.indexOf(">Durų kodas</dt>"));assert.ok(block.includes('<dd className="mt-1 min-w-0 text-sm font-medium">'));assert.ok(block.includes('<span>Kodo nėra</span>'));assert.ok(block.includes('<AccessCode code={r.code}/>'));assert.ok(!/onEdit|onRemove|<input\b|\bmutate\s*\(/.test(block));});
