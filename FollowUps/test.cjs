const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||chromium.executablePath(),args:['--no-sandbox']});
 try{
 const p=await browser.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('dialog',async d=>{errors.push(d.message());await d.dismiss()});
 await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<body></body>'}));
 await p.goto('https://sample.corebridge.net/');
 await p.evaluate(()=>{
   window.store={};window.links=[];
   window.open=u=>links.push(u);
   window.chrome ||= {}; chrome.storage={local:{get:async k=>Object.fromEntries([k].flat().filter(x=>x in store).map(x=>[x,store[x]])),set:async v=>Object.assign(store,v)},onChanged:{addListener(){}}};
 });
 p.setDefaultTimeout(2500);
 const ui=p.locator('#dsf-follow'),click=t=>ui.getByRole('button',{name:t,exact:true}).click();
 for(const [type,user] of [['design_estimate_design_needed',41],['design_estimate_design_needed',42],['design_wip',41],['design_awaiting_approval',41]]){
   const html=process.argv[2]?fs.readFileSync(process.argv[2]+'/'+({'design_estimate_design_needed':'Estimate Design Needed Queue','design_wip':'Main Queue','design_awaiting_approval':'Design Awaiting Approval'})[type]+' _ Design Module.html','utf8'):
   '<input id="hfQueueType" value="'+type+'"><input id="hdnCurrentUserId"><select id="ddlQueueFilter_11"></select><div id="divQueueTable"><table id="tblQueue"><thead><tr><th>Product</th><th>Company</th><th>Designer Id</th></tr></thead><tbody></tbody></table></div>';
   await p.evaluate(({html,user})=>{
     const doc=new DOMParser().parseFromString(html,'text/html');
     document.body.replaceChildren(...['hfQueueType','hdnCurrentUserId','ddlQueueFilter_11','divQueueTable'].map(id=>doc.getElementById(id)));
     document.querySelector('#hdnCurrentUserId').value=user;
     document.querySelector('#ddlQueueFilter_11').replaceChildren(new Option('Designer',user));
   },{html,user});
   await p.addScriptTag({path:__dirname+'/followups.js'});
   await p.evaluate(()=>{
     const t=document.querySelector('#tblQueue');
     for(const [id,n,i] of [[41,12345,1],[41,12345,2],[42,12346,1],['',12347,1]]){
       const r=t.tBodies[0].insertRow();
       for(const h of t.tHead.rows[0].cells)r.insertCell().textContent=({'Designer Id':id,Product:'2026-'+n+'-'+i,Company:'Co '+id})[h.textContent.trim()]||'';
     }
   });
   await ui.locator('article').waitFor();
   assert.equal(await ui.locator('article').count(),1);
   assert.match(await ui.locator('article').innerText(),user===41?/12345.*\(2\)/:/12346/);
   if(user===42){assert.match(await ui.locator('small').innerText(),/Set your work Gmail/);continue}
   if(type.includes('estimate')){
     await click('Settings');await ui.locator('input[type=email]').fill('designer@example.com');await click('Save');
     await click('Review');await ui.locator('input[type=text]').fill('Sam');await ui.locator('input[type=email]').fill('test@example.com');
     await click('Draft in Gmail');
     const u=new URL(await p.evaluate(()=>links[0]));
     assert.equal(u.hostname,'mail.google.com');assert.match(u.searchParams.get('body'),/Hi Sam/);
     assert.equal(u.searchParams.get('authuser'),'designer@example.com');
     assert.equal(await p.evaluate(()=>Object.keys(store).length),1);
   }else if(type==='design_wip') await click('Track');
   else {
     await click('Follow up');assert.match(await ui.locator('textarea').inputValue(),/production/);
     await click('Log follow-up sent');await ui.getByText(/Waiting.*1 reminders/).waitFor();continue;
   }
   await ui.locator('input[type=date]').fill('2020-01-01');await click('Log proof sent');
   if(type.includes('estimate'))await ui.getByText(/Follow-up due.*business/).waitFor();
 }
 assert.deepEqual(errors,[]);console.log('PASS: dynamic queues, ownership, grouping, settings, Gmail draft, manual send and WIP transfer');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
