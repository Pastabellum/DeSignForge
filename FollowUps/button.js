(()=>{
 // Style only DeSignForge controls. Keep the surrounding CoreBridge page intact.
 const styles=document.createElement('style');
 styles.textContent=`
  #pp-copy:hover {filter:brightness(.89)}
  #pp-copy:focus-visible,#dsf-refresh button:focus-visible {outline:2px solid #c51e24;outline-offset:2px;box-shadow:0 0 0 2px white}
  #dsf-refresh button {border:1px solid #72727b;padding:5px 9px;background:#363639;color:white;cursor:pointer;border-radius:4px;font:inherit}
  #dsf-refresh button:hover {background:#48484e}
 `;
 document.head.append(styles);
 function mount(){
  if(document.getElementById('pp-copy'))return;
  const number=document.querySelector('[id$="lblOrderInvoiceNumber"]');
  if(!number||!document.querySelector('[id$="lblOrderCompanyName"]')||
    !document.querySelector('[id$="lblProductDescription"]'))return;
  const a=document.querySelector('a[id$="hlBackToOrder"]');
  const header=document.getElementById('divCompanyNumberWrapper')||number;

  const b=document.createElement('button'); b.type='button'; b.id='pp-copy';
  b.style.cssText='background:#c51e24;color:white;padding:8px 13px;border:0;border-radius:4px;cursor:pointer;margin:0 6px;font:bold 13px Arial';
  b.textContent='Copy Proof Data';
  if(a){
   const row=document.createElement('div');
   row.id='dsf-product-actions';
   row.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:7px;clear:both;margin:6px 0 6px 15px';
   a.before(row);
   row.append(a,b);
   a.style.cssText+=';float:none;margin:0;position:static;align-self:center';
   const height=Math.max(34,Math.round(a.getBoundingClientRect().height))+'px';
   row.style.setProperty('--dsf-button-height',height);
   b.style.cssText+=';margin:0;height:var(--dsf-button-height);box-sizing:border-box';
   const draft=document.getElementById('dsf-draft');
   if(draft)row.append(draft);
  }else{
   b.style.display='block';b.style.clear='both';b.style.margin='6px 15px';
   header.before(b);
  }
  b.onclick=async()=>{
   try{
    const value=proofData(document);
    try{await navigator.clipboard.writeText(value)}
    catch{window.prompt('Copy with Ctrl+C, then paste in ProofPress',value);return}
    b.textContent=value.endsWith('review=')?'Copied ✓':'Copied • review fields';
    setTimeout(()=>b.textContent='Copy Proof Data',3000);
   }catch(e){alert(e.message)}
  };
 }
 mount();new MutationObserver(mount).observe(document.body,{childList:true,subtree:true});

 if(!globalThis.chrome?.runtime?.onMessage)return;
 chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(msg==='dsf-deferred'){document.getElementById('dsf-refresh')?.remove();reply(true);return}
  // Recheck before the reminder in case an edit began while other tabs were responding.
  if(msg==='dsf-busy'||msg==='dsf-refresh'){
   const draft=document.getElementById('dsf-draft')?.shadowRoot;
   const busy=!!(draft?.querySelector('dialog[open],button:disabled')||
                 document.querySelector('#dsf-start-job input:not([type=file])'));
   if(msg==='dsf-busy'){reply(busy);return}
   if(busy){reply(false);return}
   if(!document.getElementById('dsf-refresh')){
    const note=document.createElement('div');
    note.id='dsf-refresh';note.setAttribute('role','status');
    note.style.cssText='position:fixed;left:16px;bottom:16px;z-index:2147483646;box-sizing:border-box;max-width:min(370px,100vw - 32px);display:flex;align-items:center;gap:14px;background:#19191c;color:white;padding:14px;border-radius:6px;font:14px/1.45 "Segoe UI",Arial,sans-serif;box-shadow:0 4px 20px #0002';
    note.textContent='DeSignForge is updating. Save your work, then refresh this tab to use the new tools. ';
    const dismiss=document.createElement('button');
    dismiss.type='button';dismiss.textContent='Dismiss';dismiss.onclick=()=>note.remove();
    note.append(dismiss);
    document.body.append(note);
   }
   reply(true);
  }
 });
 async function check(){
  // An old tab can outlive an extension reload.
  try{await chrome.runtime.sendMessage('dsf-check')}catch{}
 }
 window.addEventListener('focus',check);
 check();
})();

