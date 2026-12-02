import {limits,inspectImage} from "./photo-format.mjs";
// All original bytes stay on the device. Only newly encoded, structurally checked rasters are returned.
export function imageInputAllowed(file){
 return !!file&&Number.isSafeInteger(file.size)&&file.size>0&&file.size<=limits.input&&
 (!file.type||file.type.startsWith("image/")||file.type==="application/octet-stream"&&/\.(heic|heif|jpg|jpeg|png|webp)$/i.test(file.name||""));
}
export function photoPreparationMessage(code){
 const messages={PHOTO_INPUT_INVALID:"Pasirinkite nuotrauką iki 30 MiB.",PHOTO_DECODE_FAILED:"Nepavyko nuskaityti kameros nuotraukos. Jei naudojate iPhone, pabandykite Kamera → Formatai → Labiausiai suderinamas ir fotografuokite iš naujo.",PHOTO_DIMENSIONS_INVALID:"Nuotraukos raiška per didelė arba netinkama. Pasirinkite mažesnę nuotrauką.",PHOTO_ENCODE_FAILED:"Nepavyko suspausti nuotraukos į WebP arba JPEG. Pabandykite nufotografuoti dar kartą."};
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
async function accepted(blob,mime,canvas,kind){
 if(!blob||blob.type!==mime||!blob.size||blob.size>limits[kind])return null;
 try{const actual=inspectImage(new Uint8Array(await blob.arrayBuffer()),mime,kind);return actual.width===canvas.width&&actual.height===canvas.height?blob:null;}catch{return null}
}
export async function encodeCanvas(canvas,qualities,kind){
 for(const mime of ["image/webp","image/jpeg"])for(const quality of qualities){
  const native=await accepted(await fromBlob(canvas,mime,quality),mime,canvas,kind);if(native)return native;
  const fallback=await accepted(fromDataURL(canvas,mime,quality,limits[kind]),mime,canvas,kind);if(fallback)return fallback;
 }
 throw Error("PHOTO_ENCODE_FAILED");
}
