import {id,now,future} from './auth.js';
// Export only audit identifiers and fixed event names, never request bodies, tokens or passwords.
// At-least-once delivery; the collector must deduplicate on event_id.
export async function auditEvent(db,event,userId=null,formId=null){
 await db.run('INSERT INTO audit(id,user_id,form_id,event,created_at) VALUES(?,?,?,?,?)',[id(),userId,formId,event,now()]);
}
export function siemService(db,config,send){
 const deliver=send||(config.siemUrl?async event=>{
  const r=await fetch(config.siemUrl,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+config.siemToken,'Idempotency-Key':event.event_id},body:JSON.stringify(event),signal:AbortSignal.timeout(15000),redirect:'error'});
  if(!r.ok)throw Error('SIEM collector rejected event');
 }:null);
 let timer,busy=false;
 async function tick(){if(!deliver||busy)return false;busy=true;let job;try{
  job=await db.tx(async q=>{
   const t=now();
   const a=await q.get(`SELECT a.* FROM audit a LEFT JOIN siem_delivery d ON d.event_id=a.id WHERE d.event_id IS NULL OR (d.status='pending' AND d.available_at<=?) OR (d.status='running' AND d.lease_until<=?) ORDER BY a.created_at,a.id LIMIT 1`+(db.kind==='pg'?' FOR UPDATE OF a SKIP LOCKED':''),[t,t]);
   if(!a)return null;
   // Recheck after taking the audit row lock; another replica may have delivered it.
   const current=await q.get('SELECT status,available_at,lease_until FROM siem_delivery WHERE event_id=?',[a.id]);
   if(current&&(current.status==='sent'||(current.status==='running'&&current.lease_until>t)||(current.status==='pending'&&current.available_at>t)))return null;
   const lease=id();await q.run("INSERT INTO siem_delivery(event_id,status,attempts,available_at,lease_until,lease_token) VALUES(?,'running',1,?,?,?) ON CONFLICT(event_id) DO UPDATE SET status='running',attempts=siem_delivery.attempts+1,lease_until=excluded.lease_until,lease_token=excluded.lease_token",[a.id,t,future(60000),lease]);
   const row=await q.get('SELECT attempts FROM siem_delivery WHERE event_id=?',[a.id]);return {a,lease,attempts:Number(row.attempts)};
  });
  if(!job)return false;
  const {a}=job;await deliver({schema:'formgrid.audit.v1',event_id:a.id,event_type:a.event,occurred_at:a.created_at,actor_id:a.user_id,form_id:a.form_id});
  await db.run("UPDATE siem_delivery SET status='sent',lease_until=NULL,lease_token=NULL WHERE event_id=? AND lease_token=?",[a.id,job.lease]);return true;
 }catch{if(job)await db.run("UPDATE siem_delivery SET status='pending',available_at=?,lease_until=NULL,lease_token=NULL WHERE event_id=? AND lease_token=?",[future(Math.min(3600000,2000*2**Math.min(job.attempts,11))),job.a.id,job.lease]);return false;}finally{busy=false;}}
 return {configured:!!deliver,tick,start(){if(deliver&&!timer){timer=setInterval(()=>tick().catch(()=>{}),config.interval);timer.unref?.();}},async stop(){clearInterval(timer);timer=null;while(busy)await new Promise(r=>setTimeout(r,20));}};
}
