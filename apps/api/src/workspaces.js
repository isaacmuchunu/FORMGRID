import {auditEvent} from './siem.js';
import {FormError} from '../../../packages/core/index.js';
import {id,now} from './auth.js';
export const ROLES=['admin','editor','analyst','viewer'];
const permissions={owner:['read','edit','publish','responses','manage'],admin:['read','edit','publish','responses','manage'],editor:['read','edit'],analyst:['read','responses'],viewer:['read']};
export const can=(role,action)=>permissions[role]?.includes(action)===true;
const fail=(message,status=400)=>{throw new FormError(message,status)};
export async function membership(q,userId,workspaceId,action='read',lock=false){
 const w=await q.get('SELECT * FROM workspaces WHERE id=?'+(lock?' FOR UPDATE':''),[workspaceId]);
 const m=w&&await q.get('SELECT role FROM workspace_members WHERE workspace_id=? AND user_id=?',[workspaceId,userId]);
 if(!m)fail('Workspace not found',404);if(!can(m.role,action))fail('Insufficient workspace permission',403);return {...w,role:m.role};
}
export function workspaceService(db){
 const locked=(q,u,w)=>membership(q,u,w,'manage',db.kind==='pg');
 async function list(u){return db.all('SELECT w.id,w.name,w.owner_id,m.role FROM workspaces w JOIN workspace_members m ON w.id=m.workspace_id WHERE m.user_id=? ORDER BY w.name',[u])}
 async function create(u,name){if(typeof name!=='string'||!name.trim()||name.length>120)fail('Enter a workspace name of up to 120 characters');return db.tx(async q=>{const w=id();await q.run('INSERT INTO workspaces(id,name,owner_id,created_at) VALUES(?,?,?,?)',[w,name.trim(),u,now()]);await q.run('INSERT INTO workspace_members(workspace_id,user_id,role) VALUES(?,?,?)',[w,u,'owner']);await auditEvent(q,'workspace.created',u);return {id:w,name:name.trim(),owner_id:u,role:'owner'}})}
 async function members(u,w){await membership(db,u,w,'manage');return db.all('SELECT m.user_id,u.email,m.role FROM workspace_members m JOIN users u ON u.id=m.user_id WHERE m.workspace_id=? ORDER BY u.email',[w])}
 async function put(u,w,{email,role},inviteOnly=false){if(!ROLES.includes(role)||typeof email!=='string'||email.length>254)fail('Invalid email or role');return db.tx(async q=>{const actor=await locked(q,u,w);const target=await q.get('SELECT id FROM users WHERE email=?',[email.trim().toLowerCase()]);if(!target)fail('Account not found; ask the member to register first',404);const existing=await q.get('SELECT role FROM workspace_members WHERE workspace_id=? AND user_id=?',[w,target.id]);if(inviteOnly&&!existing)fail('Send an email invitation to add new members',403);if(target.id===u||existing?.role==='owner'||(actor.role!=='owner'&&(role==='admin'||existing?.role==='admin')))fail('Only the owner may manage administrators; owner and self roles are protected',403);await q.run('INSERT INTO workspace_members(workspace_id,user_id,role) VALUES(?,?,?) ON CONFLICT(workspace_id,user_id) DO UPDATE SET role=excluded.role',[w,target.id,role]);await auditEvent(q,'workspace.membership.changed',u);return {ok:true}})}
 async function remove(u,w,target){return db.tx(async q=>{const actor=await locked(q,u,w);const m=await q.get('SELECT role FROM workspace_members WHERE workspace_id=? AND user_id=?',[w,target]);if(!m)fail('Member not found',404);if(target===u||m.role==='owner'||(actor.role!=='owner'&&m.role==='admin'))fail('Cannot remove this member',403);await q.run('DELETE FROM workspace_members WHERE workspace_id=? AND user_id=?',[w,target]);await auditEvent(q,'workspace.membership.removed',u);return {ok:true}})}
 return {list,create,members,put,remove};
}
