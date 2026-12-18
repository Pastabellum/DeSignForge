(function(){
 var req=/*ART_REQUEST*/null,stage="Checking the document",work=null,d;
 try{
  if(!req||!app.documents.length)throw Error("Open a destination document in Illustrator first.");
  var file=File(req.file);if(!file.exists)throw Error("Reconnect the artwork folder.");
  d=app.activeDocument;
  var layer=d.activeLayer;
  if(!layer.visible||layer.locked)throw Error("Select an unlocked, visible layer.");
  try{if(d.fullName.fsName.toLowerCase()==file.fsName.toLowerCase())return "Choose a different destination document.";}catch(unsaved){}
  stage="Placing the artwork";
  work=layer.groupItems.add();work.name="Artwork / "+decodeURI(file.name);
  var item=work.placedItems.add();item.file=file;
  var b=item.visibleBounds,c=d.views[0].centerPoint;
  item.translate(c[0]-(b[0]+b[2])/2,c[1]-(b[1]+b[3])/2);
  if(req.embed){
   stage="Embedding the artwork";item.embed();
   if(work.placedItems.length||!work.pageItems.length)throw Error("Illustrator could not embed this format. Try a PDF-compatible AI file.");
  }
  d.selection=null;
  if(!req.embed){item.move(work,ElementPlacement.PLACEBEFORE);work.remove();work=null;item.selected=true;}
  else{work.selected=true;work=null;}
  return req.embed?"OK Embedded a copy in the active document.":"OK Placed a live link to the original file.";
 }catch(e){
  if(work)try{work.remove();}catch(ignore){}
  return stage+" - "+e.message;
 }
}());
