import {currentAccess} from "../../../../server/sa-v3-current-access.ts";
import type {SAContext} from "../../../../server/sa-v3-access.ts";
export const onRequestGet=(ctx:SAContext):Promise<Response>=>currentAccess(ctx);
