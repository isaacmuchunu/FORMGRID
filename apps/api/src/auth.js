import {randomBytes,randomUUID,createHash,scrypt,timingSafeEqual,createCipheriv,createDecipheriv} from 'node:crypto';
import {promisify} from 'node:util';
import {FormError} from '../../../packages/core/index.js';
const derive=promisify(scrypt);
export const now=()=>new Date().toISOString();
export const future=ms=>new Date(Date.now()+ms).toISOString();
export const hash=s=>createHash('sha256').update(s).digest('hex');
export const token=()=>randomBytes(32).toString('base64url');
export const id=()=>randomUUID();
export const parseCookies=header=>Object.fromEntries(String(header||'').split(';').map(s=>s.trim().split(/=(.*)/s).slice(0,2)).filter(x=>x.length===2));
export function sessionCookie(value,secure=false,maxAge=604800){return `fg_session=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure?'; Secure':''}`}
export async function passwordHash(password){const salt=randomBytes(16).toString('hex');return salt+':'+(await derive(password,salt,64)).toString('hex')}
export async function verifyPassword(password,stored){try{const [salt,h]=stored.split(':');const actual=await derive(password,salt,64);const expected=Buffer.from(h,'hex');return expected.length===actual.length&&timingSafeEqual(actual,expected)}catch{return false}}
export function normalizeCredentials(body){const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';const password=body.password;if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||typeof password!=='string'||password.length<12||password.length>256)throw new FormError('Use a valid email and a password of 12–256 characters');return {email,password}}
export async function createSession(db,userId){const value=token();await db.run('INSERT INTO sessions(hash,user_id,expires_at) VALUES(?,?,?)',[hash(value),userId,future(7*86400000)]);return value}
export async function currentUser(db,req){const value=parseCookies(req.headers.cookie).fg_session;if(!value||!/^[-\w]{43}$/.test(value))return null;return await db.get('SELECT users.id,users.email,verified_emails.verified_at FROM users LEFT JOIN verified_emails ON verified_emails.user_id=users.id JOIN sessions ON sessions.user_id=users.id WHERE sessions.hash=? AND sessions.expires_at>?',[hash(value),now()])||null}
export function tokenCipher(key){const k=Buffer.from(key||'','base64');if(k.length!==32)throw new FormError('Google integration requires a configured 32-byte token encryption key',503);return {encrypt(value){const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',k,iv);const data=Buffer.concat([cipher.update(JSON.stringify(value),'utf8'),cipher.final()]);return [iv,cipher.getAuthTag(),data].map(b=>b.toString('base64url')).join('.')},decrypt(value){const [iv,tag,data]=value.split('.').map(s=>Buffer.from(s,'base64url'));const cipher=createDecipheriv('aes-256-gcm',k,iv);cipher.setAuthTag(tag);return JSON.parse(Buffer.concat([cipher.update(data),cipher.final()]).toString('utf8'))}}}
