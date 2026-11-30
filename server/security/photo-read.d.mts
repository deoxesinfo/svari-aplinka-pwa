import type {D1Binding} from '../sa-v3-access.ts';
export function changePhotoTrash(db:D1Binding|undefined,enabled:string|undefined,org:string,digest:string,id:string,action:'trash'|'restore',confirmed:boolean):Promise<Response>;
