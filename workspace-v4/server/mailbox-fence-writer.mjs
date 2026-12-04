// Research candidate only. Do not deploy until the independently verified
// database fence, migration, and compatible rollback are approved.
// This is an application-writer compatibility fence, not SQL authorization.
export const MAILBOX_WRITER_EPOCH="sa-mailbox-0012-v1";
export async function writeMailboxBatch(db,statements){
 if(!db||typeof db.prepare!=="function"||typeof db.batch!=="function"||!Array.isArray(statements)||!statements.length)throw Error("MAILBOX_FENCE_BATCH_INVALID");
 const start=db.prepare("INSERT INTO sa_mailbox_fence_permit(id,epoch) VALUES(1,?)").bind(MAILBOX_WRITER_EPOCH);
 const end=db.prepare("DELETE FROM sa_mailbox_fence_permit WHERE id=1 AND epoch=?").bind(MAILBOX_WRITER_EPOCH);
 const result=await db.batch([start,...statements,end]);
 if(!Array.isArray(result)||result.length!==statements.length+2||result.some(r=>r?.success!==true)||result[0].meta?.changes!==1||result.at(-1).meta?.changes!==1)throw Error("MAILBOX_FENCE_BATCH_UNCONFIRMED");
 return result.slice(1,-1);
}
export async function writeMailboxStatement(db,statement){return (await writeMailboxBatch(db,[statement]))[0];}
