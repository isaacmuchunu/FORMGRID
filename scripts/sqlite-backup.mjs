import {DatabaseSync,backup} from 'node:sqlite';
import {mkdtemp,chmod,link,rm,mkdir} from 'node:fs/promises';
import {dirname,resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
// SQLite online backup captures WAL-backed writes consistently. Never copy a live .db alone.
export async function backupSqlite(source,destination){
 source=resolve(source);destination=resolve(destination);
 if(source===destination)throw Error('Backup destination must differ from source');
 await mkdir(dirname(destination),{recursive:true,mode:0o700});
 const tmp=await mkdtemp(join(dirname(destination),'.formgrid-backup-'));const file=join(tmp,'snapshot.db');
 let db,check;
 try{
  db=new DatabaseSync(source,{readOnly:true});await backup(db,file);db.close();db=null;
  check=new DatabaseSync(file,{readOnly:true});const rows=check.prepare('PRAGMA integrity_check').all();if(rows.length!==1||rows[0].integrity_check!=='ok')throw Error('Backup integrity check failed');
  const violations=check.prepare('PRAGMA foreign_key_check').all();if(violations.length)throw Error('Backup foreign key check failed');
  const count=check.prepare('SELECT COUNT(*) AS n FROM users').get().n;check.close();check=null;
  await chmod(file,0o600);await link(file,destination); // Atomic creation, no overwrite of an existing backup.
  return {destination,users:count,integrity:'ok'};
 }finally{check?.close();db?.close();await rm(tmp,{recursive:true,force:true});}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const [source,destination]=process.argv.slice(2);if(!source||!destination){console.error('Usage: node scripts/sqlite-backup.mjs SOURCE.db NEW-BACKUP.db');process.exitCode=2;}else{try{console.log(JSON.stringify(await backupSqlite(source,destination)));}catch(e){console.error('Backup failed:',e.message);process.exitCode=1;}}}
