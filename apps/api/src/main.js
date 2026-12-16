import {startServer} from './http.js';
const app=await startServer();console.log('FormGrid listening at '+app.url);let stopping=false;async function stop(){if(stopping)return;stopping=true;await app.close();process.exit(0)}process.on('SIGTERM',stop);process.on('SIGINT',stop);
