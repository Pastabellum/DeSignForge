(()=>{
 function mount(){
  if(document.getElementById('pp-copy'))return;
  const number=document.querySelector('[id$="lblOrderInvoiceNumber"]');
  if(!number||!document.querySelector('[id$="lblOrderCompanyName"]')||
    !document.querySelector('[id$="lblProductDescription"]'))return;
  const a=document.querySelector('a[id$="hlBackToOrder"]');
  const header=document.getElementById('divCompanyNumberWrapper')||number;

  const b=document.createElement('button'); b.type='button'; b.id='pp-copy';
  b.style.cssText='background:#174588;color:white;padding:8px 13px;border:0;border-radius:4px;cursor:pointer;margin:0 6px;font:bold 13px Arial';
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
})();

