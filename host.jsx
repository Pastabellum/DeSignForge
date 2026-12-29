function dsfPanel7(cmd,encoded){
function dsHome(){return Folder(Folder.myDocuments.fsName+"/SignForge");}
function ensureDir(d){if(!d.exists&&(!d.parent||!ensureDir(d.parent)||!d.create()))throw Error("Cannot create "+d.fsName);return d;}
function lines(f){
 f.encoding="UTF-8";if(!f.open("r"))return [];
 try{return f.read().replace(/^\uFEFF/,"").replace(/\r/g,"").split("\n");}finally{f.close();}
}
function put(f,s){
 f.encoding="UTF-8";if(!f.open("w"))throw Error("Cannot write "+f.fsName);
 try{if(!f.write(s))throw Error("Write failed");}finally{f.close();}
}
function transfer(request){
 var kind=request[0],name=request[1],src=File(request[2]),idx=Number(request[3]),symbol=kind=="Symbols",brush=kind=="Brushes";
 if(!symbol&&!brush&&kind!="Graphic Styles")throw Error("Select an individual library card in DeSignForge.");
 if(!app.documents.length)throw Error("Open the destination artwork first.");
 var dst=app.activeDocument,layer=dst.activeLayer,sel=dst.selection,items=[],i,stage="Check destination";
 if(!layer.visible||layer.locked)throw Error("Choose an unlocked visible layer.");
 if(!symbol){
 if(!sel||!sel.length||sel.typename=="TextRange")throw Error(brush?"Select a path with the black arrow first.":"Select artwork with the black arrow first.");
 for(i=0;i<sel.length;i++){
 if(brush&&(sel[i].typename!="PathItem"||sel[i].clipping||sel[i].guides))throw Error("Select ordinary paths for a brush.");
 if(!sel[i].editable)throw Error("Unlock the selected artwork first.");
 items.push(sel[i]);}
 }
 function coll(d){if(symbol)return d.symbols;if(brush)return d.brushes;return d.graphicStyles;}
 function find(d){
 var list=coll(d),trim=function(s){return String(s).replace(/^\s+|\s+$/g,"");};
 try{var hit=list.getByName(name);if(hit&&hit.name==name)return hit;}catch(e){}
 for(var j=0;j<list.length;j++)if(trim(list[j].name)==trim(name))return list[j];return null;
 }
 var prior=app.userInteractionLevel,carrier=null,temp=null,lib=null,example=null,asset=find(dst),placed=null;
 try{
 if(!asset){
 if(!src.exists||!/\.ai$/i.test(src.name))throw Error("Reconnect the Illustrator library and refresh.");
 stage="Read library copy";
 temp=File(Folder.temp+"/dsf_"+new Date().getTime()+"_"+Math.floor(Math.random()*1000000)+".ai");
 if(temp.exists||!src.copy(temp.fsName)){temp=null;throw Error("Could not copy the library.");}
 if(brush)app.userInteractionLevel=UserInteractionLevel.DONTDISPLAYALERTS;
 lib=app.open(temp);
 stage="Look up "+name;
 var preset=find(lib);
 if(!preset)throw Error("Illustrator exposed "+coll(lib).length+" entries but no matching name.");
 stage="Transfer "+name;
 var work=lib.layers.add();lib.activeLayer=work;
 if(symbol)example=lib.symbolItems.add(preset);
 else{
 example=work.pathItems.add();example.setEntirePath([[0,0],[120,0]]);example.filled=false;example.stroked=true;
 preset.applyTo(example);
 }
 carrier=example.duplicate(layer,ElementPlacement.PLACEATBEGINNING);
 dst.activate();app.userInteractionLevel=prior;
 asset=find(dst);
 if(!asset)throw Error("Illustrator did not register the native preset.");
 }
 stage="Apply "+name;
 if(symbol){
 placed=carrier||dst.symbolItems.add(asset);carrier=null;
 var center=dst.views[0].centerPoint;
 placed.position=[center[0]-placed.width/2,center[1]+placed.height/2];dst.selection=null;placed.selected=true;
 }else{
 
 for(i=0;i<items.length;i++)asset.applyTo(items[i]);
 dst.selection=null;for(i=0;i<items.length;i++)items[i].selected=true;
 }
 if(carrier){carrier.remove();carrier=null;}return "OK "+name+(symbol?" placed.":" applied.");
 }catch(ex){throw Error(stage+" - "+ex.message+" (line "+ex.line+")");}
 finally{
 if(lib)try{lib.close(SaveOptions.DONOTSAVECHANGES);lib=null;}catch(x){}
 app.userInteractionLevel=prior;
 if(temp&&!lib)try{if(temp.exists)temp.remove();}catch(ignore){}
 dst.activate();if(carrier)try{carrier.remove();}catch(y){}
 }
}

 try{
 var arg=decodeURIComponent(encoded||""),root=dsHome();
 if(cmd=="proofpress"||cmd=="banner"){
  if(cmd=="proofpress"&&!app.documents.length)return "Open artwork in Illustrator first.";
  var base=arg.replace(/^file:\/\/\/(?=[A-Za-z]:)/i,"").replace(/\\/g,"/");
  var file=cmd=="banner"?"CreateBanner.jsx":"ProofPress.jsx";
  var script=File(base+"/"+file);
  if(!script.exists)script=File(decodeURI(base)+"/"+file);
  if(!script.exists)throw Error("Reinstall the panel. "+file+" is missing.");
  if(cmd=="banner")return $.evalFile(script)||"Check Illustrator for the banner.";
  $.evalFile(script);
  return "ProofPress closed.";
 }
 if(cmd=="hardware")return (function(){
function layout(w,h,a){
 var dia=a[0],x=a[1],y=a[2],pitch=a[3],edge=a[4],out=[];
 if(!(dia>0&&pitch>dia&&x>=dia/2&&y>=dia/2&&w-2*x>=dia&&h-2*y>=dia))throw Error("Check diameter, insets and spacing. Hardware must fit inside the sign.");
 var nx=edge===0?1:Math.ceil((w-2*x)/pitch),ny=edge===2?Math.ceil((h-2*y)/pitch):1,i;
 if(nx+ny>250)throw Error("More than 500 pieces. Increase spacing or check proof scale.");
 if((w-2*x)/nx<dia||(h-2*y)/ny<dia)throw Error("Hardware would overlap. Increase spacing.");
 for(i=0;i<=nx;i++){out.push([x+i*(w-2*x)/nx,y]);out.push([x+i*(w-2*x)/nx,h-y]);}
 for(i=1;i<ny;i++){out.push([x,y+i*(h-2*y)/ny]);out.push([w-x,y+i*(h-2*y)/ny]);}
 return out;
}
function hardware(){
 if(!app.documents.length)throw Error("Open your proof first.");
 var d=app.activeDocument,sel=d.selection,bounds=null,ab=d.artboards[d.artboards.getActiveArtboardIndex()].artboardRect,i,j;
 if(sel&&sel.length&&sel.typename!="TextRange")for(i=0;i<sel.length;i++){
 var b=sel[i].geometricBounds;if(!b)continue;
 if(!bounds)bounds=[b[0],b[1],b[2],b[3]];
 else{bounds[0]=Math.min(bounds[0],b[0]);bounds[1]=Math.max(bounds[1],b[1]);bounds[2]=Math.max(bounds[2],b[2]);bounds[3]=Math.min(bounds[3],b[3]);}}
 var home=Folder(Folder.myDocuments.fsName+"/SignForge"),file=File(home+"/hardware8.txt"),profiles={},names=["Standoffs","Grommets","Screw caps"];
 profiles.Standoffs=["1","1.5","1.5","24",0,"Standoff","1"];
 profiles.Grommets=["0.5","0.75","0.75","24",2,"Grommet","1"];
 profiles["Screw caps"]=["0.4","1","1","24",1,"Screw cap","1"];
 file.encoding="UTF-8";
 if(file.open("r")){var rows=file.read().replace(/^\uFEFF/,"").replace(/\r/g,"").split("\n");file.close();
 for(i=0;i<rows.length;i++){var r=rows[i].split("\t");if(r.length==8){var key=r.shift();if(!profiles[key])names.push(key);profiles[key]=r;}}}
 var styles=["Standoff","Grommet","Screw cap"];
 for(i=0;i<d.symbols.length;i++)styles.push("Symbol / "+d.symbols[i].name);
 var win=new Window("dialog","DeSignForge   /   Proof hardware");win.alignChildren="fill";win.margins=18;
 function row(label){var g=win.add("group");g.add("statictext",undefined,label).preferredSize.width=135;return g;}
 function choice(label,opts){var c=row(label).add("dropdownlist",undefined,opts);c.preferredSize.width=215;c.selection=0;return c;}
 var preset=choice("Preset",names),area=choice("Measure from",bounds?["Selection bounds","Active artboard"]:["Active artboard"]),style=choice("Hardware",styles),edges=choice("Placement",["Four corners","Top and bottom","All edges"]);
 var edits=[],labels=["Diameter (in)","Side inset (in)","Top / bottom inset (in)","Max. spacing (in)","Proof scale   1 :"];
 for(i=0;i<labels.length;i++){var f=row(labels[i]).add("edittext",undefined,"");f.characters=13;edits.push(f);}
 var note=win.add("statictext",undefined,"",{multiline:true});note.preferredSize=[360,46];
 var actions=win.add("group"),save=actions.add("button",undefined,"Save preset…"),cancel=actions.add("button",undefined,"Cancel",{name:"cancel"}),ok=actions.add("button",undefined,"Place hardware",{name:"ok"});
 var rect,unit,points,a;
 function update(){
 try{
 rect=bounds&&area.selection.index===0?bounds:ab;
 a=[];for(var k=0;k<5;k++){var v=Number(edits[k].text);if(!isFinite(v)||v<=0)throw Error("Use positive decimal values.");a.push(v);}
 unit=72/a.pop();a.push(edges.selection.index);
 var width=(rect[2]-rect[0])/unit,height=(rect[1]-rect[3])/unit;
 points=layout(width,height,a);note.text=width.toFixed(2)+" × "+height.toFixed(2)+" in    /    "+points.length+" pieces\nInsets measure to center. Creates a printable proof layer.";
 ok.enabled=true;save.enabled=true;
 }catch(e){ok.enabled=save.enabled=false;note.text=e.message;}}
 function pick(){
 var p=profiles[preset.selection.text];for(var k=0;k<4;k++)edits[k].text=p[k];edits[4].text=p[6];
 edges.selection=Number(p[4]);style.selection=style.find(p[5])||style.items[0];update();
 if(style.selection.text!==p[5]){ok.enabled=false;note.text="Saved symbol missing. Choose another or place the symbol in this proof first.";}}
 preset.onChange=pick;area.onChange=edges.onChange=style.onChange=update;
 for(i=0;i<5;i++)edits[i].onChanging=update;
 save.onClick=function(){
 var n=prompt("New preset name","");if(!n)return;
 if(/[\t\r\n]/.test(n)||profiles[n]){alert("Choose a unique name.");return;}
 var line=[n,a[0],a[1],a[2],a[3],a[4],style.selection.text,edits[4].text];
 if(!home.exists)home.create();file.encoding="UTF-8";if(!file.open("a")){alert("Could not save settings.");return;}
 file.writeln(line.join("\t"));file.close();profiles[n]=line.slice(1);preset.selection=preset.add("item",n);};
 pick();if(win.show()!=1)return "Cancelled";
 var before=d.activeLayer,layer=d.layers.add(),diam=a[0]*unit,mode=style.selection.index;
 layer.name="PROOF ONLY • "+style.selection.text+" ("+points.length+")";
 function circle(x,y,size,gray){
 var p=layer.pathItems.ellipse(y+size/2,x-size/2,size,size),c=new GrayColor();c.gray=gray;p.fillColor=c;p.filled=true;p.stroked=false;return p;}
 try{
 for(i=0;i<points.length;i++){
 var x=rect[0]+points[i][0]*unit,y=rect[1]-points[i][1]*unit;
 if(mode>=3){var s=d.symbolItems.add(d.symbols[mode-3]);var z=diam*100/Math.max(s.width,s.height);s.resize(z,z,true,true,true,true,z);s.position=[x-s.width/2,y+s.height/2];}
 else{var group=layer.groupItems.add();group.name=style.selection.text+" "+(i+1);
 var rings=mode===1?[[1,88],[.91,16],[.72,45],[.57,95]]:mode===0?[[1,78],[.94,14],[.83,32],[.76,19]]:[[1,75],[.89,12],[.52,31]];
 for(j=0;j<rings.length;j++)circle(x,y,diam*rings[j][0],rings[j][1]).move(group,ElementPlacement.PLACEATBEGINNING);}
 }
 }catch(err){layer.remove();throw err;}finally{d.activeLayer=before;}
 return "Placed "+points.length+" pieces. Hide the proof layer before production.";
}
try{return hardware();}catch(e){alert(e.message,"DeSignForge");return e.message;}
}());

 if(cmd=="use")return transfer(arg.split("\t"));
 var out=["Brushes and styles"],i;
 var saved=lines(File(root+"/inventory7.txt"));
 for(i=0;i<saved.length;i++){
 var a=saved[i].split("\t");
 if(a.length==4&&a[0]!="Symbols")out.push([a[0],a[1],a[2],File(a[3]).fsName].join("\t"));}
 return out.join("\n");
 }catch(e){return "Error: "+e.message;}
}
