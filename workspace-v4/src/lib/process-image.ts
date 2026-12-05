import {choosePhotoVariant,type EncodedVariant} from "./photo-quality";
import {limits,fitImage,verifyImagePair} from "./photo-format.mjs";
import {withDecodedPhoto,encodeCanvas} from "./photo-browser-codec.mjs";
import {encodeWebpWasm} from "./webp-wasm";
const webpPolicy={webpOnly:true,wasmEncode:encodeWebpWasm};
// Probe a tiny canvas once. A browser without native WebP starts with local WASM;
// the codec still retries the native path if WASM fails.
let preferWasm:boolean|undefined;
function browserWebpPolicy(){
 if(preferWasm===undefined){try{const c=document.createElement("canvas");c.width=2;c.height=2;preferWasm=!c.toDataURL("image/webp",.8).startsWith("data:image/webp;base64,");c.width=0;c.height=0;}catch{preferWasm=false;}}
 return {...webpPolicy,preferWasm};
}
type Source = { el: CanvasImageSource; w: number; h: number; close?: () => void };

// Prefer native HTML image decoding (including formats supported by iOS).
async function loadElement(file:File):Promise<Source>{
 const url=URL.createObjectURL(file),img=new Image();
 try{
  await new Promise<void>((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error("PHOTO_DECODE_FAILED")),15000);
   img.onload=()=>{clearTimeout(timer);resolve()};img.onerror=()=>{clearTimeout(timer);reject(Error("PHOTO_DECODE_FAILED"))};img.src=url;
  });
  if(!img.naturalWidth||!img.naturalHeight)throw Error("PHOTO_DECODE_FAILED");
  return {el:img,w:img.naturalWidth,h:img.naturalHeight,close:()=>{img.onload=null;img.onerror=null;img.removeAttribute("src");URL.revokeObjectURL(url)}};
 }catch(e){img.onload=null;img.onerror=null;img.removeAttribute("src");URL.revokeObjectURL(url);throw e;}
}
async function loadBitmap(file:File):Promise<Source>{
 if(typeof createImageBitmap!=="function")throw Error("PHOTO_DECODE_FAILED");
 let bmp:ImageBitmap;try{bmp=await createImageBitmap(file,{imageOrientation:"from-image"} as ImageBitmapOptions)}catch{bmp=await createImageBitmap(file)}
 return {el:bmp,w:bmp.width,h:bmp.height,close:()=>bmp.close()};
}

function render(src:Source,max:number){
 const {width,height}=fitImage(src.w,src.h,max);
 const c=document.createElement("canvas");c.width=width;c.height=height;
 const ctx=c.getContext("2d");if(!ctx)throw Error("PHOTO_CANVAS_UNAVAILABLE");
 ctx.fillStyle="#fff";ctx.fillRect(0,0,width,height);ctx.drawImage(src.el,0,0,width,height);return c;
}
// No original upload, IndexedDB, Supabase or uncompressed fallback.
export async function processImage(file:File){
 return withDecodedPhoto(file,[loadElement,loadBitmap],async(src:Source)=>{
  fitImage(src.w,src.h,limits.edge);
  const policy=browserWebpPolicy();
  const variant=async(max:number,qs:number[]):Promise<EncodedVariant>=>{
   const c=render(src!,max);
   try{return {blob:await encodeCanvas(c,qs,"full",policy),width:c.width,height:c.height,maxEdge:Math.max(c.width,c.height)};}
   finally{c.width=0;c.height=0;}
  };
  let baseline:EncodedVariant|undefined;
  for(const size of [1600,1200,800]){try{baseline=await variant(size,[0.90,0.84,0.70,0.56]);break}catch{}}
  if(!baseline)throw Error("PHOTO_ENCODE_FAILED");
  let selected=baseline;
  if(Math.max(src.w,src.h)>1600){
   let hi:EncodedVariant|undefined,mid:EncodedVariant|undefined;
   try{hi=await variant(2000,[0.90,0.84,0.70]);}catch{}
   if(!hi||choosePhotoVariant(baseline,hi)===baseline){try{mid=await variant(1800,[0.90,0.84,0.70]);}catch{}}
   // Never trade WebP for JPEG merely to increase resolution.
   if(baseline.blob.type==="image/webp"){if(hi?.blob.type!=="image/webp")hi=undefined;if(mid?.blob.type!=="image/webp")mid=undefined;}
   selected=choosePhotoVariant(baseline,hi,mid);
  }
  // Use the chosen full image ratio for extreme aspect ratios, not the original size.
  const thumbSize=fitImage(selected.width,selected.height,limits.thumbEdge);
  const tc=document.createElement("canvas");tc.width=thumbSize.width;tc.height=thumbSize.height;
  const context=tc.getContext("2d");if(!context)throw Error("PHOTO_ENCODE_FAILED");context.fillStyle="#fff";context.fillRect(0,0,tc.width,tc.height);context.drawImage(src.el,0,0,tc.width,tc.height);
  let thumb:Blob;try{thumb=await encodeCanvas(tc,[0.78,0.60],"thumb",policy);}finally{tc.width=0;tc.height=0;}
  verifyImagePair({bytes:new Uint8Array(await selected.blob.arrayBuffer()),type:selected.blob.type},{bytes:new Uint8Array(await thumb.arrayBuffer()),type:thumb.type},{width:selected.width,height:selected.height});
  return {full:selected.blob,thumb,width:selected.width,height:selected.height,format:"WebP",originalBytes:file.size,savedBytes:selected.blob.size+thumb.size};
 });
}

// Profile avatars use only a newly encoded, metadata-free 400px raster.
export async function processAvatar(file:File):Promise<Blob>{
 return withDecodedPhoto(file,[loadElement,loadBitmap],async(src:Source)=>{
  const c=render(src,limits.thumbEdge);
  try{return await encodeCanvas(c,[0.84,0.70,0.56],"thumb",browserWebpPolicy());}
  finally{c.width=0;c.height=0;}
 });
}
