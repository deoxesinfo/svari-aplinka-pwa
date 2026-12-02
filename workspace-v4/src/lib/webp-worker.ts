import encode from "@jsquash/webp/encode.js";
self.onmessage=async e=>{
 try{
  const {pixels,width,height,quality}=e.data||{};
  if(!(pixels instanceof ArrayBuffer)||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>2000||height>2000||pixels.byteLength!==width*height*4||!Number.isFinite(quality)||quality<0||quality>100)throw Error("PHOTO_ENCODE_FAILED");
  const image=new ImageData(new Uint8ClampedArray(pixels),width,height);
  const bytes=await encode(image,{quality,method:4});
  if(!(bytes instanceof ArrayBuffer)||!bytes.byteLength||bytes.byteLength>3145728)throw Error("PHOTO_ENCODE_FAILED");
  self.postMessage({ok:true,bytes},[bytes]);
 }catch{self.postMessage({ok:false});}
};
