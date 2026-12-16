import {strict as assert} from 'node:assert';
import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {once} from 'node:events';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import './build.mjs';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const folder=mkdtempSync(join(tmpdir(),'portfolio-test-'));
const port=18000+Math.floor(Math.random()*20000);
const base='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['app/server.mjs'],{
  env:{...process.env,JB_DATA_DIR:folder,PORT:String(port),SITE_ORIGIN:base},stdio:['ignore','pipe','inherit']
});
try{
  const ready=once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});
  assert.match(String((await ready)[0]),/Portfolio ready/);
  const state=await (await fetch(base+'/api/session')).json();
  assert.equal(state.owner,false);
  assert.equal((await fetch(base+'/api/applications')).status,401);
  for(const target of ['/app/server.mjs','/private/portfolio.sqlite','/papers/HSC-GeoNet.pdf']){
    assert.equal((await fetch(base+target)).status,404);
  }
  const paths=['A.html',...readdirSync('简历主页选稿/assets',{recursive:true,withFileTypes:true})
    .filter(item=>item.isFile()).map(item=>join(item.parentPath,item.name).replaceAll('\\','/').slice('简历主页选稿/'.length))];
  for(const file of paths){
    const response=await fetch(base+'/'+(file==='A.html'?'':file));
    assert.equal(response.status,200,file);
    assert.ok(Buffer.from(await response.arrayBuffer()).equals(readFileSync('简历主页选稿/'+file)),file);
  }
  console.log('Verified',paths.length,'web files and guest access boundaries.');
}finally{
  if(server.exitCode===null){
    const done=once(server,'exit');
    server.kill();
    await done;
  }
  rmSync(folder,{recursive:true,force:true,maxRetries:4,retryDelay:100});
}
