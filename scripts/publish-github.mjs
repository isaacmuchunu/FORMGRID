// Publish the tested release to the owner's existing repository without rewriting history.
import {execFileSync} from 'node:child_process';
import {cpSync,mkdirSync,mkdtempSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const project=fileURLToPath(new URL('../',import.meta.url));
const target='https://github.com/isaacmuchunu/FORMGRID.git';
const localTest=process.argv.includes('--local-test');
const testRemote=process.env.FORMGRID_TEST_REMOTE;
if(localTest&&!testRemote)throw new Error('Local test requires FORMGRID_TEST_REMOTE');
const remote=localTest?testRemote:target;
const push=process.argv.includes('--push');
const dir=mkdtempSync(join(tmpdir(),'formgrid-release-'));
const git=(...args)=>execFileSync('git',args,{cwd:dir,encoding:'utf8',stdio:['ignore','pipe','inherit']}).trim();
const log=console.log;
try{
 if(!localTest){
  // GitHub CLI supplies the credential helper; never store a token in the repository.
  const login=execFileSync('gh',['api','user','--jq','.login'],{encoding:'utf8'}).trim();
  if(login!=='isaacmuchunu')throw new Error('Authenticate gh as isaacmuchunu first');
  execFileSync('gh',['auth','setup-git'],{stdio:'inherit'});
 }
 git('clone','--branch','main','--single-branch',remote,'.');
 const base=git('rev-parse','HEAD');
 const backup='backup/pre-formgrid-'+base.slice(0,12);
 git('branch',backup,base);
 // Use the current authenticated owner's configured Git email; do not forge authorship or dates.
 git('config','user.name','isaacmuchunu');
 if(!git('config','user.email'))throw new Error('Configure git user.email to your verified GitHub email');
 const groups=[
  ['chore: replace obsolete source with FormGrid workspace',['package.json','pnpm-workspace.yaml','.gitignore','.dockerignore']],
  ['feat: add shared schema, validation and calculation engine',['packages/core']],
  ['feat: implement authenticated REST API, persistence and Google Sheets outbox',['apps/api']],
  ['feat: add React designer, styling, publishing and response management',['apps/web']],
  ['test: add schema, HTTP, integration and configuration regression tests',['tests','examples']],
  ['build: add deployment and CI configuration',['Dockerfile','compose.yaml','.env.example','.github','scripts']],
  ['docs: document installation, integration constraints and release verification',['README.md','docs']]
 ];
 for(const [index,[message,paths]] of groups.entries()){
  if(index===0)git('rm','-r','--ignore-unmatch','src');
  for(const p of paths){const source=join(project,p),dest=join(dir,p);if(!existsSync(source))continue;mkdirSync(resolve(dest,'..'),{recursive:true});if(existsSync(dest))rmSync(dest,{recursive:true,force:true});cpSync(source,dest,{recursive:true});git('add','-A','--',p)}
  if(git('status','--porcelain')){git('commit','-m',message);log(message)}
 }
 // Verify the checked-out release, not just the original archive.
 execFileSync(process.execPath,['--test',...['api','config','core','google'].map(n=>'tests/'+n+'.test.js')],{cwd:dir,stdio:'inherit'});
 log('Original main: '+base);log('Release commit: '+git('rev-parse','HEAD'));log('Release checkout: '+dir);
 if(push){
  // Fast-forward only; if upstream changed, git rejects the push.
  git('push','--atomic','origin',backup+':refs/heads/'+backup,'HEAD:refs/heads/main');
  log('Published to '+remote+' (backup branch: '+backup+')');
 }else log('Dry run: nothing was pushed. Re-run with --push to publish.');
}catch(error){console.error('Release stopped:',error.message);console.error('Checkout retained at '+dir);process.exitCode=1}
