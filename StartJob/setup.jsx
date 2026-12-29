(function(job){
 var file=new File(job.path), doc=null,items=job.items, i, p, rects=[],x=0,y=0,row=0;
 function same(a,b){return a.fsName.toLowerCase()===b.fsName.toLowerCase();}
 for(i=0;i<app.documents.length;i++){
  var open=false;
  try{open=same(app.documents[i].fullName,file);}catch(ignore){}
  if(open){app.documents[i].activate();return "Already open. Artwork unchanged.";}
 }
 if(file.exists){app.open(file);return "Opened existing artwork.";}
 if(!items.length)return "Enter product dimensions in Setup.";
 // Pack on standard Illustrator canvas. Explicitly report oversize jobs.
 var limit=16300,gap=72;
 for(i=0;i<items.length;i++){
  p=items[i];var w=p.w*72,h=p.h*72;
  if(x+w>limit){x=0;y+=row+gap;row=0;}
  if(w>limit||y+h>limit||w<1||h<1)return "Use manual Large Canvas or separate documents. No AI saved.";
  rects.push([x,-y,x+w,-y-h]);x+=w+gap;row=Math.max(row,h);
 }
 try{
  var preset=new DocumentPreset();
  preset.units=RulerUnits.Inches;preset.colorMode=DocumentColorSpace.CMYK;
  preset.width=items[0].w*72;preset.height=items[0].h*72;
  doc=app.documents.addDocument("Print",preset);
  var first=doc.artboards[0].artboardRect;
  var dx=first[0]+preset.width/2-limit/2,dy=first[1]-preset.height/2+limit/2;
  // Center the actual layout around the original artboard.
  var right=0,bottom=0;
  for(i=0;i<rects.length;i++){right=Math.max(right,rects[i][2]);bottom=Math.min(bottom,rects[i][3]);}
  dx+=(limit-right)/2;dy-=(limit+bottom)/2;
  var banner=false,cut=false;
  for(i=0;i<items.length;i++){
   var r=rects[i];p=items[i];
   var pos=[r[0]+dx,r[1]+dy,r[2]+dx,r[3]+dy];
   var ab=i?doc.artboards.add(pos):doc.artboards[0];
   if(!i)ab.artboardRect=pos;
   var a=ab.artboardRect;
   if(Math.abs(a[2]-a[0]-p.w*72)>.02||Math.abs(a[1]-a[3]-p.h*72)>.02)throw Error("Check artboard dimensions");
   var number=p.index||String(i+1);ab.name=(number.length<2?"0":"")+number+" - "+p.title.slice(0,100)+(p.qty?" - QTY "+p.qty:"");
   banner=banner||/banner/i.test(p.title);
   cut=cut||/decal|sticker|contour/i.test(p.title);
  }
  var art=doc.layers[0];art.name="Artwork";
  var ref=doc.layers.add();ref.name="Reference";ref.printable=false;
  if(cut)doc.layers.add().name="ContourCut";
  var guide=doc.layers.add();guide.name=banner?"Guides - Hem and Grommets":"Guides";guide.printable=false;
  doc.activeLayer=art;doc.artboards.setActiveArtboardIndex(0);
  if(file.exists)throw Error("File appeared during setup. Reopen the job.");
  doc.saveAs(file,new IllustratorSaveOptions());
  return "Saved "+items.length+" artboard(s). "+file.displayName;
 }catch(e){
  if(doc)try{doc.close(SaveOptions.DONOTSAVECHANGES);}catch(ignore2){}
  return "Illustrator setup failed: "+e.message;
 }
})
