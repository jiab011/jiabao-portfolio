// Single-owner site. Bind exclusively to loopback, including behind an HTTPS proxy.
import {createServer} from 'node:http';
import {randomBytes, randomUUID, scrypt, timingSafeEqual, createHash} from 'node:crypto';
import {promisify} from 'node:util';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../简历主页选稿');
const data=path.resolve(process.env.JB_DATA_DIR || path.join(here,'private'));
const port=Number(process.env.PORT||4371);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid PORT');
const localOrigin='http://127.0.0.1:'+port;
const origin=process.env.SITE_ORIGIN||localOrigin;
const site=new URL(origin);
const secure=site.protocol==='https:';
if(site.origin!==origin||(!secure&&origin!==localOrigin))throw Error('SITE_ORIGIN must be an HTTPS origin (no trailing slash)');
if(data===root||data.startsWith(root+path.sep))throw Error('Keep private files outside the web directory');
const token=()=>randomBytes(32).toString('base64url');
const hash=s=>createHash('sha256').update(s).digest('hex');
const derive=(password,salt)=>promisify(scrypt)(password,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024});
const sessionName=secure?'__Host-jb_owner':'jb_owner_'+port;
const cookie=(value,age)=>sessionName+'='+value+'; Path=/; Max-Age='+age+'; HttpOnly; SameSite=Strict'+(secure?'; Secure':'');
const idle=60*60*1000;
const lifetime=12*60*60*1000;
const sessions=new Map();
const attempts=new Map();
let hashing=0;
fs.mkdirSync(data,{recursive:true,mode:0o700});
const db=new DatabaseSync(path.join(data,'portfolio.sqlite'));
db.exec(`
 PRAGMA busy_timeout=5000;
 PRAGMA secure_delete=ON;
 CREATE TABLE IF NOT EXISTS owner (id INTEGER PRIMARY KEY CHECK(id=1), salt TEXT NOT NULL, value BLOB NOT NULL);
 CREATE TABLE IF NOT EXISTS invite (id INTEGER PRIMARY KEY CHECK(id=1), digest TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS applications (id TEXT PRIMARY KEY, version INTEGER NOT NULL, updated TEXT NOT NULL, content TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS papers (id INTEGER PRIMARY KEY CHECK(id BETWEEN 1 AND 3), version TEXT NOT NULL, published INTEGER NOT NULL, pdf BLOB NOT NULL);
`);
const owner=()=>db.prepare('SELECT * FROM owner WHERE id=1').get();
const activation=path.join(data,'首次设密.html');
// No open registration. Possession of the one-use file authorizes enrollment.
function issue(){
 if(owner()||(!process.argv.includes('--renew-invite')&&fs.existsSync(activation)&&db.prepare('SELECT id FROM invite').get()))return;
 const key=token();
 db.prepare('INSERT OR REPLACE INTO invite VALUES(1,?)').run(hash(key));
 fs.writeFileSync(activation,`<!doctype html><html lang="zh-CN"><meta charset="UTF-8"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width, initial-scale=1"><title>首次设置 · Jiabao Li</title>
 <style>body{font:16px/1.8 -apple-system,"Microsoft YaHei",sans-serif;background:#f5f5f7;display:grid;min-height:90vh;place-items:center;color:#17181c}main{padding:40px;max-width:420px;background:#fff;border-radius:28px}p{color:#63666d}a{background:#07e;border-radius:34px;display:inline-block;padding:9px 22px;color:white;text-decoration:none}</style>
 <main><strong>Jiabao Li</strong><h1>设置个人登录密码</h1><p>此文件只供本人使用。首次设密后链接自动失效，请勿转发。请先确认个人主页服务已启动。</p>
 <a href="${origin}/#activate=${key}">开始设置 →</a></main></html>`,{mode:0o600});
}
function fail(status,code){throw Object.assign(new Error(code),{status})}
function cleanSessions(){
 const now=Date.now();
 for(const [id,s] of sessions)if(now>=s.until||now>=s.hard)sessions.delete(id);
 for(const [key,a] of attempts)if(a.until<=now)attempts.delete(key);
}
setInterval(cleanSessions,60000).unref();
function identify(req){
 const id=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(sessionName+'='))?.slice(sessionName.length+1);
 if(!id)return;
 const session=sessions.get(hash(id));
 if(!session)return;
 if(session.until<=Date.now()||session.hard<=Date.now()){sessions.delete(session.key);return}
 return session
}
function signIn(res){
 const id=token(),key=hash(id),now=Date.now();
 if(sessions.size>=12)sessions.delete(sessions.keys().next().value);
 const session={key,csrf:token(),until:now+idle,hard:now+lifetime};
 sessions.set(key,session);
 res.setHeader('Set-Cookie',cookie(id,lifetime/1000));
 return session
}
function state(s){
 const papers=db.prepare('SELECT id,version,published FROM papers WHERE published=1 OR ?=1').all(s?1:0);
 return {owner:!!s,papers,csrf:s?.csrf,expires:s&&Math.min(s.until,s.hard)}
}
function send(res,body,status=200){
 res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(body));
}
async function bytes(req,max){
 if(Number(req.headers['content-length'])>max)fail(413,'size');
 let n=0;const chunks=[];
 for await(const buf of req){n+=buf.length;if(n>max)fail(413,'size');chunks.push(buf)}
 return Buffer.concat(chunks,n)
}
async function read(req,max=128*1024){
 if(req.headers['content-type']?.split(';')[0]!=='application/json')fail(415,'type');
 const buf=await bytes(req,max);
 try{const body=JSON.parse(buf.toString('utf8'));if(typeof body==='object'&&body&&!Array.isArray(body))return body}catch{}
 fail(400,'invalid')
}
function checkWrite(req,s){
 if(req.headers.origin!==origin||req.headers['x-jb-request']!=='1'||(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin'))fail(403,'origin');
 if(s&&req.headers['x-jb-csrf']!==s.csrf)fail(403,'csrf')
}
async function authenticate(req,res,setup){
 checkWrite(req);
 const body=await read(req,2048);
 const password=body.password;
 if(typeof password!=='string'||password.length<12||password.length>128||!password.trim())fail(400,'length');
 const address=secure?(req.headers['x-real-ip']||req.socket.remoteAddress):req.socket.remoteAddress;
 const now=Date.now();
 let a=attempts.get(address);
 if(!a||a.until<=now)a={n:0,until:now+10*60*1000};
 if(a.n>=8||hashing>=2||attempts.size>5000)fail(429,'later');
 a.n++;attempts.set(address,a);
 const account=owner();
 if(setup){
  const invitation=db.prepare('SELECT digest FROM invite WHERE id=1').get();
  if(account||!invitation||typeof body.invite!=='string'||hash(body.invite)!==invitation.digest)fail(403,'invite')
 }else if(!account)fail(401,'credentials');
 hashing++;
 try{
  const salt=account?.salt||token();
  const value=await derive(password,salt);
  if(setup){
   if(owner()||db.prepare('SELECT digest FROM invite').get()?.digest!==hash(body.invite))fail(403,'invite');
   db.prepare('INSERT INTO owner VALUES (1,?,?)').run(salt,value);
   db.exec('DELETE FROM invite');
  }else if(!timingSafeEqual(account.value,value))fail(401,'credentials');
  attempts.delete(address);
  return send(res,state(signIn(res)));
 }finally{hashing--}
}
const stages=['sent','review','exam','first','second','final','offer','other'];
const endStates=['','accepted','rejected','withdrawn','other'];
function date(s,required=false){
 if(!required&&!s)return '';
 if(typeof s!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s)||!Number.isFinite(Date.parse(s+'Z'))||new Date(s+'Z').toISOString().slice(0,16)!==s)fail(400,'invalid');
 return s
}
function str(value,max,required=false){
 if(value===undefined&&!required)return '';
 if(typeof value!=='string'||value.length>max||(required&&!value.trim()))fail(400,'invalid');
 return value.trim();
}
function validate(b){
 if(!['active','closed'].includes(b.status)||!stages.includes(b.stage)||!endStates.includes(b.result||''))fail(400,'invalid');
 if(!Array.isArray(b.extra)||b.extra.length>20)fail(400,'invalid');
 const item={company:str(b.company,160,true),role:str(b.role,160,true),status:b.status,stage:b.stage,result:b.status==='closed'?b.result||'':'',
  appliedAt:date(b.appliedAt,true),extra:b.extra.map(m=>({label:str(m?.label,90,true),at:date(m?.at,true)}))};
 for(const key of ['examAt','firstAt','secondAt','finalAt','followAt'])item[key]=date(b[key]);
 for(const key of ['city','source','contact','url'])item[key]=str(b[key],key==='url'?1500:180);
 if(item.url&&!/^https?:\/\//i.test(item.url))fail(400,'invalid');
 for(const key of ['duties','requirements','notes'])item[key]=str(b[key],12000);
 return item;
}
function publicRecord(row){return {id:row.id,version:row.version,updated:row.updated,...JSON.parse(row.content)}}
function requireOwner(req,s){
 if(!s||identify(req)!==s)fail(401,'login');
 if(req.method!=='GET')checkWrite(req,s);
 s.until=Date.now()+idle;
}
async function api(req,res,pathname){
 const method=req.method,s=identify(req);
 if(pathname==='/api/session'&&method==='GET')return send(res,state(s));
 if(method==='POST'&&['/api/activate','/api/login'].includes(pathname))return authenticate(req,res,pathname==='/api/activate');
 const paper=pathname.match(/^\/api\/papers\/([123])$/);
 if(paper&&method==='GET'){
  const row=db.prepare('SELECT pdf FROM papers WHERE id=? AND (published=1 OR ?=1)').get(Number(paper[1]),s?1:0);
  if(!row)fail(404,'missing');
  res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'");
  res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':'inline; filename="paper-'+paper[1]+'.pdf"','Content-Length':row.pdf.length});res.end(row.pdf);return
 }
 requireOwner(req,s);
 if(method==='POST'&&pathname==='/api/logout'){
  sessions.delete(s.key);res.setHeader('Set-Cookie',cookie('',0));return send(res,{ok:true})
 }
 if(paper){
  const id=Number(paper[1]),version=req.headers['if-match']||'';
  const check=()=>{
   requireOwner(req,s);
   const prev=db.prepare('SELECT version FROM papers WHERE id=?').get(id);
   if((prev?.version||'')!==version)fail(409,'conflict');
  };
  if(method==='PUT'){
   if(req.headers['content-type']!=='application/pdf')fail(415,'pdf');
   const pdf=await bytes(req,32*1024*1024);
   if(pdf.subarray(0,5).toString()!=='%PDF-'||!pdf.subarray(-2048).includes('%%EOF'))fail(400,'pdf');
   check();
   db.prepare('INSERT OR REPLACE INTO papers (id,version,published,pdf) VALUES(?,?,0,?)').run(id,randomUUID(),pdf);
  }else if(method==='PATCH'){
   const b=await read(req,1024);check();
   if(!version||typeof b.published!=='boolean')fail(400,'invalid');
   db.prepare('UPDATE papers SET published=?,version=? WHERE id=?').run(b.published?1:0,randomUUID(),id)
  }else if(method==='DELETE'){
   check();db.prepare('DELETE FROM papers WHERE id=?').run(id)
  }else fail(405,'method');
  return send(res,state(s))
 }
 const match=pathname.match(/^\/api\/applications(?:\/([0-9a-f-]{36}))?$/);
 if(!match)fail(404,'missing');
 const id=match[1],v=Number(req.headers['if-match']);
 if(!id&&method==='GET')return send(res,{items:db.prepare('SELECT * FROM applications ORDER BY updated DESC').all().map(publicRecord)});
 if(id&&method==='DELETE'){
  if(!db.prepare('DELETE FROM applications WHERE id=? AND version=?').run(id,v).changes)fail(409,'conflict');
  return send(res,{ok:true})
 }
 if((!id&&method==='POST')||(id&&method==='PUT')){
  const record=validate(await read(req,200*1024));
  requireOwner(req,s);
  const key=id||randomUUID(),now=new Date().toISOString(),payload=JSON.stringify(record);
  if(!id)db.prepare('INSERT INTO applications VALUES(?,1,?,?)').run(key,now,payload);
  else if(!db.prepare('UPDATE applications SET content=?,updated=?,version=version+1 WHERE id=? AND version=?').run(payload,now,id,v).changes)fail(409,'conflict');
  return send(res,publicRecord(db.prepare('SELECT * FROM applications WHERE id=?').get(key)),id?200:201)
 }
 fail(405,'method')
}

// Only explicitly selected public assets are routable. No directory server.
const files=new Set(['A.html',...('site.css a.css glass.css account.css samples.js trees.js a-gallery.js site.js portfolio.js glass.js account.js mark.svg headshot.jpg height.webp branch.webp whole.webp wood.webp scan.webp leaf.webp').split(' ').map(n=>'assets/'+n)]);
for(const f of fs.readdirSync(path.join(root,'assets')))if(/^(?:RC|OC|DRO)-\d{3}\.js$/.test(f))files.add('assets/'+f);
for(const dir of ['honors','life'])for(const f of fs.readdirSync(path.join(root,'assets',dir))){
 if(/^[a-z-]+\.webp$/.test(f)&&!f.startsWith('day'))files.add('assets/'+dir+'/'+f);
}
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.svg':'image/svg+xml','.jpg':'image/jpeg'};
const server=createServer(async(req,res)=>{
 try{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','SAMEORIGIN');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src 'self'; frame-ancestors 'self'; object-src 'none'; base-uri 'none'; form-action 'self'");
  if(secure)res.setHeader('Strict-Transport-Security','max-age=31536000');
  if(req.headers.host!==site.host)fail(403,'host');
  const raw=req.url.split('?')[0];
  if(raw.startsWith('/api/'))return await api(req,res,raw);
  if(!['GET','HEAD'].includes(req.method))fail(405,'method');
  const key=raw==='/'||raw==='/index.html'?'A.html':raw.slice(1);
  if(!files.has(key))fail(404,'missing');
  const file=path.join(root,key),stat=fs.lstatSync(file);
  if(!stat.isFile())fail(404,'missing');
  const ext=path.extname(key);
  res.setHeader('Cache-Control',['.css','.html','.js'].includes(ext)?'no-cache':'public, max-age=3600');
  res.writeHead(200,{'Content-Type':types[ext],'Content-Length':stat.size});
  if(req.method==='HEAD')res.end();
  else fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res)
 }catch(e){
  if(res.headersSent){res.destroy();return}
  const code=e.status||(e.code==='ENOENT'?404:500);
  if(code===500)console.error('Internal error',e.code||e.name);
  send(res,{error:e.status?e.message:code===404?'missing':'internal'},code)
 }
});
server.requestTimeout=90000;
server.headersTimeout=10000;
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Port is already in use.':e.code);process.exitCode=1});
server.listen(port,'127.0.0.1',()=>{
 issue();
 console.log('Portfolio ready on '+origin);
 if(!owner())console.log('First login: open the private setup file on this computer.')
});
for(const event of ['SIGTERM','SIGINT'])process.on(event,()=>{server.close(()=>{db.close();process.exit(0)})});

