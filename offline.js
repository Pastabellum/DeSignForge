const el=id=>document.getElementById(id);
// The summary is for review. Copy always uses the original PP1 line.
function summary(line){
 const labels={id:'Order',company:'Customer',product:'Product #',title:'Description',sales:'Sales',designer:'Designer',
  qty:'Quantity',width:'Width (in)',height:'Height (in)',sides:'Faces',sizefrom:'Size source',mixed:'Mixed qty',
  conflictwidth:'Width conflict',conflictheight:'Height conflict',conflictsides:'Face conflict',
  material:'Material',graphics:'Graphics',finish:'Finish',review:'Review'};
 const list=document.createElement('dl');
 for(const field of line.split('|').slice(1)){
  const [key,encoded]=field.split('=');
  if(!encoded)continue;
  const text=decodeURIComponent(encoded);
  const row=document.createElement('div'),name=document.createElement('dt'),value=document.createElement('dd');
  name.textContent=key==='id'&&/^E-/i.test(text)?'Estimate':labels[key]||key;
  value.textContent=text;
  row.append(name,value);
  if(key==='review'){row.className='wide review';list.prepend(row)}
  else{
   if(text.length>26)row.className='wide';
   list.append(row);
  }
 }
 return list;
}
el('file').onchange=async()=>{
 el('data').value='';el('copy').disabled=true;el('status').textContent='';el('info').textContent='';
 const file=el('file').files[0];if(!file)return;
 try{
  const value=proofData(new DOMParser().parseFromString(await file.text(),'text/html'));
  el('data').value=value;
  el('info').replaceChildren(summary(value));
  el('copy').disabled=false;
 }catch(e){el('info').textContent=e.message}
};
el('copy').onclick=async()=>{
 el('data').select();
 try{await navigator.clipboard.writeText(el('data').value);el('status').textContent='Copied';}
 catch{el('status').textContent='Press Ctrl+C to copy.'}
};
