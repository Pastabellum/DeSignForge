// The temporary URL stays in Chrome. The native helper receives bytes and names only.
async function download(m,id,send){
 const u=new URL(m.url);
 const parts=u.pathname.split('/');
 if(u.origin!=='https://corebridge.s3.amazonaws.com'||u.username||u.password||
    parts.length!==6||!id||parts[3]!==id||parts[4]!=='CompanyFiles'||
    !u.searchParams.has('Signature')||!u.searchParams.has('Expires'))throw Error('Unexpected file link');
 const name=decodeURIComponent(parts.at(-1));
 if(name!==m.name||/[\\/]/.test(name))throw Error('Filename mismatch');
 const r=await fetch(u,{credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(240000)});
 if(!r.ok)throw Error(r.status===403?'Link expired or access denied. Retry Sync files.':'File request failed ('+r.status+')');
 if(/html|json|javascript|application\/xml/i.test(r.headers.get('content-type')||''))throw Error('Unexpected response type');
 const blob=await r.blob();
 if(!blob.size)throw Error('Empty attachment');
 await send({op:'begin',name,size:blob.size});
 for(let offset=0;offset<blob.size;offset+=524288){
  const bytes=new Uint8Array(await blob.slice(offset,offset+524288).arrayBuffer());
  let raw='';
  for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
  await send({op:'chunk',data:btoa(raw)});
 }
 return send({op:'end'});
}
chrome.runtime.onConnect.addListener(client=>{
 if(client.name!=='job'||!/^https:\/\/fs2026\.corebridge\.net\/DesignModule\/DesignOrderView\.aspx\?/i.test(client.sender.url)||client.sender.frameId!==0)return client.disconnect();
 const id=new URL(client.sender.url).searchParams.get('OrderId');
 const app=chrome.runtime.connectNative('com.designforge.startjob');
 let done,fail,busy=false,closed=false;
 const send=m=>new Promise((resolve,reject)=>{
  done=resolve;fail=reject;app.postMessage(m);
 });
 app.onMessage.addListener(r=>r.error?fail(Error(r.error)):done(r));
 client.onDisconnect.addListener(()=>{closed=true;app.disconnect()});
 app.onDisconnect.addListener(()=>{
  const reason=chrome.runtime.lastError?.message;
  closed=true;fail?.(Error('Helper stopped'));
  if(reason)try{client.postMessage({error:reason+' Check Install.cmd.'})}catch{}
  client.disconnect();
 });
 client.onMessage.addListener(async m=>{
  if(busy||closed)return;
  busy=true;
  try{
   const result=m.op==='download'?await download(m,id,send):await send(m);
   if(!closed)client.postMessage(result);
  }catch(e){if(!closed)client.postMessage({error:e.message.includes('://')?'Download failed':e.message})}
  finally{busy=false}
 });
});
