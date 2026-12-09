import {normalizeSourceRows} from "./access-import.mjs";
// Bounded read-only OOXML reader. Only the original workbook's values are read, never formulas/macros.
const decoder=new TextDecoder("utf-8",{fatal:true});
const xml=(s:string)=>{const d=new DOMParser().parseFromString(s,"application/xml");if(d.getElementsByTagName("parsererror").length||/<!DOCTYPE/i.test(s))throw Error("XLSX_INVALID");return d;};
const nodes=(d:Document|Element,n:string)=>Array.from(d.getElementsByTagNameNS("*",n));
async function entries(file:File){
 if(file.size<22||file.size>2*1024*1024)throw Error("XLSX_SIZE");
 const data=new Uint8Array(await file.arrayBuffer()),v=new DataView(data.buffer),u16=(p:number)=>v.getUint16(p,true),u32=(p:number)=>v.getUint32(p,true);
 let e=-1;for(let i=data.length-22;i>=Math.max(0,data.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===data.length){e=i;break;}
 if(e<0||u16(e+4)||u16(e+6)||u16(e+8)!==u16(e+10)||u16(e+10)>200)throw Error("XLSX_INVALID");
 const index=new Map<string,{off:number,len:number,size:number,method:number}>();let offset=u32(e+16);
 for(let i=0;i<u16(e+10);i++){
  if(offset+46>e||u32(offset)!==0x02014b50||u16(offset+8)&1)throw Error("XLSX_INVALID");
  const len=u32(offset+20),size=u32(offset+24),nameLen=u16(offset+28),extra=u16(offset+30),comment=u16(offset+32),local=u32(offset+42),method=u16(offset+10);
  const end=offset+46+nameLen+extra+comment;if(end>e||local+30>data.length||u32(local)!==0x04034b50)throw Error("XLSX_INVALID");
  const name=decoder.decode(data.subarray(offset+46,offset+46+nameLen)),off=local+30+u16(local+26)+u16(local+28);
  if(off+len>data.length||index.has(name))throw Error("XLSX_INVALID");
  index.set(name,{off,len,size,method});offset=end;
 }
 let expanded=0;
 return async(name:string,optional=false)=>{
  const x=index.get(name);if(!x){if(optional)return "";throw Error("XLSX_INVALID");}
  if(x.size>3*1024*1024||expanded+x.size>8*1024*1024)throw Error("XLSX_SIZE");
  const input=data.slice(x.off,x.off+x.len);let output:Uint8Array;
  if(x.method===0)output=input;
  else if(x.method===8){const rd=new Blob([input]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();const bytes=new Uint8Array(x.size);let pos=0;try{for(;;){const {done,value}=await rd.read();if(done)break;if(pos+value.length>bytes.length){await rd.cancel();throw Error("XLSX_SIZE");}bytes.set(value,pos);pos+=value.length;}if(pos!==x.size)throw Error("XLSX_INVALID");output=bytes;}finally{rd.releaseLock();}}
  else throw Error("XLSX_INVALID");
  if(output.length!==x.size)throw Error("XLSX_INVALID");expanded+=output.length;return decoder.decode(output);
 };
}
export async function readAccessWorkbook(file:File){
 const read=await entries(file),book=xml(await read("xl/workbook.xml")),rels=xml(await read("xl/_rels/workbook.xml.rels"));
 const relation=new Map(nodes(rels,"Relationship").map(r=>[r.getAttribute("Id"),r.getAttribute("Target")]));
 const sharedRaw=await read("xl/sharedStrings.xml",true),shared=sharedRaw?nodes(xml(sharedRaw),"si").map(s=>nodes(s,"t").map(t=>t.textContent??"").join("")):[];
 const sheets=[];
 for(const s of nodes(book,"sheet")){
  const name=s.getAttribute("name")??"",id=s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships","id"),target=relation.get(id);
  if(!target||!/^\/?(?:xl\/)?worksheets\/sheet\d+\.xml$/.test(target))throw Error("XLSX_INVALID");
  const path=target.startsWith("/")?target.slice(1):target.startsWith("xl/")?target:"xl/"+target;
  const rows=[];
  for(const r of nodes(xml(await read(path)),"row")){
   const cells:Record<string,string>={};
   for(const c of nodes(r,"c")){
    const col=/^[A-H](?=\d+$)/.exec(c.getAttribute("r")??"")?.[0];if(!col||nodes(c,"f").length)continue;
    const type=c.getAttribute("t")??"n",raw=nodes(c,"v")[0]?.textContent??"";
    let value=type==="s"?shared[Number(raw)]:type==="inlineStr"?nodes(c,"t").map(t=>t.textContent??"").join(""):raw;
    if(type==="n"&&/^-?\d+\.0+$/.test(value))value=value.replace(/\.0+$/,"");
    if(typeof value==="string"&&value.trim())cells[col]=value.trim();
   }
   if(Object.keys(cells).length)rows.push({row:r.getAttribute("r")??"",cells});
  }
  sheets.push({name,rows});
 }
 if(sheets.length!==7||!sheets.some(s=>s.name.toLocaleLowerCase("lt").includes("kodai")))throw Error("XLSX_UNEXPECTED_TABS");
 return normalizeSourceRows(sheets);
}
