import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {inflateSync} from "node:zlib";
import {entranceOptions,entranceFieldsForSave} from "../src/lib/address-fields.mjs";
import {rasterizeIcon,iconSizes} from "../../scripts/app-icons.mjs";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
test("V4.5 blank entrance selection is not silently coerced; zero and 1–10 valid; legacy values preserved",()=>{
 assert.deepEqual(entranceOptions(),[0,1,2,3,4,5,6,7,8,9,10]);
 assert.equal(entranceFieldsForSave("abu","","",undefined),null);
 for(let n=0;n<=10;n++)assert.deepEqual(entranceFieldsForSave("laiptine",String(n),"abc",undefined),{entrances:n,accessCode:"abc"});
 for(const x of ["-1","11","NaN","1.5"])assert.equal(entranceFieldsForSave("abu",x,"",undefined),null);
 assert.deepEqual(entranceOptions(15),[0,1,2,3,4,5,6,7,8,9,10,15]);
 assert.deepEqual(entranceFieldsForSave("abu","15","abc",{entrances:15}),{entrances:15,accessCode:"abc"});
});
test("V4.5.35 all cleaning types share editable entrance rows; legacy helper remains compatible",()=>{
 assert.deepEqual(entranceFieldsForSave("teritorija","","draft",{entrances:3,accessCode:"existing"}),{entrances:3,accessCode:"existing"});
 const f=read("../src/components/app/forms.tsx");
 assert.doesNotMatch(f,/disabled=\{v\.type==="teritorija"\}/);
 assert.match(f,/Pridėti laiptinę/);
 assert.match(f,/className="sa-address-dates grid min-w-0 gap-2"/);assert.match(f,/Aptarnavimo pradžia/);assert.match(f,/Aptarnavimo pabaiga/);
 assert.match(f,/normalizeEntranceDetails\(rows\)/);
 assert.match(read("../src/lib/types.ts"),/teritorija: "Teritorija"/);
});
test("responsive date pairs and storage meters use width-safe layout and truthful unknown-state labels",()=>{
 const css=read("../src/styles.css"),g=read("../src/components/app/JobPhotoGallery.tsx");
 assert.match(css,/\.sa-address-pair\{display:grid;grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)/);
 assert.match(css,/\.sa-address-dates input\[type=date\]\{[^}]*min-width:0;max-width:100%/);
 assert.match(css,/@media\(max-width:300px\)/);
 assert.match(g,/<StorageMeter title=\{monitor\?"R2 · organizacijos failai":"Failų saugykla"\} bytes=\{summary\.usage\?\.r2OrganizationBytes\} limit=\{10000000000\} reference\/>/);
 assert.match(g,/<StorageMeter title=\{monitor\?"D1 · šios DB dydis":"Duomenų bazė"\} bytes=\{summary\.usage\?\.d1Bytes\} limit=\{500000000\}\/>/);
 assert.match(g,/const monitor=resourceMonitor&&session\.role==="admin"/);
 assert.match(g,/10 GB orientyro/);
 assert.match(g,/Užimtumo patvirtinti nepavyko/);
 assert.doesNotMatch(g,/Liko pagal R2|R2 · ŠA|D1 · Duomenų|Fizinis R2 nuskaitymas/);
});
test("approved icon renders all PNG variants, same PWA identity, maskable safe circle",()=>{
 const svg=read("../../site/icon.svg"),m=JSON.parse(read("../../site/manifest.webmanifest"));
 assert.equal(m.id,"/");assert.equal(m.scope,"/");assert.equal(m.start_url,"/");
 for(const [file,[size,scale]] of Object.entries(iconSizes)){
  const png=rasterizeIcon(svg,size,scale);assert.equal(png.subarray(1,4).toString(),"PNG");assert.equal(png.readUInt32BE(16),size);assert.equal(png.readUInt32BE(20),size);
  const data=inflateSync(png.subarray(41,41+png.readUInt32BE(33)));
  let white=0;for(let y=0;y<size;y++)for(let x=0;x<size;x++){const pos=y*(size*3+1)+1+x*3;if(data[pos]>200){white++;if(scale<1)assert.ok(Math.hypot(x+.5-size/2,y+.5-size/2)<=size*.4);}}
  assert.ok(white>size*size*.05);
  if(file.startsWith("icon-v45"))assert.ok(m.icons.some(i=>i.src==="/"+file));
 }
 for(const html of [read("../../site/index.html"),read("../index.html")]){assert.match(html,/apple-touch-icon-v45\.png/);assert.match(html,/favicon-v45\.png/);}
 assert.match(read("../../scripts/build.mjs"),/await writeAppIcons\(out\)/);
});
