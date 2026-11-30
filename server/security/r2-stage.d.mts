export type ImageBytes={bytes:Uint8Array;mime:string};
export type StageBucket={put(key:string,bytes:Uint8Array,options:{onlyIf:Headers;sha256:ArrayBuffer;httpMetadata:{contentType:string;cacheControl:string}}):Promise<{key:string;size:number;checksums?:{sha256?:ArrayBuffer}}|null>};
export function testPhotoKeys(org:string,id:string):{full:string;thumb:string};
export function inspectImage(bytes:unknown,mime:unknown,thumbnail?:boolean):boolean;
export function stageTestPhoto(bucket:StageBucket|undefined,enabled:string|undefined,org:string,id:string,full:ImageBytes,thumb:ImageBytes):Promise<{keys:{full:string;thumb:string};fullSha256:string;thumbSha256:string;size:number;mime:string;thumbMime:string}>;
