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
 d.selection=null;design.selected=true;mock.selected=true;app.redraw();
 $.global.ProofPressJob='PP1|id=DEMO|company=Pine%20Hollow|title=Building%20sign|product=1|designer=Glen%20(Allen)%20Dannhaeuser|sales=Ruby%20Example|width=96|height=48|factor=12|sides=1|qty=1|material=ACM';
 try{$.evalFile(script);}finally{$.global.ProofPressJob='';}
})();
