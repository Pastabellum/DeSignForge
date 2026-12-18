#target illustrator
(function(){
 var script=File(File($.fileName).parent.fsName+'/ProofPress.jsx');
 if(!script.exists){alert('Keep this test beside ProofPress.jsx.');return;}
 var d=app.documents.add(DocumentColorSpace.RGB,691.2,345.6);
 var first=d.artboards[0].artboardRect;
 d.artboards[0].name='Entrance';
 d.artboards.add([first[0]+730,first[1],first[0]+989.2,first[1]-432]).name='Directory';
 function color(r,g,b){var c=new RGBColor();c.red=r;c.green=g;c.blue=b;return c;}
 var white=color(255,255,255),gold=color(255,198,41),teal=color(0,82,82);
 function panel(x,y,w,h,c){var p=d.pathItems.rectangle(y,x,w,h);p.stroked=false;p.filled=true;p.fillColor=c;}
 function label(x,y,s,size,c){
  var t=d.textFrames.pointText([x,y]);t.contents=s;var a=t.textRange.characterAttributes;
  a.size=size;a.fillColor=c;try{a.textFont=app.textFonts.getByName('Arial-BoldMT');}catch(e){}
 }
 var x=first[0],y=first[1];
 panel(x,y,691.2,345.6,teal);panel(x,y,691.2,10,gold);
 label(x+40,y-83,'P I N E    H O L L O W',23,white);
 label(x+37,y-218,'Main Entry',91,white);
 label(x+40,y-291,'VISITOR PARKING   /   LOT A',23,gold);
 x+=730;
 panel(x,y,259.2,432,teal);panel(x,y,259.2,8,gold);
 label(x+18,y-48,'P I N E   H O L L O W',14,gold);
 label(x+18,y-110,'Directory',40,white);
 var rows=['01    Reception','02    Imaging','03    Laboratory','04    Pharmacy'];
 for(var i=0;i<rows.length;i++){panel(x+18,y-148-i*64,223,1,gold);label(x+18,y-188-i*64,rows[i],20,white);}
 d.selection=null;d.artboards.setActiveArtboardIndex(0);app.redraw();
 alert('Choose All artboards. Each sample uses 1:10 source scale. Expect 32 and 30 square feet total. Both documents are new and unsaved.');
 $.global.ProofPressJob='PP1|id=DEMO|company=Pine%20Hollow|title=Entrance|product=1%20of%202|width=96|height=48|qty=1|sides=1|factor=10\nPP1|id=DEMO|company=Pine%20Hollow|title=Directory|product=2%20of%202|width=36|height=60|qty=2|sides=1|factor=10';
 try{$.evalFile(script);}finally{$.global.ProofPressJob='';}
})();
