const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');const ROOT='/home/claude/tn';
(async()=>{const S=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p=='/')p='/index.html';const f=path.join(ROOT,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':{'.html':'text/html','.js':'text/javascript','.jpg':'image/jpeg','.woff2':'font/woff2'}[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(0);
const b=await chromium.launch();const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,serviceWorkers:'block'});
await c.addInitScript(()=>{localStorage.setItem('btn-welcome','"done"');localStorage.setItem('btn-tour','9');localStorage.setItem('btn-theme2','"light"')});await c.route(u=>!/localhost/.test(new URL(u).hostname),r=>r.abort());
const p=await c.newPage();let err=0;p.on('pageerror',e=>{err++;console.log('ERR',e.message)});await p.goto('http://localhost:'+S.address().port+'/');await p.waitForTimeout(800);
const ids=await p.evaluate(()=>Object.keys(RULES).concat(Object.keys(RULE_OF)).map(Number));const out=[];
for(const i of ids){await p.evaluate(i=>{AT.stack=[{t:'home'},{t:'app',i:i}];setView('atlas');atRender()},i);await p.waitForTimeout(150);
const o=await p.evaluate(()=>{const e=document.querySelectorAll('.at-law');return [e.length,e[0]&&Math.round(e[0].getBoundingClientRect().height),document.documentElement.scrollWidth]});out.push(i+':'+o.join('/'));
if([475,489,511,526,291,302,233,281,310,323,941,492].includes(i)){await p.evaluate(()=>{const e=document.querySelector('.at-law');const f=document.querySelector('.at-fx');window.scrollTo(0,(f||e).getBoundingClientRect().top+scrollY-130)});await p.waitForTimeout(400);await p.screenshot({path:'/tmp/law_'+i+'.png'})}}
console.log(out.join('  '),'errors',err);await b.close();S.close()})()
