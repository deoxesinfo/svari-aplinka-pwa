import {readV3Sync,type SyncContext} from "../../../server/sa-v3-sync.ts";
export const onRequestGet=(ctx:SyncContext):Promise<Response>=>readV3Sync(ctx);
