(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const user=$('hdnCurrentUserId')?.value;
  if(!/^[1-9]\d*$/.test(user)||$('hfQueueType')||$('dsf-draft')||$('tblQueue'))return;
  const header=$('divLoadHeader')?.parentElement||document.querySelector('[id$="lblOrderInvoiceNumber"]')?.parentElement;
  if(!header||(!$('tabLinkContact')&&!$('divLoadOrderContact')&&!document.querySelector('[id$="lblOrderInvoiceNumber"]')))return;
  const displayName='';
  const prefix = ['dsf13',location.host,user,''].join('/');
  const mailboxKey = 'dsf13/'+location.host+'/mailbox';
  const defaults = {
    signatureName:displayName, signatureTitle:'Graphic Designer', useSignature:true,
    days:5, account:'',
    initial:"Hi {FirstName},\n\nI've attached the proof for estimate #{Number}. Please let me know if everything looks correct or if you need any revisions. Once you're happy with it, I'll have sales reach out to proceed with your order.\n\nThanks,",
    estimate:"Hi {FirstName},\n\nI just wanted to follow up on the proof I sent over for estimate #{Number}. Please let me know if you are happy with the design direction, and I will have sales reach out to proceed with the order. Otherwise, just let me know if you need any revisions.\n\nThanks,",
    approval:"Hi {FirstName},\n\nI'm following up on the proof I sent over for order #{Number}. Please let me know if everything looks correct so we can move forward with production, or if you need any revisions.\n\nThanks,"
  };
  const valid = s => /^[^\s@,;?&<>]+@[^\s@,;?&<>]+\.[^\s@,;?&<>]+$/.test(s);
  const personalKey=prefix+'settings';
  const startURL=location.href.split('#')[0];
  function order(){
    if(user!==$('hdnCurrentUserId')?.value || startURL!==location.href.split('#')[0])return null;
    const raw=Array.from(document.scripts,s=>s.textContent.match(/\bvar\s+orderObj\s*=\s*(\{[^\r\n]*?\})\s*;/)?.[1]).find(Boolean);
    let data={};
    try{if(raw)data=JSON.parse(raw)}catch{}
    const id=new URL(location.href).searchParams.get('OrderId');
    if(id && data.Id && String(data.Id)!==id)return null;
    const flag=$('hfIsOrderEstimate')?.value?.toLowerCase();
    const label=document.querySelector('[id$="lblOrderInvoiceNumber"]')?.textContent.trim()||'';
    const invoice=String(data.InvoiceNumber||label).replace(/^#/,'');
    const estimate=flag==='true'||flag==='1'||(!flag&&(/^estimate/i.test(data.OrderStatus)||/^E-/i.test(invoice)));
    const code=estimate?(data.EstimateNumber||invoice):invoice;
    const digits=String(code).trim().match(/^#?(?:E-|\d{4}-)?(\d{3,})$/i)?.[1];
    if(!digits || (!estimate && /^E-/i.test(invoice)))return null;
    return {number:(estimate?'E-':'')+digits,estimate,contact:data.OrderContact||{},id:data.Id,owner:Number(data.DesignUserId)||0};
  }
  function contact(o){
    const panel=$('divLoadOrderContact')||$('divContact');
    const addresses=new Set();
    const addEmail=v=>{if(typeof v==='string'&&valid(v.trim()))addresses.add(v.trim().toLowerCase())};
    for(const k of ['Email','EmailAddress','Email1','PrimaryEmail'])addEmail(o.contact[k]);
    let first=o.contact.FirstName||'';
    if(panel){
      for(const a of panel.querySelectorAll('a[href^="mailto:" i]'))addEmail(a.getAttribute('href').slice(7).split('?')[0]);
      for(const n of panel.querySelectorAll('input[type=email],input[id*="Email" i]:not([type=hidden])'))addEmail(n.value);
      for(const m of (panel.innerText||panel.textContent||'').matchAll(/[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}/ig))addEmail(m[0]);
      const field=panel.querySelector('[id$="FirstName" i],[name$="FirstName" i]');
      first=first||field?.value||field?.textContent||'';
    }
    const inactive=$('ovContactTab')?.querySelector('.contactAlert')?.getClientRects().length;
    if(inactive||addresses.size!==1)return {to:'',first:'',note:inactive?'Order contact marked inactive. Verify the recipient.':addresses.size?'Multiple addresses found. Enter the intended recipient.':'No order email loaded. Enter it here or open Order Contact and retry.'};
    return {to:[...addresses][0],first:String(first).trim(),note:''};
  }
  const host=document.createElement('span');host.id='dsf-draft';header.append(host);
  const root=host.attachShadow({mode:'open'});
  function add(parent,tag,text=''){
    const n=document.createElement(tag);n.textContent=text;parent.append(n);return n;
  }
  add(root,'style',`
    :host{display:inline-block;margin:5px 8px;font:14px/1.4 Arial;text-align:left}
    button,input,select,textarea{font:inherit;padding:7px 10px;box-sizing:border-box;border:1px solid #b3c3cc;border-radius:5px;background:white;color:#15384c}
    button{cursor:pointer;font-weight:bold}button.primary{background:#155876;color:white;border-color:#155876}button:disabled{opacity:.6}
    dialog{width:min(470px,85vw);max-height:82vh;overflow:auto;border:0;padding:20px;border-radius:10px;color:#15384c}
    dialog::backdrop{background:#12273877}header,footer{display:flex;align-items:center;justify-content:space-between;gap:10px}
    label,details,small{display:block;margin:10px 0}input:not([type=checkbox]),select,textarea{display:block;width:100%;margin-top:3px}
    textarea{min-height:110px}summary{cursor:pointer;color:#155876;font-weight:bold}p{color:#93430f}p:empty{display:none}
  `);
  function button(parent,title,fn){
    const b=add(parent,'button',title);b.type='button';
    b.onclick=async event=>{
      if(!event.isTrusted)return;
      b.disabled=true;
      try{await fn(event)}catch(e){
        const msg=/invalidated|storage|chrome is not defined/i.test(String(e))?'Refresh this CoreBridge tab to reconnect.':e.message;
        if(dialog.open)warning.textContent=msg;else alert('DeSignForge: '+msg);
      }finally{b.disabled=false}
    };return b;
  }
  const dialog=add(root,'dialog');
  let warning;
  const ensure=o=>{
    const current=order();
    if(!current||current.number!==o.number||current.id!==o.id||current.owner!==o.owner)throw Error('The order or login changed. Refresh this tab.');
    if(!globalThis.chrome?.storage?.local)throw Error('Extension context invalidated.');
  };
  function compose(o,account,to,subject,body){
    ensure(o);
    if(!valid(account)||!valid(to))throw Error('Check Store Gmail and the customer address.');
    if(!body.trim()||/\{(?:FirstName|Number)\}/.test(body))throw Error('Complete the message first.');
    const query=new URLSearchParams({authuser:account,view:'cm',fs:'1',to,su:subject,body});
    window.open('https://mail.google.com/mail/?'+query,'_blank','noopener,noreferrer');
  }
  async function draft(event){
    const o=order();
    if(!o)throw Error('Could not verify this order number. Refresh the order and retry.');
    ensure(o);
    if(o.owner>0 && String(o.owner)!==user)throw Error('This job is assigned to another designer.');
    const saved=await chrome.storage.local.get([personalKey,mailboxKey]);
    const settings={...defaults,...saved[personalKey]};
    const account=saved[mailboxKey]||'';
    if(!contact(o).to && !contact(o).note.startsWith('Multiple') && !$('divLoadOrderContact')?.textContent.trim() && $('tabLinkContact')){
      $('tabLinkContact').click();
      for(let i=0;i<15&&!contact(o).to;i++)await new Promise(resolve=>setTimeout(resolve,100));
    }
    ensure(o);
    const recipient=contact(o);
    const subject=(o.estimate?'Estimate':'Order')+' #'+o.number+' – Proof';
    function format(template,first,prefs){
      const signature=[prefs.signatureName,prefs.signatureTitle].filter(Boolean).join('\n');
      const text=template.replaceAll('{Number}',o.number).replaceAll('{FirstName}',()=>first||'there').trimEnd();
      return prefs.useSignature && signature && !text.endsWith(signature)?text+'\n\n'+signature:text;
    }
    const kind=o.estimate?'estimate':'approval';
    if(settings.quickDraft && !event.shiftKey && account && recipient.to && (!settings.useSignature||settings.signatureName)){
      compose(o,account,recipient.to,subject,format(settings[kind],recipient.first,settings));return;
    }
    dialog.replaceChildren();
    const top=add(dialog,'header');add(top,'b',subject);
    button(top,'Close',()=>dialog.close());
    warning=add(dialog,'p',recipient.note);
    function field(parent,label,value,type='text'){
      const l=add(parent,'label',label+' ');
      const n=add(l,type==='area'?'textarea':'input');
      if(type==='checkbox'){n.type=type;n.checked=!!value}
      else {if(type!=='area')n.type=type;n.value=value||''}
      return n;
    }
    const to=field(dialog,'To',recipient.to,'email');
    const first=field(dialog,'First name (optional)',recipient.first);
    const mode=add(dialog,'select');mode.setAttribute('aria-label','Message type');
    add(mode,'option',o.estimate?'Estimate follow-up':'Proof follow-up').value=kind;
    if(o.estimate)add(mode,'option','Initial estimate proof').value='initial';
    const body=field(dialog,'Message','','area');
    const prefs=add(dialog,'details');
    add(prefs,'summary','Gmail, signature and templates');
    prefs.open=!account||(settings.useSignature&&!settings.signatureName);
    const email=field(prefs,'Store Gmail',account||settings.account,'email');
    const sign=field(prefs,'Include signature',settings.useSignature,'checkbox');
    const name=field(prefs,'Your name',settings.signatureName);
    const title=field(prefs,'Job title',settings.signatureTitle);
    const quick=field(prefs,'Open follow-ups directly next time (Shift-click to edit)',settings.quickDraft,'checkbox');
    add(prefs,'small','Mailbox shared on this Chrome profile. Signature and templates follow your CoreBridge login. Use {FirstName} and {Number}.');
    const templates={};
    for(const [k,label] of Object.entries({estimate:'Estimate reminder',initial:'Initial proof',approval:'Order reminder'}))templates[k]=field(prefs,label,settings[k],'area');
    function values(){
      return {...settings,account:'',signatureName:name.value.trim(),signatureTitle:title.value.trim(),useSignature:sign.checked,quickDraft:quick.checked,...Object.fromEntries(Object.entries(templates).map(([k,n])=>[k,n.value.trim()]))};
    }
    const fill=()=>{body.value=format(templates[mode.value].value,first.value.trim(),values())};
    let edited=false;
    body.oninput=()=>{edited=true};
    for(const n of [first,name,title,sign,...Object.values(templates)])n.oninput=()=>{if(!edited)fill()};
    mode.onchange=()=>{edited=false;fill()};fill();
    async function save(){
      ensure(o);
      const next=values();
      if(!valid(email.value.trim())||(next.useSignature&&!next.signatureName)||Object.values(templates).some(t=>!t.value.trim())){
        prefs.open=true;throw Error('Check Store Gmail, signature and templates.');
      }
      await chrome.storage.local.set({[personalKey]:next,[mailboxKey]:email.value.trim()});
    }
    button(prefs,'Save settings',async()=>{await save();prefs.open=false;warning.textContent='Settings saved.'});
    add(dialog,'small','Verify the sender and attach any proof in Gmail. Nothing sends automatically.');
    const footer=add(dialog,'footer');
    button(footer,'Cancel',()=>dialog.close());
    button(footer,'Open Gmail',async()=>{
      if(!valid(to.value.trim()))throw Error('Enter one customer email address.');
      await save();
      compose(o,email.value.trim(),to.value.trim(),subject,body.value);
      dialog.close();
    }).className='primary';
    dialog.showModal();
  }
  const trigger=button(root,'Draft Email',draft);
  trigger.className='primary';trigger.title='Draft a proof follow-up. Shift-click for templates and settings.';
})();
