(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const user=$('hdnCurrentUserId')?.value;
  if(!/^[1-9]\d*$/.test(user)||$('hfQueueType')||$('dsf-draft')||$('tblQueue'))return;
  const header=$('dsf-product-actions')||$('divLoadHeader')?.parentElement||document.querySelector('[id$="lblOrderInvoiceNumber"]')?.parentElement;
  if(!header||(!$('tabLinkContact')&&!$('divLoadOrderContact')&&!document.querySelector('[id$="lblOrderInvoiceNumber"]')))return;
  const productLink=document.querySelector('a[id$="hlBackToOrder"]');
  const assignment=()=>document.querySelector('select[id^="ddlDesigners_"]');
  const displayName=assignment()?.value===user ? assignment().selectedOptions[0]?.text.trim().replace(/^\S+\s+\(([^)]+)\)/,'$1')||'' : '';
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
    return {number:(estimate?'E-':'')+digits,estimate,contact:data.OrderContact||{},id:data.Id,owner:Number(assignment()?.value||data.DesignUserId)||0};
  }
  const missing=note=>({to:'',first:'',note});
  // CoreBridge can render the contact as plain text above the email table,
  // without an id, form field or label. Use only the visible card heading.
  function cardHeading(panel,address){
    const text=(panel.innerText||'').normalize('NFC').replace(/\u00a0/g,' ');
    const at=text.toLowerCase().indexOf(address);
    const before=(at<0?text:text.slice(0,at));
    const label=/\be[‐‑–-]?mail(?:\s+address)?\s*:/i.exec(before);
    if(!label && at<0)return '';
    const lines=before.slice(0,label?.index??before.length)
      .split(/[\r\n\t]+/).map(s=>s.trim().replace(/\s+/g,' '))
      .filter(s=>s&&!/^(?:order contact|contact information|contact details|edit|edit contact|e-?mail)\s*:?$/i.test(s));
    if(lines.length!==1)return '';
    const value=lines[0].replace(/^(?:mr|mrs|ms|miss|dr)\.?\s+/i,'');
    if(/\b(?:contact|company|account|address|group|sales|designer|order|customer|inc|corp|llc|ltd|services|information|billing|shipping|select|unknown|name|phone|work|details|primary|default)\b/i.test(value))return '';
    if(!/^[\p{L}][\p{L}\p{M}.’'-]*(?:,? +[\p{L}][\p{L}\p{M}.’'-]*){1,5}$/u.test(value))return '';
    return value;
  }
  function contact(doc){
    const panel=doc.getElementById('divContact')||doc.getElementById('divLoadOrderContact');
    if(!panel)return missing('Open Order Contact to verify the recipient.');
    const visible=n=>n.getClientRects().length && doc.defaultView.getComputedStyle(n).visibility!=='hidden';
    const inactive=doc.querySelector('#ovContactTab .contactAlert');
    if(inactive&&visible(inactive))return missing('Order contact marked inactive. Verify the recipient.');
    const addresses=new Set(),names=new Set(),full=new Set();
    const email=v=>{if(v&&valid(v.trim()))addresses.add(v.trim().toLowerCase())};
    const name=(value,set)=>{
      const text=String(value||'').trim().replace(/\s+/g,' ');
      if(!text || /^(first name|contact|name|none|n\/a|select|order contact)$/i.test(text))return;
      const token=(text.includes(',')?text.split(',')[1].trim():text).split(' ')[0];
      if(/^[\p{L}][\p{L}\p{M}'.’-]*$/u.test(token))set.add(token);
    };
    for(const n of panel.querySelectorAll('a,input,span,td,div,label,strong,b,select')){
      if(!visible(n))continue;
      const key=n.id||n.name||'';
      const value=n.tagName==='SELECT'?n.selectedOptions[0]?.text:n.value||n.innerText;
      if(n.matches('a[href^="mailto:" i]'))email(n.getAttribute('href').slice(7).split('?')[0]);
      if(n.matches('input[type=email],input[id*="Email" i]'))email(n.value);
      if(/firstname(?:text|value)?$/i.test(key))name(value,names);
      else if(/(?:contactname|fullname|lblname)$/i.test(key))name(value,full);
      const label=n.innerText?.trim().replace(/:$/,'').trim();
      if(/^(first name|contact name|name)$/i.test(label)){
        const next=n.nextElementSibling||n.closest('td')?.nextElementSibling;
        if(next&&visible(next))name(next.value||next.innerText,/^first/i.test(label)?names:full);
      }
    }
    for(const m of (panel.innerText||'').matchAll(/[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}/ig))email(m[0]);
    if(addresses.size!==1)return missing(addresses.size?'Multiple addresses found. Enter the intended recipient.':'No verified order email. Enter the recipient or check Order Contact.');
    if(!names.size && !full.size)name(cardHeading(panel,[...addresses][0]),full);
    const found=names.size?names:full;
    return {to:[...addresses][0],first:found.size===1?[...found][0]:'',note:found.size===1?'':'Check the greeting. No unique contact name was found.'};
  }
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function loadContact(doc){
    const link=doc.getElementById('tabLinkContact');
    const panel=doc.getElementById('divLoadOrderContact')||doc.getElementById('divContact');
    if(link&&(!panel?.getClientRects().length||!panel.innerText.trim()||panel.querySelector('.loadingSpinnerSmall')))link.click();
    for(let i=0;i<30;i++){
      const result=contact(doc);
      if(result.to&&result.first||/Multiple|inactive/.test(result.note))return result;
      if(!link||result.to&&i>=12)break;
      await wait(100);
    }
    return contact(doc);
  }
  async function lookup(o){
    if(!productLink)return loadContact(document);
    const url=new URL(productLink.href,location.href);
    const id=url.searchParams.get('OrderId');
    const fallback=missing('Could not verify the linked Order Contact. Open Order View or enter the recipient manually.');
    if(url.origin!==location.origin||!/^\/DesignModule\/DesignOrderView\.aspx$/i.test(url.pathname)||!/^\d+$/.test(id))return fallback;
    const frame=document.createElement('iframe');
    frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;
    frame.style.cssText='position:fixed;left:-3000px;top:0;width:1100px;height:800px;pointer-events:none;border:0';
    try{
      frame.src=url.href;document.body.append(frame);
      for(let i=0;i<50;i++){
        await wait(100);
        const doc=frame.contentDocument;
        if(!doc||!doc.getElementById('tabLinkContact'))continue;
        if(doc.getElementById('hdnCurrentUserId')?.value!==user)return fallback;
        const raw=Array.from(doc.scripts,s=>s.textContent.match(/\bvar\s+orderObj\s*=\s*(\{[^\r\n]*?\})\s*;/)?.[1]).find(Boolean);
        if(!raw)continue;
        const data=JSON.parse(raw);
        const estimate=doc.getElementById('hfIsOrderEstimate')?.value==='true'||/^estimate/i.test(data.OrderStatus||'');
        const number=String(estimate?data.EstimateNumber:data.InvoiceNumber).replace(/^#/,'').replace(/^\d{4}-/,'');
        if(String(data.Id)!==id||estimate!==o.estimate||number.toUpperCase()!==o.number)return fallback;
        const result=await loadContact(doc);
        return frame.contentDocument===doc && productLink.href===url.href ? result : fallback;
      }
    }catch{return fallback}
    finally{frame.remove()}
    return fallback;
  }
  const host=document.createElement('span');host.id='dsf-draft';header.append(host);
  if(header.id==='dsf-product-actions')host.style.margin='0';
  const root=host.attachShadow({mode:'open'});
  function add(parent,tag,text=''){
    const n=document.createElement(tag);n.textContent=text;parent.append(n);return n;
  }
  add(root,'style',`
    :host{display:inline-block;margin:5px 8px;font:14px/1.4 Arial;text-align:left}
    button,input,select,textarea{font:inherit;padding:7px 10px;box-sizing:border-box;border:1px solid #b9b9c1;border-radius:5px;background:white;color:#1b1b1f}
    button{cursor:pointer;font-weight:bold}
    button:hover:not(:disabled){background:#f4f4f5}
    button:disabled{opacity:.6;cursor:wait}
    :host > button.primary{height:var(--dsf-button-height,auto);border-radius:4px;background:#19191c;color:white;border-color:#19191c}
    :host > button.primary:hover{background:#363639}
    :focus-visible{outline:2px solid #a7151c;outline-offset:2px;box-shadow:0 0 0 2px white}
    dialog{box-sizing:border-box;width:min(540px,94vw);max-height:92vh;overflow:auto;overscroll-behavior:contain;scroll-padding-block:72px;border:0;padding:0 22px;
      border-radius:9px;color:#1b1b1f;background:white;font:14px/1.45 "Segoe UI",Arial,sans-serif;color-scheme:light;box-shadow:0 12px 36px #0003}
    dialog::backdrop{background:#19191c7a}
    header,footer{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 -22px;padding:12px 22px;position:sticky;z-index:1}
    header{top:0;background:#19191c;color:white;font-size:17px}
    header button{background:#363639;color:white;border-color:#66666e;font-size:13px}
    header button:hover:not(:disabled){background:#49494f}
    footer{bottom:0;background:white;border-top:1px solid #dadadf}
    dialog button{font-weight:600}
    dialog button.primary{background:#c51e24;color:white;border-color:#c51e24;padding-inline:16px}
    dialog button.primary:hover:not(:disabled){background:#ab141a}
    label,details,small{display:block;margin:12px 0}
    label{font-weight:600}
    label:has(input[type=checkbox]){display:flex;align-items:center;gap:9px;font-weight:400;cursor:pointer}
    input[type=checkbox]{order:-1;flex:none;margin:0;width:16px;height:16px;accent-color:#c51e24}
    input:not([type=checkbox]),select,textarea{display:block;width:100%;margin-top:4px;font-weight:400;scroll-margin-block:74px}
    textarea{min-height:136px;resize:vertical;line-height:1.5}
    dialog>label>textarea{height:clamp(136px,100vh - 534px,246px)}
    details{background:#f4f4f5;border-radius:5px;padding:11px 13px}
    summary{cursor:pointer;color:#303034;font-weight:600}
    summary:hover{color:#a7151c}
    small{color:#5d5e67;font-size:13px}
    p{padding:10px 12px;border-radius:5px;background:#fff5de;color:#774012}
    p:empty{display:none}
    p.saved{background:#e8f5ed;color:#166443}
  `);
  function button(parent,title,fn){
    const b=add(parent,'button',title);b.type='button';
    b.onclick=async event=>{
      if(!event.isTrusted)return;
      b.disabled=true;
      try{await fn(event)}catch(e){
        const msg=/invalidated|storage|chrome is not defined/i.test(String(e))?'Refresh this CoreBridge tab to reconnect.':e.message;
        if(dialog.open){warning.className='';warning.textContent=msg}else alert('DeSignForge: '+msg);
      }finally{b.disabled=false}
    };return b;
  }
  const dialog=add(root,'dialog');dialog.setAttribute('aria-label','Draft Email');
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
    const recipient=await lookup(o);
    ensure(o);
    const subject=(o.estimate?'Estimate':'Order')+' #'+o.number+' – Proof';
    function format(template,first,prefs){
      const signature=[prefs.signatureName,prefs.signatureTitle].filter(Boolean).join('\n');
      const text=template.replaceAll('{Number}',o.number).replaceAll('{FirstName}',()=>first||'there').trimEnd();
      return prefs.useSignature && signature && !text.endsWith(signature)?text+'\n\n'+signature:text;
    }
    const kind=o.estimate?'estimate':'approval';
    if(settings.quickDraft && !event.shiftKey && account && recipient.to && recipient.first && (!settings.useSignature||settings.signatureName)){
      compose(o,account,recipient.to,subject,format(settings[kind],recipient.first,settings));return;
    }
    dialog.replaceChildren();
    const top=add(dialog,'header');add(top,'b',subject);
    button(top,'Close',()=>dialog.close());
    warning=add(dialog,'p',recipient.note);warning.setAttribute('role','status');
    function field(parent,label,value,type='text'){
      const l=add(parent,'label',label+' ');
      const n=add(l,type==='area'?'textarea':'input');
      if(type==='checkbox'){n.type=type;n.checked=!!value}
      else {if(type!=='area')n.type=type;n.autocomplete='off';n.value=value||''}
      return n;
    }
    const to=field(dialog,'To',recipient.to,'email');
    const first=field(dialog,'First name (optional)',recipient.first);
    // Keep saved browser identities out of the customer greeting.
    first.readOnly=true;
    first.addEventListener('focus',()=>{first.readOnly=false},{once:true});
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
    button(prefs,'Save settings',async()=>{await save();prefs.open=false;warning.className='saved';warning.textContent='Settings saved.'});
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
