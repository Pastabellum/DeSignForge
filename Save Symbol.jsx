#target illustrator
alert((function(){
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
function nativeFolder(){
 var major=parseInt(app.version,10),locale=String(app.locale||"en_US").replace("-","_");
 if(!/^[a-z]{2,3}_[A-Z]{2}$/.test(locale))locale="en_US";
 var settings=Folder(Folder.userData.fsName+"/Adobe/Adobe Illustrator "+major+" Settings");
 var lang=Folder(settings.fsName+"/"+locale),win=Folder(lang.fsName+"/x64");
 var loc=File(dsHome().fsName+"/illustratorSymbols-"+major+".txt"),remembered=lines(loc)[0],dest;
 if(remembered&&Folder(remembered).exists&&/(^|[\\\/])Symbols$/i.test(remembered))return Folder(remembered);
 if(win.exists)dest=Folder(win.fsName+"/Symbols");
 else if(lang.exists&&Folder(lang.fsName+"/Symbols").exists)dest=Folder(lang.fsName+"/Symbols");
 else {
  try{app.bringToFront();}catch(ignore){}
  dest=Folder.selectDialog("Select the default Symbols folder shown by Illustrator > Symbols > Save Symbol Library.");
  if(!dest)return null;
  if(!/(^|[\\\/])Symbols$/i.test(dest.fsName))throw Error("Choose the Illustrator user Symbols folder.");
 }
 ensureDir(dest);ensureDir(dsHome());put(loc,dest.fsName);
 return dest;
}
function saveNative(name,library,req){
 var creating=req&&req.create,asset=req&&req.art?File(req.art):null;
 var src=app.documents.length?app.activeDocument:null,sel=src?src.selection:null,i;
 if(asset&&!asset.exists)throw Error("Reconnect the artwork folder first.");
 if(!creating&&!asset&&!(req&&req.folderOnly)){
  if(!src)throw Error("Open artwork in Illustrator first.");
  if(!sel||sel.length!=1||sel.typename=="TextRange"||!sel[0].geometricBounds)throw Error("Select one object or group with the black arrow. Use Ctrl+G for a multi-part symbol.");
 }
 var folder=nativeFolder();if(!folder)return "Cancelled";
 if(req&&(req.check||req.folderOnly))return "READY|"+folder.fsName;
 if(req&&!creating&&req.folder!=folder.fsName)throw Error("Symbols folder changed. Try again.");
 library=String(library||"").replace(/^\s+|\s+$/g,"");
 if(!library||library.length>65||/[<>:"\/\\|?*%\x00-\x1f]/.test(library)||/(?:\.|\.ai)$/i.test(library)||/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(library)||/^my signs$/i.test(library))throw Error("Choose a valid new or existing library name without .ai. My Signs is reserved for older files.");
 if(creating)name="New pack";
 name=String(name||"").replace(/^\s+|\s+$/g,"");
 if(!name||name.length>80||/[\x00-\x1f]/.test(name))throw Error("Enter a symbol name up to 80 characters.");
 var file=File(folder.fsName+"/"+library+".ai"),existing=file.exists,d=null,copy,def,backup,work;
 if(creating&&existing)throw Error("This pack already exists. Select it in Symbols.");
 if(asset&&file.fsName.toLowerCase()==asset.fsName.toLowerCase())throw Error("Choose a different file for the pack.");
 for(i=0;i<app.documents.length;i++){
  var path="";try{path=app.documents[i].fullName.fsName;}catch(unsaved){}
  if(path.toLowerCase()==file.fsName.toLowerCase())throw Error("Close "+library+".ai as a document before adding a symbol.");
 }
 try{
  if(existing){
   d=app.open(file);
   if(d==src)throw Error("Choose a document other than "+library+".ai.");
   for(i=0;i<d.symbols.length;i++)if(d.symbols[i].name.toLowerCase()==name.toLowerCase()||(!asset&&sel[0].typename=="SymbolItem"&&d.symbols[i].name==sel[0].symbol.name))throw Error("That symbol already exists. Choose another name.");
   if(d.pageItems&&d.pageItems.length)throw Error("This file contains artwork. Choose a new library name to protect the existing file.");
   if(src&&!asset&&d.documentColorSpace!=src.documentColorSpace)try{app.bringToFront();}catch(ignore){}
   if(src&&!asset&&d.documentColorSpace!=src.documentColorSpace&&!confirm("The library and artwork use different color modes. Continue and check colors after import?"))return "Cancelled";
  }else{
   d=app.documents.add(src?src.documentColorSpace:DocumentColorSpace.RGB,500,500);
   for(i=d.symbols.length-1;i>=0;i--)d.symbols[i].remove();
  }
  if(!creating){
  work=d.layers.add();d.activeLayer=work;
  if(asset){
   copy=work.groupItems.add();
   var placed=copy.placedItems.add();placed.file=asset;placed.embed();
   if(!copy.pageItems.length)throw Error("No artwork found in the file.");
  }else{
   src.activate();
   copy=sel[0].duplicate(work,ElementPlacement.PLACEATBEGINNING);
   d.activate();d.activeLayer=work;
  }
  if(work.placedItems.length||d.placedItems.length)throw Error("Embed linked artwork before saving.");
  if(copy.typename=="SymbolItem"){
   def=copy.symbol;
  }else def=d.symbols.add(copy);
  def.name=name;
  if(def.name!=name)throw Error("Choose a unique symbol name.");
  if(d.layers.length>1)d.activeLayer=d.layers[1];
  work.remove();
  }
  if(existing){
   var backdir=ensureDir(Folder(dsHome().fsName+"/Symbol backups"));
   backup=File(backdir.fsName+"/"+library+"-"+new Date().getTime()+"-"+Math.floor(Math.random()*100000)+".ai");
   if(backup.exists||!file.copy(backup.fsName)||!backup.exists||backup.length!=file.length)throw Error("Cannot back up the library. Save cancelled.");
   d.save();
  }else{
   if(file.exists)throw Error("Library changed. Retry.");
   var opt=new IllustratorSaveOptions();opt.pdfCompatible=true;opt.compressed=true;
   d.saveAs(file,opt);
  }
  if(!file.exists||file.length<=0)throw Error("Illustrator did not write "+file.fsName);
  if(creating)return "CREATED|"+file.fsName;
  return "Saved "+name+" to "+file.fsName+". Reopen the library to refresh.";
 }finally{
  try{if(d&&d!=src)d.close(SaveOptions.DONOTSAVECHANGES);}finally{if(src)src.activate();}
 }
}

try{
 var request=/*STUDIO_REQUEST*/null;
 if(request)return saveNative(request.name,request.library,request);
 var library=prompt("Illustrator library name (existing or new)","My Symbols");
 if(!library)return "Cancelled";
 var name=prompt("Save Selection as Symbol in "+library,"");
 return name?saveNative(name,library,null):"Cancelled";
}catch(e){return "Error: "+e.message+" (line "+e.line+")";}
}()));
