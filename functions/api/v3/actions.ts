import {dispatchAction} from '../../../server/security/action-gateway.ts';
import {cookieValue,sha256,json,type SAContext} from '../../../server/sa-v3-access.ts';
import {createCoreRecord,type CreateCollection} from '../../../server/sa-v3-core-create.ts';
import {editCoreDetails} from '../../../server/sa-v3-core-edit.ts';
import {changeJobLifecycle} from '../../../server/sa-v3-job-lifecycle.ts';
import {changeAddressLifecycle} from '../../../server/sa-v3-address-lifecycle.ts';
import {administerAccount} from '../../../server/sa-v3-account-admin.ts';
import {changeOwnMessage} from '../../../server/sa-v3-own-messages.ts';
import {manageSubscription} from '../../../server/security/push-subscriptions.mjs';
import {changePhotoTrash} from '../../../server/security/photo-read.mjs';

type Context=SAContext & {env:SAContext['env'] & {
 SA_V3_ACTIONS_ENABLED?:string; SA_CORE_WRITE_ENABLED?:string;
 SA_ACCOUNT_ADMIN_ENABLED?:string; SA_MESSAGES_ENABLED?:string;
 SA_PUSH_SUBSCRIPTIONS_ENABLED?:string; SA_TEST_PHOTOS_ENABLED?:string;
}};
/** Registered but disabled by default; no fallback to legacy Supabase. */
export const onRequestPost=(ctx:Context):Promise<Response>=>dispatchAction(ctx.request,ctx.env.SA_V3_ACTIONS_ENABLED,{
 'core.create':async(_org,b)=>createCoreRecord(ctx,b['collection'] as CreateCollection,b['data']),
 'core.edit':async(_org,b)=>editCoreDetails(ctx,b['collection'] as CreateCollection,b['id'] as string,b['version'] as string,b['data']),
 'job.lifecycle':async(_org,b)=>changeJobLifecycle(ctx,b['id'] as string,b['operation'] as Parameters<typeof changeJobLifecycle>[2],b['confirmed']===true),
 'address.lifecycle':async(_org,b)=>changeAddressLifecycle(ctx,b['id'] as string,b['operation'] as Parameters<typeof changeAddressLifecycle>[2],b['confirmed']===true),
 'account.admin':async(org,b)=>administerAccount(ctx,org,b['data'] as Record<string,unknown>),
 'message.change':async(_org,b)=>changeOwnMessage(ctx,b['operation'] as Parameters<typeof changeOwnMessage>[1],b['id'] as string,b['value']),
 'push.subscription':async(org,b)=>{
  const token=cookieValue(ctx.request);if(!token)return json(401,{ok:false,code:'LOGIN_REQUIRED'});
  const r=await manageSubscription(ctx.env.SA_DB,ctx.env.SA_PUSH_SUBSCRIPTIONS_ENABLED,org,await sha256(token),b['operation'] as 'register'|'revoke'|'status',b['data']);return json(r.status,r.body);
 },
 'photo.trash':async(org,b)=>{
  const token=cookieValue(ctx.request);if(!token)return json(401,{ok:false,code:'LOGIN_REQUIRED'});
  return changePhotoTrash(ctx.env.SA_DB,ctx.env.SA_TEST_PHOTOS_ENABLED,org,await sha256(token),b['id'] as string,b['operation'] as 'trash'|'restore',b['confirmed']===true);
 }
});
