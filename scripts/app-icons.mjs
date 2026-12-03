// Deterministic dependency-free PNG rasterization of the approved ŠA icon outline.
// Full-bleed background; Android maskable artwork stays within its central safe circle.
import {readFile,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {deflateSync} from "node:zlib";
const signature=Buffer.from([137,80,78,71,13,10,26,10]);
function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function chunk(name,data){const type=Buffer.from(name),n=Buffer.alloc(4),c=Buffer.alloc(4);n.writeUInt32BE(data.length);c.writeUInt32BE(crc32(Buffer.concat([type,data])));return Buffer.concat([n,type,data,c]);}
export const iconSizes=Object.freeze({"icon-v45-192.png":[192,1],"icon-v45-512.png":[512,1],"icon-v45-maskable.png":[512,.74],"apple-touch-icon-v45.png":[180,1],"favicon-v45.png":[32,1]});
export function rasterizeIcon(svg,size,scale=1){
 const match=svg.match(/<path fill="#fff" fill-rule="evenodd" d="([MLZ0-9,]+)"\/>/);
 if(!match||!svg.includes('fill="#034b30"'))throw Error("APP_ICON_SOURCE_INVALID");
 const polygons=[...match[1].matchAll(/M([^Z]+)Z/g)].map(m=>m[1].split("L").map(p=>p.split(",").map(Number)));
 if(polygons.length!==5||!Number.isInteger(size)||size<1||size>512||!Number.isFinite(scale)||scale<=0||scale>1)throw Error("APP_ICON_SHAPE_INVALID");
 const aa=3,side=size*aa,coverage=new Uint8Array(size*size);
 const toPx=n=>(256+(n-256)*scale)*side/512;
 const edges=polygons.flatMap(p=>p.map((a,i)=>[toPx(a[0]),toPx(a[1]),toPx(p[(i+1)%p.length][0]),toPx(p[(i+1)%p.length][1])]));
 for(let y=0;y<side;y++){
  const cy=y+.5,xs=[];
  for(const [x1,y1,x2,y2] of edges)if((y1>cy)!==(y2>cy))xs.push(x1+(cy-y1)*(x2-x1)/(y2-y1));
  xs.sort((a,b)=>a-b);
  for(let k=0;k+1<xs.length;k+=2)for(let x=Math.max(0,Math.ceil(xs[k]-.5));x<Math.min(side,Math.ceil(xs[k+1]-.5));x++)coverage[Math.floor(y/aa)*size+Math.floor(x/aa)]++;
 }
 const raw=Buffer.alloc(size*(1+size*3)),bg=[3,75,48];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const alpha=coverage[y*size+x]/(aa*aa),offset=y*(1+size*3)+1+x*3;for(let k=0;k<3;k++)raw[offset+k]=Math.round(bg[k]+(255-bg[k])*alpha);}
 const hdr=Buffer.alloc(13);hdr.writeUInt32BE(size,0);hdr.writeUInt32BE(size,4);hdr[8]=8;hdr[9]=2;
 return Buffer.concat([signature,chunk("IHDR",hdr),chunk("IDAT",deflateSync(raw,{level:9})),chunk("IEND",Buffer.alloc(0))]);
}
export async function writeAppIcons(out){const svg=await readFile(resolve(out,"icon.svg"),"utf8");for(const [file,[size,scale]] of Object.entries(iconSizes))await writeFile(resolve(out,file),rasterizeIcon(svg,size,scale));}
