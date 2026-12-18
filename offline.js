const el=id=>document.getElementById(id);
el('file').onchange=async()=>{
 el('data').value='';el('copy').disabled=true;el('status').textContent='';el('info').textContent='';
 const file=el('file').files[0];if(!file)return;
 try{
  const value=proofData(new DOMParser().parseFromString(await file.text(),'text/html'));
  el('data').value=value;
  el('info').textContent=value.split('|').slice(1).map(x=>decodeURIComponent(x.replace('=','   '))).join('\n');
  el('copy').disabled=false;
 }catch(e){el('info').textContent=e.message}
};
el('copy').onclick=async()=>{
 el('data').select();
 try{await navigator.clipboard.writeText(el('data').value);el('status').textContent='Copied';}
 catch{el('status').textContent='Press Ctrl+C to copy.'}
};
