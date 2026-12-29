'use strict';
const $=id=>document.getElementById(id),say=t=>$('status').textContent=t;
let entries=[],page=0,busy=false;
function call(cmd,arg,done){
 if(busy)return;
 busy=true;document.querySelector('main').inert=true;say('Working in Illustrator…');
 const expr='dsfPanel7('+JSON.stringify(cmd)+','+JSON.stringify(encodeURIComponent(arg||''))+')';
 const unlock=()=>{busy=false;document.querySelector('main').inert=false;};
 const timer=(cmd==="proofpress"||cmd==="banner")?null:setTimeout(()=>{unlock();say('Still waiting. Check Illustrator for a dialog before retrying.');},120000);
 try{window.__adobe_cep__.evalScript(expr,result=>{clearTimeout(timer);
  busy=false;document.querySelector('main').inert=false;
  if(!result||/^(Error:|EvalScript error|undefined)/i.test(result)){say(result||'Illustrator did not respond.');return;}
  done(result);
 });}catch(e){clearTimeout(timer);unlock();say(String(e));}
}
function render(){
 const grid=$('grid'),q=$('q').value.trim().toLowerCase();
 grid.textContent='';
 const results=entries.filter(a=>(a[0]+' '+a[1]+' '+a[2].split(/[\\/]/).pop()).toLowerCase().includes(q));
 const pages=Math.max(1,Math.ceil(results.length/12));page=Math.min(pages-1,Math.max(0,page));
 $('count').textContent=results.length+' items  ·  '+(page+1)+' / '+pages;
 $('prev').disabled=!page;$('next').disabled=page+1===pages;
 if(!results.length){let el=document.createElement('div');el.id='empty';el.textContent=entries.length?'No matches.':'Indexed brushes and graphic styles appear here.';grid.appendChild(el);}
 for(const a of results.slice(page*12,page*12+12)){
  const b=document.createElement('button'),im=document.createElement('img');
  b.title=a[0]+' · '+a[2];im.alt=a[0];im.onerror=()=>{let f=document.createElement('span');f.className='tile';f.textContent=a[0];im.replaceWith(f);};
  const path=a[3].replace(/\\/g,"/");im.src=(path.startsWith("//")?"file:":"file:///")+encodeURI(path).replace(/#/g,"%23").replace(/\?/g,"%3F");b.append(im,document.createTextNode(a[1]));
  b.onclick=()=>call('use',a.slice(0,3).join('\t'),say);grid.appendChild(b);
 }
 grid.scrollTop=0;
}
function load(message){
 call('list','',r=>{
 let rows=r.split('\n');rows.shift();const seen=new Set();
 entries=rows.map(r=>r.split('\t')).filter(a=>{
 if(a.length!==4||a[0]==="Symbols")return false;let key=a.slice(0,3).join('\t');if(seen.has(key))return false;seen.add(key);return true;
 });render();say(message||'Select artwork for brushes and styles.');
 });
}
function illustratorScript(cmd){
 try{
  const location=window.__adobe_cep__.getSystemPath('extension');
  if(!location)throw Error('Cannot locate the DeSignForge panel.');
  call(cmd,location,say);
 }catch(e){say(String(e));}
};
$('proofpress').onclick=()=>illustratorScript('proofpress');
$('banner').onclick=()=>illustratorScript('banner');
$('hardware').onclick=()=>call('hardware','',say);
$('refresh').onclick=()=>load();$('q').oninput=()=>{page=0;render();};
$('prev').onclick=()=>{page--;render();};$('next').onclick=()=>{page++;render();};load();


