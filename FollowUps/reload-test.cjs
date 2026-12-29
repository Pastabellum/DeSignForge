// Run in Chromium with synthetic tabs. Only chrome.* and the installed manifest are simulated.
const {chromium}=require('playwright'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const worker=fs.readFileSync(__dirname+'/../StartJob/worker.js','utf8');
const event=()=>({addListener(fn){this.fire=fn}});
const port=()=>({onDisconnect:event(),onMessage:event(),disconnect(){}});
const stored={mailbox:'preserved'};
let loaded='1.4.5',installed=loaded,reloads=0,requests=0;
const runtime={
 onMessage:event(),onConnect:event(),getManifest:()=>({version:loaded}),
 getURL:file=>'chrome-extension://sample/'+file,reload(){reloads++},connectNative:port
};
const fetch=async(url,opts)=>{
 requests++;
 assert.equal(url,runtime.getURL('manifest.json'));assert.equal(opts.cache,'no-store');
 if(!installed)throw Error('File unavailable');
 return {ok:true,json:async()=>({version:installed})};
};
const storage={local:{get:async()=>stored,set:async fields=>Object.assign(stored,fields),remove:async k=>delete stored[k]}};
const check=()=>new Promise(resolve=>runtime.onMessage.fire('dsf-check',{frameId:0},resolve));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||chromium.executablePath(),args:['--no-sandbox']});
 try{
  const pages=[await browser.newPage(),await browser.newPage()];
  const tabs={
   query:async()=>[{id:0},{id:1},{id:2}],
   async sendMessage(id,msg){
    if(!pages[id])throw Error('No content script');
    return pages[id].evaluate(m=>new Promise(resolve=>window.respond(m,{},resolve)),msg);
   }
  };
  const start=()=>vm.runInNewContext(worker,{chrome:{runtime,storage,tabs},fetch,URL});
  start();
  for(const page of pages){
   await page.evaluate(()=>{
    window.chrome||={};window.probes=0;
    chrome.runtime={onMessage:{addListener:fn=>window.respond=fn},sendMessage:async msg=>{
     if(msg==='dsf-check')window.probes++;
    }};
    document.body.innerHTML='<input id="order" value="unsaved"><section id="dsf-start-job"></section><div id="dsf-draft"></div>';
    document.querySelector('#dsf-draft').attachShadow({mode:'open'}).innerHTML='<button>Draft</button><dialog></dialog>';
   });
   await page.addScriptTag({path:__dirname+'/button.js'});
   assert.equal(await page.evaluate(()=>{window.dispatchEvent(new Event('focus'));return probes}),2);
  }
  for(installed of [null,'1.4.5','1.4.5.0','1.4.4','1.3.99','2.0-beta','2.99999'])await check();
  assert.equal(reloads,0);
  installed='1.4.10';
  const client={...port(),name:'job',sender:{url:'https://fs2026.corebridge.net/DesignModule/DesignOrderView.aspx?OrderId=123',frameId:0}};
  runtime.onConnect.fire(client);const before=requests;await check();assert.equal(requests,before);
  client.onDisconnect.fire();
  const other=pages[1];
  await other.locator('dialog').evaluate(el=>el.showModal());await check();
  await other.locator('dialog').evaluate(el=>el.close());
  await other.locator('button').evaluate(el=>el.disabled=true);await check();
  await other.locator('button').evaluate(el=>el.disabled=false);
  await other.locator('section').evaluate(el=>el.innerHTML='<input>');await check();
  assert.equal(reloads,0);assert.equal(await pages[0].locator('#dsf-refresh').count(),0);
  await other.locator('section input').evaluate(el=>el.type='file');
  const save=storage.local.set;
  storage.local.set=async fields=>{await save(fields);await other.locator('dialog').evaluate(el=>el.showModal())};
  await check();assert.equal(reloads,0);assert.equal(await pages[0].locator('#dsf-refresh').count(),0);
  storage.local.set=save;await other.locator('dialog').evaluate(el=>el.close());
  await Promise.all([check(),check()]);
  assert.equal(reloads,1);
  for(const page of pages){
   assert.match(await page.locator('#dsf-refresh').textContent(),/refresh this tab/);
   assert.equal(await page.locator('#order').inputValue(),'unsaved');
  }
  start();await check();assert.equal(reloads,1); // A failed reload cannot create a reload loop.
  loaded=installed;await check();assert.equal(reloads,1);
  installed='1.5';await check();assert.equal(reloads,2);assert.equal(stored.mailbox,'preserved');
  console.log('PASS: CoreBridge visits and focus, local version checks, job, draft and setup deferral, tab reminders, no reload loops.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
