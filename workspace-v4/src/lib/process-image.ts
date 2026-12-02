import {choosePhotoVariant,type EncodedVariant} from "./photo-quality";
import {limits,fitImage,inspectImage,verifyImagePair} from "./photo-format.mjs";
type Source = { el: CanvasImageSource; w: number; h: number; close?: () => void };

async function loadSource(file: File): Promise<Source> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
      return { el: bmp, w: bmp.width, h: bmp.height, close: () => bmp.close() };
    } catch {
      // iOS WebKit can reject imageOrientation even when native image decoding works.
      try {
        const bmp = await createImageBitmap(file);
        return { el: bmp, w: bmp.width, h: bmp.height, close: () => bmp.close() };
      } catch {
        /* fall through to the HTMLImageElement decoder */
      }
    }
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  try{await new Promise<void>((res, rej) => {
    img.onload = () => res();
    img.onerror = () => rej(new Error("Nepavyko nuskaityti nuotraukos"));
    img.src = url;
  });}catch(e){URL.revokeObjectURL(url);throw e;}
  return { el: img, w: img.naturalWidth, h: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
}

function render(src:Source,max:number){
 const {width,height}=fitImage(src.w,src.h,max);
 const c=document.createElement("canvas");c.width=width;c.height=height;
 const ctx=c.getContext("2d");if(!ctx)throw Error("PHOTO_CANVAS_UNAVAILABLE");
 ctx.fillStyle="#fff";ctx.fillRect(0,0,width,height);ctx.drawImage(src.el,0,0,width,height);return c;
}
function canvasBlob(c: HTMLCanvasElement, type: string, q: number) {
  return new Promise<Blob | null>((r) => c.toBlob(r, type, q));
}

async function encode(c:HTMLCanvasElement,qualities:number[],kind:"full"|"thumb"){
 for(const mime of ["image/webp","image/jpeg"]){
  for(const q of qualities){
   const b=await canvasBlob(c,mime,q);
   if(!b||b.type!==mime||!b.size||b.size>limits[kind])continue;
   try{const actual=inspectImage(new Uint8Array(await b.arrayBuffer()),mime,kind);if(actual.width===c.width&&actual.height===c.height)return b;}catch{}
  }
 }
 throw Error("Nepavyko užkoduoti nuotraukos kaip WebP/JPEG arba ji per didelė.");
}
// No original upload, IndexedDB, Supabase or uncompressed fallback.
export async function processImage(file:File){
 if(!file||!file.size||file.size>limits.input||file.type&&!file.type.startsWith("image/"))throw Error("Nuotraukos failas netinkamas arba per didelis.");
 let src:Source|undefined;
 try{
  src=await loadSource(file);
  fitImage(src.w,src.h,limits.edge);
  const variant=async(max:number,qs:number[]):Promise<EncodedVariant>=>{
   const c=render(src!,max);
   try{return {blob:await encode(c,qs,"full"),width:c.width,height:c.height,maxEdge:Math.max(c.width,c.height)};}
   finally{c.width=0;c.height=0;}
  };
  const baseline=await variant(1600,[0.84,0.70,0.56]);
  let selected=baseline;
  if(Math.max(src.w,src.h)>1600){
   let hi:EncodedVariant|undefined,mid:EncodedVariant|undefined;
   try{hi=await variant(2000,[0.84,0.70]);}catch{}
   if(!hi||choosePhotoVariant(baseline,hi)===baseline){try{mid=await variant(1800,[0.84,0.70]);}catch{}}
   // Never trade WebP for JPEG merely to increase resolution.
   if(baseline.blob.type==="image/webp"){if(hi?.blob.type!=="image/webp")hi=undefined;if(mid?.blob.type!=="image/webp")mid=undefined;}
   selected=choosePhotoVariant(baseline,hi,mid);
  }
  const tc=render(src,limits.thumbEdge);
  let thumb:Blob;try{thumb=await encode(tc,[0.70,0.50],"thumb");}finally{tc.width=0;tc.height=0;}
  verifyImagePair({bytes:new Uint8Array(await selected.blob.arrayBuffer()),type:selected.blob.type},{bytes:new Uint8Array(await thumb.arrayBuffer()),type:thumb.type},{width:selected.width,height:selected.height});
  return {full:selected.blob,thumb,width:selected.width,height:selected.height,format:selected.blob.type==="image/webp"?"WebP":"JPEG (suderinamumo režimas)",originalBytes:file.size,savedBytes:selected.blob.size+thumb.size};
 }finally{src?.close?.();}
}
