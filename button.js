(()=>{
 function mount(){
  if(document.getElementById('pp-copy'))return;
  const number=document.querySelector('[id$="lblOrderInvoiceNumber"]');
  if(!number||!document.querySelector('[id$="lblOrderCompanyName"]')||
    !document.querySelector('[id$="lblProductDescription"]'))return;
  const visible=node=>node && node.getClientRects().length && getComputedStyle(node).visibility!=='hidden';
  const a=[document.getElementById('hlWorkOrderLink'),document.querySelector('a[id$="hlBackToOrder"]')].find(visible);
  const header=document.getElementById('divCompanyNumberWrapper')||number;

  const b=document.createElement('button'); b.type='button'; b.id='pp-copy';
  b.style.cssText='background:#174588;color:white;padding:8px 13px;border:0;border-radius:4px;cursor:pointer;margin:0 6px;font:bold 13px Arial';
  b.textContent='Copy Proof Data';
  if(a){
   b.style.float=getComputedStyle(a).cssFloat;
   a.after(b);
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
