import {sendPush} from "./web-push.mjs";
import {validPushKey} from "./ad-reminder-contract.mjs";
const active="EXISTS(SELECT 1 FROM sa_sessions s JOIN sa_users u ON u.id=s.user_id JOIN sa_memberships m ON m.user_id=u.id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id WHERE s.session_token_hash=p.session_hash AND s.user_id=p.user_id AND m.organization_id=p.organization_id AND m.role='admin' AND m.active=1 AND s.revoked_at IS NULL AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND u.suspended_at IS NULL AND u.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL))";
const identity="r.organization_id=p.organization_id AND r.user_id=p.user_id";
const current="r.enabled=1 AND r.next_due_at IS NOT NULL AND r.next_due_at<=? AND r.notified_at IS NULL";
const pending="NOT EXISTS(SELECT 1 FROM sa_ad_push_deliveries d WHERE d.organization_id=r.organization_id AND d.user_id=r.user_id AND d.link_id=r.link_id AND d.revision=r.revision AND d.subscription_id=p.id)";
const matches="r.organization_id=? AND r.user_id=? AND r.link_id=? AND r.revision=?";
export function schedulerConfig(env){const mode=env.SA_REMINDER_MODE,db=mode==="test"&&!env.SA_REMINDERS_PROD_DB?env.SA_REMINDERS_TEST_DB:mode==="production"&&!env.SA_REMINDERS_TEST_DB?env.SA_REMINDERS_PROD_DB:null;if(env.SA_PUSH_ENABLED!=="true"||!db||!validPushKey(env.SA_PUSH_VAPID_PUBLIC_KEY)||!env.SA_PUSH_VAPID_PRIVATE_JWK||!env.SA_PUSH_VAPID_SUBJECT)return null;return {db,publicKey:env.SA_PUSH_VAPID_PUBLIC_KEY,privateJwk:env.SA_PUSH_VAPID_PRIVATE_JWK,subject:env.SA_PUSH_VAPID_SUBJECT};}
export async function runAdPush(env,send=sendPush,now=Date.now()){
 const config=schedulerConfig(env);if(!config)return {enabled:false};const {db}=config,stamp=new Date(now).toISOString();
 const schema=await db.prepare("SELECT version FROM sa_schema_versions WHERE version='0010'").first();if(schema?.version!=="0010")throw Error("REMINDER_SCHEMA_NOT_READY");
 const q=await db.prepare("SELECT r.organization_id,r.user_id,r.link_id,r.revision,p.id AS subscription_id,p.endpoint,p.p256dh,p.auth FROM sa_ad_reminders r JOIN sa_ad_push_subscriptions p ON "+identity+" WHERE "+current+" AND "+active+" AND "+pending+" ORDER BY r.next_due_at,r.link_id,p.id LIMIT 8").bind(stamp).all();if(q.success!==true)throw Error("PUSH_READ_FAILED");
 let claimed=0,accepted=0;
 for(const row of q.results){const ids=[row.organization_id,row.user_id,row.link_id,row.revision];
 const claim=await db.prepare("INSERT OR IGNORE INTO sa_ad_push_deliveries(organization_id,user_id,link_id,revision,subscription_id,state,claimed_at) SELECT r.organization_id,r.user_id,r.link_id,r.revision,p.id,'claimed',? FROM sa_ad_reminders r JOIN sa_ad_push_subscriptions p ON "+identity+" WHERE "+matches+" AND p.id=? AND "+current+" AND "+active+" AND "+pending).bind(stamp,...ids,row.subscription_id,stamp).run();if(claim.success!==true)throw Error("PUSH_CLAIM_FAILED");if(claim.meta?.changes!==1)continue;claimed++;
 let result={accepted:false,gone:false};
 try{const latest=await db.prepare("SELECT p.endpoint,p.p256dh,p.auth,json_extract(l.data_json,'$.title') AS title FROM sa_ad_reminders r JOIN sa_ad_push_subscriptions p ON "+identity+" JOIN sa_recruitment_links l ON l.organization_id=r.organization_id AND l.id=r.link_id WHERE "+matches+" AND p.id=? AND "+current+" AND "+active).bind(...ids,row.subscription_id,stamp).first();if(latest){const title=typeof latest.title==="string"?latest.title.slice(0,120):"Darbo skelbimas";result=await send(latest,{kind:"ad-reminder",title:"Laikas atnaujinti skelbimą: "+title,tag:row.link_id+":"+row.revision},config);}}catch{/* Ambiguous delivery must not cause duplicates. User may explicitly snooze again. */}
 if(result.accepted)accepted++;
 const changed=await db.prepare("UPDATE sa_ad_push_deliveries SET state=? WHERE organization_id=? AND user_id=? AND link_id=? AND revision=? AND subscription_id=? AND state='claimed'").bind(result.accepted?"accepted":"failed",...ids,row.subscription_id).run();if(changed.success!==true)throw Error("PUSH_RESULT_UNCONFIRMED");
 // Do not delete the delivery audit. Invalid endpoint stays claimed for this cycle only.
 }
 // Finalize attempted cycles, including abandoned claims; never resend an ambiguous request.
 const fin=await db.prepare("UPDATE sa_ad_reminders AS r SET notified_at=? WHERE "+current+" AND EXISTS(SELECT 1 FROM sa_ad_push_deliveries d WHERE d.organization_id=r.organization_id AND d.user_id=r.user_id AND d.link_id=r.link_id AND d.revision=r.revision) AND NOT EXISTS(SELECT 1 FROM sa_ad_push_subscriptions p WHERE "+identity+" AND "+active+" AND "+pending+")").bind(stamp,stamp).run();if(fin.success!==true)throw Error("PUSH_FINALIZE_FAILED");
 return {enabled:true,claimed,accepted};
}
