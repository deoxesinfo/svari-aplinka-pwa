import {limits,inspectImage} from "./photo-format.mjs";
// All original bytes stay on the device. Only newly encoded, structurally checked rasters are returned.
export function imageInputAllowed(file){
 return !!file&&Number.isSafeInteger(file.size)&&file.size>0&&file.size<=limits.input&&
 (!file.type||file.type.startsWith("image/")||file.type==="application/octet-stream"&&/\.(heic|heif|jpg|jpeg|png|webp)$/i.test(file.name||""));
}
export function photoPreparationMessage(code){
 const messages={PHOTO_INPUT_INVALID:"Pasirinkite nuotrauką iki 30 MiB.",PHOTO_DECODE_FAILED:"Nepavyko nuskaityti kameros nuotraukos. Jei naudojate iPhone, pabandykite Kamera → Formatai → Labiausiai suderinamas ir fotografuokite iš naujo.",PHOTO_DIMENSIONS_INVALID:"Nuotraukos raiška per didelė arba netinkama. Pasirinkite mažesnę nuotrauką.",PHOTO_ENCODE_FAILED:"Nepavyko paruošti WebP nuotraukos. Pabandykite nufotografuoti dar kartą."};
 return messages[code]||"Nepavyko paruošti nuotraukos. Pabandykite fotografuoti dar kartą.";
}
export async function withDecodedPhoto(file,decoders,process){
 if(!imageInputAllowed(file))throw Error("PHOTO_INPUT_INVALID");
 let decoded=false,lastProcess;
 for(const decode of decoders){
  let src;try{src=await decode(file);if(!src)continue;decoded=true;return await process(src);}
  catch(e){if(src)lastProcess=e;}finally{try{src?.close?.()}catch{}}
 }
 throw Error(decoded?(lastProcess?.message==="PHOTO_DIMENSIONS_INVALID"?"PHOTO_DIMENSIONS_INVALID":"PHOTO_ENCODE_FAILED"):"PHOTO_DECODE_FAILED");
}
async function fromBlob(canvas,mime,quality){
 if(typeof canvas.toBlob!=="function")return null;
 return new Promise(resolve=>{let settled=false;const finish=b=>{if(settled)return;settled=true;clearTimeout(timer);resolve(b)};const timer=setTimeout(()=>finish(null),8000);try{canvas.toBlob(finish,mime,quality)}catch{finish(null)}});
}
function fromDataURL(canvas,mime,quality,max){
 try{
  const url=canvas.toDataURL(mime,quality),prefix="data:"+mime+";base64,";
  if(typeof url!=="string"||!url.startsWith(prefix)||url.length>prefix.length+Math.ceil(max/3)*4)return null;
  const raw=atob(url.slice(prefix.length));if(!raw.length||raw.length>max)return null;
  return new Blob([Uint8Array.from(raw,c=>c.charCodeAt(0))],{type:mime});
 }catch{return null}
}
// Only called on newly rasterized canvas output, never on a selected original file.
function ascii(bytes,start,n){return String.fromCharCode(...bytes.subarray(start,start+n));}
function join(parts){const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length}return out;}
function cleanWebp(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(bytes.length<20||ascii(bytes,0,4)!=="RIFF"||ascii(bytes,8,4)!=="WEBP"||v.getUint32(4,true)!==bytes.length-8)throw Error("PHOTO_FORMAT_INVALID");
 const chunks=[];let pos=12,flags=0;
 while(pos+8<=bytes.length){
  const name=ascii(bytes,pos,4),n=v.getUint32(pos+4,true),end=pos+8+n+(n%2);
  if(end>bytes.length)throw Error("PHOTO_FORMAT_INVALID");
  if(name==="EXIF"||name==="XMP "){flags|=name==="EXIF"?8:4;}
  else{
   // Never strip animation to make an invalid animated image look valid.
   if(!["VP8X","VP8 ","VP8L","ALPH","ICCP"].includes(name))throw Error("PHOTO_FORMAT_INVALID");
   if(name==="VP8X"&&(pos!==12||n!==10))throw Error("PHOTO_FORMAT_INVALID");
   chunks.push({name,bytes:bytes.slice(pos,end)});
  }
  pos=end;
 }
 if(pos!==bytes.length)throw Error("PHOTO_FORMAT_INVALID");
 if(!flags)return bytes;
 for(const chunk of chunks)if(chunk.name==="VP8X")chunk.bytes[8]&=~flags;
 const out=join([bytes.subarray(0,12),...chunks.map(c=>c.bytes)]);
 new DataView(out.buffer).setUint32(4,out.length-8,true);
 return out;
}
function cleanJpeg(bytes){
 if(bytes.length<20||bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)throw Error("PHOTO_FORMAT_INVALID");
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),parts=[bytes.subarray(0,2)];
 let pos=2,changed=false;
 while(pos<bytes.length-2){
  const start=pos;if(bytes[pos++]!==255)throw Error("PHOTO_FORMAT_INVALID");
  while(bytes[pos]===255)pos++;
  const marker=bytes[pos++];if(marker===0||marker===216||marker===217||pos+2>bytes.length)throw Error("PHOTO_FORMAT_INVALID");
  const len=v.getUint16(pos);if(len<2||pos+len>bytes.length-2)throw Error("PHOTO_FORMAT_INVALID");
  pos+=len;
  if(marker===0xda){parts.push(bytes.subarray(start));return changed?join(parts):bytes;}
  // Strip EXIF/XMP, IPTC and comment blocks. Retain the generated color profile.
  if([0xe1,0xed,0xfe].includes(marker))changed=true;else parts.push(bytes.subarray(start,pos));
 }
 throw Error("PHOTO_FORMAT_INVALID");
}
export function stripCanvasMetadata(bytes,mime){
 if(!(bytes instanceof Uint8Array))throw Error("PHOTO_FORMAT_INVALID");
 if(mime==="image/webp")return cleanWebp(bytes);
 if(mime==="image/jpeg")return cleanJpeg(bytes);
 throw Error("PHOTO_FORMAT_INVALID");
}
async function accepted(blob,mime,canvas,kind){
 if(!blob||blob.type!==mime||!blob.size||blob.size>limits[kind])return null;
 try{
  const raw=new Uint8Array(await blob.arrayBuffer()),clean=stripCanvasMetadata(raw,mime);
  const actual=inspectImage(clean,mime,kind);
  return actual.width===canvas.width&&actual.height===canvas.height?(clean===raw?blob:new Blob([clean],{type:mime})):null;
 }catch{return null}
}
export async function encodeCanvas(canvas,qualities,kind,{webpOnly=false,wasmEncode,preferWasm=false}={}){
 const tryWasm=async()=>{if(webpOnly&&typeof wasmEncode==="function")for(const quality of qualities){try{const b=await accepted(await wasmEncode(canvas,quality),"image/webp",canvas,kind);if(b)return b;}catch{}}return null;};
 if(preferWasm&&webpOnly){const b=await tryWasm();if(b)return b;}
 for(const mime of webpOnly?["image/webp"]:["image/webp","image/jpeg"])for(const quality of qualities){
  const native=await accepted(await fromBlob(canvas,mime,quality),mime,canvas,kind);if(native)return native;
  const fallback=await accepted(fromDataURL(canvas,mime,quality,limits[kind]),mime,canvas,kind);if(fallback)return fallback;
 }
 if(!preferWasm&&webpOnly){const b=await tryWasm();if(b)return b;}
 throw Error("PHOTO_ENCODE_FAILED");
}
