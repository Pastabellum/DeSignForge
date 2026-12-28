// Simulate invalidated extension access in a tab kept open during a reload.
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||chromium.executablePath(),args:['--no-sandbox']});
 try{
 const page=await browser.newPage(), errors=[];
 page.on('pageerror',e=>errors.push(e.stack));
 await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<input id="hfQueueType" value="design_estimate_design_needed"><input id="hdnCurrentUserId" value="41"><select id="ddlQueueFilter_11"><option value="41">Designer</option></select><div id="divQueueTable"><table id="tblQueue"><thead><tr><th>Product</th><th>Company</th><th>Designer Id</th></tr></thead><tbody><tr><td>2026-12345</td><td>Sample</td><td>41</td></tr></tbody></table></div>'}));
 await page.goto('https://sample.corebridge.net/');
 await page.evaluate(()=>{
   window.chrome ||= {};
   window.reads=0;
   chrome.storage={local:{get:async()=>{window.reads++;if(window.invalid)throw Error('Extension context invalidated.');return {}}},onChanged:{addListener(){}}};
 });
 await page.addScriptTag({path:path.resolve(process.argv[2]||__dirname+'/followups.js')});
 const ui=page.locator('#dsf-follow');
 await ui.locator('article').waitFor({timeout:2000});
 await page.evaluate(()=>{window.invalid=true;document.querySelector('tbody td').textContent='2026-12346'});
 await page.waitForTimeout(500);
 assert.deepEqual(errors,[]);
 assert.match(await ui.locator('small').innerText(),/refresh.*CoreBridge/i);
 assert.equal(await ui.locator('article').count(),0);
 const count=await page.evaluate(()=>window.reads);
 await page.evaluate(()=>document.querySelector('tbody td').textContent='2026-12347');
 await page.waitForTimeout(400);
 assert.equal(await page.evaluate(()=>window.reads),count);
 console.log('PASS: stale extension stops reading, clears old jobs and requests a refresh');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
