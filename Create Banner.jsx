#target illustrator
(function(){
function build(file,testing){
 file.encoding="UTF-8";
 if(!file.open("r"))throw Error("In Studio, open Banner setup and choose Save setup for Illustrator panel first.");
 var rows=file.read().replace(/^\uFEFF/,"").replace(/\r/g,"").split("\n");file.close();
 if(rows[0]!="SF4")throw Error("Resend the banner setup.");
 var q=rows[1].split(" "),w=+q[0],h=+q[1],b=+q[2],diam=+q[3],maxH=+q[4],scale=+q[5],cross=+q[6],tint=+q[7],ink=q.length>8?+q[8]:0,u=72/scale,logo=rows[2],src=null,d=null;
 if(!(w>0&&h>0&&b>0&&diam>0&&maxH>0&&maxH<=b&&(scale==1||scale==10)&&(ink===0||ink===1||ink===2)&&rows.length<6000))throw Error("Invalid plan.");
 if(logo=="Selection"){
 if(!app.documents.length||!app.activeDocument.selection||app.activeDocument.selection.length!=1||!app.activeDocument.selection[0].duplicate)throw Error("Select one logo with the black arrow. Group its parts first.");
 src=app.activeDocument.selection[0];
 }else if(logo!="None"&&!File(logo).exists)throw Error("Logo file unavailable. Choose it again in Banner setup.");
 var name="Banner "+w+" x "+h+" in - 1 to "+scale;
 if(!testing&&!confirm(name+"\n"+b+" in bleed is included on all sides. Grommet marks: "+["black","white (paper white)","black with white outline (paper white)"][ink]+".\n"+(scale==10?"SCALED ARTWORK - print at 1000%.\n":"")+"Create a new document?"))return;
 try{
 d=app.documents.add(DocumentColorSpace.CMYK,(w+2*b)*u,(h+2*b)*u);
 var ab=d.artboards[0];ab.name=name;
 var rect=ab.artboardRect,X=rect[0]+b*u,Y=rect[1]-b*u;
 var art=d.layers[0];art.name="Artwork - "+name;
 var band=d.layers.add();band.name="Bleed logos";
 var dots=d.layers.add();dots.name="Grommet centers - PRINT";
 var guides=d.layers.add();guides.name="Finished edge - nonprinting";guides.printable=false;
 var border=guides.pathItems.rectangle(Y,X,w*u,h*u);border.filled=false;border.stroked=false;border.guides=true;d.activeLayer=band;
 var black=new CMYKColor();black.cyan=0;black.magenta=0;black.yellow=0;black.black=100;
 var white=new CMYKColor();white.cyan=white.magenta=white.yellow=white.black=0;
function recolor(p,c){
 var i;
 if(p.typename=="GroupItem"){for(i=0;i<p.pageItems.length;i++)recolor(p.pageItems[i],c);return;}
 if(p.typename=="CompoundPathItem"){if(p.pathItems.length)recolor(p.pathItems[0],c);return;}
 if(p.typename=="TextFrame"){var g=p.createOutline();recolor(g,c);return g;}
 if(p.typename!="PathItem")throw Error("For solid color use expanded vector paths. Linked, raster, mesh and symbol content can use the white backing.");
 if(p.clipping||p.guides)return;
 if(p.filled){p.fillOverprint=false;p.fillColor=c;}
 if(p.stroked){p.strokeOverprint=false;p.strokeColor=c;}
}
function mark(x,y){
 var size=diam*u,r=size/2,i,offset=.02*u;
 if(!cross){
 var group=dots.groupItems.add();group.name="Grommet dot";
 if(ink==2){var back=group.pathItems.ellipse(y+r+offset,x-r-offset,size+2*offset,size+2*offset);back.stroked=false;back.filled=true;back.fillColor=white;back.fillOverprint=false;}
 var m=group.pathItems.ellipse(y+r,x-r,size,size);m.stroked=false;m.filled=true;m.fillColor=ink==1?white:black;m.fillOverprint=false;return;}
 var g=dots.groupItems.add();g.name="Grommet cross";
 for(var pass=ink==2?0:1;pass<2;pass++)for(i=0;i<4;i++){
 var dx=[1,0,-1,0][i],dy=[0,1,0,-1][i];
 var inner=pass==0?Math.max(0,r*.24-offset):r*.24,outer=pass==0?r+offset:r;
 var line=g.pathItems.add();line.setEntirePath([[x+dx*inner,y+dy*inner],[x+dx*outer,y+dy*outer]]);
 line.filled=false;line.stroked=true;line.strokeColor=pass==0||ink==1?white:black;line.strokeWidth=Math.min(.6/scale,size*.12)+(pass==0?2*offset:0);line.strokeOverprint=false;line.strokeCap=StrokeCap.BUTTENDCAP;
 }
}

 var seed=null;
 for(var i=3;i<rows.length;i++){
 if(!rows[i])continue;
 var a=rows[i].split(" "),x=X+u*(+a[1]),y=Y-u*(+a[2]);
 if(a[0]=="M"){
 if(!(x<X||x>X+w*u||y>Y||y<Y-h*u))throw Error("Resend setup from DeSignForge 0.4.");mark(x,y);
 }else if(a[0]=="L"){
 if(!seed){if(src)seed=src.duplicate(band,ElementPlacement.PLACEATEND);else{seed=band.placedItems.add();seed.file=File(logo);}if(tint==1||tint==2){var converted=recolor(seed,tint==1?white:black);if(converted)seed=converted;}}
 var obj=seed.duplicate(band,ElementPlacement.PLACEATEND),v=obj.visibleBounds;
 var pad=tint==3?Math.min(.07*u,maxH*u*.14,u*(+a[4])*.09):0;
 var k=100*Math.min((u*maxH-2*pad)/(v[1]-v[3]),(u*(+a[4])-2*pad)/(v[2]-v[0]));
 if(!isFinite(k)||k<=0)throw Error("Logo has no visible area.");
 obj.resize(k,k,true,true,true,true,k);if(+a[3])obj.rotate(-Number(a[3]));
 v=obj.visibleBounds;obj.translate(x-(v[0]+v[2])/2,y-(v[1]+v[3])/2);
 if(pad){
 v=obj.visibleBounds;
 var container=band.groupItems.add();container.name="Logo with white backing";
 var width=v[2]-v[0]+2*pad,height=v[1]-v[3]+2*pad,round=Math.min(width,height)*.32;
 var bg=container.pathItems.roundedRectangle(v[1]+pad,v[0]-pad,width,height,round,round);
 bg.filled=true;bg.fillColor=white;bg.fillOverprint=false;bg.stroked=false;
 obj.move(container,ElementPlacement.PLACEATBEGINNING);obj=container;}
 v=obj.visibleBounds;
 if(v[0]<rect[0]-.01||v[2]>rect[2]+.01||v[1]>rect[1]+.01||v[3]<rect[3]-.01||!(v[2]<=X+.01||v[0]>=X+w*u-.01||v[3]>=Y-.01||v[1]<=Y-h*u+.01))throw Error("Logo exceeded the hem. Expand its appearance or reduce the logo height.");

 }}
 guides.locked=true;if(seed)seed.remove();d.selection=null;d.activeLayer=art;app.redraw();return d;
 }catch(err){if(d)d.close(SaveOptions.DONOTSAVECHANGES);throw err;}
}
try{
 var made=build(File(Folder.myDocuments.fsName+"/SignForge/banner-plan.txt"),false);
 return made?"Created banner in a new Illustrator document.":"Banner creation cancelled.";
}catch(e){var message="Banner setup (line "+e.line+"): "+e.message;alert(message);return "Error: "+message;}
}());

