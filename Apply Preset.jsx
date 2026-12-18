#target illustrator
(function(){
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
 var requested=name;
 var prior=app.userInteractionLevel,carrier=null,temp=null,lib=null,example=null,asset=find(dst),placed=null;
 try{
 if(symbol)asset=null;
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
 if(symbol){
  // Avoid reusing the destination document's unrelated symbol with the same name.
  var counter=1;
  while(find(dst)){
   name=requested+" ("+(++counter)+")";
   while(find(lib))name=requested+" ("+(++counter)+")";
  }
  if(name!=requested)preset.name=name;
  example=lib.symbolItems.add(preset);
 }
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
function run(){
 var f=File(Folder.myDocuments.fsName+"/SignForge/preset5.txt");f.encoding="UTF-8";
 if(!f.open("r"))return "Choose a preset in DeSignForge first.";
 var rows=f.read().replace(/^\uFEFF/,"").replace(/\r/g,"").split("\n");f.close();
 try{return transfer(rows);}catch(e){return e.message;}
}
var result=run();if(result.indexOf("OK ")!==0)alert(result,"DeSignForge");return result;
}());


