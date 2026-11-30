import type {D1Binding} from '../sa-v3-access.ts';
export function manageSubscription(db:D1Binding|undefined,enabled:string|undefined,org:string,digest:string,action:'register'|'revoke'|'status',input:unknown):Promise<{status:number;body:Record<string,unknown>}>;
