// Run from a trusted, clean local checkout. No GitHub runner credentials.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {strict as assert} from 'node:assert';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const run=(cmd,args,opts={})=>execFileSync(cmd,args,{maxBuffer:128*1024*1024,...opts});
const git=(...args)=>run('git',args).toString().trim();
const mode=process.argv[2];
assert(['--check','--deploy','--package-test'].includes(mode),'Use --check or --deploy');
assert.equal(git('branch','--show-current'),'main','Select main before deploying');
assert.equal(git('status','--porcelain'),'','Commit local changes first');
const revision=git('rev-parse','HEAD');
assert.match(revision,/^[a-f0-9]{40}$/);
run(process.execPath,['scripts/build.mjs'],{stdio:'inherit'});
const paths=['app/server.mjs','简历主页选稿'];
const files=run('git',['ls-tree','-rz',revision,'--',...paths]).toString().split('\0').filter(Boolean);
for(const entry of files){
  const [meta,name]=entry.split('\t');
  assert(meta.startsWith('100644 blob ')||meta.startsWith('100755 blob '));
  assert(/^(?:app\/server\.mjs|简历主页选稿\/(?:A\.html|assets\/(?:(?:life|honors)\/[a-z-]+\.webp|[\w-]+\.(?:js|css|webp|svg|jpg))))$/.test(name),name);
}
const bundle=run('git',['archive','--format=tar.gz',revision,'--',...paths]);
const hash=createHash('sha256').update(bundle).digest('hex');
console.log('Release',revision.slice(0,12),files.length,'files,',bundle.length,'bytes');
if(mode==='--package-test')process.exit(0);
const ssh=['-T','-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','-o','ForwardAgent=no',
  '-o','ClearAllForwardings=yes','-o','ConnectTimeout=12','-o','ServerAliveInterval=15'];
const alias='aliyun-main';
const host=run('ssh',['-G',...ssh,alias]).toString();
assert(/^hostname 47\.93\.128\.56\r?$/m.test(host)&&/^user admin\r?$/m.test(host),'Unexpected SSH target');
const script=readFileSync('scripts/release.sh','utf8').replaceAll('\r\n','\n');
const quote=s=>"'"+s.replaceAll("'","'\\''")+"'";
const command='sudo -n /bin/bash -c '+quote(script)+' portfolio '+mode+' '+revision+' '+hash;
run('ssh',[...ssh,alias,command],{input:mode==='--deploy'?bundle:Buffer.alloc(0),stdio:['pipe','inherit','inherit']});
