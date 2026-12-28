const { chromium }=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME||chromium.executablePath(),args:['--no-sandbox']});
  try{
    const p=await browser.newPage(),errors=[];
    p.setDefaultTimeout(2500);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('dialog',async d=>{errors.push(d.message());await d.dismiss()});
    await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<body></body>'}));
    await p.goto('https://sample.corebridge.net/DesignModule/DesignOrderView.aspx?OrderId=12');
    await p.evaluate(()=>{
      window.store={'dsf13/sample.corebridge.net/mailbox':'store@example.com','dsf13/sample.corebridge.net/41/settings':{signatureName:'Alex',useSignature:true}};
      window.links=[];window.open=u=>links.push(u);
      window.chrome ||= {};chrome.storage={local:{get:async()=>store,set:async v=>Object.assign(store,v)}};
    });
    async function load(type,user=41){
      await p.evaluate(({type,user})=>{
        document.body.innerHTML='<input id="hdnCurrentUserId" value="'+user+'"><div id="divHeader"><div id="divLoadHeader"></div></div><input id="hfIsOrderEstimate" value="'+(type==='estimate')+'"><a id="tabLinkContact">Order Contact</a><div id="divLoadOrderContact"></div>';
        if(type==='queue')document.body.innerHTML+='<table id="tblQueue"></table>';
        const s=document.createElement('script');
        s.type='text/plain';s.textContent='var orderObj = '+JSON.stringify({Id:12,InvoiceNumber:'2026-12345',EstimateNumber:'E-12345',DesignUserId:type==='other'?88:0})+';';
        document.body.append(s);
        document.querySelector('#tabLinkContact').onclick=()=>setTimeout(()=>{
          document.querySelector('#divLoadOrderContact').innerHTML='<span id="lblFirstName">Sam</span> <a href="mailto:sam@example.com">Email</a>'+(type==='multiple'?' alt@example.com':'');
        },40);
      },{type,user});
      await p.addScriptTag({path:__dirname+'/followups.js'});
    }
    const ui=p.locator('#dsf-draft'),click=(name,options)=>ui.getByRole('button',{name,exact:true}).click(options);
    const last=async()=>new URL(await p.evaluate(()=>links.at(-1))).searchParams;
    await load('queue');assert.equal(await ui.count(),0);
    await load('estimate');await click('Draft Email');
    assert.equal(await ui.getByLabel('To',{exact:true}).inputValue(),'sam@example.com');
    await ui.locator('summary').click();
    await ui.getByLabel(/Open follow-ups/).check();
    await click('Open Gmail');
    const q=await last();
    assert.equal(q.get('authuser'),'store@example.com');
    assert.equal(q.get('to'),'sam@example.com');
    assert.match(q.get('body'),/Hi Sam,[\s\S]*E-12345[\s\S]*Alex/);
    await load('paid');await click('Draft Email');
    await p.waitForFunction(()=>links.length===2);
    assert.match((await last()).get('body'),/order #12345[\s\S]*production/);
    assert.doesNotMatch((await last()).get('su'),/2026|E-/);
    await click('Draft Email',{modifiers:['Shift']});await click('Cancel');
    await load('multiple');await click('Draft Email');
    assert.equal(await ui.getByLabel('To',{exact:true}).inputValue(),'');await click('Cancel');
    await load('paid',42);await click('Draft Email');
    assert.doesNotMatch(await ui.getByLabel('Message',{exact:true}).inputValue(),/Alex/);
    await click('Cancel');
    await load('paid',42);
    for(const [heading,expected] of [
      ['<h3>Robin Example</h3>','Robin'],
      ['<div><span>Robin</span> <span>Example</span></div>','Robin'],
      ['<div>Example, Robin</div>','Robin'],
      ['<div hidden>Other Person</div><div>Renée O’Neill</div>','Renée'],
      ['<h4>Contact Information</h4>',''],
      ['<div>Example Services LLC</div>',''],
      ['<div>Other Person</div><div>Robin Example</div>',''],
      ['','']
    ]){
      await p.evaluate(heading=>{
        document.getElementById('divLoadOrderContact').innerHTML='<h2>ORDER CONTACT</h2><section>'+heading+
          '<table><tr><td>E-mail:</td><td><a href="mailto:recipient@example.com">recipient@example.com</a></td><td>Birthday:</td></tr><tr><td>Work:</td><td>000</td></tr></table></section>';
      },heading);
      await click('Draft Email');
      await ui.locator('dialog[open]').waitFor();
      assert.equal(await ui.getByLabel('First name (optional)').inputValue(),expected,heading);
      assert.ok((await ui.getByLabel('Message',{exact:true}).inputValue()).startsWith('Hi '+(expected||'there')+','));
      await click('Cancel');
    }
    await load('other');await click('Draft Email');
    assert.deepEqual(errors,['DeSignForge: This job is assigned to another designer.']);
    assert.equal(await p.evaluate(()=>links.length),2);
    console.log('PASS: queue removal, lazy contact, templates, Gmail URLs, one-click, multiple emails and separate logins');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
