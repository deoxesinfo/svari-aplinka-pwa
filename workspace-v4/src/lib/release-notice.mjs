// The latest release notice and version label share a single source. No private history in this public summary.
export const RELEASE_NOTICE=Object.freeze({version:"V4.5.20",date:"2026-12-05",title:"Naujas programėlės atnaujinimas",details:Object.freeze(["Programėlė atsinaujina automatiškai, be papildomų mygtukų.","Nauji versijų pranešimai per varpelį, atskirai kiekvienai paskyrai.","Darbuotojo kortelėje pridėta gyvenamoji vieta."])});
export function releaseOrdinal(version){
 const m=/^V(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(version);
 if(!m)throw Error("RELEASE_VERSION_INVALID");
 const n=Number(m[1])*1000000+Number(m[2])*1000+Number(m[3]);
 if(n<1||n>999999999)throw Error("RELEASE_VERSION_INVALID");
 return n;
}
export const RELEASE_ORDINAL=releaseOrdinal(RELEASE_NOTICE.version);
