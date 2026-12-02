// Shared browser and server limits. Structural header validation, not a full image decoder.
export const limits=Object.freeze({"full":3145728,"thumb":524288,"edge":2000,"thumbEdge":400,"target":1677722,"input":31457280,"pixels":50000000});
function dimensions(w,h,max){if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>max||h>max)throw Error("PHOTO_DIMENSIONS_INVALID");return {width:w,height:h};}
function ascii(b,i,n){return String.fromCharCode(...b.subarray(i,i+n));}
function le24(b,i){return b[i]+b[i+1]*256+b[i+2]*65536;}
function webpDimensions(b,max){
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(b.length<20||ascii(b,0,4)!=="RIFF"||ascii(b,8,4)!=="WEBP"||v.getUint32(4,true)!==b.length-8)throw Error("PHOTO_FORMAT_INVALID");
 let pos=12,frame=null,canvas=null;
 while(pos+8<=b.length){
  const name=ascii(b,pos,4),n=v.getUint32(pos+4,true),i=pos+8,end=i+n;
  if(end>b.length||end+(n%2)>b.length)throw Error("PHOTO_FORMAT_INVALID");
  if(["ANIM","ANMF","EXIF","XMP "].includes(name))throw Error("PHOTO_METADATA_UNSUPPORTED");
  if(name==="VP8X"){
   if(canvas||pos!==12||n!==10||(b[i]&0x0e))throw Error("PHOTO_FORMAT_INVALID");
   canvas=dimensions(le24(b,i+4)+1,le24(b,i+7)+1,max);
  }else if(name==="VP8 "){
   if(frame||n<10||(b[i]&1)||b[i+3]!==0x9d||b[i+4]!==1||b[i+5]!==0x2a)throw Error("PHOTO_FORMAT_INVALID");
   frame=dimensions(v.getUint16(i+6,true)&0x3fff,v.getUint16(i+8,true)&0x3fff,max);
  }else if(name==="VP8L"){
   if(frame||n<5||b[i]!==0x2f||(b[i+4]&0xe0))throw Error("PHOTO_FORMAT_INVALID");
   const bits=v.getUint32(i+1,true);frame=dimensions((bits&0x3fff)+1,((bits>>>14)&0x3fff)+1,max);
  }
  pos=end+n%2;
 }
 if(pos!==b.length||!frame||canvas&&(canvas.width!==frame.width||canvas.height!==frame.height))throw Error("PHOTO_FORMAT_INVALID");
 return frame;
}
function jpegDimensions(b,max){
 if(b.length<20||b[0]!==255||b[1]!==216||b[b.length-2]!==255||b[b.length-1]!==217)throw Error("PHOTO_FORMAT_INVALID");
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 let p=2,frame=null,scan=false;
 while(p<b.length-2){
  if(b[p++]!==255)throw Error("PHOTO_FORMAT_INVALID");
  while(b[p]===255)p++;
  const marker=b[p++];
  if(marker===0xd9||marker===0xd8||marker===0||p+2>b.length)throw Error("PHOTO_FORMAT_INVALID");
  const len=v.getUint16(p);
  if(len<2||p+len>b.length-2)throw Error("PHOTO_FORMAT_INVALID");
  if(marker===0xe1||marker===0xfe)throw Error("PHOTO_METADATA_UNSUPPORTED");
  if([0xc0,0xc1,0xc2].includes(marker)){
   if(frame||len<8||b[p+2]!==8)throw Error("PHOTO_FORMAT_INVALID");
   frame=dimensions(v.getUint16(p+5),v.getUint16(p+3),max);
  }
  p+=len;
  if(marker===0xda){scan=true;break;}
 }
 if(!frame||!scan||p>=b.length-2)throw Error("PHOTO_FORMAT_INVALID");
 return frame;
}
export function fitImage(w,h,max){if(!Number.isSafeInteger(w)||!Number.isSafeInteger(h)||w<1||h<1||w*h>limits.pixels||!Number.isInteger(max)||max<1||max>limits.edge)throw Error("PHOTO_DIMENSIONS_INVALID");const scale=Math.min(1,max/Math.max(w,h));return {width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale))};}
export function inspectImage(b,mime,kind){
 if(!["full","thumb"].includes(kind)||!(b instanceof Uint8Array)||b.length<20||b.length>limits[kind])throw Error("PHOTO_SIZE_INVALID");
 const max=kind==="full"?limits.edge:limits.thumbEdge;
 if(mime==="image/webp")return webpDimensions(b,max);
 if(mime==="image/jpeg")return jpegDimensions(b,max);
 throw Error("PHOTO_FORMAT_INVALID");
}
export function verifyImagePair(full,thumb,declared){
 const f=inspectImage(full.bytes,full.type,"full"),t=inspectImage(thumb.bytes,thumb.type,"thumb");
 if(!declared||declared.width!==f.width||declared.height!==f.height||t.width>f.width||t.height>f.height||Math.abs(t.width-f.width*Math.min(1,limits.thumbEdge/Math.max(f.width,f.height)))>2||Math.abs(t.height-f.height*Math.min(1,limits.thumbEdge/Math.max(f.width,f.height)))>2)throw Error("PHOTO_DIMENSIONS_MISMATCH");
 return {width:f.width,height:f.height,thumbWidth:t.width,thumbHeight:t.height,mimeType:full.type,thumbMimeType:thumb.type,byteSize:full.bytes.length,thumbByteSize:thumb.bytes.length};
}
export function preferEncoded(webp,jpeg,max){
 for(const [b,type] of [[webp,"image/webp"],[jpeg,"image/jpeg"]])if(b&&b.type===type&&Number.isInteger(b.size)&&b.size>0&&b.size<=max)return b;
 return null;
}
