#target illustrator
(function(){
function parse(s){
 var a=s.replace(/^\s+|\s+$/g,'').split('|'),o={},i,p;
 if(a.shift()!='PP1')throw Error('Paste a Copy Proof Data line first.');
 for(i=0;i<a.length;i++){p=a[i].split('=');if(/^[a-z]+$/.test(p[0])&&p.length===2)o[p[0]]=decodeURIComponent(p[1]);}
 if(!o.id||!o.company)throw Error('Incomplete job data.');return o;
}
// Apply the same shop rules to older clipboard lines and face-count edits.
function genericVinyl(value){
 return trim(value.replace(/\barlon(?:[\s-]*(?:dpf[\s-]*)?\d{3,5}[a-z]{0,4})?\b/ig,'').replace(/\(\s*\)/g,'').replace(/^[\s-]+|[\s-]+$/g,'').replace(/\s{2,}/g,' '));
}
function proofSpecs(a){
 var fields=['material','graphics','finish'],i;
 if(/\bvinyl\b/i.test([a.title,a.material,a.graphics].join(' ')))fields.push('title');
 for(i=0;i<fields.length;i++){
  var k=fields[i];
  if(a[k]&&/\barlon/i.test(a[k]))a[k]=genericVinyl(a[k]);
 }
 if(a.sides=='2'&&/\bbanners?\b/i.test(a.material+' '+a.title)&&a.finish){
  var parts=a.finish.split(/\s*\+\s*/),keep=[];
  for(i=0;i<parts.length;i++)if(!/^hemmed edges$/i.test(trim(parts[i])))keep.push(parts[i]);
  a.finish=keep.join(' + ');
 }
}
function firstName(value){
 var s=trim(value),nick=s.match(/\(([^()]+)\)/);
 if(nick)s=trim(nick[1]);
 else if(s.indexOf(',')>=0)s=trim(s.split(',')[1]);
 return s.split(/\s+/)[0];
}
function fmt(n){return String(Math.round(n*1000)/1000);}
function layout(w,h,q,f,orient,shape,decal){
 var reserve=decal?22:0;
 var wide=Math.max(w*72/646,h*72/(262-reserve)),tall=Math.max(w*72/466,h*72/(442-reserve)),v=orient==2||(orient!=1&&tall<wide),
 need=v?tall:wide,list=[1,2,3,4,5,6,8,10,12,15,16,20,24,30,36,48,60,72,96,120],i=0;
 while(i<list.length&&list[i]<need)i++;
 var d=list[i]||Math.ceil(need);
 var area=w*h/144*(shape==1?Math.PI/4:1);return {W:v?612:792,H:v?792:612,w:w*72/d,h:h*72/d,d:d,area:fmt(area),total:f?fmt(area*q*f):''};
}
function trim(s){return String(s||'').replace(/^\s+|\s+$/g,'');}
function boundsUnion(a,b){
 if(!a)return b;if(!b)return a;
 return [Math.min(a[0],b[0]),Math.max(a[1],b[1]),Math.max(a[2],b[2]),Math.min(a[3],b[3])];
}
function intersect(a,b){
 if(!a||!b)return null;
 var r=[Math.max(a[0],b[0]),Math.min(a[1],b[1]),Math.min(a[2],b[2]),Math.max(a[3],b[3])];
 return r[2]>r[0]&&r[1]>r[3]?r:null;
}
function key(s){return trim(s).toLowerCase().replace(/[ _-]/g,'');}
function cut(s){return /^(cutcontour|perfcutcontour|contourcut|kisscut|thrucut|diecut|trimpath)$/.test(key(s));}
function helper(s){return /^(registration|registrationmarks|regmarks|productionnotes|bleedguides|grommetmarks|grommetcentersprint|bleedlogos|cropmarks|proofdimensions|ppignore|\[registration\])$/.test(key(s));}
function spot(c){return c&&c.typename=='SpotColor'?c.spot.name:'';}
function firstPath(it){return it.typename=='CompoundPathItem'&&it.pathItems.length?it.pathItems[0]:it;}
function isCut(it){var p=firstPath(it);return cut(it.name)||(p.typename=='PathItem'&&p.stroked&&cut(spot(p.strokeColor)));}
function ignored(it){
 if(it.hidden||it.guides||helper(it.name))return true;
 var p=firstPath(it);return p.typename=='PathItem'&&((p.stroked&&helper(spot(p.strokeColor)))||(p.filled&&helper(spot(p.fillColor))));
}
function parentOK(it){
 for(var p=it.parent;p&&p.typename!='Document';p=p.parent)
  if(p.visible===false||p.hidden||helper(p.name))return false;
 return true;
}
function cutLayer(it){for(var p=it.parent;p&&p.typename!='Document';p=p.parent)if(cut(p.name))return true;return false;}
function scan(it,a,force){
 if(ignored(it))return null;
 if(force||isCut(it)){a.trims.push(it);a.cut=boundsUnion(a.cut,it.geometricBounds);return null;}
 var result=null,clip=null,j,child,p;
 if(it.typename=='GroupItem'){
  for(j=0;j<it.pageItems.length;j++){
   child=it.pageItems[j];
   if(it.clipped&&firstPath(child).clipping){clip=child.geometricBounds;continue;}
   result=boundsUnion(result,scan(child,a,false));
  }
  if(clip&&result){a.clipped=true;return clip;}
  return result;
 }
 return it.geometricBounds;
}
function cleanCopy(it){
 if(it.locked)it.locked=false;
 if(it.typename!='GroupItem')return;
 for(var j=it.pageItems.length-1;j>=0;j--){
  var child=it.pageItems[j];
  if(child.locked)child.locked=false;
  if(firstPath(child).clipping)continue;
  if(ignored(child)||isCut(child))child.remove();else cleanCopy(child);
 }
}
var catalog=null,quickMode=false;
function codeOf(n){
 n=trim(n).replace(/[\s\u00a0\u2007\u202f]+/g,' ').replace(/^\[(.*)\]$/,'$1').replace(/(?:\s+copy(?: \d+)?|\s+\(\d+\))$/i,'').replace(/(\d)[ _-]*([cu])$/i,'$1 $2');
 var m=n.match(/^(?:pantone|pms)[\u00ae\u2122+ #:_-]*(.+)$/i);
 if(!m&&!/^\d{2,5}\s*[cu]$/i.test(n))return '';
 var v=trim(m?m[1]:n).replace(/^(?:solid |formula guide )?(?:uncoated|coated)\s*[-: ]*/i,'').replace(/(\d)\s*([cu])$/i,function(_,d,s){return d+' '+s.toUpperCase();});
 return /^(?:(?:process|print|paper|pure|rich|opaque)\s*)?(?:black|white|#?ffffff|#?000000)(?: [cu])?$/i.test(v)?'':v;
}
function channels(c){
 if(!c)return null;
 switch(c.typename){
 case 'RGBColor':return ['RGB',c.red,c.green,c.blue];
 case 'CMYKColor':return ['CMYK',c.cyan,c.magenta,c.yellow,c.black];
 case 'GrayColor':return ['Gray',c.gray];
 case 'LabColor':return ['LAB',c.l,c.a,c.b];
 }
 return null;
}
function plain(v){
 if(!v)return false;
 if(v[0]=='RGB')return v[1]==v[2]&&v[2]==v[3]&&(v[1]==0||v[1]==255);
 if(v[0]=='CMYK')return v[1]==0&&v[2]==0&&v[3]==0&&(v[4]==0||v[4]==100);
 if(v[0]=='Gray')return v[1]==0||v[1]==100;
 return v[2]==0&&v[3]==0&&(v[1]==0||v[1]==100);
}
function previewInk(v,t){
 if(!v)return null;
 var x=v.slice(1),r,i;
 if(v[0]=='RGB')r=x;
 else if(v[0]=='Gray')r=[255-2.55*x[0],255-2.55*x[0],255-2.55*x[0]];
 else try{r=app.convertSampleColor(v[0]=='LAB'?ImageColorSpace.LAB:ImageColorSpace.CMYK,x,ImageColorSpace.RGB,ColorConvertPurpose.defaultpurpose);}
 catch(e){
  if(v[0]!='CMYK')return null;
  r=[];for(i=0;i<3;i++)r[i]=255*(1-x[i]/100)*(1-x[3]/100);
 }
 if(!r||r.length<3)return null;
 for(i=0;i<3;i++){
  if(!isFinite(r[i]))return null;
  r[i]=Math.max(0,Math.min(255,Math.round(255-(255-r[i])*t/100)));
 }
 return r;
}
function sameChannels(a,b){
 if(!a||!b||a[0]!=b[0]||a.length!=b.length)return false;
 for(var i=1;i<a.length;i++)if(!isFinite(a[i])||!isFinite(b[i])||Math.abs(a[i]-b[i])>.001)return false;
 return true;
}
function swatches(){
 if(catalog)return catalog;
 catalog={entries:[],named:{},cache:{}};
 function record(name,c){
  var n=codeOf(name);
  if(!c)return;
  if(c.typename=='SpotColor'){
   if(c.tint!==undefined&&c.tint<99.999)return;
   n=n||codeOf(c.spot.name);c=c.spot.color;
  }
  if(!n)return;
  var v=channels(c),id='@'+n.toLowerCase();
  if(!v||plain(v)||!sameChannels(v,v))return;
  if(catalog.named[id]&&!sameChannels(catalog.named[id],v))catalog.named[id]='?';
  else catalog.named[id]=v;
  catalog.entries.push({label:n,v:v});
 }
 var doc,sw,i;
 try{doc=app.activeDocument;}catch(noDoc){return catalog;}
 for(var j=0;j<2;j++){
  try{sw=j?doc.spots:doc.swatches;}catch(inaccessible){continue;}
  if(sw)for(i=0;i<sw.length;i++)try{record(sw[i].name,sw[i].color);}catch(skip){}
 }
 return catalog;
}
function lookupInk(v){
 var cat=swatches(),key='@'+v.join('|'),out='',e,i;
 if(cat.cache[key]!==undefined)return cat.cache[key];
 for(i=0;i<cat.entries.length;i++){
  e=cat.entries[i];
  if(!sameChannels(e.v,v))continue;
  if(out&&out.toLowerCase()!=e.label.toLowerCase()){out='?';break;}
  out=e.label;
 }
 cat.cache[key]=out;return out;
}
function addInk(a,c){
 if(!c)return;
 try{
  if(c.typename=='GradientColor'){
   var stops=c.gradient.gradientStops;
   for(var j=0;j<stops.length;j++)try{if(stops[j].opacity!==0)addInk(a,stops[j].color);}catch(stopError){a.partial=true;}
   return;
  }
  if(c.typename=='PatternColor'){a.partial=true;return;}
  var direct=c.typename=='SpotColor',name=direct?trim(spot(c)):'',t=direct&&typeof c.tint=='number'?c.tint:100;
  if(t<=0||cut(name)||helper(name)||/^\[?(?:(?:process|print|paper|pure|rich|opaque)\s*)?(?:black|white|#?ffffff|#?000000)\]?$/i.test(name))return;
  var v=null;
  try{v=channels(direct?c.spot.color:c);}catch(noAlternate){a.partial=true;}
  if(plain(v))return;
  var code=codeOf(name),matched=false;
  if(!code&&v&&!/^(?:pantone|pms|varnish|white ink|primer|foil|clear coat|spot uv)/i.test(name)){
   code=lookupInk(v);
   if(code=='?'){
    a.partial=true;
    var variants=swatches().entries;
    for(var h=0;h<variants.length;h++)if(sameChannels(v,variants[h].v)&&!a.seen['amb:'+variants[h].label]){
     a.ambiguous.push(variants[h].label);a.seen['amb:'+variants[h].label]=true;
    }
    return;
   }
   matched=!!code;
   if(!code&&!a.seen['raw:'+v.join('|')]){a.seen['raw:'+v.join('|')]=true;a.unmatched++;}
  }
  if(!code&&(!name||/^(pantone|pms)/i.test(name)))return;
  var suffix=t<100?' ('+fmt(t)+'%)':'',id=(code?'p:':'s:')+(code||name).toLowerCase()+suffix;
  if(a.seen[id]){
   if(code&&v&&!a.seen[id].color)try{a.seen[id].color=previewInk(v,t);}catch(ignorePreview){}
   return;
  }
  a.seen[id]=true;a.spots.push((name||'PMS '+code)+suffix);
  if(code){
   var color=null;
   try{
    if(!v)v=swatches().named['@'+code.toLowerCase()];
    if(v&&v!=='?')color=previewInk(v,t);
   }catch(noPreview){}
   if(!color)a.partial=true;
   a.pms.push('PMS '+code+suffix);
   a.seen[id]={label:code+suffix,color:color};a.cards.push(a.seen[id]);
   if(matched)a.matches.push(code);
  }
 }catch(e){a.partial=true;}
}
function inkScan(it,a,box){
 try{inspectInk(it,a,box);}catch(unreadable){a.partial=true;}
}
function inspectInk(it,a,box){
 if(!it||it.opacity===0||ignored(it)||isCut(it)||!box)return;
 var b=it.visibleBounds||it.geometricBounds,i,j,p,chars,attr;
 if(b&&(b[2]<box[0]||b[0]>box[2]||b[1]<box[3]||b[3]>box[1]))return;
 if(it.typename=='GroupItem'){
  if(it.clipped)for(i=0;i<it.pageItems.length;i++){
   p=it.pageItems[i];if(firstPath(p).clipping){box=intersect(box,p.geometricBounds);break;}
  }
  if(box)for(i=0;i<it.pageItems.length;i++)inkScan(it.pageItems[i],a,box);
 }else if(it.typename=='CompoundPathItem'){
  for(j=0;j<it.pathItems.length;j++)inkScan(it.pathItems[j],a,box);
 }else if(it.typename=='PathItem'){
  try{if(it.filled)addInk(a,it.fillColor);}catch(badFill){a.partial=true;}
  if(it.stroked&&it.strokeWidth!==0)addInk(a,it.strokeColor);
 }else if(it.typename=='TextFrame'){
  chars=it.textRange.characters;
  for(i=0;i<chars.length;i++){
   if(/^\s+$/.test(chars[i].contents))continue;
   attr=chars[i].characterAttributes;
   try{addInk(a,attr.fillColor);}catch(e){a.partial=true;}
   try{if(attr.strokeWeight>0)addInk(a,attr.strokeColor);}catch(e2){a.partial=true;}
  }
 }else a.partial=true;
}
// Keep cut geometry separate from the measured bounds. A square bounding
// box can contain a circle, lettering, or a contour-cut logo.
function outerShape(it,box,trimPath){
 if(!it||it.hidden||it.guides||it.opacity===0)return 0;
 var b=it.geometricBounds,i,p,v,result=0;
 if(!b||!intersect(b,box))return 0;
 var full=true;
 for(i=0;i<4;i++)if(Math.abs(b[i]-box[i])>.25)full=false;
 if(it.typename=='GroupItem'){
  for(i=0;i<it.pageItems.length;i++){
   p=it.pageItems[i];
   if(it.clipped&&!firstPath(p).clipping)continue;
   if(!trimPath&&(ignored(p)||isCut(p)))continue;
   v=outerShape(p,box,trimPath||it.clipped);
   if(v==1)return 1;
   if(v<0)result=-1;
  }
  return result;
 }
 if(it.typename=='CompoundPathItem'){
  if(it.pathItems.length>1&&trimPath)return -1;
  return it.pathItems.length?outerShape(it.pathItems[0],box,trimPath):0;
 }
 if(it.typename=='TextFrame')return -1;
 if(it.typename!='PathItem'||!it.pathPoints||!it.pathPoints.length)return 0;
 if(!trimPath&&!it.filled&&!it.stroked)return 0;
 if(!full||!it.closed)return -1;
 var pts=it.pathPoints,n=pts.length,tol=.01;
 if(n<4)return -1;
 // Each segment and both handles must stay on one edge. Extra anchors
 // on a straight side are allowed. Curves and chamfers fail this test.
 for(i=0;i<n;i++){
  var from=pts[i],to=pts[(i+1)%n],a=from.anchor,z=to.anchor;
  var h=from.rightDirection||a,k=to.leftDirection||z,edge=false;
  for(var j=0;j<4;j++){
   var d=j%2;
   if(Math.abs(a[d]-b[j])<=tol&&Math.abs(z[d]-b[j])<=tol&&Math.abs(h[d]-b[j])<=tol&&Math.abs(k[d]-b[j])<=tol){edge=true;break;}
  }
  if(!edge)return -1;
 }
 return 1;
}
function detectOutline(a){
 var cuts=a.trims.length,items=cuts?a.trims:a.items,shape=0;
 for(var i=0;i<items.length;i++)try{
  var s=outerShape(items[i],cuts?a.cut:a.box,!!cuts);
  if(s==1)return 1;
  if(s<0)shape=-1;
 }catch(ignore){}
 return shape;
}
function plan(items,board,name,skipColors){
 var a={items:[],seen:{},trims:[],spots:[],pms:[],cards:[],ambiguous:[],unmatched:0,matches:[],partial:false,name:name||'',cut:null},b=null,it,r,j;
 for(j=0;j<items.length;j++){
  it=items[j];if(!parentOK(it)||ignored(it))continue;
  if(board&&!intersect(board,it.visibleBounds||it.geometricBounds))continue;
  r=scan(it,a,cutLayer(it));
  if(!r||(board&&!intersect(board,r)))continue;
  b=boundsUnion(b,r);a.items.push(it);
 }
 a.box=board||a.cut||b;
 a.outline=skipColors?0:detectOutline(a);
 a.method=board?'Artboard':a.cut?'Cut path bounds':a.clipped?'Clipped selection':'Selection';
 if(!a.items.length||!a.box)throw Error('No printable artwork in '+(name||'selection')+'. Select artwork together with the cut line.');
 a.w=(a.box[2]-a.box[0])/72;a.h=(a.box[1]-a.box[3])/72;
 if(!(a.w>0&&a.h>0))throw Error('Check the size of '+name);
 if(!skipColors&&!quickMode)for(j=0;j<a.items.length;j++){
  try{inkScan(a.items[j],a,a.box);}catch(scanError){a.partial=true;}
 }
 return a;
}
// Keep all paths, intersections and offsets in native Illustrator coordinates.
function canvasScale(source){
 try{var f=Number(source.scaleFactor);if(isFinite(f)&&f>=1)return f;}catch(ignore){}
 return 1;
}
function collect(source,mode,which){
 var plans=collectRaw(source,mode,which),factor=canvasScale(source);
 function physical(p){
  p.canvasFactor=factor;p.w*=factor;p.h*=factor;
  if(p.mock)physical(p.mock);
 }
 for(var j=0;j<plans.length;j++)physical(plans[j]);
 return plans;
}
// Create Banner places the finished edge inside an artboard that includes bleed.
// Only use an unambiguous, completely contained guide from its named layer.
function bannerTrim(items,board){
 var found=null;
 for(var i=0;i<items.length;i++){
  var it=items[i];
  if(!it.guides||it.parent.name!='Finished edge - nonprinting'||!it.closed)continue;
  var b=it.geometricBounds;
  if(b[0]<=board[0]||b[1]>=board[1]||b[2]>=board[2]||b[3]<=board[3])continue;
  if(found)throw Error('Multiple finished edges. Check the banner guides before proofing.');
  found=b;
 }
 return found;
}
function collectRaw(source,mode,which){
 if(mode==4){
  var sel=source.selection,art=[],n;
  if(!sel||sel.length<2||!(which>=0&&which<sel.length))throw Error('Select the design and one separate mockup group or image.');
  for(n=0;n<sel.length;n++)if(n!=which)art.push(sel[n]);
  var measured=plan(art,null,art.length==1?art[0].name:'');
  measured.mock=plan([sel[which]],null,'Mockup',true);
  measured.method='Design only + NTS mockup';
  return [measured];
 }

 var j,items=[],s=source.selection,plans=[],b;
 if(mode<2){
  if(!s||!s.length||!s[0].geometricBounds)throw Error('Select one or more objects with the black arrow or choose an artboard.');
  for(j=0;j<s.length;j++)items.push(s[j]);
  if(mode===0)return [plan(items,null,items.length==1?items[0].name:'')];
  for(j=0;j<items.length;j++){
   var it=items[j];if(ignored(it)||isCut(it)||cutLayer(it))continue;
   plans.push(plan([it],null,it.name||'Design '+(plans.length+1)));
  }
 }else{
  for(j=0;j<source.pageItems.length;j++)if(source.pageItems[j].parent.typename=='Layer')items.push(source.pageItems[j]);
  var start=mode==2?source.artboards.getActiveArtboardIndex():0,end=mode==2?start+1:source.artboards.length;
  for(j=start;j<end;j++){
   b=source.artboards[j];
   var edge=bannerTrim(items,b.artboardRect),sheet=plan(items,edge||b.artboardRect,b.name);
   if(edge){sheet.method='Banner finished edge';sheet.outline=1;}
   plans.push(sheet);
  }
 }
 if(!plans.length)throw Error('No printable items. Group each design with its own trim path.');
 return plans;
}
function drop(r,list,index){
 var d=r.add('dropdownlist',undefined,list);d.selection=index;return d;
}
function row(parent){var r=parent.add('group');r.alignChildren=['left','center'];return r;}
function choose(source,mode){
 var win=new Window('dialog','ProofPress 0.3.2  /  Source');win.alignChildren='fill';
 win.add('statictext',undefined,'One proof sheet per design or artboard');
 var unit=canvasScale(source)/72,list=[],sel=source.selection,n,suggest=-1,matches=0;
 if(sel&&sel.length>1&&sel.typename!='TextRange')for(n=0;n<sel.length;n++){
  var it=sel[n],b=it.geometricBounds;
  if(!b){list=[];break;}
  var label=it.name||it.typename,layerName=it.layer?it.layer.name:'';
  if(/\bmock[ _-]?ups?\b/i.test(label+' '+layerName)){suggest=n;matches++;}
  list.push((n+1)+'. '+String(label).substring(0,24)+'   '+fmt((b[2]-b[0])*unit)+' x '+fmt((b[1]-b[3])*unit)+' in   X '+fmt(b[0]*unit)+'   Y '+fmt(b[1]*unit));
 }
 var auto=list.length>1&&matches==1&&mode===0;
 var src=drop(win,['Selection together','Separate selected designs','Active artboard','All artboards','Design + mockup'],auto?4:mode);
 var box=win.add('panel',undefined,'Mockup only - excluded from measurements');
 box.alignChildren='fill';
 var picker=drop(box,['Choose the mockup group or photo'].concat(list),auto?suggest+1:0);
 box.add('statictext',undefined,'Group the mockup separately. Everything else selected is the design.');
 src.onChange=function(){box.enabled=src.selection.index==4;};src.onChange();

 win.add('statictext',undefined,'Group each design with its cut path. Artboards use their trim edges.');
 var pdf=win.add('checkbox',undefined,'Save one PDF with all sheets');
 var quick=row(win);
 quick.add('statictext',undefined,'Quick Proof skips job details. Source scale  1 :');
 var scale=quick.add('edittext',undefined,'1');scale.characters=5;
 var r=row(win);r.alignment='right';r.add('button',undefined,'Cancel',{name:'cancel'});
 var fast=r.add('button',undefined,'Quick Proof');
 fast.onClick=function(){
  if(!(Number(scale.text)>0&&isFinite(Number(scale.text))))return alert('Enter a positive source scale. Use 1 for full-size art.');
  win.close(3);
 };
 r.add('button',undefined,'Customer Proof',{name:'ok'});
 var result=win.show();
 if(result!=1&&result!=3)return null;
 if(src.selection.index==4&&(!list.length||!picker.selection.index)){
  alert('Select the design and a separate mockup. Choose the mockup from the list.');return null;
 }
 return {mode:src.selection.index,which:picker.selection.index-1,pdf:pdf.value,quick:result==3,factor:Number(scale.text)};
}
function optionsFile(){return File(Folder.userData.fsName+'/ProofPress-Tyler-options.txt');}
function defaults(){
 var d={designer:'',back:0,ppi:200,dim:true},f;
 try{
  f=optionsFile();f.encoding='UTF-8';
  if(f.exists&&f.open('r')){
   var parts=f.read().split('|');f.close();
   if(parts.length==4){
    d.designer=decodeURIComponent(parts[0]);d.back=/^[012]$/.test(parts[1])?Number(parts[1]):0;
    d.ppi=/^(150|200|300)$/.test(parts[2])?Number(parts[2]):200;d.dim=parts[3]=='1';
   }
  }
 }catch(ignore){}
 return d;
}
function remember(sheet){
 var f=optionsFile();f.encoding='UTF-8';
 if(!f.open('w')){alert('Could not save designer defaults.');return;}
 f.write([encodeURIComponent(sheet.a.designer),sheet.back,sheet.ppi,sheet.dim?1:0].join('|'));f.close();
}
function paired(w,h,q,f,orient,shape,mock,decal){
 var best=null;
 for(var o=1;o<=2;o++){
  if(orient&&orient!=o)continue;
  var W=o==1?792:612,H=o==1?612:792,top=135,bot=H-165,room=bot-top;
  for(var side=1;side>=0;side--){
   var sep=side?Math.round(W*.56):Math.round(room*.54);
   var dw=side?sep-100:W-146,dh=(side?room-50:sep-48)-(decal?30:0);
   var mw=side?W-sep-40:W-60,mh=side?room-32:room-sep-32;
   var need=Math.max(w*72/dw,h*72/dh),ratios=[1,2,3,4,5,6,8,10,12,15,16,20,24,30,36,48,60,72,96,120],k=0;
   while(k<ratios.length&&ratios[k]<need)k++;
   var d=ratios[k]||Math.ceil(need),aw=w*72/d,ah=h*72/d;
   var ms=Math.min(mw/mock.w,mh/mock.h),bw=mock.w*ms,bh=mock.h*ms;
   var score=Math.sqrt(aw*ah)*1.22+Math.sqrt(bw*bh);
   if(!best||score>best.score){
    best=layout(w,h,q,f,o,shape);best.score=score;best.d=d;best.w=aw;best.h=ah;
    best.x=(side?73+(dw-aw)/2:(W-aw)/2);best.y=top+38+(dh-ah)/2;
    best.mock={w:bw,h:bh,x:side?sep+10+(mw-bw)/2:(W-bw)/2,y:top+(side?0:sep)+24+(mh-bh)/2};
   }
  }
 }
 return best;
}
function looseJob(s){
 return /\bloose\b(?:[\s,:()\/-]+\w+){0,4}[\s,:()\/-]+(?:decals?|stickers?|vinyl\s+lettering)\b|\b(?:decals?|stickers?|vinyl\s+lettering)\b(?:[\s,:()\/-]+\w+){0,3}[\s,:()\/-]+loose\b/i.test(s);
}
function quickSheet(plan,factor,filename){
 var prefs=defaults(),w=plan.w*factor,h=plan.h*factor,decal=plan.outline<0;
 if(!(Number(fmt(w))>0&&Number(fmt(h))>0&&w<100000&&h<100000))throw Error('Check artwork size and Quick Proof scale.');
 var L=plan.mock?paired(w,h,1,0,0,0,plan.mock,decal):layout(w,h,1,0,0,0,decal);
 var title=trim(plan.name)||filename||'Artwork';
 if(/\bvinyl\b/i.test(title))title=genericVinyl(title)||'Vinyl';
 return {quick:true,plan:plan,L:L,a:{title:title,width:fmt(w),height:fmt(h)},shape:0,
         back:prefs.back,ppi:prefs.ppi,dim:prefs.dim,decal:decal};
}
function order(plan,index,count,prev,payload){
 var prefs=defaults();prefs.designer=firstName(prefs.designer);
 var aw=plan.w,ah=plan.h;
 var win=new Window('dialog','ProofPress   /   Tyler     0.3.2'),F={},i;
 win.alignChildren='fill';win.spacing=5;

 function field(r,k,l,val,n){r.add('statictext',undefined,l);var t=r.add('edittext',undefined,val||'');t.characters=n||18;F[k]=t;}
 var imp=row(win);imp.add('statictext',undefined,'Job data   Ctrl+V');var paste=imp.add('edittext',undefined,'');paste.characters=39;
 var load=imp.add('button',undefined,'Import');
 var job=win.add('panel',undefined,'Sheet '+(index+1)+' / '+count+'   |   '+plan.method+'   |   '+plan.name.substring(0,32));job.alignChildren='left';
 if(plan.canvasFactor>1)job.add('statictext',undefined,'Large Canvas x'+plan.canvasFactor+' applied. Use 1 for full-size artwork.');
 var r=row(job);field(r,'id','File #','',14);field(r,'product','Product #','1 of 1',8);field(r,'rev','Revision','01',4);
 r=row(job);field(r,'company','Company','',24);field(r,'contact','Contact','',21);
 r=row(job);field(r,'title','Title',plan.name||'',30);field(r,'site','Site','',17);
 r=row(job);field(r,'designer','Designer:',prefs.designer,20);field(r,'sales','Salesperson:','',21);
 var spec=win.add('panel',undefined,'Finished dimensions in inches   /   Selected '+fmt(aw)+' x '+fmt(ah)+' in');spec.alignChildren='left';
 r=row(spec);field(r,'width','W',fmt(aw),8);field(r,'height','H',fmt(ah),8);field(r,'qty','Qty','1',4);field(r,'sides','Faces (optional)','',3);
 r=row(spec);field(r,'factor','Source scale   1 :','1',5);
 var measure=r.add('button',undefined,'Use selected size x scale');
 measure.onClick=function(){var m=Number(F.factor.text);if(m>0){F.width.text=fmt(aw*m);F.height.text=fmt(ah*m);measurements();}};
 r=row(spec);field(r,'material','Material','',21);field(r,'graphics','Graphics','',22);
 r=row(spec);field(r,'finish','Finish / install','',47);
 r=row(spec);field(r,'note','Notes','',48);
 r=row(spec);field(r,'note2','Second line','',48);
 var status=win.add('statictext',undefined,'Manual entry. Leave Faces blank if unknown.',{multiline:true});
 status.preferredSize=[470,38];
 var mixedOrder=false,manual=false;
 function touch(){manual=true;}
 F.note.onChanging=touch;F.note2.onChanging=touch;
 

 load.onClick=function(){try{
  var a=parse(paste.text),k;proofSpecs(a);
  for(k in F)if(F.hasOwnProperty(k)&&k!='factor'&&k!='note'&&k!='note2')F[k].text=a[k]||(k=='designer'?prefs.designer:k=='rev'?'01':'');
  if(!manual){
   F.note.text=a.note||'';F.note2.text=a.note2||'';
  }
  if(a.factor)F.factor.text=a.factor;
  mixedOrder=a.mixed=="yes";
  var hints=[],m=Number(F.factor.text)||1;
  F.designer.text=firstName(F.designer.text);F.sales.text=firstName(F.sales.text);
  if(!F.material.text&&/\b(coroplast|coro|corrugated plastic)\b/i.test(a.title))F.material.text='Coroplast';
  if(!F.sides.text&&!a.conflictsides){
   var both=/\b(double|two|2)[ -]*sided?\b/i.test(a.title),one=/\b(single|one|1)[ -]*sided?\b/i.test(a.title);
   if(both!=one)F.sides.text=both?'2':'1';
  }
  if(!a.width&&!a.height&&!a.conflictwidth&&!a.conflictheight){
   F.width.text=fmt(aw*m);F.height.text=fmt(ah*m);
   hints.push('Size from selection x scale. Verify against order.');
  }else if(!a.width||!a.height)hints.push('Enter missing size or use selected size.');
  else hints.push(a.sizefrom?'Size from '+a.sizefrom+'.':'Size from CoreBridge.');
  if(!F.sides.text)hints.push('Faces optional. Blank skips total print.');
  if(!F.qty.text)hints.push('Enter quantity.');
  if(mixedOrder)hints.unshift('Mixed artwork: Qty is the product total. Confirm counts per design.');
  if(a.review)hints.unshift(a.review);
  if(/\b(circle|round|circular|ellipse|oval)\b/i.test(a.title)||/rectangular bounds/i.test(a.review||''))hints.unshift('Round or oval? Select Circle / ellipse for actual face area.');
  if(a.width&&a.height&&(Math.abs(aw*m-Number(a.width))>.02||Math.abs(ah*m-Number(a.height))>.02))
   hints.unshift('Check size. Order '+a.width+' x '+a.height+' in, selection at scale '+fmt(aw*m)+' x '+fmt(ah*m)+' in.');
  status.text=hints.join(' ');
  status.helpTip=status.text;inkMessage();override=false;detectLoose();
  paste.text='';measurements();
 }catch(e){alert(e.message);}};
 var settings=row(win);
 var orientation=drop(settings,['Auto orientation','Landscape','Portrait'],0);
 var shape=drop(settings,['Rectangle','Circle / ellipse','Mockup (NTS)','Irregular (bounds)'],0);
 var back=drop(settings,['White','Light gray','Charcoal'],0);
 var ppi=drop(settings,['150 ppi','200 ppi','300 ppi'],1);
 back.selection=prefs.back;ppi.selection=prefs.ppi==150?0:prefs.ppi==300?2:1;
 var loose=win.add('checkbox',undefined,'Grey viewing box and disclaimer');
 var override=false;
 loose.helpTip='Automatic from the design outline or contour-cut specs. Click to override for this sheet.';
 function detectLoose(){
  var mode=shape.selection.index;
  loose.enabled=mode!=2;
  if(mode==2){loose.value=false;return;}
  if(override)return;
  var info=[F.title.text,F.material.text,F.graphics.text,F.finish.text].join(' ');
  var hint=looseJob(info)||/\b(?:contour[ -]?cut|die[ -]?cut|cut vinyl|non[ -]?rectangular|oval|ellipse|circle|round|circular)\b/i.test(info);
  var contour=/\b(?:contour[ -]?cut|die[ -]?cut)\b/i.test(info);
  loose.value=mode==1||mode==3||plan.outline<0||(plan.outline==0&&hint)||(!plan.cut&&contour);
  loose.text='Grey viewing box and disclaimer'+(loose.value?' (auto)':'');

 }
 loose.onClick=function(){override=true;loose.text='Grey viewing box and disclaimer';measurements();};
 shape.onChange=function(){override=false;detectLoose();measurements();};
 F.title.onChanging=F.material.onChanging=F.graphics.onChanging=F.finish.onChanging=function(){detectLoose();measurements();};
 detectLoose();
 var options=row(win);
 var dim=options.add('checkbox',undefined,'Dimensions');dim.value=prefs.dim;
 var spots=options.add('button',undefined,'Review PMS ('+plan.pms.length+')');
 spots.helpTip='Check targets or add a code from a named document swatch.';
 var inkStatus=win.add('statictext',undefined,'');
 function inkMessage(){
  spots.text='Review PMS ('+plan.cards.length+')';
  inkStatus.text=plan.cards.length+' targets.'+(plan.unmatched?' '+plan.unmatched+' unmatched.':'')+(plan.matches.length?' Verify matches by value: '+plan.matches.join(', '):'')+(plan.partial?' Check complex or ambiguous colors.':'');
  inkStatus.helpTip=inkStatus.text;
 }
 inkMessage();
 // Keep scale and area available to the designer, off the approval form.
 var sizes=win.add('statictext',undefined,'');sizes.preferredSize=[470,18];
 function measurements(){
  var w=Number(F.width.text),h=Number(F.height.text),q=Number(F.qty.text),f=Number(F.sides.text);
  var o=orientation.selection.index,s=shape.selection.index;
  if(s==2){sizes.text='Mockup / not to scale';return;}
  if(!(w>0&&w<100000&&h>0&&h<100000)){sizes.text='';return;}
  var m=plan.mock?paired(w,h,q,f,o,s,plan.mock,loose.value):layout(w,h,q,f,o,s,loose.value);
  sizes.text='Scale 1:'+m.d+'     /     '+m.area+' sq ft per face'+(q>0&&(f==1||f==2)?'     /     '+m.total+' sq ft total':'');
 }
 F.width.onChanging=F.height.onChanging=F.qty.onChanging=F.sides.onChanging=orientation.onChange=measurements;
 var original=plan.cards.slice(0);
 spots.onClick=function(){
  var list=[],j,k,report='Detected: '+(plan.pms.join(', ')||'None');
  if(plan.matches.length)report+='\nMatches by value to verify: '+plan.matches.join(', ');
  if(plan.ambiguous.length)report+='\nSame values, choose manually: '+plan.ambiguous.join(', ');
  if(plan.unmatched)report+='\n'+plan.unmatched+' colors without a named PMS match in this document.';
  if(plan.partial)report+='\nCheck unsupported or ambiguous artwork manually.';
  for(j=0;j<plan.cards.length;j++)list.push(plan.cards[j].label);
  var response=prompt(report+'\nEdit codes separated by commas. Add only named document swatches.',list.join(', '),'Proof color targets');
  if(response===null)return;
  var parts=response.split(','),next=[],used={};
  for(j=0;j<parts.length;j++){
   var label=trim(parts[j]).replace(/^(PMS|PANTONE)\s+/i,''),id='@'+label.toLowerCase(),card=null;
   label=codeOf(label)||label;id='@'+label.toLowerCase();
   if(!label||used[id])continue;
   for(k=0;k<original.length;k++)if(original[k].label.toLowerCase()==label.toLowerCase())card=original[k];
   if(!card){
    var v=swatches().named[id];
    if(v==='?')return alert('Conflicting swatches for '+label+'. Check the source document.');
    if(!v)return alert('No eligible named swatch for '+label+'. Check the code and suffix.');
    card={label:label,color:previewInk(v,100)};
   }
   next.push(card);used[id]=true;
  }
  plan.cards=next;inkMessage();
 };
 var revision=options.add('button',undefined,'Next revision');
 revision.onClick=function(){var n=Number(F.rev.text);if(n>=0&&n===Math.floor(n))F.rev.text=(n<9?'0':'')+(n+1);};
 var persist=win.add('checkbox',undefined,'Save designer, background, dimensions toggle and resolution as defaults');
 if(prev){
  var keys=['id','company','site','contact','designer','sales','rev','factor','product'],ii;
  for(ii=0;ii<keys.length;ii++)F[keys[ii]].text=prev.a[keys[ii]];
  F.qty.text='';measure.onClick();ppi.selection=prev.ppi==150?0:prev.ppi==300?2:1;back.selection=prev.back;
  status.text='Enter this sheet quantity. Import another product if needed.';
 }
 measurements();
 if(payload){paste.text=payload;load.onClick();}
 var buttons=row(win);buttons.alignment='right';buttons.add('button',undefined,'Cancel',{name:'cancel'});var go=buttons.add('button',undefined,index+1<count?'Next sheet':'Generate');
 var a={},w,h,q,f,L;
 go.onClick=function(){
  var k;for(k in F)if(F.hasOwnProperty(k))a[k]=F[k].text.replace(/^\s+|\s+$/g,'');
  proofSpecs(a);
  a.designer=firstName(a.designer);a.sales=firstName(a.sales);
  w=Number(a.width);h=Number(a.height);q=Number(a.qty);f=Number(a.sides);
  if(!a.id||!a.company||!a.title||!a.rev||!(w>0&&h>0&&w<100000&&h<100000&&q>=1&&q<1000000&&q==Math.floor(q)&&(!a.sides||a.sides=='1'||a.sides=='2')&&Number(a.factor)>0))return alert('Check file number, company, title, revision, dimensions, scale, quantity and faces (blank, 1 or 2).');
  if(shape.selection.index!=2&&Math.abs(aw*h/(ah*w)-1)>.002)return alert('Aspect ratios differ. Check the selection, bleed and finished dimensions. Artwork will not be stretched.');
  if(shape.selection.index!=2&&(Math.abs(aw*a.factor-w)>.02||Math.abs(ah*a.factor-h)>.02)&&!confirm('Selected size at this source scale differs from the order. Use '+w+' x '+h+' inches for the proof?'))return;
  if(mixedOrder&&!confirm('CoreBridge indicates multiple designs. This proof shows one selection.\nUse the current quantity of '+q+' for this proof? Check the counts and front/back pairing before approval.'))return;
  if(prev&&(a.id!=prev.a.id||a.company!=prev.a.company||a.rev!=prev.a.rev))return alert('Use the same file number, company and revision as the previous sheet.');
  var nts=shape.selection.index==2;
  if(plan.mock&&nts)return alert('The mockup is already not to scale. Choose Rectangle or Circle for the measured design.');
  detectLoose();var decal=loose.value&&!nts;
  if(plan.mock)L=paired(w,h,q,f,orientation.selection.index,shape.selection.index,plan.mock,decal);
  else L=layout(nts?aw:w,nts?ah:h,q,f,orientation.selection.index,shape.selection.index,decal);
  if(nts){var fac=Math.min((L.W-146)/(aw*72),(L.H-350)/(ah*72));L.w=aw*72*fac;L.h=ah*72*fac;}
  if(plan.cards.length>Math.floor((L.W/2-35+4)/47))return alert('Too many targets for this layout. Use landscape or edit Review PMS.');
  win.close(1);
 };
 paste.active=true;if(win.show()!=1)return;
 return {plan:plan,a:a,L:L,decal:loose.value&&shape.selection.index!=2,persist:persist.value,shape:shape.selection.index,back:back.selection.index,ppi:[150,200,300][ppi.selection.index],dim:dim.value};
}
function snapshot(plans){
 for(var n=0;n<plans.length;n++){
  var p=plans[n];if(p.mock)snapshot([p.mock]);p.meta=[];
  for(var j=0;j<p.items.length;j++){
   var it=p.items[j],kind='item',b;
   try{kind=it.typename;}catch(ignore){}
   try{
    b=it.geometricBounds;
    if(!b||b.length!=4)throw Error('Incomplete bounds');
    p.meta.push({kind:kind,b:[b[0],b[1],b[2],b[3]]});
   }catch(err){throw Error('Sheet '+(n+1)+', '+kind+' '+(j+1)+' - reading source bounds: '+err.message);}
  }
 }
}
function transferArt(src,doc,layer,group,plan,index){
 var copies=[],j,label,firstError,stage='activating original',it,c;
 try{
  src.activate();
  for(j=0;j<plan.items.length;j++){
   label='Sheet '+(index+1)+', object '+(j+1)+' of '+plan.items.length+' ('+plan.meta[j].kind+')';
   it=plan.items[j];stage='copying to preview layer';
   try{
    c=it.duplicate(layer,ElementPlacement.PLACEATBEGINNING);
    if(!c)throw Error('No copy returned');
    copies.push({item:c,move:true});
   }catch(first){
    firstError=first.message;
    stage='copying to group after layer copy failed ('+firstError+')';
    src.activate();
    c=it.duplicate(group,ElementPlacement.PLACEATEND);
    if(!c)throw Error('No copy returned');
    copies.push({item:c,move:false});
   }
   if(j+1<plan.items.length&&app.activeDocument!=src)src.activate();
  }
 }catch(err){throw Error((label||'Sheet '+(index+1))+' - '+stage+': '+err.message);}
 finally{doc.activate();}
 return copies;
}
function useLayer(doc,layer){
 if(!layer.visible)layer.visible=true;
 if(layer.locked)layer.locked=false;
 doc.activeLayer=layer;
}
function previewPercent(orig,copy,scale){
 // Illustrator can convert units when duplicating between canvas types.
 var w=Math.abs(orig[2]-orig[0]),h=Math.abs(orig[1]-orig[3]);
 if(!w&&!h)return scale*100;
 var span=w>=h?Math.abs(copy[2]-copy[0]):Math.abs(copy[1]-copy[3]);
 if(!(span>0))throw Error('Empty preview bounds');
 return scale*100*Math.max(w,h)/span;
}
function draw(src,doc,sheet,index,count,dir,overflow){
 var plan=sheet.plan,a=sheet.a,L=sheet.L,w=Number(a.width),h=Number(a.height),q=Number(a.qty),f=Number(a.sides),i;
 var W=L.W,H=L.H,B=H-160,M=W/2,E=W-97,wide=W>H,x=M-L.w/2,y=(158+B-L.h)/2-(sheet.decal?11:0);
 var bg=File(dir.fsName+'/'+(W>H?'Wide':'Tall')+'-2027.png');
 if(!sheet.quick&&!bg.exists)throw Error('Keep both 2027 PNGs beside ProofPress.jsx.');
 var first=doc.artboards[0].artboardRect,cols=Math.ceil(Math.sqrt(count)),X=first[0]+(index%cols)*828,Y=first[1]-Math.floor(index/cols)*828;
 var page=index?doc.artboards.add([X,Y,X+W,Y-H]):doc.artboards[0];
 page.name='Sheet '+(index+1)+' - '+a.title.substring(0,50);
 doc.artboards.setActiveArtboardIndex(index);
 var base=index?doc.layers.add():doc.layers[0];base.name='Sheet '+(index+1)+(sheet.quick?' - Internal review':' - Tyler 2027');
 useLayer(doc,base);
 if(sheet.quick){
  var bar=base.pathItems.rectangle(Y-36,X+36,W-72,2);
  bar.filled=true;bar.stroked=false;bar.fillColor=rgb(0,54,155);
 }else{
 var place=base.placedItems.add();place.file=bg;place.width=W;place.height=H;place.position=[X,Y];place.embed();
 }
 var layer=doc.layers.add();layer.name='Sheet '+(index+1)+' - Preview';
 useLayer(doc,layer);
 if(sheet.back&&!sheet.decal){
  var bgRect=layer.pathItems.rectangle(Y-130,X+17,W-34,B-131);
  bgRect.filled=true;bgRect.stroked=false;bgRect.fillColor=sheet.back==1?rgb(231,233,236):rgb(65,68,74);
 }
 function preview(plan,L,x,y,layer){
 var i;
 var group=layer.groupItems.add(),scale=L.w/(plan.box[2]-plan.box[0]),pct=scale*100;
 var copies=transferArt(src,doc,layer,group,plan,index);
 useLayer(doc,layer);
 for(i=0;i<copies.length;i++){
  var orig=plan.meta[i].b,copy=copies[i].item,stage='preparing preview';
  try{
   if(copy.locked)copy.locked=false;
   stage='grouping preview';
   if(copies[i].move)copy.move(group,ElementPlacement.PLACEATEND);
   stage='resizing preview';
   if(plan.canvasFactor>1)pct=previewPercent(orig,copy.geometricBounds,scale);
   copy.resize(pct,pct,true,true,true,true,pct,Transformation.CENTER);
   stage='positioning preview';
   var gb=copy.geometricBounds;
   copy.translate(X+x+(orig[0]-plan.box[0])*scale-gb[0],Y-y+(orig[1]-plan.box[1])*scale-gb[1]);
   stage='cleaning preview';cleanCopy(copy);
  }catch(err){throw Error('Sheet '+(index+1)+', object '+(i+1)+' ('+plan.meta[i].kind+') - '+stage+': '+err.message);}
 }
 var opt=new RasterizeOptions();opt.resolution=sheet.ppi;opt.transparency=true;
 // Bake the preview's spot channels into the RGB composite before PDF export.
 opt.convertSpotColors=true;
 if(opt.convertSpotColors!==true)throw Error('Illustrator could not enable spot conversion.');
 doc.rasterize(group,[X+x,Y-y,X+x+L.w,Y-y-L.h],opt);
 }
 if(L.mock){x=L.x;y=L.y;}
 if(sheet.decal){
  var mat=layer.pathItems.rectangle(Y-y+5,X+x-5,L.w+10,L.h+10);
  mat.name='PP_Decal_Viewing_Background';mat.filled=true;mat.fillColor=rgb(182,182,182);
  mat.stroked=true;mat.strokeWidth=.55;mat.strokeColor=rgb(151,151,151);
 }
 preview(plan,L,x,y,layer);
 if(L.mock){
  var ml=doc.layers.add();ml.name='Sheet '+(index+1)+' - Mockup NTS';useLayer(doc,ml);
  preview(plan.mock,L.mock,L.mock.x,L.mock.y,ml);
 }
 layer=doc.layers.add();layer.name='Sheet '+(index+1)+' - Proof fields';
 useLayer(doc,layer);
 function rgb(r,g,b){var c=new RGBColor();c.red=r;c.green=g;c.blue=b;return c;}

 var names={File:'id',Revision:'revision',Company:'company',Contact:'contact',Site:'site',Designer:'designer',Sales:'sales',Date:'date',Product:'product',Title:'title',Width:'width',Height:'height',Material:'material',Graphics:'graphics',Finish:'finish',Notes:'note','Notes 2':'note2',Size:'size',Scale:'scale',Qty:'qty',Faces:'faces','Color targets':'targets'};
 var black=rgb(23,40,61),white=rgb(255,255,255),dimensionBlue=sheet.back==2&&!sheet.decal?rgb(68,212,255):rgb(0,54,155);
 function text(name,str,l,t,z,max,col,center,bold){
  if(!str)return;
  var obj=layer.textFrames.add();obj.name=names[name]?'PP_'+names[name]:name;if(names[name])obj.note=obj.name;obj.contents=String(str).replace(/[\r\n]+/g,' ');
  var ca=obj.textRange.characterAttributes;
  try{ca.textFont=app.textFonts.getByName((bold||z>=10)?'Arial-BoldMT':'ArialMT');}catch(ignore){}
  ca.fillColor=col||black;ca.size=z;
  if(obj.width>max)ca.size=Math.max(6.5,z*max/obj.width*0.99);
  if(obj.width>max+0.2){
   var original=obj.contents,cut=original.length;
   while(obj.width>max&&cut>1){cut--;obj.contents=original.substring(0,cut)+'...';}
   overflow.push('Sheet '+(index+1)+' '+name);
  }
  if(!sheet.quick&&/^(Material|Graphics|Finish|Notes|Notes 2|Size|Qty|Faces|Color targets|Designer|Sales)$/.test(name)){
   obj.textRange.paragraphAttributes.justification=Justification.LEFT;
   center=false;
  }else if(name=='Width'||name=='Height'){
   obj.textRange.paragraphAttributes.justification=Justification.CENTER;
  }else if(str==='-'){
   obj.textRange.paragraphAttributes.justification=Justification.CENTER;
   if(!center)l+=max/2;
   center=true;
  }
  obj.left=X+l-(center?obj.width/2:0);obj.top=Y-t+obj.height/2;
  return obj;
 }
 function mid(n,s,l,t,z,max,col){text(n,s,l,t,z,max,col,true);}
 function line(l,t,r,b){var p=layer.pathItems.add();p.name=l==r?'Height rule':'Width rule';p.setEntirePath([[X+l,Y-t],[X+r,Y-b]]);p.stroked=true;p.strokeWidth=1.3;p.strokeColor=dimensionBlue;p.filled=false;}
 if(sheet.decal){
  var cx=x+L.w/2,edge=y+L.h+3;
  var badge=layer.pathItems.rectangle(Y-edge,X+cx-54,108,27);
  badge.name='PP_Decal_Disclaimer';badge.filled=true;badge.fillColor=rgb(207,207,207);
  badge.stroked=true;badge.strokeColor=rgb(161,161,161);badge.strokeWidth=1.3;
  text('PP_Decal_Line1','Grey is for viewing',cx,edge+8.5,9,101,rgb(0,0,0),true,true);
  text('PP_Decal_Line2','purposes only',cx,edge+19,9,101,rgb(0,0,0),true,true);
 }
 if(sheet.quick){
  text('Review','INTERNAL REVIEW',36,60,10,180,rgb(0,54,155),false,true);
  mid('Sheet','Sheet '+(index+1)+' of '+count,W-88,60,10,104,black);
  mid('Title',a.title,M,95,18,W-80,black);
 }else{
 // The 2027 artwork already contains the Designer and Salesperson labels.
 mid('File',a.id,E+40,41,11,75,white);mid('Revision','REV '+a.rev,E+40,56,9,73,white);
 mid('Company',a.company,wide?271:230,41,10,wide?235:154,rgb(207,20,43));
 mid('Contact',a.contact||'-',wide?470:363,41,10,wide?135:88);
 mid('Site',a.site||'-',wide?619:462,41,10,wide?139:90);
 var date=new Date();
 text('Designer',a.designer||'-',wide?208:200.35,60,8.2,wide?91:43);
 text('Sales',a.sales||'-',wide?360:303.07,60,8.2,wide?125:81);
 mid('Date',(date.getMonth()+1)+'/'+date.getDate()+'/'+date.getFullYear(),wide?526.44:412.79,60,8.2,wide?70:44);
 mid('Product',count>1?'P'+a.product.split(' ')[0]+'  /  Sheet '+(index+1)+' of '+count:'Item '+a.product,wide?638:474,60,8.2,wide?100:70);
 mid('Title',a.title,M,120,16,W-60,rgb(16,17,20));
 }
 if(L.mock)mid('Mockup label','MOCKUP  /  NOT TO SCALE',L.mock.x+L.mock.w/2,L.mock.y-12,8,180,dimensionBlue);
 if(sheet.dim&&sheet.shape!=2){
 // Use the rendered text bounds to keep the gap symmetrical in both orientations.
 var cxDim=x+L.w/2,cyDim=y+L.h/2,ruleY=y-25;
 var wLabel=text('Width',w+'\u2033',cxDim,ruleY,12,100,dimensionBlue,true,true);
 var hLabel=text('Height',h+'\u2033',x-29,cyDim,12,Math.min(58,x-31),dimensionBlue,true,true);
 var ruleX=x-Math.max(29,hLabel.width/2+9);
 hLabel.left=X+ruleX-hLabel.width/2;
 var gx=wLabel.width/2+5,gy=hLabel.height/2+2;
 // Very narrow designs still get two short, visible rules.
 var dx=Math.max(L.w/2,gx+5),dy=Math.max(L.h/2,gy+5);
 line(cxDim-dx,ruleY,cxDim-gx,ruleY);
 line(cxDim+gx,ruleY,cxDim+dx,ruleY);
 line(ruleX,cyDim-dy,ruleX,cyDim-gy);
 line(ruleX,cyDim+gy,ruleX,cyDim+dy);
 }
 if(sheet.quick){
  mid('Size',w+' in  x  '+h+' in',M,B+40,16,W-80,black);
  mid('Scale','Scale 1:'+L.d+'     /     Bounding area '+L.area+' sq ft',M,B+66,11,W-80,black);
  return {base:base,fields:layer};
 }
 // Use the actual cell edges in the two 2027 Illustrator artboards.
 var rowX=wide?[24,221.11,295.51,377]:[24,176.27,232.67,290.76];
 var size=w+'\u2033 x '+h+'\u2033';
 if(sheet.shape==2)size='Mockup (NTS)';
 if(sheet.shape==1)size=w==h?'Dia. '+w+' in':'Oval '+w+' x '+h+' in';
 text('Size',size,rowX[0],B+21,10,rowX[1]-rowX[0]-16);
 text('Qty',String(q),rowX[1],B+21,10,rowX[2]-rowX[1]-16);
 text('Faces',!f?'-':f==1?'Single':'Double',rowX[2],B+21,10,rowX[3]-rowX[2]-16);
 var noteWidth=W-24-rowX[3],two=a.note&&a.note2;
 text('Notes',a.note||a.note2||'-',rowX[3],B+(two?16:21),two?8:10,noteWidth);
 if(two)text('Notes 2',a.note2,rowX[3],B+25,8,noteWidth);
 text('Material',a.material||'-',92,B+53,9,M-103);text('Graphics',a.graphics||'-',92,B+65,9,M-103);text('Finish',a.finish||'-',92,B+77,9,M-103);
 var cards=plan.cards,countInk=cards.length,left=M+9,room=M-35;
 if(countInk){
  var gap=room/countInk>=65?7:4;
  var cw=Math.min(69,(room-gap*(countInk-1))/countInk),ch=Math.min(34,cw*.54),pad=Math.min(cw*.10,Math.max(2,(cw-39)/2));
  var paperBlack=rgb(0,0,0);
  for(i=0;i<countInk;i++){
   var card=cards[i],c=card.color,tag='PP_PMS_'+(i+1),top=B+65-ch/2;
   var tile=layer.pathItems.rectangle(Y-top,X+left,cw,ch);
   tile.name=tag;tile.filled=!!c;tile.stroked=true;tile.strokeColor=paperBlack;tile.strokeWidth=1;
   if(c)tile.fillColor=rgb(c[0],c[1],c[2]);
   else overflow.push('Sheet '+(index+1)+' missing preview for '+card.label);
   var fg=c&&(.2126*c[0]+.7152*c[1]+.0722*c[2]<125)?white:black;
   var sz=Math.min(9.6,cw*.148),tw=cw-2*pad;
   text(tag+'_brand','PANTONE\u00ae',left+pad,top+ch*.34,sz,tw,fg,false,true);
   var codeObj=text(tag+'_code',card.label,left+pad,top+ch*.68,sz,tw,fg);
   if(codeObj.contents!=card.label){codeObj.contents=card.label;codeObj.textRange.characterAttributes.horizontalScale=100*tw/codeObj.width;}
   left+=cw+gap;
  }
 }else text('Color targets','-',left,B+57,9,room);
 return {base:base,fields:layer};
}
function newProof(source,L){
 var preset=new DocumentPreset(),units=source.rulerUnits;
 preset.colorMode=DocumentColorSpace.RGB;
 preset.units=units;preset.width=L.W;preset.height=L.H;preset.numArtboards=1;
 var doc=app.documents.addDocument(app.startupPresetsList[0],preset,false);
 if(doc.documentColorSpace!=DocumentColorSpace.RGB)throw Error('Could not create an RGB proof.');
 var r=doc.artboards[0].artboardRect;
 if(Math.abs(r[2]-r[0]-L.W)>.01||Math.abs(r[1]-r[3]-L.H)>.01)
  doc.artboards[0].artboardRect=[r[0],r[1],r[0]+L.W,r[1]-L.H];
 return doc;
}
function withUnits(run){
 var before=null,key='rulerType';
 try{before=app.preferences.getIntegerPreference(key);}catch(unavailable){}
 try{return run();}
 finally{
  if(typeof before=='number'&&isFinite(before)&&before>=0){
   try{
    if(app.preferences.getIntegerPreference(key)!=before){
     app.preferences.setIntegerPreference(key,before);
     if(app.preferences.getIntegerPreference(key)!=before)throw Error('Units changed');
    }
   }catch(e){alert('ProofPress could not restore General units. Check Edit > Preferences > Units.');}
  }
 }
}
function main(){
 if(!app.documents.length)throw Error('Open your design in Illustrator first.');
 var src=app.activeDocument,dir=File($.fileName).parent;
 var launch=typeof $.global.ProofPressJob=='string'?$.global.ProofPressJob:'';
 $.global.ProofPressJob='';
 var lines=launch?launch.split(/\r?\n/):[];
 var choice=choose(src,src.selection&&src.selection.length?0:2);
 if(!choice)return;
 quickMode=choice.quick;
 var filename=src.name.replace(/\.[^.]+$/,'');
 var plans=collect(src,choice.mode,choice.which),count=plans.length,sheets=[],i;
 if(!choice.quick&&lines.length>1&&lines.length!=count)throw Error('The number of imported products does not match the sheet count.');
 if(count>256)throw Error('Split this batch into groups of 256 sheets or fewer.');
 for(i=0;i<count;i++){
  var result=choice.quick?quickSheet(plans[i],choice.factor,filename):order(plans[i],i,count,sheets[i-1],lines[i]||'');
  if(!result)return;
  
  sheets.push(result);
 }
 snapshot(plans);
 var overflow=[],doc=newProof(src,sheets[0].L);
 var pages=[],step='activating the proof';
 doc.activate();
 for(i=0;i<count;i++)pages.push(draw(src,doc,sheets[i],i,count,dir,overflow));
 try{
  doc.activate();
  step='activating the first proof fields layer';
  useLayer(doc,pages[0].fields);
  if(count>1){
   step='returning to the first sheet';
   doc.artboards.setActiveArtboardIndex(0);
  }
  step='refreshing the proof before locking templates';
  app.redraw();
 }catch(finishError){
  alert('ProofPress 0.3.2 - '+step+': '+finishError.message+'\nCheck the open proof. Automatic PDF save skipped. The original is separate.');
  return;
 }
 // Only lock template layers after Illustrator finishes pending edits.
 // Never change source locks or clear the selection across the document.
 for(i=0;i<count;i++){
  try{pages[i].base.locked=true;}
  catch(lockError){
   alert('ProofPress 0.3.2 - Unable to lock template on sheet '+(i+1)+': '+lockError.message+'\nReview the open proof. Automatic PDF save skipped.');
   return;
  }
 }
 for(i=count-1;i>=0;i--)if(sheets[i].persist){remember(sheets[i]);break;}
 if(overflow.length){alert('Review shortened fields before saving: '+overflow.join(', ')+'. Automatic PDF save skipped.');return;}
 if(choice.pdf){
  var a=sheets[0].a,name=choice.quick?filename.replace(/[^a-z0-9_-]/gi,'_')+'_Internal_Proof':(a.id+(count>1?'_Proofs':'_P'+a.product.split(' ')[0])+'_R'+a.rev).replace(/[^a-z0-9_-]/gi,'_');
  var dest=File(Folder.desktop.fsName+'/'+name+'.pdf').saveDlg('Save '+count+' sheet(s)','PDF:*.pdf');
  if(dest){
   if(!/\.pdf$/i.test(dest.name))dest=File(dest.fsName+'.pdf');
   if(dest.exists&&!confirm('Replace '+dest.name+'?'))return;
   var po=new PDFSaveOptions();po.preserveEditability=false;po.artboardRange=count==1?'1':'1-'+count;doc.saveAs(dest,po);
  }
 }
}
try{withUnits(main);}catch(err){alert('ProofPress - '+err.message+' (line '+err.line+')\nDiscard any incomplete proof. The source stays separate.');}
})();
