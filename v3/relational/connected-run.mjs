import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {serveConnected} from './connected-server.mjs';
const directory=await mkdtemp(join(tmpdir(),'shoe-rel-connected-'));
try {
 const app=await serveConnected(directory);
 console.log('仅用虚构资料，测试地址：'+app.url+'/v3/');
 await new Promise(r=>{process.once('SIGINT',r);process.once('SIGTERM',r);});
 await app.close();
} finally {await rm(directory,{recursive:true,force:true});}
