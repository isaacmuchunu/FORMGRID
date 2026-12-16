import {FormError} from '../../../packages/core/index.js';
import {id,hash} from './auth.js';
import {stageObject} from './object-store.js';
import {reserveStorage} from './storage-policy.js';
const reject=m=>{throw new FormError(m,422)};
// Files are never rendered inline. Store bytes in the same transaction as the response.
export function attachmentBytes(type,value){
 if(type==='signature'){
  const strokes=value.strokes; // validated by shared schema; only numbers enter generated SVG.
  const paths=strokes.map(s=>`<polyline points="${s.map(p=>p.join(',')).join(' ')}"/>`).join('');
  return {name:'signature.svg',mime:'image/svg+xml',bytes:Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 400" width="1000" height="400"><rect width="1000" height="400" fill="white"/><g fill="none" stroke="#17212a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${paths}</g></svg>`)};
 }
 const bytes=Buffer.from(value.data,'base64');if(!bytes.length||bytes.length>2*1024*1024||bytes.toString('base64')!==value.data)reject('Invalid file encoding or size');
 const mime=value.mime;const ok=mime==='application/pdf'?bytes.subarray(0,5).toString()==='%PDF-':mime==='image/png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):mime==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes.at(-2)===255&&bytes.at(-1)===217:false;
 if(!ok)reject('File content does not match its declared type');
 const extension={'application/pdf':'.pdf','image/png':'.png','image/jpeg':'.jpg'}[mime];const name=value.name.replace(/[^\w .-]/g,'_').replace(/^\.+/,'').slice(0,100)||'file';return {name:name+(!name.toLowerCase().endsWith(extension)?extension:''),mime,bytes};
}
export async function persistAttachments(q,doc,clean,responseId,form,options={}){let total=0,prepared=[];for(const n of doc.elements){if(!['file','signature'].includes(n.type)||!clean[n.id])continue;const a=attachmentBytes(n.type,clean[n.id]);total+=a.bytes.length;if(total>4*1024*1024)reject('Total attachment size exceeds 4 MiB');if(n.type==='file'&&options.scan)await options.scan(a.bytes);prepared.push({n,a})}if(options.config)await reserveStorage(q,form,total,options.config,options.pg);for(const {n,a} of prepared){const key=id();await q.run('INSERT INTO attachments(id,form_id,submission_id,field_id,name,mime,size_bytes,sha256,data) VALUES(?,?,?,?,?,?,?,?,?)',[key,form.id,responseId,n.id,a.name,a.mime,a.bytes.length,hash(a.bytes),a.bytes.toString('base64')]);if(options.store)await stageObject(q,form.id,key);clean[n.id]={attachmentId:key,name:a.name,mime:a.mime,size:a.bytes.length,sha256:hash(a.bytes)};}return clean}
