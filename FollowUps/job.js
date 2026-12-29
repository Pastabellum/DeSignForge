(()=>{
'use strict';
const id=new URL(location.href).searchParams.get('OrderId');
if(!/^\d+$/.test(id||''))return;
const clean=s=>(s||'').trim().replace(/\s+/g,' ');
const field=(d,k)=>clean(d.querySelector('[id$="'+k+'"]')?.textContent);
function identifier(value){
 const m=String(value??'').trim().match(/^#?((?:E|\d{4})-)?(\d{1,12})$/i);
 return m?{number:(m[1]||'').toUpperCase()+m[2],short:m[2],estimate:/^E-/i.test(m[1]||'')}:null;
}
function displayed(d){
 const label=field(d,'lblOrderInvoiceNumber');
 if(label)return identifier(label);
 const header=d.querySelector('#divLoadHeader')?.innerText||d.body.innerText||'';
 const match=header.match(/#\s*((?:(?:E|\d{4})-)?\d{3,12})\b/i);
 return identifier(match?.[1]);
}
function order(d){
 if(new URL(location.href).searchParams.get('OrderId')!==id)throw Error('Order changed. Reload CoreBridge.');
 const source=[...(d.scripts||[])].map(s=>s.textContent).find(s=>/\bvar\s+orderObj\s*=/.test(s));
 const data=source?.match(/\bvar\s+orderObj\s*=\s*(\{[^\r\n]*?\})\s*;/)?.[1];
 const j=data?JSON.parse(data):null;
 if(j && String(j.Id)!==id)throw Error('Order mismatch. Reload CoreBridge.');
 const shown=displayed(d);
 const flag=d.querySelector('#hfIsOrderEstimate')?.value?.toLowerCase();
 const invoice=identifier(j?.InvoiceNumber);
 const estimate=flag==='true'||flag==='1'||(!flag && (/^estimate\b/i.test(j?.OrderStatus||'')||shown?.estimate||invoice?.estimate));
 // Paid records may retain an old EstimateNumber. Use it only in estimate mode.
 const est=identifier(j?.EstimateNumber);
 const sourceNumber=estimate?(est||invoice):invoice;
 const parsed=sourceNumber||shown;
 if(!parsed || (!estimate&&parsed.estimate))throw Error('Cannot identify the displayed order.');
 if(shown && (shown.short!==parsed.short || shown.estimate!==!!estimate ||
    (!estimate && shown.number.includes('-') && parsed.number.includes('-') && shown.number!==parsed.number)))
   throw Error('Displayed number differs from the order. Reload CoreBridge.');
 const number=estimate?'E-'+parsed.short:parsed.number;
 const lines=d.body.innerText?.split('\n').map(clean).filter(Boolean)||[];
 const index=lines.findIndex(l=>l.includes(number));
 let company=clean(j?.CompanyName)||field(d,'lblOrderCompanyName');
 if(!company&&index>=0){
   const next=lines.slice(index+1,index+8).filter(l=>!/^(?:cash customer|add po#?|status|estimate|wip)$/i.test(l));
   if(/order description/i.test(next[1]||'')&&!/^#/.test(next[0]))company=next[0];
 }
 return {number,short:parsed.short,estimate:!!estimate,company,
   fileAlias:estimate&&invoice?.short===parsed.short?invoice.number:null};
}
function gridProducts(d,estimate){
 const root=d.querySelector('#divProducts');
 if(!root)return [];
 const out=[],seen=new Set();
 const rows=new Set(root.querySelectorAll('tr,.datatable-row,[role="row"]'));
 for(const link of root.querySelectorAll('a,button,span')){
  if(!/View Details/i.test(link.textContent))continue;
  let el=link.parentElement;
  while(el&&el!==root){
   if(el.children.length>=5&&el.querySelector('select')){rows.add(el);break}
   el=el.parentElement;
  }
 }
 for(const row of rows){
  const c=[...(row.cells||row.children)];
  if(c.length<5)continue;
  const text=a=>clean(a.innerText||a.textContent);
  const start=c.findIndex(cell=>/^\d+\s*:?\s*View Details/i.test(text(cell)));
  if(start<0||c.length<start+5)continue;
  const idx=text(c[start]).match(/^\d+/)[0];
  if(seen.has(idx))continue;
  const statusCell=c[start+4];
  const status=clean(statusCell.querySelector('select')?.selectedOptions?.[0]?.textContent||text(statusCell));
  const title=text(c[start+3]),qty=text(c[start+2]);
  const eligible=estimate?/^ESTIMATE\s*:\s*Design Needed$/i:/^WIP\s*:\s*In Design$/i;
  if(!eligible.test(status))continue;
  seen.add(idx);
  const m=title.match(/^(\d+(?:\.\d+)?)\s*(?:["″”]|in\.?)?\s*([wh])\s*[x×]\s*(\d+(?:\.\d+)?)\s*(?:["″”]|in\.?)?\s*([wh])\b/i);
  const valid=m&&m[2].toLowerCase()!==m[4].toLowerCase();
  const heightFirst=valid&&m[2].toLowerCase()==='h';
  out.push({title:(valid?title.slice(m[0].length).trim():title)||'Product '+idx,
   index:idx,qty:/^\d+$/.test(qty)?qty:'',w:valid?m[heightFirst?3:1]:'',h:valid?m[heightFirst?1:3]:'',
   review:valid?'':'Check product dimensions'});
 }
 return seen.size?out:null;
}
function products(d,j=order(d)){
 if(d.querySelector('#divProducts'))return gridProducts(d,j.estimate)||[];
 if(j.estimate)return [];
 return [...d.querySelectorAll('[id$="lblProductDescription"]')].map((el,i)=>{
  let block=el.parentElement;
  while(block.parentElement&&!block.querySelector('table.OPEVPartTable')&&
    block.parentElement.querySelectorAll('[id$="lblProductDescription"]').length===1)block=block.parentElement;
  const proxy={querySelector:s=>/lblOrderInvoiceNumber|lblOrderCompanyName|lblSalesperson/.test(s)?d.querySelector(s):block.querySelector(s),querySelectorAll:s=>block.querySelectorAll(s)};
  let p={};
  try{p=Object.fromEntries(proofData(proxy).split('|').slice(1).map(pair=>{
   const [k,v]=pair.split('=');return [k,decodeURIComponent(v)];
  }))}catch{}
  return {title:clean(el.textContent)||'Item '+(i+1),w:p.width||'',h:p.height||'',review:p.review||'',qty:p.qty||''};
 });
}
async function get(url){
 const u=new URL(url,location.href);
 if(u.origin!==location.origin||/delete|remove|logout/i.test(u.pathname+u.search))throw Error('Unsupported link');
 const r=await fetch(u,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(120000)});
 if(!r.ok||new URL(r.url).origin!==location.origin)throw Error('Check CoreBridge sign-in or download link');
 return r;
}
function attachments(d,number,alias){
 const label=field(d,'lblOrderInvoiceNumber');
 const raw=label||d.body.textContent;
 const found=identifier(label)||identifier(raw.match(/(?:^|[^\w-])#?((?:E|\d{4})-\d+)\b/i)?.[1])||
   identifier(raw.match(/#(\d{3,12})\b/)?.[1]);
 // Never accept an unrelated listing just because the browser URL matched.
 if(!found || (found.number!==number && found.number!==alias &&
    !(found.number===found.short && found.short===identifier(number)?.short)))
   throw Error('File window did not confirm order '+number);
 const links=[...d.querySelectorAll('#pnlDownload .datatable-row a[href][title]')];
 if(links.length)return links.map(a=>({kind:'CoreBridge S3',name:a.title,url:a.getAttribute('href'),remote:true}));
 const rows=[...d.querySelectorAll('tr')].filter(r=>r.cells.length>=3&&/\d[\d,.]*\s*(?:[KMGT]?B|bytes?)\b/i.test(r.cells[1].textContent));
 if(!rows.length&&!/no (?:stored )?files/i.test(d.body.textContent))throw Error('No readable file rows. Check Manage Order Files.');
 return rows.map(r=>{
  const a=r.cells[0].querySelector('a[href]');
  const href=a?.getAttribute('href')||'';
  return {kind:!a?'no anchor':/postback/i.test(href)?'ASP.NET postback':/^(javascript:|#)/i.test(href)?'script link':'direct link',name:clean(r.cells[0].textContent),url:!href||/^(javascript:|#)/i.test(href)?null:new URL(href,media).href};
 });
}
const media=location.origin+'/MediaRepository/MediaRepositoryModal.aspx?OrderId='+id;
function filename(r,name){
 const cd=r.headers.get('content-disposition')||'';
 const enc=cd.match(/filename\*=UTF-8''([^;]+)/i);
 const plain=cd.match(/filename="?([^";]+)/i);
 return enc?decodeURIComponent(enc[1]):plain?plain[1]:name;
}
function bridge(){
 const port=chrome.runtime.connect({name:'job'});
 let next,fail,closed=false;
 port.onMessage.addListener(r=>r.error?fail(Error(r.error)):next(r));
 port.onDisconnect.addListener(()=>{closed=true;fail?.(Error('Helper disconnected. Check Install.cmd.'))});
 return {send:m=>new Promise((resolve,reject)=>{
  if(closed)return reject(Error('Reconnect by starting the job again.'));
  next=resolve;fail=reject;port.postMessage(m);
 }),close:()=>port.disconnect()};
}
const box=document.createElement('section');
box.id='dsf-start-job';
const styles=document.createElement('style');
styles.textContent=`
 #dsf-start-job{position:fixed;right:16px;bottom:16px;z-index:2147483646;background:white;color:#1b1b1f;border:1px solid #dadadf;border-radius:8px;
   box-shadow:0 4px 18px #19191c24;font:14px/1.45 "Segoe UI",Arial,sans-serif;max-width:min(405px,100vw - 32px);max-height:78vh;overflow:auto;
   overscroll-behavior:contain;padding:8px;white-space:pre-line;text-align:left;overflow-wrap:anywhere;box-sizing:border-box}
 #dsf-start-job button{background:#ededf0;color:#19191c;padding:8px 12px;border:0;border-radius:4px;cursor:pointer;margin:3px;font:bold 13px Arial}
 #dsf-start-job button.primary{background:#c51e24;color:white}
 #dsf-start-job button:hover{filter:brightness(.93)}
 #dsf-start-job :focus-visible{outline:2px solid #a7151c;outline-offset:1px}
 #dsf-start-job>div{margin:5px 3px 9px}
 #dsf-start-job.editing{width:405px;padding:12px}
 #dsf-start-job>b{display:block;font-size:16px;font-weight:600;color:white;background:#19191c;padding:12px 15px;margin:-12px -12px 14px}
 #dsf-start-job input:not([type=file]){box-sizing:border-box;min-width:0;width:100%;padding:7px;border:1px solid #b9b9c1;margin:0;background:white;color:#1b1b1f;
   font:14px/1.35 "Segoe UI",Arial,sans-serif;border-radius:4px}
 #dsf-start-job .job-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:16px}
 #dsf-start-job .job-item{display:grid;grid-template-columns:22px minmax(0,1fr) 58px 58px 32px;align-items:center;gap:6px;margin:8px 0}
 #dsf-start-job .job-item>span{color:#5d5e67;font-size:12px}
 #dsf-start-job .job-item>input:first-child{grid-column:2}
 #dsf-start-job .job-item>button{margin:0;background:transparent;font-weight:400;padding:4px 0;font-size:19px}
 #dsf-start-job .job-item>button:hover{background:#fdeeee;color:#a7151c}
 #dsf-start-job .job-item>div{grid-column:2/-1;font-size:13px;color:#774012}
 @media(max-width:410px){
  #dsf-start-job .job-item{grid-template-columns:22px minmax(0,1fr) minmax(0,1fr) 32px}
  #dsf-start-job .job-item>input[placeholder=Product]{grid-column:2/4}
  #dsf-start-job .job-item>input[placeholder=W]{grid-column:2}
  #dsf-start-job .job-item>button{grid-column:4;grid-row:1}
 }
`;
document.body.append(styles);
document.body.append(box);
function node(tag,t,parent=box){
 const el=document.createElement(tag);el.textContent=t;parent.append(el);return el;
}
function button(t,fn,parent=box){
 const b=node('button',t,parent);b.type='button';
 if(t==='Start Job'||t==='Sync files')b.className='primary';
 b.onclick=e=>{if(e.isTrusted)fn()};return b;
}
function reset(){
 box.className='';box.replaceChildren();
 button('Start Job',()=>run());button('Setup…',()=>edit());
}
function edit(){
 try{
 const j=order(document);
 box.className='editing';box.replaceChildren();
 node('b','DeSignForge  •  '+j.number);
 function input(v,ph,parent){
  const a=node('input','',parent);a.value=v;a.placeholder=ph;a.title=ph;
  a.setAttribute('aria-label',ph==='W'?'Width in inches':ph==='H'?'Height in inches':ph);
  return a;
 }
 node('div','Customer folder  /  artwork name');
 const fields=node('div','');fields.className='job-fields';
 const customer=input(j.company,'Customer',fields),name=input(j.company,'Artwork name',fields);
 node('div',(j.estimate?'Design Needed':'In Design')+' products  •  width × height in inches');
 const list=node('div','');
 function add(p){
  const row=node('div','',list);row.product=p;row.className='job-item';
  if(p.index)node('span','#'+p.index+' ',row);
  input(p.title,'Product',row);input(p.w,'W',row);input(p.h,'H',row);
  button('×',()=>row.remove(),row).title='Remove product';
  if(p.review)node('div',p.review,row);
 }
 products(document,j).forEach(add);
 button('+ Product',()=>add({title:'',w:'',h:''}));
 button('Start Job',()=>run({company:customer.value,label:name.value,items:[...list.children].map(row=>{
  const [title,w,h]=[...row.querySelectorAll('input')].map(a=>a.value);return {title,w,h,index:row.product.index,qty:row.product.qty};
 })}));button('Cancel',reset);
 }catch(e){alert(e.message);reset()}
}
async function upload(send,file,name){
 if(!file.size)throw Error('Empty file');
 await send({op:'begin',name,size:file.size});
 for(let i=0;i<file.size;i+=524288){
  const data=await new Promise((ok,no)=>{
   const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=()=>no(r.error);
   r.readAsDataURL(file.slice(i,i+524288));
  });
  await send({op:'chunk',data});
 }
 return (await send({op:'end'})).status;
}
async function run(opts,manual){
 let host,job;
 try{
 const j=order(document);
 job=opts||{company:j.company,label:j.company,items:products(document,j)};
 if(!job.company||!job.label)return edit();
 box.className='';box.replaceChildren();const log=node('div','Checking '+j.short+' • '+job.company);
 host=bridge();const send=host.send;
 const info=await send({op:'init',company:job.company,number:j.short,label:job.label});
 const warnings=job.items.filter(p=>p.review).map(p=>p.title+' — '+p.review),counts={saved:0,skipped:0};
 let files=[];
 try{
  files=manual||attachments(new DOMParser().parseFromString(await (await get(media)).text(),'text/html'),j.number,j.fileAlias);
 }catch(e){warnings.push(e.message)}
 if(!manual&&files.length)warnings.push('File rows: '+files.length+' • '+[...new Set(files.map(f=>f.kind))].join(', '));
 for(const [i,f] of files.entries()){
  log.textContent='File '+(i+1)+' of '+files.length+'\n'+f.name;
  try{
   let file=f,name=f.name;
   if(f.remote){counts[(await send({op:'download',url:f.url,name})).status]++;continue} if(!manual){
    if(!f.url)throw Error(f.kind+' • use Import local files');
    const r=await get(f.url);
    if(/html|json|javascript/i.test(r.headers.get('content-type')||''))throw Error('No direct download');
    name=filename(r,name);file=await r.blob();
    if(/^\s*<(?:!doctype html|html|form)/i.test(await file.slice(0,256).text()))throw Error('Sign-in or preview page');
   }
   counts[await upload(send,file,name)]++;
  }catch(e){warnings.push(f.name+' — '+e.message)}
 }
 const valid=job.items.length&&job.items.every(p=>p.title&&Number(p.w)>0&&Number(p.h)>0&&!/estimated|conflicting/i.test(p.review||''));
 let result=job.items.length?'Check product sizes in Setup…':'No '+(j.estimate?'Design Needed':'In Design')+' rows detected. Open Products and retry, or use Setup…';
 if(valid||info.exists){
  log.textContent='Opening Illustrator…';
  try{result=(await send({op:'art',items:valid?job.items:[]})).status}catch(e){result=e.message}
 }
 log.textContent=info.path+'\n'+counts.saved+' saved • '+counts.skipped+' unchanged\n'+result+'\n'+warnings.join('\n');
 if(!manual)node('div','Check file count against Manage Order Files.');
 button('Setup…',edit);button('Sync files',()=>run(job));
 const pick=node('input','');pick.type='file';pick.multiple=true;pick.hidden=true;
 pick.onchange=()=>{if(pick.files.length)run(job,[...pick.files])};
 button('Import local files',()=>pick.click());button('Close',reset);
 }catch(e){reset();node('div',e.message)}
 finally{host?.close()}
}
reset();
})();
