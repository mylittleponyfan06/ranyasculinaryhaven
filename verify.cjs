// Functional browser checks using Chrome's DevTools protocol; no npm dependencies.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const {spawn} = require('node:child_process');
const assert = require('node:assert/strict');
const root=__dirname;
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ranya-browser-'));
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 try{const body=fs.readFileSync(file);res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png'})[path.extname(file)]||'application/octet-stream');res.end(body);}catch{res.writeHead(404).end();}
});
let chrome,ws;
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless','--disable-gpu','--no-first-run','--remote-debugging-port=0','--user-data-dir='+path.join(temp,'profile'),'about:blank'],{windowsHide:true,stdio:['ignore','ignore','pipe']});
 const endpoint=await new Promise((resolve,reject)=>{let text='';chrome.stderr.on('data',b=>{text+=b;const m=text.match(/DevTools listening on (ws:\/\/[^\s]+)/);if(m)resolve(m[1]);});chrome.on('error',reject);setTimeout(()=>reject(Error('Chrome startup timed out')),15000).unref();});
 const port=new URL(endpoint).port;
 const targets=await (await fetch('http://127.0.0.1:'+port+'/json')).json();
 ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise(r=>ws.addEventListener('open',r,{once:true}));
 let sequence=0;const pending=new Map();
 ws.addEventListener('message',event=>{const m=JSON.parse(event.data);if(m.id&&pending.has(m.id)){const {resolve,reject}=pending.get(m.id);pending.delete(m.id);m.error?reject(m.error):resolve(m.result);}});
 const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
 await send('Page.enable');
 const visit=async(file,width=1100,height=1000)=>{
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
  await send('Page.navigate',{url:base+'/'+file});
  for(let i=0;i<100;i++){await delay(50);if(await evaluate('document.readyState === "complete"'))break;}
  await evaluate(`document.querySelectorAll('img').forEach(i=>i.loading='eager')`);
  await delay(300);
 };
 const screenshot=async(name)=>{const shot=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(temp,name+'.png'),Buffer.from(shot.data,'base64'));};
 const errors=[];
 await send('Runtime.enable');
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);});
 for(const width of [1100,390]){
  for(const file of ['index.html','fridge.html','about.html','experience.html','contact.html','story.html','bakery.html']){
   await visit(file,width);
   assert.equal(await evaluate('document.documentElement.scrollWidth > innerWidth'),false,file+' overflows at '+width);
   assert.equal(await evaluate('Array.from(document.images).filter(i=>!i.complete||!i.naturalWidth).map(i=>i.src).join()'),'','Broken image on '+file);
   if(file==='index.html'){
    await evaluate(`window.scrollTo({top:600,behavior:'instant'})`);await delay(300);
    assert.equal(await evaluate(`document.querySelector('.site-header').classList.contains('is-scrolled')`),true);
    assert.equal(await evaluate(`Math.abs(document.querySelector('.site-header').getBoundingClientRect().top)<1`),true);
    await evaluate(`window.scrollTo({top:0,behavior:'instant'})`);await delay(300);
    assert.equal(await evaluate(`document.querySelector('.site-header').classList.contains('is-scrolled')`),false);
    assert.equal(await evaluate(`!!document.querySelector('.portrait-photo')`),true);await screenshot('home-'+width);}
   if(file==='bakery.html'){
    assert.equal(await evaluate(`document.querySelectorAll('.dish-card').length`),require('./portfolio-data.cjs').filter(d=>d.tags.includes('Pastry')).length);
    await evaluate(`document.querySelector('.dish-card>summary').click()`);
    assert.equal(await evaluate(`document.querySelector('.dish-card').open`),true);
    await screenshot('bakery-'+width);
   }
   if(file==='story.html')assert.equal(await evaluate(`document.querySelectorAll('.story-panel').length`),4);
   if(file==='fridge.html'){
    assert.equal(await evaluate(`document.querySelectorAll('.dish-card').length`),26);
    assert.equal(await evaluate(`document.querySelectorAll('.shelf-link').length`),8);
    await screenshot('fridge-'+width);
    await evaluate(`document.querySelector('[data-filter="Drinks"]').click()`);
    assert.equal(await evaluate(`document.querySelectorAll('.dish-card:not([hidden])').length`),2);
    await evaluate(`document.querySelector('[data-filter="All"]').click(); const s=document.querySelector('#dish-search');s.value='baymax';s.dispatchEvent(new Event('input'))`);
    assert.equal(await evaluate(`document.querySelectorAll('.dish-card:not([hidden])').length`),1);
    await evaluate(`document.querySelector('#dish-search').value='no-matching-dish';document.querySelector('#dish-search').dispatchEvent(new Event('input'))`);
    assert.equal(await evaluate(`document.querySelector('.no-results').hidden`),false);
    await evaluate(`document.querySelector('#reset-filters').click()`);
    assert.equal(await evaluate(`document.querySelectorAll('.dish-card:not([hidden])').length`),26);
    await evaluate(`document.querySelector('a[href="#dish-mala-burger"]').click()`);await delay(150);
    assert.equal(await evaluate(`document.querySelector('#dish-mala-burger').open`),true);
    assert.equal(await evaluate(`document.activeElement===document.querySelector('#dish-mala-burger>summary')`),true);
    await evaluate(`document.querySelector('#dish-mala-burger>summary').click()`);
    assert.equal(await evaluate(`document.querySelector('#dish-mala-burger').open`),false);
    await evaluate(`location.hash='collection';document.querySelector('#collection').scrollIntoView()`);await delay(300);
    await screenshot('collection-'+width);
   }
  }
 }
 await visit('fridge.html#dish-tian',390);await delay(200);
 assert.equal(await evaluate(`document.querySelector('#dish-tian').open`),true,'Deep link opens project');
 await screenshot('tian-mobile');
 // Native disclosure must work even if JavaScript is disabled.
 await send('Emulation.setScriptExecutionDisabled',{value:true});
 await visit('fridge.html',390);
 assert.equal(await evaluate(`document.querySelectorAll('.dish-card:not([hidden])').length`),26);
 assert.equal(await evaluate(`document.querySelector('.collection-tools').hidden`),true);
 assert.deepEqual(errors,[]);
 console.log('PASS: all seven pages at desktop/mobile widths; no overflow or broken images; filters, search, empty state, reset, shelf links, focus, disclosure, deep links, no-JS fallback.');
 console.log('Screenshots: '+temp);
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{if(ws)ws.close();if(chrome)chrome.kill();server.close();});
