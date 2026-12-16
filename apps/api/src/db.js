import {mkdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
// Same parameterized SQL and transaction API for SQLite and PostgreSQL.
const schema=[

`CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,password_hash TEXT NOT NULL,created_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS password_resets(hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS mfa_accounts(user_id TEXT PRIMARY KEY REFERENCES users(id),secret_cipher TEXT NOT NULL,last_counter BIGINT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS mfa_pending(user_id TEXT PRIMARY KEY REFERENCES users(id),secret_cipher TEXT NOT NULL,expires_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS mfa_recovery(hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id))`,
`CREATE TABLE IF NOT EXISTS email_jobs(id TEXT PRIMARY KEY,payload TEXT NOT NULL,status TEXT NOT NULL,attempts INTEGER NOT NULL,available_at TEXT NOT NULL,created_at TEXT NOT NULL,lease_until TEXT,lease_token TEXT)`,
`CREATE INDEX IF NOT EXISTS email_ready_idx ON email_jobs(status,available_at)`,
`CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS forms(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL REFERENCES users(id),name TEXT NOT NULL,draft TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 1,published_version INTEGER,slug TEXT NOT NULL UNIQUE,closed INTEGER NOT NULL DEFAULT 0,next_sequence INTEGER NOT NULL DEFAULT 1,sheet_key TEXT UNIQUE,columns_json TEXT NOT NULL DEFAULT '[]',created_at TEXT NOT NULL,updated_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS versions(form_id TEXT NOT NULL REFERENCES forms(id) ON DELETE CASCADE,version INTEGER NOT NULL,definition TEXT NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(form_id,version))`,
`CREATE TABLE IF NOT EXISTS submissions(id TEXT PRIMARY KEY,form_id TEXT NOT NULL REFERENCES forms(id),version INTEGER NOT NULL,sequence INTEGER NOT NULL,idempotency_key TEXT NOT NULL,request_hash TEXT NOT NULL,values_json TEXT NOT NULL,created_at TEXT NOT NULL,UNIQUE(form_id,idempotency_key),UNIQUE(form_id,sequence))`,
`CREATE TABLE IF NOT EXISTS google_connections(user_id TEXT PRIMARY KEY REFERENCES users(id),token_cipher TEXT NOT NULL,updated_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS oauth_states(hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),verifier TEXT NOT NULL,expires_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS sync_jobs(id TEXT PRIMARY KEY,form_id TEXT NOT NULL REFERENCES forms(id),submission_id TEXT REFERENCES submissions(id),version INTEGER NOT NULL,status TEXT NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,available_at TEXT NOT NULL,lease_until TEXT,lease_token TEXT,last_error TEXT,created_at TEXT NOT NULL)`,
`CREATE INDEX IF NOT EXISTS forms_owner_idx ON forms(owner_id,updated_at)`,
`CREATE INDEX IF NOT EXISTS submissions_form_idx ON submissions(form_id,sequence)`,
`CREATE INDEX IF NOT EXISTS jobs_ready_idx ON sync_jobs(status,available_at)`,
`CREATE TABLE IF NOT EXISTS workspaces(id TEXT PRIMARY KEY,name TEXT NOT NULL,owner_id TEXT NOT NULL REFERENCES users(id),created_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS workspace_members(workspace_id TEXT NOT NULL REFERENCES workspaces(id),user_id TEXT NOT NULL REFERENCES users(id),role TEXT NOT NULL CHECK(role IN ('owner','admin','editor','analyst','viewer')),PRIMARY KEY(workspace_id,user_id))`,
`CREATE TABLE IF NOT EXISTS workspace_forms(form_id TEXT PRIMARY KEY REFERENCES forms(id),workspace_id TEXT NOT NULL REFERENCES workspaces(id))`,
`CREATE TABLE IF NOT EXISTS attachments(id TEXT PRIMARY KEY,form_id TEXT NOT NULL REFERENCES forms(id),submission_id TEXT NOT NULL REFERENCES submissions(id),field_id TEXT NOT NULL,name TEXT NOT NULL,mime TEXT NOT NULL,size_bytes INTEGER NOT NULL,sha256 TEXT NOT NULL,data TEXT NOT NULL,UNIQUE(submission_id,field_id))`,
`CREATE TABLE IF NOT EXISTS attachment_objects(attachment_id TEXT PRIMARY KEY,form_id TEXT NOT NULL REFERENCES forms(id),object_key TEXT NOT NULL UNIQUE,status TEXT NOT NULL,attempts INTEGER NOT NULL,available_at TEXT NOT NULL)`,
`CREATE INDEX IF NOT EXISTS attachment_objects_ready_idx ON attachment_objects(status,available_at)`,
`CREATE TABLE IF NOT EXISTS storage_locks(scope TEXT PRIMARY KEY)`,
`CREATE TABLE IF NOT EXISTS retention_policies(form_id TEXT PRIMARY KEY REFERENCES forms(id),days INTEGER NOT NULL)`,
`CREATE TABLE IF NOT EXISTS purged_responses(submission_id TEXT PRIMARY KEY REFERENCES submissions(id),purged_at TEXT NOT NULL)`,
`CREATE INDEX IF NOT EXISTS workspace_members_user_idx ON workspace_members(user_id)`,
`CREATE INDEX IF NOT EXISTS workspace_forms_workspace_idx ON workspace_forms(workspace_id)`,
`CREATE TABLE IF NOT EXISTS verified_emails(user_id TEXT PRIMARY KEY REFERENCES users(id),verified_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS email_challenges(hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS workspace_invites(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspaces(id),email TEXT NOT NULL,role TEXT NOT NULL,inviter_id TEXT NOT NULL REFERENCES users(id),token_hash TEXT NOT NULL UNIQUE,expires_at TEXT NOT NULL,status TEXT NOT NULL,created_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS ownership_requests(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspaces(id),from_id TEXT NOT NULL REFERENCES users(id),to_id TEXT NOT NULL REFERENCES users(id),status TEXT NOT NULL,expires_at TEXT NOT NULL,created_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS approval_policies(form_id TEXT PRIMARY KEY REFERENCES forms(id),mode TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS response_approvals(submission_id TEXT PRIMARY KEY REFERENCES submissions(id),form_id TEXT NOT NULL REFERENCES forms(id),mode TEXT NOT NULL,status TEXT NOT NULL,step INTEGER NOT NULL DEFAULT 1,updated_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS approval_events(id TEXT PRIMARY KEY,submission_id TEXT NOT NULL REFERENCES submissions(id),actor_id TEXT NOT NULL REFERENCES users(id),step INTEGER NOT NULL,decision TEXT NOT NULL,comment TEXT NOT NULL,created_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS approval_stage_policies(form_id TEXT PRIMARY KEY REFERENCES forms(id),stages_json TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS response_stage_snapshots(submission_id TEXT PRIMARY KEY REFERENCES submissions(id),stages_json TEXT NOT NULL)`,
`CREATE INDEX IF NOT EXISTS approval_form_idx ON response_approvals(form_id,status)`,
`CREATE INDEX IF NOT EXISTS invite_workspace_idx ON workspace_invites(workspace_id,status)`,
`CREATE INDEX IF NOT EXISTS ownership_target_idx ON ownership_requests(to_id,status)`,
`CREATE TABLE IF NOT EXISTS signing_keys(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),public_jwk TEXT NOT NULL,fingerprint TEXT NOT NULL,created_at TEXT NOT NULL,revoked_at TEXT)`,
`CREATE UNIQUE INDEX IF NOT EXISTS signing_active_idx ON signing_keys(user_id) WHERE revoked_at IS NULL`,
`CREATE TABLE IF NOT EXISTS signing_challenges(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),form_id TEXT NOT NULL REFERENCES forms(id),submission_id TEXT NOT NULL REFERENCES submissions(id),key_id TEXT NOT NULL REFERENCES signing_keys(id),payload TEXT NOT NULL,expires_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS response_signatures(id TEXT PRIMARY KEY,form_id TEXT NOT NULL REFERENCES forms(id),submission_id TEXT NOT NULL REFERENCES submissions(id),user_id TEXT NOT NULL REFERENCES users(id),key_id TEXT NOT NULL REFERENCES signing_keys(id),payload TEXT NOT NULL,signature TEXT NOT NULL,created_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS audit(id TEXT PRIMARY KEY,user_id TEXT,form_id TEXT,event TEXT NOT NULL,created_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS rate_limits(key TEXT PRIMARY KEY,hits BIGINT NOT NULL,expires_at BIGINT NOT NULL)`,
`CREATE INDEX IF NOT EXISTS rate_limits_expiry_idx ON rate_limits(expires_at)`,
`CREATE TABLE IF NOT EXISTS siem_delivery(event_id TEXT PRIMARY KEY REFERENCES audit(id),status TEXT NOT NULL,attempts INTEGER NOT NULL,available_at TEXT NOT NULL,lease_until TEXT,lease_token TEXT)`,
`CREATE INDEX IF NOT EXISTS siem_delivery_ready_idx ON siem_delivery(status,available_at)`];
export async function openDb({url=process.env.DATABASE_URL,path=process.env.SQLITE_PATH||'./data/formgrid.db'}={}){
 if(url){const {Pool}=await import('pg');const pool=new Pool({connectionString:url});const wrap=client=>({async all(sql,args=[]){let i=0;return (await client.query(sql.replace(/\?/g,()=>'$'+(++i)),args)).rows},async run(sql,args=[]){let i=0;return (await client.query(sql.replace(/\?/g,()=>'$'+(++i)),args)).rowCount},async get(sql,args=[]){return (await this.all(sql,args))[0]}});const db=wrap(pool);db.kind='pg';db.tx=async fn=>{const client=await pool.connect();try{await client.query('BEGIN');const r=await fn(wrap(client));await client.query('COMMIT');return r}catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}};db.close=()=>pool.end();for(const s of schema)await db.run(s);return db}
 const {DatabaseSync}=await import('node:sqlite');if(path!==':memory:')mkdirSync(dirname(resolve(path)),{recursive:true});const conn=new DatabaseSync(path);conn.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');for(const s of schema)conn.exec(s);const direct={async all(sql,args=[]){return conn.prepare(sql).all(...args)},async get(sql,args=[]){return conn.prepare(sql).get(...args)},async run(sql,args=[]){return Number(conn.prepare(sql).run(...args).changes)}};
 // Queue every operation so no request can accidentally join another transaction.
 let tail=Promise.resolve();const queue=fn=>{const result=tail.then(fn);tail=result.catch(()=>{});return result};return {kind:'sqlite',all:(...a)=>queue(()=>direct.all(...a)),get:(...a)=>queue(()=>direct.get(...a)),run:(...a)=>queue(()=>direct.run(...a)),tx:fn=>queue(async()=>{conn.exec('BEGIN IMMEDIATE');try{let r=await fn(direct);conn.exec('COMMIT');return r}catch(e){conn.exec('ROLLBACK');throw e}}),close:()=>queue(()=>conn.close())};
}
