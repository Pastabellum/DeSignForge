#target illustrator
(function(){
function sfMask(file){
 var step="Check selection",src,copy,img,layer,d,old,wasHidden=false;
 function cover(pic,b){
   var s=100*Math.max((b[2]-b[0])/pic.width,(b[1]-b[3])/pic.height);
   if(!(s>0&&isFinite(s)))throw Error("Empty image or mask");
   pic.resize(s,s);
   pic.position=[(b[0]+b[2]-pic.width)/2,(b[1]+b[3]+pic.height)/2];
 }
 try{
  if(!app.documents.length)throw Error("Open a document first.");
  d=app.activeDocument;old=d.activeLayer;
  if(!d.selection||d.selection.length!==1)throw Error("Use the black arrow to select one shape or text frame.");
  src=d.selection[0];
  if(!file||!file.exists||!/\.(png|jpe?g|tiff?|psd|bmp|gif)$/i.test(file.name))throw Error("Choose an available raster file in DeSignForge.");
  if(!((src.typename=="TextFrame"&&src.contents.length)||(src.typename=="PathItem"&&src.closed&&!src.guides&&!src.clipping)||src.typename=="CompoundPathItem"))throw Error("Select one closed shape, compound path or text frame.");
  step="Create texture layer";layer=d.layers.add();layer.name="DeSignForge - "+File.decode(file.name);
  d.selection=null;
  step="Link image";img=layer.placedItems.add();img.file=file;
  step="Copy mask";copy=src.duplicate(layer,ElementPlacement.PLACEATBEGINNING);
  step="Fit image";cover(img,copy.geometricBounds);
  step="Make clipping mask";d.selection=null;img.selected=true;copy.selected=true;
  app.executeMenuCommand("makeMask");
  if(!layer.groupItems.length||!layer.groupItems[0].clipped)throw Error("Illustrator did not create a clipping group.");
  var group=layer.groupItems[0];group.name="DeSignForge texture";d.selection=null;group.selected=true;
  step="Preserve original";src.hidden=true;wasHidden=true;
  d.activeLayer=old;app.redraw();return "OK";
 }catch(e){
  if(wasHidden)try{src.hidden=false;}catch(z){}
  if(layer)try{layer.remove();}catch(z){}
  if(old&&layer)try{d.activeLayer=old;src.selected=true;}catch(z){}
  return step+" (line "+e.line+"): "+e.message;
 }
}

function runTexture(){
 var f=File(Folder.myDocuments.fsName+"/SignForge/selected.txt"),pic;
 f.encoding="UTF-8";
 if(f.open("r")){var p=f.read().replace(/^\uFEFF/,"");f.close();if(p)pic=File(p);}
 if(!pic||!pic.exists)pic=File.openDialog("Choose a DeSignForge texture","Images:*.jpg;*.jpeg;*.png;*.tif;*.tiff;*.psd;*.gif;*.bmp");
 if(!pic)return "Cancelled";
 var r=sfMask(pic);
 return r;
}

var status=runTexture();if(status!="OK"&&status!="Cancelled")alert(status,"DeSignForge");return status;}());
