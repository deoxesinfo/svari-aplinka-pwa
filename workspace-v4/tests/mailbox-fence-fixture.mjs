// Test support only: execute actual SQLite transactions, never emulate success.
export function createFenceTestBinding(db){
 const prepared=new WeakMap();
 const execute=(sql,args)=>({success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}});
 function statement(sql,args=[]){
  const s={bind(...bound){return statement(sql,bound)},first:async()=>db.prepare(sql).get(...args),all:async()=>({success:true,results:db.prepare(sql).all(...args)}),run:async()=>execute(sql,args)};
  prepared.set(s,{sql,args});return s;
 }
 function atomic(fn){db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}}
 return {
  prepare:statement,
  async batch(statements){
   if(!Array.isArray(statements)||!statements.length||statements.some(s=>!prepared.has(s)))throw Error('FIXTURE_BATCH_INVALID');
   return atomic(()=>statements.map(s=>{const {sql,args}=prepared.get(s);return execute(sql,args)}));
  },
  // Deliberate synthetic fixture writes, not available in the application runtime.
  fixtureWrite(sql,...args){return atomic(()=>{execute('INSERT INTO sa_mailbox_fence_permit(id,epoch) VALUES(1,?)',['sa-mailbox-0012-v1']);const result=execute(sql,args);execute('DELETE FROM sa_mailbox_fence_permit WHERE id=1 AND epoch=?',['sa-mailbox-0012-v1']);return result;});}
 };
}
