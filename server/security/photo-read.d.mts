import type {D1Binding} from '../sa-v3-access.ts';
export type ReadBucket={get(key:string):Promise<{key:string;size:number;arrayBuffer():Promise<ArrayBuffer>}|null>};
export function readTestPhoto(db:D1Binding|undefined,bucket:ReadBucket|undefined,enabled:string|undefined,org:string,digest:string,id:string,kind:'full'|'thumb'):Promise<Response>;
export function storageSummary(db:D1Binding|undefined,enabled:string|undefined,org:string,digest:string):Promise<Response>;
export function changePhotoTrash(db:D1Binding|undefined,enabled:string|undefined,org:string,digest:string,id:string,action:'trash'|'restore',confirmed:boolean):Promise<Response>;
