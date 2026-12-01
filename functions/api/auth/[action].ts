import {dispatch} from '../../../server/sa-v4-auth.ts';
export const onRequest=ctx=>dispatch(ctx,ctx.params.action);
