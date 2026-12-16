import {isIP} from 'node:net';
import {hash} from './auth.js';
import {FormError} from '../../../packages/core/index.js';
// Shared, atomic fixed-window counters. All replicas must use the same DB and synchronized clocks.
// The key is hashed so client IPs and email addresses are not stored as plaintext.
export function createRateLimiter(db,{clock=Date.now}={}){
 let nextCleanup=0;
 return async function rate(key,max,ms){
  if(!Number.isSafeInteger(max)||max<1||!Number.isSafeInteger(ms)||ms<1)throw Error('Invalid rate policy');
  const t=clock(),bucket=Math.floor(t/ms),expires=(bucket+1)*ms;
  const counter=hash(`${key}:${ms}:${bucket}`);
  // RETURNING gives the count from the very same atomic update, even on PostgreSQL replicas.
  const row=await db.get('INSERT INTO rate_limits(key,hits,expires_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET hits=rate_limits.hits+1 RETURNING hits',[counter,1,expires]);
  if(t>=nextCleanup){nextCleanup=t+60000;await db.run('DELETE FROM rate_limits WHERE expires_at<=?',[t]);}
  if(Number(row.hits)>max){const e=new FormError('Too many requests; try again later',429);e.retryAfter=Math.max(1,Math.ceil((expires-t)/1000));throw e;}
 };
}

// Never trust arbitrary forwarded headers. A configured edge proxy must overwrite X-Forwarded-For.
const normalize=ip=>typeof ip==='string'?ip.replace(/^::ffff:(?=\d+\.)/,''):'';
export function clientAddress(req,trusted=[]){const peer=normalize(req.socket.remoteAddress)||'unknown';if(!trusted.map(normalize).includes(peer))return peer;const forwarded=normalize(req.headers['x-forwarded-for']);if(!isIP(forwarded))throw new FormError('Trusted proxy must provide a single client IP',400);return forwarded;}
