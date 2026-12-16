// Build only the reviewed public résumé. All paths are relative to this script.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {Script} from 'node:vm';

const base = fileURLToPath(new URL('../',import.meta.url));
const source = path.join(base,'简历主页选稿');
const project = base;
const output = path.join(project,'dist');

const contents = new Map();
const get = filename => fs.readFileSync(path.join(source,filename),'utf8');
const asset = name => get('assets/'+name);
function save(name,content) {
  assert(!contents.has(name));
  if(name.endsWith('.js'))new Script(content,{filename:name});
  if(/\.(?:html|js|css)$/.test(name)) {
    assert(!/startAccount|jbAccount|id="access"|\/api\/|portfolio\.sqlite|首次设密|我的投递记录|127\.0\.0\.1|\.cmd\b|C:\\Users/i.test(content),name);
  }
  contents.set(name,content);
}
function copy(name) {
  const key='assets/'+name;
  save(key,fs.readFileSync(path.join(source,key)));
}
const photos='closing delegate volunteer torch welcome report team keynote workshop congress seminar coaching guard'.split(' ');
const awards='graduate-leader scholarship-latest presidium scholarship ai graduate project chair practice cadre baoding-merit service action charity baoding photography training xiongan instructor'.split(' ');
const samples='OC-017 DRO-034 OC-007 OC-013 RC-206 OC-032 RC-196 RC-197'.split(' ');
for(const [dir,items] of [['life',photos],['honors',awards]]) {
  for(const key of items)for(const suffix of ['','-sm'])copy(dir+'/'+key+suffix+'.webp');
}
for (const name of ['mark.svg','headshot.jpg','scan.webp','wood.webp','leaf.webp','height.webp','whole.webp','branch.webp'])copy(name);
for(const id of samples)save('assets/'+id+'.js',asset(id+'.js'));
for(const filename of ['a.css','glass.css','glass.js','a-gallery.js','trees.js','samples.js'])save('assets/'+filename,asset(filename));
save('assets/site.css',asset('site.css').replace('url(forest.webp)','none'));
const shared=asset('account.css');
save('assets/public.css',shared.slice(shared.indexOf('@media(min-width:851px)'),shared.indexOf('.auth-dialog,.editor-dialog'))
  .replace(/^.*(?:#records-link|#access).*$/gm,'')+shared.slice(shared.indexOf('/* Keep the paper title')));
const html=get('A.html').replace('assets/account.css','assets/public.css')
  .replace(/<script defer src="assets\/account.js"><\/script>/,'')
  .replace('<title>李佳宝 Jiabao Li · 留白</title>','<title>李佳宝 · 三维视觉与人工智能</title>')
  .replace('<meta name="theme-color"', '<meta name="referrer" content="no-referrer">\n<meta name="robots" content="noindex, noarchive">\n<meta name="theme-color"');
save('assets/site.js',asset('site.js')
  .replace(/\$\{gallery\?'<button type="button" id="access".*?\}/,'')
  .replace(/window\.jbAccount=window\.startAccount\(.*?;/,''));
const papers=[
  ['tree-segmentation.pdf','62133e3fb73d'],
  ['tree-skeleton.pdf','b89e6a556a06'],
  ['HSC-GeoNet.pdf','4b648179c311']
];
for(const [name,hash] of papers) {
  const raw=fs.readFileSync(path.join(base,'papers',name));
  assert.equal(createHash('sha256').update(raw).digest('hex').slice(0,12),hash);
  save('papers/'+name,raw);
}
const articleCode=asset('portfolio.js')
  .replace(' const school=', ' const pdf='+JSON.stringify(papers.map(p=>'papers/'+p[0]))+';\n const school=')
  .replace('data-pdf="${i+1}" hidden','href="${pdf[i]}"')
  .replace('<div id="paper-access" data-id="${n+1}"></div>',
    '<div id="paper-access" class="doc-row"><a class="primary small" target="_blank" rel="noopener noreferrer" href="${pdf[n]}">${t("阅读原文","Read full text")} · PDF</a></div>')
  .replace('window.jbAccount?.paper(n+1)','');
assert(articleCode.includes('href="${pdf[i]}"') && articleCode.includes('href="${pdf[n]}"'));
save('assets/portfolio.js',articleCode);
const versionedHtml=html.replace(/(src|href)="(assets\/[^"]+\.(?:js|css))"/g,(_,attr,key)=>{
  assert(contents.has(key),key);
  const v=createHash('sha256').update(contents.get(key)).digest('hex').slice(0,8);
  return `${attr}="${key}?v=${v}"`;
});
save('index.html',versionedHtml);
for(const [,key] of versionedHtml.matchAll(/(?:src|href)="(assets\/[^"?]+)(?:\?[^"]*)?"/g))assert(contents.has(key),key);
for(const [name,value] of contents){
  const file=path.join(output,name);
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,value);
}
const files=fs.readdirSync(output,{recursive:true,withFileTypes:true}).filter(e=>!e.isDirectory());
assert.equal(files.length,contents.size);
for(const e of files) {
  assert(e.isFile());
  assert(contents.has(path.relative(output,path.join(e.parentPath,e.name)).split(path.sep).join('/')));
}
console.log({files:files.length,trees:samples.length,photos:photos.length,awards:awards.length,papers:papers.length});
