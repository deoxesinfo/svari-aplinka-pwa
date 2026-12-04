// Research-only: not imported by runtime or DC migration controller.
// This is an application-writer gate, not a credential or a SQL authorization boundary.
export const FENCE_EPOCH='sa-mailbox-0012-v1';
const STATE='sa_mailbox_fence_state', PERMIT='sa_mailbox_fence_permit';
const appTable=/^sa_[a-z][a-z0-9_]*$/;
export function fenceInstallSql(tables){
 if(!Array.isArray(tables)||!tables.length||new Set(tables).size!==tables.length||tables.some(t=>typeof t!=='string'||!appTable.test(t)||[STATE,PERMIT].includes(t)))throw Error('FENCE_INVENTORY_INVALID');
 const q=[`CREATE TABLE ${STATE}(id INTEGER PRIMARY KEY CHECK(id=1), phase TEXT NOT NULL CHECK(phase IN ('frozen','open')), epoch TEXT NOT NULL)`,
 `INSERT INTO ${STATE} VALUES(1,'frozen','${FENCE_EPOCH}')`,
 `CREATE TABLE ${PERMIT}(id INTEGER PRIMARY KEY CHECK(id=1), epoch TEXT NOT NULL)`,
 `CREATE TRIGGER sa_mailbox_fence_permit_open BEFORE INSERT ON ${PERMIT} WHEN NOT EXISTS(SELECT 1 FROM ${STATE} WHERE id=1 AND phase='open' AND epoch=NEW.epoch AND epoch='${FENCE_EPOCH}') BEGIN SELECT RAISE(ABORT,'SA_FENCE_CLOSED'); END`];
 for(const t of [...tables].sort())for(const op of ['INSERT','UPDATE','DELETE'])q.push(`CREATE TRIGGER sa_mf_${t.slice(3)}_${op.toLowerCase()} BEFORE ${op} ON ${t} WHEN NOT EXISTS(SELECT 1 FROM ${PERMIT} p JOIN ${STATE} s ON s.id=p.id AND s.epoch=p.epoch WHERE p.id=1 AND s.phase='open' AND p.epoch='${FENCE_EPOCH}') BEGIN SELECT RAISE(ABORT,'SA_FENCE_WRITER_DENIED'); END`);
 return q;
}
// All supplied statements must be fixed, reviewed application SQL. No user-provided SQL.
// Do not retry on uncertain provider results. Caller must reconcile idempotency first.
export async function fencedWriteBatch(db,statements){
 if(!Array.isArray(statements)||!statements.length||!db||typeof db.batch!=='function'||typeof db.prepare!=='function')throw Error('FENCE_BATCH_INVALID');
 const start=db.prepare(`INSERT INTO ${PERMIT}(id,epoch) VALUES(1,?)`).bind(FENCE_EPOCH);
 const end=db.prepare(`DELETE FROM ${PERMIT} WHERE id=1 AND epoch=?`).bind(FENCE_EPOCH);
 const results=await db.batch([start,...statements,end]);
 if(!Array.isArray(results)||results.length!==statements.length+2||results.some(r=>r?.success!==true)||results[0].meta?.changes!==1||results.at(-1).meta?.changes!==1)throw Error('FENCE_BATCH_UNCONFIRMED');
 return results.slice(1,-1);
}
