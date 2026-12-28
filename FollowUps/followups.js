(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const types = {design_estimate_design_needed:'Estimate',design_wip:'WIP',design_awaiting_approval:'Approval'};
  const queue = types[$('hfQueueType')?.value];
  const user = $('hdnCurrentUserId')?.value;
  const designer = () => [...($('ddlQueueFilter_11')?.options || [])].find(o => o.value === user);
  if (typeof queue!=='string' || !/^[1-9]\d*$/.test(user) || !designer() || !$('tblQueue') || $('dsf-follow')) return;
  const prefix = ['dsf13',location.host,user,''].join('/');
  const mailboxKey = 'dsf13/'+location.host+'/mailbox';
  const displayName = designer().text.trim().replace(/^\S+\s+\(([^)]+)\)/,'$1');
  const defaults = {
    signatureName:displayName, signatureTitle:'Graphic Designer', useSignature:true,
    days:5, account:'',
    initial:"Hi {FirstName},\n\nI've attached the proof for estimate #{Number}. Please let me know if everything looks correct or if you need any revisions. Once you're happy with it, I'll have sales reach out to proceed with your order.\n\nThanks,",
    estimate:"Hi {FirstName},\n\nI just wanted to follow up on the proof I sent over for estimate #{Number}. Please let me know if you are happy with the design direction, and I will have sales reach out to proceed with the order. Otherwise, just let me know if you need any revisions.\n\nThanks,",
    approval:"Hi {FirstName},\n\nI'm following up on the proof I sent over for order #{Number}. Please let me know if everything looks correct so we can move forward with production, or if you need any revisions.\n\nThanks,"
  };
  const valid = s => /^[^\s@,;?&<>]+@[^\s@,;?&<>]+\.[^\s@,;?&<>]+$/.test(s);
  const day = (d=new Date()) => [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  function elapsed(start) {
    let n=0;
    for (let d=new Date(start+'T12:00:00'); day(d)<day();) {
      d.setDate(d.getDate()+1);
      if (d.getDay()%6) n++;
    }
    return n;
  }
  function scan() {
    const table=$('tblQueue'), jobs=new Map();
    let skipped=0;
    if (!table || $('hdnCurrentUserId')?.value!==user || !designer() || types[$('hfQueueType')?.value]!==queue) return {jobs,skipped};
    const heads=Array.from(table.tHead?.rows[0]?.cells || [], c=>c.textContent.trim().replace(/\s+/g,' '));
    const index=heads.findIndex(h=>/^designer\s*id$/i.test(h));
    let meta={};
    if(index<0){
      table.removeAttribute('data-dsf-scan');
      table.dispatchEvent(new Event('dsf-read-queue',{bubbles:true}));
      try { meta=JSON.parse(table.getAttribute('data-dsf-scan')||'{}')||{}; }
      catch { meta={}; }
      finally { table.removeAttribute('data-dsf-scan'); }
    }
    const stats={source:index>=0?'DOM':meta.grid?'DataTables':'unavailable',unknownOwner:0,unknownNumber:0,other:0,approved:0};
    for(const [pos,row] of table.querySelectorAll('tbody > tr').entries()) {
      if(row.closest('table')!==table || !row.getClientRects().length || getComputedStyle(row).visibility==='hidden') continue;
      const cells=row.cells;
      const owner=index>=0 ? cells[index]?.textContent.trim() : '';
      const match=index>=0?(owner===user?'mine':owner?'other':'unknown'):meta.matches?.[pos];
      if(match==='other'){stats.other++;continue;}
      if(match!=='mine'){stats.unknownOwner++;skipped++;continue;}
      const product=cells[heads.findIndex(h=>/^Product$/i.test(h))];
      const label=(product?.innerText || product?.textContent || '').trim();
      const code=label.match(/(?:^|[^a-z0-9])(E-\d{3,}|\d{4}-\d{3,})(?!\d)/i)?.[1]
        || label.match(/(?:^|[^\d])(\d{5,})(?!\d)/)?.[1];
      const number=code?.toUpperCase();
      if(!number){stats.unknownNumber++;skipped++;continue;}
      const status=cells[heads.findIndex(h=>/^Status\s*\/\s*Substatus/i.test(h))]?.innerText||'';
      if(queue!=='WIP' && /\bproof approved\b/i.test(status)){stats.approved++;continue;}
      const contact=cells[heads.indexOf('Company')];
      const company=(contact?.innerText||contact?.textContent||'').trim().split(/\r?\n/)[0].trim();
      const job=jobs.get(number) || {number,company,products:new Set(),emails:new Set(),names:new Set()};
      if(company!==job.company) job.conflict=true;
      job.products.add(label.trim());
      const mail=cells[heads.indexOf('Contact Email')]?.textContent.trim();
      if(valid(mail)) job.emails.add(mail);
      const name=cells[heads.indexOf('Contact First Name')]?.textContent.trim();
      if(name) job.names.add(name);
      jobs.set(number,job);
    }
    for(const [num,j] of jobs) if(j.conflict){jobs.delete(num);skipped++;}
    return {jobs,skipped,index:index>=0?index:meta.index??-1,stats};
  }
  const host=document.createElement('div');
  host.id='dsf-follow';
  const root=host.attachShadow({mode:'open'});
  const add=(parent,tag,txt='')=>{
    const e=document.createElement(tag);e.textContent=txt;parent.append(e);return e;
  };
  add(root,'style',`
    :host{display:block;clear:both;margin:12px 0;text-align:left;font:14px/1.45 Arial;color:#17354b}
    section{border:1px solid #bbcfda;border-radius:8px;padding:12px;background:#f4f8fa}
    header,article,nav{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
    article{padding:9px;border-top:1px solid #d1dfe6;background:white}
    b{margin-right:auto}strong{color:#9a4105}small{display:block;margin:6px 0}
    button,input,textarea,select{box-sizing:border-box;font:inherit;border:1px solid #96afbf;border-radius:5px;background:white;color:inherit;padding:6px 9px}
    button{cursor:pointer}button:hover,button.primary{background:#125778;color:white}
    textarea{display:block;width:100%;min-height:115px}label{display:block;margin:7px 0}
    dialog{color:inherit;border:0;border-radius:10px;padding:20px;width:min(570px,85vw);max-height:80vh;overflow:auto}
    dialog::backdrop{background:#1235}input[type=email]{width:65%}
  `);
  const box=add(root,'section'), bar=add(box,'header'),info=add(box,'small'),list=add(box,'div');
  const modal=add(root,'dialog');
  const button=(p,t,fn,primary=false)=>{
    const b=add(p,'button',t);b.type='button';b.className=primary?'primary':'';
    b.onclick=async()=>{
      if(stopped)return;
      try{ensureActive();await fn()}catch(e){if(!invalidated(e))alert('DeSignForge: '+e.message)}
    };
    return b;
  };
  function field(label,value,type='text'){
    const l=add(modal,'label',label+' '),e=add(l,type==='area'?'textarea':'input');
    if(type!=='area')e.type=type;
    e.value=value||'';return e;
  }
  add(bar,'b','DeSignForge  /  '+designer().text.trim()+'  /  '+queue);
  const filter=add(bar,'select');
  for(const t of ['My visible jobs','Follow-up due','Untracked','Waiting','Revisions','Proof ready','Snoozed'])add(filter,'option',t);
  let settings, generation=0;
  const key=n=>prefix+(queue==='Estimate'?'estimate':'wip')+'/'+n;
  const get=async k=>(await chrome.storage.local.get(k))[k]||{};
  function check(j){
    const live=scan().jobs.get(j.number);
    if(!live || live.company!==j.company || [...live.products].sort().join('|')!==[...j.products].sort().join('|'))
      throw Error('Assignment or queue changed. Close and refresh.');
  }
  function open(label){
    modal.replaceChildren(); const h=add(modal,'header');add(h,'b',label);
    button(h,'Close',()=>modal.close());modal.showModal();
  }
  function preferences(){
    open('Follow-up settings');
    const email=field('Store Gmail',settings.account || settings.legacyAccount,'email');
    add(modal,'small','Shared across CoreBridge users for this store in this Chrome profile. Confirm the address before saving.');
    const name=field('Signature name',settings.signatureName);
    const title=field('Job title',settings.signatureTitle);
    const sign=field('Include my signature',null,'checkbox');
    sign.checked=settings.useSignature;
    const days=field('Business days between reminders',settings.days,'number');
    add(modal,'small','Use {FirstName} and {Number}. Signature, timing and templates are personal to your CoreBridge login. Turn off the signature if Gmail already adds yours.');
    const fields=['initial','estimate','approval'].map((k,i)=>[k,field(['Estimate proof','Estimate reminder','WIP reminder'][i],settings[k],'area')]);
    button(modal,'Save',async()=>{
      if($('hdnCurrentUserId')?.value!==user || !valid(email.value.trim()) || !/^[1-9]\d?$/.test(days.value) || fields.some(([,e])=>!e.value.trim()))throw Error('Check work email, templates and interval (1–99).');
      if(sign.checked && !name.value.trim())throw Error('Enter your signature name.');
      const next={signatureName:name.value.trim(),signatureTitle:title.value.trim(),useSignature:sign.checked,days:Number(days.value)};
      for(const [k,e] of fields)next[k]=e.value.trim();
      await chrome.storage.local.set({[mailboxKey]:email.value.trim(),[prefix+'settings']:next});modal.close();render();
    },true);
  }
  function detail(j,r){
    check(j);
    open(j.company+'  ·  #'+j.number);
    add(modal,'small',[...j.products].join(' / '));
    add(modal,'small','Last confirmed send: '+(r.last||'none')+'  ·  Reminders: '+(r.count||0));
    async function save(next){
      check(j);
      if(JSON.stringify(await get(key(j.number)))!==JSON.stringify(r))throw Error('Another tab updated this job. Reopen it.');
      check(j);
      await chrome.storage.local.set({[key(j.number)]:next});modal.close();render();
    }
    if(queue==='WIP'){
      add(modal,'p','Use CoreBridge for the original proof. Record the send here or in Awaiting Approval. For approved work, clear the reminder.');
    } else {
      const single=s=>s.size===1?[...s][0]:'';
      const first=field('First name',single(j.names)), to=field('To',single(j.emails),'email');
      const draftType=add(modal,'select');
      if(queue==='Estimate') {
        add(draftType,'option','Estimate proof').value='initial';
        add(draftType,'option','Estimate follow-up').value='estimate';
        if(r.last && !r.stage) draftType.value='estimate';
      }else add(draftType,'option','WIP follow-up').value='approval';
      const body=field('Message','','area');
      function fill(){
        const text=settings[draftType.value].replaceAll('{Number}',j.number).replaceAll('{FirstName}',()=>first.value.trim()||'{FirstName}').trimEnd();
        const signature=[settings.signatureName,settings.signatureTitle].filter(Boolean).join('\n');
        body.value=settings.useSignature && signature && !text.endsWith(signature) ? text+'\n\n'+signature : text;
      }
      draftType.onchange=fill;fill();
      let greeting=first.value.trim();
      first.oninput=()=>{
        const old=greeting||'{FirstName}';
        const updated=first.value.trim();
        if(body.value.startsWith('Hi '+old+','))body.value='Hi '+(updated||'{FirstName}')+body.value.slice(3+old.length);
        else if(body.value.includes('{FirstName}'))fill();
        greeting=updated;
      };
      add(modal,'small','Verify sender, recipient and revisions in Gmail. Attach the proof manually. Opening Gmail does not log a send.');
      const actions=add(modal,'nav');
      function gmail(params,hash=''){
        check(j);
        if(!valid(settings.account))throw Error('Confirm Store Gmail in Settings first.');
        const url=new URL('https://mail.google.com/mail/');
        url.search=new URLSearchParams({authuser:settings.account,...params});
        url.hash=hash;
        window.open(url.href,'_blank','noopener,noreferrer');
      }
      function message(){
        check(j);
        if(!body.value.trim() || /\{(?:FirstName|Number)\}/.test(body.value))throw Error('Complete your greeting and message.');
        return body.value;
      }
      button(actions,'Draft in Gmail',()=>{
        if(!valid(to.value.trim()))throw Error('Enter a single customer email.');
        gmail({view:'cm',fs:'1',to:to.value.trim(),su:(queue==='Estimate'?'Estimate':'Order')+' #'+j.number+' – Proof',body:message()});
      },true);
      button(actions,'Copy message',()=>navigator.clipboard.writeText(message()));
      function searchPath(){
        const address=to.value.trim();
        if(address && (!valid(address) || !/^[\w.+%-]+@[\w.-]+$/.test(address)))throw Error('Check the customer email or clear it to search by number alone.');
        const query='"'+j.number+'"'+(address?' {from:'+address+' to:'+address+' cc:'+address+'}':'');
        return 'search/'+encodeURIComponent(query);
      }
      button(actions,'Find email',()=>gmail({},searchPath()));
      button(actions,'Copy + find',async()=>{
        const path=searchPath();
        const copy=navigator.clipboard.writeText(message());
        gmail({},path);await copy;
      });
    }
    const date=field('Sent on',day(),'date');date.max=day();date.min='2000-01-01';
    const log=add(modal,'nav');
    function sent(reminder){
      if(!date.value || !date.validity.valid)throw Error('Check the sent date.');
      return save({last:date.value,count:reminder?(r.count||0)+1:0});
    }
    button(log,'Log proof sent',()=>sent(false),true);
    if(queue!=='WIP')button(log,'Log follow-up sent',()=>sent(true));
    if(queue==='Estimate')button(log,'Proof ready',()=>save({stage:'Proof ready'}));
    button(log,'Revisions',()=>save({stage:'Revisions'}));
    button(log,'Snooze 1 business day',()=>save({...r,snooze:day()}));
    button(log,'Reset tracking',()=>{if(confirm('Clear local dates for this job?'))return save({});});
  }
  // Chrome can leave the old content script in a tab after an extension reload.
  // Discard pending reads and detach observers before asking for a fresh page.
  let timer, stopped=false;
  const observer=new MutationObserver(refresh);
  function ensureActive(){
    if(stopped || !globalThis.chrome?.storage?.local || (chrome.runtime && !chrome.runtime.id))
      throw Error('Extension context invalidated.');
  }
  function invalidated(error){
    if(stopped)return true;
    if(!/extension context invalidated/i.test(String(error)))return false;
    stopped=true;
    generation++;
    clearTimeout(timer);
    observer.disconnect();
    document.removeEventListener('dsf-reader-ready',refresh);
    if(modal.open)modal.close();
    modal.replaceChildren();
    list.replaceChildren();
    bar.replaceChildren();
    add(bar,'b','DeSignForge · Extension reloaded');
    info.textContent='Refresh this CoreBridge tab to reconnect. Save any unsaved work first.';
    return true;
  }
  async function render(){
    if(stopped)return;
    try{ensureActive();await drawQueue()}
    catch(e){
      if(!invalidated(e)){
        list.replaceChildren();
        info.textContent='Queue unavailable. Refresh this CoreBridge tab.';
        console.error('DeSignForge queue refresh failed',e);
      }
    }
  }
  async function drawQueue(){
    const seq=++generation;
    const {jobs,skipped,index,stats}=scan();
    const data=await chrome.storage.local.get([mailboxKey,prefix+'settings',...[...jobs.keys()].map(key)]);
    if(seq!==generation)return;
    const personal=data[prefix+'settings'] || {};
    settings={...defaults,...personal,account:data[mailboxKey]||'',legacyAccount:personal.account||''};
    list.replaceChildren();
    let due=0;
    for(const j of jobs.values()){
      const r=data[key(j.number)]||{},age=r.last?elapsed(r.last):0;
      const state=r.snooze && elapsed(r.snooze)<1?'Snoozed':r.stage||(!r.last?'Untracked':queue!=='WIP' && age>=settings.days?'Follow-up due':'Waiting');
      if(state==='Follow-up due')due++;
      if(filter.selectedIndex && filter.value!==state)continue;
      const line=add(list,'article');
      add(line,'b','#'+j.number+'  ·  '+j.company+'  ('+j.products.size+')');
      add(line,state==='Follow-up due'?'strong':'span',state+(r.last?'  ·  '+age+' business days  ·  '+(r.count||0)+' reminders':''));
      button(line,queue==='WIP'?'Track':state==='Follow-up due'?'Follow up':'Review',()=>detail(j,r),state==='Follow-up due');
    }
    info.textContent=jobs.size+' visible assigned jobs · '+due+' due · '+skipped+' unreadable rows · '+(stats?.approved?stats.approved+' approved products excluded · ':'')+(settings.account?'Check Gmail for replies before sending.':'Confirm Store Gmail in Settings.')+(index===-1?' Designer column unavailable.':'');
  }
  if(queue==='WIP')filter.querySelectorAll('option')[1].remove();
  filter.onchange=render;
  button(bar,'Refresh',render);
  button(bar,'Settings',preferences);
  button(bar,'Diagnostics',()=>{
    const {jobs,skipped,index,stats}=scan();
    open('Queue diagnostics');
    const report=JSON.stringify({version:'1.3.2',queue,designerColumn:index,rows:$('tblQueue')?.tBodies[0]?.rows.length,matched:jobs.size,skipped,...stats},null,2);
    add(modal,'pre',report);button(modal,'Copy counts',()=>navigator.clipboard.writeText(report));
  });
  const toggle=button(bar,'Collapse',()=>{list.hidden=!list.hidden;toggle.textContent=list.hidden?'Show jobs':'Collapse';});
  $('divQueueTable')?.before(host);
  if(!host.isConnected)$('tblQueue').before(host);
  function refresh(){if(stopped)return;clearTimeout(timer);timer=setTimeout(render,180);}
  observer.observe($('divQueueTable')||$('tblQueue'),{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','style','hidden']});
  try{
    ensureActive();
    chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local' && Object.keys(changes).some(k=>k===mailboxKey || k.startsWith(prefix)))refresh();});
    document.addEventListener('dsf-reader-ready',refresh);
    render();
  }catch(e){if(!invalidated(e))throw e}
})();
