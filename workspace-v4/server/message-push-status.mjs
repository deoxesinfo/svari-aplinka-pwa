import {ACTIVE_PUSH} from "./push-common.mjs";
// Fixed SQL fragments for administrator outbox only; no caller-provided identifiers.
export function messagePushFields(reply=false){
 const alias=reply?"rp":"o",user=reply?"m.sender_id":"r.recipient_id",name=reply?"reply_push":"push",now="strftime('%Y-%m-%dT%H:%M:%fZ','now')";
 return "CASE WHEN "+alias+".status IN ('sent','failed') THEN "+alias+".status WHEN "+alias+".status='processing' AND "+alias+".processed_at<strftime('%Y-%m-%dT%H:%M:%fZ','now','-2 minutes') THEN 'processing_unconfirmed' WHEN "+alias+".status='processing' THEN 'processing' WHEN "+(reply?"r.replied_at IS NULL OR r.hidden_at IS NOT NULL":"r.hidden_at IS NOT NULL OR r.read_at IS NOT NULL")+" THEN 'not_required' WHEN "+alias+".id IS NULL THEN 'no_queue' WHEN "+alias+".available_at>"+now+" THEN 'scheduled' WHEN "+alias+".available_at<strftime('%Y-%m-%dT%H:%M:%fZ','now','-1 day') THEN 'expired' WHEN NOT EXISTS(SELECT 1 FROM sa_push_subscriptions p WHERE p.organization_id=r.organization_id AND p.user_id="+user+" AND "+ACTIVE_PUSH+") THEN 'no_active_device' ELSE 'pending' END AS "+name+"_status, "+alias+".last_error_code AS "+name+"_code";
}
