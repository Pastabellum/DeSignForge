const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME||chromium.executablePath(),args:['--no-sandbox']});
  try{
    for(const file of (process.argv.length>2?process.argv.slice(2):['',''])){
      const page=await browser.newPage({viewport:{width:1149,height:700}});
      page.setDefaultTimeout(4000);
      let wrong=false;
      await page.route('**/*',r=>{
        const id=new URL(r.request().url()).searchParams.get('OrderId');
        if(!id)return r.fulfill({contentType:'text/html',body:'<body></body>'});
        const data={Id:wrong?0:Number(id),EstimateNumber:'E-12345',InvoiceNumber:'2026-12345',OrderContact:{FirstName:'Jose',Email:'incorrect@example.com'}};
        return r.fulfill({contentType:'text/html',body:`<input id="hdnCurrentUserId" value="41"><input id="hfIsOrderEstimate" value="${estimate}">
          <script>var orderObj = ${JSON.stringify(data)};</script>
          <a id="tabLinkContact">Order Contact</a><div id="divLoadOrderContact"></div>
          <script>document.querySelector('a').onclick=()=>{setTimeout(()=>document.querySelector('div').innerHTML='<span hidden id="oldFirstName">Jose</span><span id="lblContactName">Robin Example</span> <a href="mailto:robin@example.com">Email</a>',40)}</script>`});
      });
      const estimate=file?file.includes('#E-'):browser.contexts().length===1;
      await page.goto('https://sample.corebridge.net/DesignModule/Product.aspx');
      await page.evaluate(({html,estimate})=>{
        const doc=new DOMParser().parseFromString(html||'<a id="hlBackToOrder">Order View</a><div><span id="lblOrderInvoiceNumber"></span><span id="lblOrderCompanyName"></span><span id="lblProductDescription"></span></div>','text/html');
        document.body.innerHTML='<style>.orderViewLinks{float:left;margin:6px 0 0 15px;padding:10px;background:#333;color:white}</style><input id="hdnCurrentUserId" value="41"><a id="hlWorkOrderLink">Print Work Order</a>';
        const back=doc.querySelector('a[id$="hlBackToOrder"]');
        back.href='DesignOrderView.aspx?OrderId=12';back.className='orderViewLinks';back.removeAttribute('onclick');
        document.body.append(back);
        for(const key of ['lblOrderInvoiceNumber','lblOrderCompanyName','lblProductDescription']){
          const el=doc.querySelector('[id$="'+key+'"]');el.textContent=key==='lblOrderInvoiceNumber'?(estimate?'#E-12345':'#2026-12345'):'Sample';document.body.append(el);
        }
        window.chrome||={};const saved={'dsf13/sample.corebridge.net/mailbox':'store@example.com'};
        chrome.storage={local:{get:async()=>saved,set:async v=>Object.assign(saved,v)}};
      },{html:file?fs.readFileSync(file,'utf8'):'',estimate});
      for(const script of ['button.js','followups.js'])await page.addScriptTag({path:__dirname+'/'+script});
      const draft=page.getByText('Draft Email',{exact:true});
      const rects=await Promise.all([page.locator('a[id$="hlBackToOrder"]'),page.locator('#pp-copy'),draft].map(l=>l.boundingBox()));
      assert.ok(rects.every((r,i)=>Math.abs((r.y+r.height/2)-(rects[0].y+rects[0].height/2))<1&&(!i||r.x>rects[i-1].x+rects[i-1].width)));
      await draft.click();
      await page.locator("dialog[open]").waitFor();
      assert.equal(await page.getByLabel('To',{exact:true}).inputValue(),'robin@example.com');
      assert.match(await page.getByLabel('Message',{exact:true}).inputValue(),/^Hi Robin,/);
      await page.getByLabel('Your name').fill('Taylor');
      await page.getByText('Save settings',{exact:true}).click();
      await page.getByText('Cancel',{exact:true}).click();
      wrong=true;
      await draft.click();
      await page.locator("dialog[open]").waitFor();
      assert.equal(await page.getByLabel('To',{exact:true}).inputValue(),'');
      assert.match(await page.getByLabel('Message',{exact:true}).inputValue(),/Taylor/);
      assert.equal(await page.locator('iframe').count(),0);
      console.log('PASS',estimate?'estimate':'paid',rects.map(r=>[r.x,r.y,r.height]),'contact, signature and wrong order');
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
