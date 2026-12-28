// Supply local jQuery 1.7.2 and DataTables 1.9.1 paths, optionally a saved HTML folder.
const {chromium}=require('playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||chromium.executablePath(),args:['--no-sandbox']});
 try{
 for(const [type,title] of [['design_estimate_design_needed','Estimate Design Needed Queue'],['design_wip','Main Queue'],['design_awaiting_approval','Design Awaiting Approval']]){
   const p=await browser.newPage();
   await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<body></body>'}));
   await p.goto('https://sample.corebridge.net/');
   const html=process.argv[4]?fs.readFileSync(process.argv[4]+'/'+title+' _ Design Module.html','utf8'):'';
   await p.evaluate(({html,type})=>{
     const heads=['#','','Product','Company','Product Name','Status / Substatus','Design Due','Substatus','Entered By','Desinger Name','Location Id','Designer Id','Salesperson Id'];
     document.body.innerHTML='<input id="hfQueueType"><input id="hdnCurrentUserId" value="41"><select id="ddlQueueFilter_11"><option value="41">Test Designer</option></select><div id="divQueueTable"><table id="tblQueue"><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody></tbody></table></div>';
     document.getElementById('hfQueueType').value=type;
     if(html){
       const source=new DOMParser().parseFromString(html,'text/html');
       document.getElementById('tblQueue').replaceWith(source.querySelector('#tblQueue'));
     }
   },{html,type});
   for(const path of [process.argv[2],process.argv[3],__dirname+'/queue-reader.js'])await p.addScriptTag({path});
   await p.evaluate(type=>{
     const table=document.querySelector('#tblQueue');
     const count=table.tHead.rows[0].cells.length;
     const data=Array.from({length:20},(_,i)=>{
       const fields=Array(count).fill('');
       fields[2]='<a>'+(type.includes('estimate')?'E-':'')+(i<3?12345:12345+i)+'</a> <span>'+(i+1)+'/20</span>';
       fields[3]='Sample<br>Contact Name<br>000';
       fields[5]=i===2?'Proof Approved':'Proof Sent';
       fields[11]=i<3?'41':'42';
       fields[12]='41';
       return fields;
     });
     window.grid=jQuery(table).dataTable({aaData:data,iDisplayLength:30,aoColumns:data[0].map((_,i)=>({bVisible:i<7}))});
   },type);
   const cdp=await p.context().newCDPSession(p);
   const {frameTree}=await cdp.send('Page.getFrameTree');
   const {executionContextId}=await cdp.send('Page.createIsolatedWorld',{frameId:frameTree.frame.id,worldName:'plugin'});
   const res=await cdp.send('Runtime.evaluate',{contextId:executionContextId,expression:'window.chrome={storage:{local:{get:async()=>({})},onChanged:{addListener(){}}}};'+fs.readFileSync(__dirname+'/followups.js','utf8')});
   if(res.exceptionDetails)throw Error(res.exceptionDetails.exception.description);
   const ui=p.locator('#dsf-follow');
   await ui.locator('small').waitFor({timeout:3000});
   const info=await ui.locator('small').innerText();
   console.log(type,info);
   assert.match(info,/1 visible assigned jobs .* 0 unreadable/);
   assert.equal(await p.locator('#tblQueue thead tr').first().locator('th,td').count(),7);
   assert.ok((await ui.locator('article').innerText()).includes((type.includes('estimate')?'#E-':'#')+'12345 · Sample ('+(type==='design_wip'?3:2)+')'));
   await p.evaluate(()=>grid.fnSort([[2,'desc']]));
   await p.waitForTimeout(350);
   assert.equal(await ui.locator('article').count(),1);
   await p.evaluate(()=>grid.fnFilter('42',11));
   await ui.locator('article').waitFor({state:'detached',timeout:2000});
   await p.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
