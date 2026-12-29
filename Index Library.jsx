#target illustrator
(function(){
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
function shelf(){
 var p=lines(File(dsHome()+"/shelf7.txt"))[0];
 return p?Folder(p):Folder(dsHome()+"/My Library/Symbols");
}
function thumb(doc,p,file){
 var b=p.visibleBounds,side=Math.max(b[2]-b[0],b[1]-b[3]);
 if(!side)throw Error("Empty artwork");
 var scale=11000/side;
 if(scale>0.01&&scale<100000){p.resize(scale,scale,true,true,true,true,scale);}
 b=p.visibleBounds;var x=(b[0]+b[2])/2,y=(b[1]+b[3])/2;
 var opt=new ImageCaptureOptions();opt.resolution=72;opt.transparency=true;opt.antiAliasing=true;
 doc.imageCapture(file,[x-90,y+68,x+90,y-68],opt);
}
function saveProof(name){
 if(!app.documents.length)throw Error("Open a proof and select artwork first.");
 var src=app.activeDocument,sel=src.selection,i;
 if(!sel||sel.length!==1||sel.typename=="TextRange"||!sel[0])throw Error("Select one object or group the parts first (Ctrl+G).");
 name=String(name||"").replace(/^\s+|\s+$/g,"");
 if(!name||name.length>80||/[\\\/:*?"<>|%\x00-\x1f]/.test(name)||/[. ]$/.test(name)||/^(con|prn|aux|nul|lpt[1-9]|com[1-9])(\.|$)/i.test(name))throw Error("Use a short, valid Windows file name.");
 var folder=ensureDir(shelf()),file=File(folder.fsName+"/"+name+".ai"),data=Folder(file.fsName+".dsf7"),d=null;
 if(file.exists||data.exists)throw Error("Already saved. Choose another name or size.");
 try{
 d=app.documents.add(src.documentColorSpace,500,500);
 var copy=sel[0].duplicate(d.activeLayer,ElementPlacement.PLACEATBEGINNING);
 d.activate();
 if(d.placedItems.length)throw Error("Embed linked artwork first.");
 
 if(!d.activeLayer.pageItems.length)throw Error("Select ordinary vector artwork.");
 var existing=copy.typename==="SymbolItem"?copy.symbol:null;
 if(d.symbols.length)for(i=0;i<d.symbols.length;i++)if(d.symbols[i].name===name&&(!existing||existing.name!==name))throw Error("Choose a name different from the document defaults.");
 copy.position=[30,470];
 var def=existing||d.symbols.add(copy);if(def.name!==name)def.name=name;
 if(def.name!==name)throw Error("Choose a unique symbol name.");
 var opt=new IllustratorSaveOptions();opt.pdfCompatible=true;opt.compressed=true;
 if(file.exists)throw Error("Name taken. Try another.");
 d.saveAs(file,opt);
 ensureDir(data);
 try{
 var layer=d.layers.add();d.activeLayer=layer;
 for(i=d.layers.length-1;i>0;i--)d.layers[i].visible=false;var sample=d.symbolItems.add(def);
 thumb(d,sample,File(data+"/0.png"));
 }catch(ignore){}
 put(File(data+"/items.txt"),"Symbols\t"+file.length+"\n"+name);
 return "Saved "+name+". Refresh Lite to see it.";
 }finally{if(d)try{d.close(SaveOptions.DONOTSAVECHANGES);}catch(e){}src.activate();}
}
function indexLibrary(req){
 var kind=req[0],src=File(req[1]),dir=Folder(req[2]);
 if(!/^(Symbols|Brushes|Graphic Styles)$/.test(kind)||!src.exists||!/.+\.ai$/i.test(src.name))throw Error("Choose an Illustrator library.");
 if(dir.parent.fsName!==Folder(dsHome()+"/Index7").fsName||!/^[a-f0-9]{64}$/.test(dir.name))throw Error("Invalid cache location.");
 ensureDir(dir);
 var old=app.userInteractionLevel,prior=app.documents.length?app.activeDocument:null,d=null;
 var tmp=File(Folder.temp+"/dsf7_"+new Date().getTime()+"_"+Math.floor(Math.random()*100000)+".ai");
 if(tmp.exists||!src.copy(tmp.fsName))throw Error("Unable to copy the library.");
 try{
 app.userInteractionLevel=UserInteractionLevel.DONTDISPLAYALERTS;
 d=app.open(tmp);
 var col;
 if(kind=="Symbols")col=d.symbols;
 else if(kind=="Brushes")col=d.brushes;
 else col=d.graphicStyles;
 var n=col.length,i,names=[],missing=0,skipped=0,report=[],brushes=[],seen={};
 var symbols=kind=="Symbols";
 if(symbols){
  report.push("DeSignForge 1.0 RC6   /   "+decodeURI(src.name),"Illustrator "+app.version,"Symbol collection entries: "+n);
  try{for(i=0;i<d.brushes.length;i++)brushes.push(String(d.brushes[i].name));}catch(ignoreBrush){}
  report.push("Document brushes (listed separately, never imported here): "+(brushes.join(", ")||"none reported"),"");
 }
 var layer=d.layers.add();d.activeLayer=layer;
 for(i=d.layers.length-1;i>0;i--){d.layers[i].locked=false;d.layers[i].visible=false;}
 for(i=0;i<n;i++){
  var p=null,name="",type="",entry=null,reason="";
  try{
   entry=col[i];type=String(entry.typename||"unknown");name=String(entry.name||"");
   if(!name||/[\r\n\t]/.test(name))throw Error("Missing or invalid name");
   if(symbols){
    if(type!="Symbol")throw Error("Expected Symbol, received "+type);
    if(seen["@"+name])throw Error("Duplicate entry");
    p=d.symbolItems.add(entry);
    if(!p||p.typename!="SymbolItem"||!p.symbol||p.symbol.typename!="Symbol"||p.symbol.name!=name)throw Error("Could not verify the placed symbol");
    seen["@"+name]=true;
   }else if(/^\[?(basic|normal|default|none)\]?$/i.test(name))continue;
   var pic=File(dir+"/"+names.length+".png");names.push(name);
   try{
    if(pic.exists&&!pic.remove())throw Error("Cannot replace old preview");
    if(!symbols){
     if(kind=="Brushes"){p=layer.pathItems.add();p.setEntirePath([[30,200],[95,230],[155,200]]);p.filled=false;p.stroked=true;entry.applyTo(p);}
     else{p=layer.pathItems.roundedRectangle(200,30,110,55,10,10);p.filled=true;entry.applyTo(p);}
    }
    thumb(d,p,pic);
    if(!pic.exists)throw Error("No thumbnail written");
   }catch(preview){missing++;reason="   /   preview failed: "+preview.message;}
   if(symbols)report.push("Verified Symbol   /   "+name+reason);
  }catch(invalid){
   skipped++;
   if(symbols)report.push("Skipped "+(type||"entry")+"   /   "+(name||("#"+(i+1)))+"   /   "+invalid.message);
  }finally{if(p)try{p.remove();}catch(ignored){}}
 }
 if(!names.length&&!symbols)throw Error("No named "+kind+" found. Check the folder type.");
 var summary="Indexed "+names.length+" "+kind+(skipped?"   /   "+skipped+" skipped":"")+(missing?"   /   "+missing+" without previews":"");
 if(symbols){
  report.push("",summary,"This check used a temporary copy. It did not edit the source library.");
  put(File(dir+"/report.txt"),report.join("\r\n"));
 }
 put(File(dir+"/items.txt"),(symbols?"VerifiedSymbols2":kind)+"\t"+src.length+"\n"+names.join("\n"));
 return summary;
 }finally{if(d)try{d.close(SaveOptions.DONOTSAVECHANGES);d=null;}catch(e){}
 app.userInteractionLevel=old;if(!d&&tmp.exists)tmp.remove();if(prior)prior.activate();}
}

try{return indexLibrary(lines(File(dsHome()+"/index-request7.txt")));}catch(e){return "Index failed: "+e.message+" (line "+e.line+")";}}());