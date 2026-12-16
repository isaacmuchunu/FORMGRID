import {spawn} from 'node:child_process';
const cmd=process.platform==='win32'?'npm.cmd':'npm';
const children=[spawn(cmd,['run','dev:api'],{stdio:'inherit',shell:process.platform==='win32'}),spawn(cmd,['run','dev:web'],{stdio:'inherit',shell:process.platform==='win32'})];
let stopping=false;
function stop(code=0){if(stopping)return;stopping=true;for(const c of children)c.kill();process.exitCode=code}
for(const c of children)c.on('exit',code=>stop(code??1));
process.on('SIGINT',()=>stop());process.on('SIGTERM',()=>stop());
