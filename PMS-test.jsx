#target illustrator
(function(){
 var script=File(File($.fileName).parent.fsName+'/ProofPress.jsx');
 if(!script.exists){alert('Keep this test next to ProofPress.jsx.');return;}
 var d=app.documents.add(DocumentColorSpace.RGB,1500,620);
 var design=d.groupItems.add(),mock=d.groupItems.add();design.name='Sign face';mock.name='Mockup';
 function rect(g,x,y,w,h,r,b,c){
  var a=g.pathItems.rectangle(y,x,w,h),ink=new RGBColor();ink.red=r;ink.green=b;ink.blue=c;
  a.filled=true;a.stroked=false;a.fillColor=ink;
 }
 function face(g,x,y,w){
  rect(g,x,y,w,w/2,19,49,69);rect(g,x+w*.06,y-w*.06,w*.88,w*.015,237,183,92);
  var tx=g.textFrames.add();tx.contents='PINE HOLLOW';var a=tx.textRange.characterAttributes;
  a.size=w*.103;var ink=new RGBColor();ink.red=248;ink.green=243;ink.blue=224;a.fillColor=ink;
  tx.left=x+(w-tx.width)/2;tx.top=y-w*.24+tx.height/2;
 }
 face(design,22,510,576);
 rect(mock,660,590,810,540,187,212,223);rect(mock,687,506,756,442,211,206,190);
 rect(mock,678,511,774,23,83,86,87);rect(mock,687,82,756,18,88,94,99);
 for(var i=0;i<4;i++)rect(mock,709+i*182,285,168,200,51,76,95);
 face(mock,905,478,320);
 // Synthetic swatches for script testing only. RGB previews are arbitrary.
 function demoInk(name,r,g,b,tint){
  var sp=d.spots.add(),rgb=new RGBColor();rgb.red=r;rgb.green=g;rgb.blue=b;
  sp.name=name;sp.colorType=ColorModel.SPOT;sp.color=rgb;
  var ink=new SpotColor();ink.spot=sp;ink.tint=tint;return ink;
 }
 var grad=d.gradients.add(),wash=new GradientColor();
 grad.gradientStops[0].color=demoInk('PANTONE 7404 C',245,219,89,100);
 grad.gradientStops[1].color=demoInk('PANTONE 1375 C',245,156,54,100);
 wash.gradient=grad;design.pathItems[0].fillColor=wash;
 var solid=d.swatches.add(),base=new RGBColor();base.red=182;base.green=30;base.blue=50;
 solid.name='PANTONE 186 C';solid.color=base;
 design.pathItems[1].fillColor=solid.color;
 rect(design,44,250,12,12,255,255,255);
 rect(design,60,250,12,12,0,0,0);
 // test text

 design.textFrames[0].textRange.characterAttributes.fillColor=demoInk('PMS 123 C',245,181,48,100);
 mock.pathItems[0].fillColor=demoInk('PANTONE 300 C',35,90,140,100);
 demoInk('PANTONE 354 C',0,180,40,100);
 alert('Test artwork only. Choose Design + mockup. Look for 7404 C, 1375 C, 186 C and 123 C. The mockup blue and unused green should be absent.');
 d.selection=null;design.selected=true;mock.selected=true;app.redraw();
 $.global.ProofPressJob='PP1|id=DEMO|company=Pine%20Hollow|title=Building%20sign|product=1|designer=Glen%20(Allen)%20Dannhaeuser|sales=Ruby%20Example|width=96|height=48|factor=12|sides=1|qty=1|material=ACM';
 try{$.evalFile(script);}finally{$.global.ProofPressJob='';}
})();
