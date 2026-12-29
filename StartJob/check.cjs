const fs=require('fs'),vm=require('vm'),assert=require('assert');
const packed=fs.existsSync(__dirname+'/Chrome');
const read=f=>{
 if(!packed&&f.startsWith('Chrome/')){
  const file=f.slice(7);
  f=(['button.js','job.js','followups.js'].includes(file)?'../FollowUps/':file==='worker.js'?'':'../')+file;
 }
 return fs.readFileSync(__dirname+'/'+f,'utf8');
};
const manifest=JSON.parse(read('Chrome/manifest.json')), host=JSON.parse(read('host.json'));
const digest=require('node:crypto').createHash('sha256').update(Buffer.from(manifest.key,'base64')).digest('hex');
const id=digest.slice(0,32).replace(/./g,c=>String.fromCharCode(97+parseInt(c,16)));
assert.equal(id,'befminekahppafgfaigdfbnkcnadbbii');
assert.deepStrictEqual(host.allowed_origins,['chrome-extension://'+id+'/']);
assert.equal(host.path,'Job.exe');
assert(manifest.permissions.includes('nativeMessaging')&&manifest.permissions.includes('storage'));
const worker=read('Chrome/'+manifest.background.service_worker);
assert(worker.includes("connectNative('"+host.name+"')"));
assert.deepStrictEqual(manifest.content_scripts.flatMap(c=>c.js),['read.js','button.js','followups.js','job.js']);
for(const file of ['read.js','button.js','followups.js','job.js','offline.js'])new vm.Script(read('Chrome/'+file));
new vm.Script(worker);
assert(read('Chrome/Offline.html').includes('src="read.js"'));
console.log('PASS: Chrome '+manifest.version+', extension ID, host, worker and proof reader ('+(packed?'package':'source')+').');
const loc=new URL('https://fs2026.corebridge.net/DesignModule/DesignOrderView.aspx?OrderId=77777');
const element=()=>({style:{},append(){},replaceChildren(){}});
const doc={body:element(),createElement:element,querySelector(s){
 if(s.includes('InvoiceNumber'))return {textContent:'#2026-12345'};
 if(s.includes('CompanyName'))return {textContent:'Sample'};
},querySelectorAll:()=>[]};
const items=['96"w x 48"h Banner','12"h x 24"w Decal'].map(textContent=>{
 let el={textContent};el.parentElement={querySelector:s=>s.includes('ProductDescription')?el:null,querySelectorAll:()=>[]};return el;
});
doc.querySelectorAll=()=>items;
const rows=Array.from({length:8},(_,i)=>({cells:[{textContent:'test'+i+'.jpg',querySelector:()=>({getAttribute:()=>'/download/'+i})},{textContent:'12 KB'},{},{}]}));
let media={body:{textContent:'#2026-12345'},querySelector:()=>null,querySelectorAll:s=>s==='tr'?rows:[]};
const calls=[];
let context={location:loc,document:doc,URL,AbortSignal,DOMParser:class{parseFromString(){return media}},
 FileReader:class{readAsDataURL(){this.result='data:,eA==';this.onload()}},
 fetch:async u=>({ok:true,url:u.href,headers:new Headers(),text:async()=>'',blob:async()=>new Blob(['x'])}),
 chrome:{runtime:{connect(){let fn;return {onMessage:{addListener:f=>fn=f},onDisconnect:{addListener(){}},postMessage:m=>{calls.push(m);fn({status:'saved'})},disconnect(){}}}}}};
vm.runInNewContext(read('Chrome/read.js')+'\n'+read('Chrome/job.js').replace(/\nreset\(\);\s*\}\)\(\);/,'\nglobalThis.api={order,attachments,products,run,get,media};})();'),context);
(async()=>{
 const a=context.api;
 assert(a.media.endsWith('OrderId=77777'));
 assert.throws(()=>a.attachments(media,'2026-99999'));
 await assert.rejects(a.get('/Delete.aspx'));
 await assert.rejects(a.get('https://example.com/'));
 for(let n=0;n<3;n++){
  calls.length=0;if(n==2)items[0].textContent='No size';
  await a.run();
  assert.equal(calls[0].number,'12345');
  assert.equal(calls.filter(c=>c.op=='end').length,8);
  if(n===2){assert(!calls.some(c=>c.op==='art'));break}
  const boards=calls.at(-1).items;
  assert.deepEqual(boards.map(b=>[b.w,b.h]),[['96','48'],['24','12']]);
 }
 let saved=false,opened=false;
 const app={documents:{length:0,addDocument(t,p){
  const artboards=[{artboardRect:[0,p.height,p.width,0]}];
  artboards.add=artboardRect=>{let a={artboardRect};artboards.push(a);return a};
  artboards.setActiveArtboardIndex=()=>{};
  const layers=[{}];layers.add=()=>({});
  return {artboards,layers,saveAs(){saved=artboards},close(){}};
 }},open(){opened=true}};
 const setup=vm.runInNewContext(read('setup.jsx'),{app,File:function(){this.exists=!!saved},DocumentPreset:function(){},RulerUnits:{},DocumentColorSpace:{},IllustratorSaveOptions:function(){}});
 const j={path:'test.ai',items:[{w:192,h:48,title:'Banner'},{w:24,h:12,title:'Decal'}]};
 assert(setup({path:'test.ai',items:[{w:300,h:48}]}).includes('Large Canvas'));
 assert(setup(j).includes('Saved'));assert.equal(saved.length,2);setup(j);assert(opened);
 console.log('PASS: ID separation, 8 transfers, repeat run, link guards, missing sizes, mixed artboards, oversize and reopen (simulated).');
})().catch(e=>{console.error(e);process.exitCode=1});
