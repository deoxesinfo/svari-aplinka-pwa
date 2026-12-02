// Same-origin, lazy-loaded encoder worker. No original file or pixels leave the device.
export async function encodeWebpWasm(canvas:HTMLCanvasElement,quality:number):Promise<Blob>{
 const ctx=canvas.getContext("2d");if(!ctx||!Number.isFinite(quality)||quality<0||quality>1)throw Error("PHOTO_ENCODE_FAILED");
 const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
 const worker=new Worker(new URL("./webp-worker.ts",import.meta.url),{type:"module"});
 return new Promise((resolve,reject)=>{
  let done=false;
  const finish=(error?:unknown,blob?:Blob)=>{if(done)return;done=true;clearTimeout(timer);worker.terminate();if(error||!blob)reject(Error("PHOTO_ENCODE_FAILED"));else resolve(blob);};
  const timer=setTimeout(()=>finish(true),30000);
  worker.onmessage=e=>{const b=e.data?.bytes; if(e.data?.ok!==true||!(b instanceof ArrayBuffer)||!b.byteLength||b.byteLength>3145728)return finish(true);finish(undefined,new Blob([b],{type:"image/webp"}));};
  worker.onerror=()=>finish(true);worker.onmessageerror=()=>finish(true);
  try{worker.postMessage({pixels:pixels.data.buffer,width:canvas.width,height:canvas.height,quality:Math.round(quality*100)},[pixels.data.buffer]);}catch{finish(true);}
 });
}
