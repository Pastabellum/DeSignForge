const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||chromium.executablePath(),args:['--no-sandbox']});
 try{
 const p=await browser.newPage();p.setDefaultTimeout(2500);
 const cases=[
  {invoice:'2026-12345',estimate:true},
  {invoice:null,estimate:true},
  {invoice:'E-12345',estimate:true,missing:true},
  {invoice:'2026-12345',estimate:false},
  {invoice:'12345',estimate:false},
  {invoice:'E-12345',estimate:true,badId:true},
  {invoice:'2026-12345',estimate:true,badNumber:true},
  {invoice:'E-12345',estimate:true,badFiles:true},
  {invoice:'E-12345',estimate:true,noData:true}
 ];
 await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<body></body>'}));
 for(const test of cases){
  await p.goto('https://example.test/DesignModule/DesignOrderView.aspx?OrderId=98765');
  await p.evaluate(t=>{
    const shown=t.estimate?'E-12345':t.invoice;
    const s=document.createElement('script');s.type='text/plain';
    s.textContent='var orderObj = '+JSON.stringify({Id:t.badId?444:98765,OrderStatus:t.estimate?'ESTIMATE':'WIP',InvoiceNumber:t.invoice,EstimateNumber:t.badNumber?'E-99999':'E-12345',CompanyName:'Sample'})+';';
    if(!t.noData)document.head.append(s);
    const statuses=['ESTIMATE : Awaiting Customer Approval','ESTIMATE : Sales Review','ESTIMATE : Awaiting Customer Approval','ESTIMATE : Design Needed','ESTIMATE : Design Needed','WIP : In Design'];
    document.body.innerHTML='<input id="hfIsOrderEstimate" value="'+t.estimate+'"><div id="divLoadHeader">#'+shown+'<br>Cash Customer<br>Sample<br>Order Description: Example</div><div id="divProducts"><table>'+statuses.map((status,i)=>
      '<tr><td></td><td>'+(i+1)+': <a>View Details</a></td><td>Proof</td><td>'+(i===4?2:1)+'</td><td>'+(i===4&&t.missing?'Decal':'22"h x 130"w Sign')+'</td><td><select><option>Ignore</option><option selected>'+status+'</option></select></td></tr>').join('')+'</table></div>';
    window.ops=[];window.chrome||={};
    chrome.runtime={connect(){let cb;return {onMessage:{addListener:f=>cb=f},onDisconnect:{addListener(){}},disconnect(){},postMessage(m){ops.push(m);cb({status:'saved',path:'Sample'})}}}};
    window.fetch=async u=>({ok:true,url:u.href,text:async()=>'<span id="lblOrderInvoiceNumber">#'+(t.badFiles?'E-54321':shown)+'</span><div id="pnlDownload"><div class="datatable-row"><a href="https://example.test/image" title="example.png">Image</a></div></div>'});
  },test);
  await p.addScriptTag({path:__dirname+'/job.js'});
  const click=name=>p.getByRole('button',{name,exact:true}).click();
  await click('Start Job');
  if(test.badId||test.badNumber){
   assert.match(await p.locator('section').innerText(),/Reload CoreBridge/);assert.equal(await p.evaluate(()=>ops.length),0);continue;
  }
  await p.getByText('Sync files').waitFor();
  const ops=await p.evaluate(()=>ops);
  assert.equal(ops[0].company,'Sample');assert.equal(ops[0].number,'12345');
  assert.equal(ops.some(o=>o.op==='download'),!test.badFiles);
  const art=ops.find(o=>o.op==='art');
  if(test.missing){
   assert.equal(art,undefined);await click('Setup…');
   assert.equal(await p.locator('input[placeholder=Product]').count(),2);
   await p.locator('input[placeholder=W]').last().fill('24');await p.locator('input[placeholder=H]').last().fill('10');await click('Start Job');
   await p.getByText('Sync files').waitFor();
   assert.deepEqual(await p.evaluate(()=>ops.at(-1).items.map(i=>i.index)),['4','5']);
  }else{
   assert.deepEqual(art.items.map(i=>i.index),test.estimate?['4','5']:['6']);
   assert.deepEqual([art.items[0].w,art.items[0].h],['130','22']);
   if(test.estimate)assert.equal(art.items[1].qty,'2');
  }
 }
 console.log('PASS: estimate and paid Start Job, mixed statuses, Setup, media and identity checks');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
