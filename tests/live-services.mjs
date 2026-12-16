// Explicit integration entry points. No silent skips or fake service substitutes.
// Use only disposable databases/buckets and an explicitly approved test recipient.
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {createObjectStore} from '../apps/api/src/object-store.js';
import {clamScanner} from '../apps/api/src/storage-policy.js';
import {openDb} from '../apps/api/src/db.js';
import {createRateLimiter} from '../apps/api/src/rate-limit.js';
import {startServer} from '../apps/api/src/http.js';
import {blankForm} from '../packages/core/index.js';
import {mailService} from '../apps/api/src/mail.js';
const env=process.env,mode=process.argv[2];
function required(key){if(!env[key])throw Error('Set '+key+' for this live check');return env[key];}
function client(base){let cookie='';return async(path,method='GET',body)=>{const r=await fetch(base+'/api'+path,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return {status:r.status,data:await r.json()}}}
function doc(type='text'){let d=blankForm('Integration test');d.elements=[{id:'answer',type,label:'Answer',x:16,y:32,w:300,h:112,required:true},{id:'submit',type:'button',label:'Submit',x:16,y:160,w:180,h:48}];return d;}
const password='live-test-password-123';
async function postgres(){
 const url=required('FG_TEST_POSTGRES_URL');const {Client}=await import('pg');
 const admin=new Client({connectionString:url});await admin.connect();const schema='fg_test_'+randomBytes(12).toString('hex');
 let a,b;try{
  // Restrict the application and test fixtures to a fresh namespace; never drop an existing schema.
  await admin.query('CREATE SCHEMA '+schema);const scoped=new URL(url);scoped.searchParams.set('options','-c search_path='+schema);const dbUrl=scoped.toString();
  const file={name:'test.pdf',mime:'application/pdf',data:Buffer.from('%PDF-1.4\n%%EOF').toString('base64')};
  a=await startServer({database:{url:dbUrl},config:{port:0,attachmentQuotaBytes:20},startWorker:false});
  b=await startServer({database:{url:dbUrl},config:{port:0,attachmentQuotaBytes:20},startWorker:false});
  const owner=client(a.url),other=client(b.url),p1=client(a.url),p2=client(b.url);
  assert.equal((await owner('/auth/register','POST',{email:'owner@integration.test',password})).status,201);
  assert.equal((await other('/auth/register','POST',{email:'other@integration.test',password})).status,201);
  async function publish(type){const f=(await owner('/forms','POST',{definition:doc(type)})).data;assert.equal((await owner('/forms/'+f.id+'/publish','POST',{revision:1})).status,200);return f;}
  const f=await publish('text');const path='/public/forms/'+f.slug+'/responses';const same={version:1,idempotencyKey:randomUUID(),values:{answer:'one'}};
  const duplicates=await Promise.all(Array.from({length:12},(_,i)=>(i%2?p1:p2)(path,'POST',same)));
  assert.ok(duplicates.every(r=>r.status===201));assert.equal(new Set(duplicates.map(r=>r.data.id)).size,1);assert.equal(duplicates.filter(r=>!r.data.duplicate).length,1);
  const different=await Promise.all(Array.from({length:12},(_,i)=>(i%2?p1:p2)(path,'POST',{...same,idempotencyKey:randomUUID(),values:{answer:'r'+i}})));
  assert.ok(different.every(r=>r.status===201));const rows=(await owner('/forms/'+f.id+'/responses')).data.items;assert.equal(rows.length,13);assert.deepEqual(rows.map(r=>r.sequence),Array.from({length:13},(_,i)=>i+1));assert.equal((await other('/forms/'+f.id+'/responses')).status,404);
  const [f1,f2]=[await publish('file'),await publish('file')];const payload=()=>({version:1,idempotencyKey:randomUUID(),values:{answer:file}});
  const uploads=await Promise.all([p1('/public/forms/'+f1.slug+'/responses','POST',payload()),p2('/public/forms/'+f2.slug+'/responses','POST',payload())]);assert.deepEqual(uploads.map(r=>r.status).sort(),[201,413]);
  const ra=createRateLimiter(a.db),rb=createRateLimiter(b.db);const rates=await Promise.allSettled(Array.from({length:30},(_,i)=>(i%2?ra:rb)('live-concurrency',10,3600000)));assert.equal(rates.filter(r=>r.status==='fulfilled').length,10);assert.equal(rates.filter(r=>r.status==='rejected'&&r.reason.status===429).length,20);
  console.log('PASS: real PostgreSQL, two application replicas, idempotent submissions, sequence allocation, quota serialization, tenant access and distributed rate limiting');
 }finally{await b?.close();await a?.close();await admin.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE');await admin.end();}
}
async function s3(){
 const store=await createObjectStore({s3Bucket:required('FG_TEST_S3_BUCKET'),s3Region:env.S3_REGION||'us-east-1',s3Endpoint:env.S3_ENDPOINT,s3PathStyle:env.S3_PATH_STYLE==='true'});const key='formgrid-integration/'+randomUUID();const data=randomBytes(65536);
 try{await store.put(key,data);assert.deepEqual(await store.get(key,data.length),data);await assert.rejects(store.get(key,data.length-1));await store.remove(key);await assert.rejects(store.get(key,data.length));console.log('PASS: real S3-compatible PUT, GET, bounds check and DELETE');}finally{await store.remove(key);}
}
async function clamav(){
 const scan=clamScanner({clamHost:required('CLAMD_HOST'),clamPort:Number(env.CLAMD_PORT||3310),requireMalwareScan:true});await scan(Buffer.from('FormGrid clean integration sample'));
 // EICAR is a harmless antivirus test pattern, not executable malware.
 const sample='X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';
 await assert.rejects(scan(Buffer.from(sample)),e=>e.status===422);console.log('PASS: real ClamAV clean and EICAR test file responses');
}
async function email(){
 if(env.FG_SEND_LIVE_TEST_EMAIL!=='yes')throw Error('Set FG_SEND_LIVE_TEST_EMAIL=yes to authorize one actual test email');
 const to=required('FG_TEST_EMAIL_TO'),apiKey=required('RESEND_API_KEY'),from=required('EMAIL_FROM');const db=await openDb({path:':memory:',url:''});const svc=mailService(db,{interval:1000,emailApiKey:apiKey,emailFrom:from,securityKey:randomBytes(32).toString('base64')});
 try{const key=await svc.enqueue(db,{to,subject:'FormGrid integration test',text:'This is a user-authorized FormGrid email delivery test.'});assert.equal(await svc.tick(),true);assert.equal((await db.get('SELECT status FROM email_jobs WHERE id=?',[key])).status,'sent');console.log('PASS: live email provider accepted the queued test message; verify receipt separately');}finally{await svc.stop();await db.close()}
}
if(!['postgres','s3','clamav','email'].includes(mode))throw Error('Usage: node tests/live-services.mjs postgres|s3|clamav|email');await ({postgres,s3,clamav,email})[mode]();
