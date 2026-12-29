// Run with Playwright and Chromium. A local hem-only sample is optional.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');

function part(name,mods='',sides=1,notes=''){
 return '<table class="OPEVPartTable">'+
  '<tr><td colspan="2"><span class="partName">Part 1: '+name+'</span></td></tr>'+
  '<tr><td><div class="tcModInfo"><span>Name: </span>'+name+'<br>'+
  '<span>Width:</span> 72"<br><span>Height:</span> 36"<br><span>Sides:</span> '+sides+'<br></div></td>'+
  '<td><div>'+mods+'</div></td></tr>'+
  '<tr><td class="opevPartTableCell"></td><td class="opevPartTableCell">'+notes+'</td></tr></table>';
}
function product(parts,title='Banner'){
 return '<span id="lblOrderInvoiceNumber">#123</span><span id="lblOrderCompanyName">Example</span>'+
  '<span id="lblQuantity">1</span><span id="lblProductDescription">'+title+'</span>'+parts;
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||chromium.executablePath(),args:['--no-sandbox']});
 try{
  const page=await browser.newPage();
  // Parse saved pages as inert data. Never run their scripts or load their resources.
  await page.route('**/*',route=>route.abort());
  await page.addScriptTag({path:__dirname+'/read.js'});
  const read=html=>page.evaluate(source=>{
   const doc=new DOMParser().parseFromString(source,'text/html');
   const raw=proofData(doc);
   if(!raw.startsWith('PP1|'))throw Error('Unexpected proof format');
   return Object.fromEntries(raw.split('|').slice(1).map(pair=>pair.split('=').map(decodeURIComponent)));
  },html);
  const hem='<span>Hemming Options</span><br>- Left, Right, Top, Bottom, Finishing Type: Banner Tape<br><br>';
  const grommets='<span>Grommet Options</span><br>- Left, Right, Top, Bottom';
  const stock='Banner - 13oz - (Use for Single Sided)';
  const standard={material:'13oz Banner',graphics:'Full Color Print',finish:'Hemmed edges',review:''};
  function check(data,expected){
   for(const [key,value] of Object.entries(expected))assert.equal(data[key],value,key);
  }
  for(const [mods,finish] of [
   [hem,'Hemmed edges'],
   ['',''],
   [hem+'<b>Grommet Options:</b><br>- None','Hemmed edges'],
   [hem+'No Grommets','Hemmed edges'],
   ['Hemming Options: No hems<br>Grommets: No',''],
   [hem+grommets,'Hemmed edges + 24" Spaced Grommets'],
   [grommets+', Size: #2, Qty: 9, Spacing: 18"<br>'+hem,'Hemmed edges + 18" Spaced Grommets'],
   ['Grommets: Standard spacing','24" Spaced Grommets'],
   [grommets+', Edge inset: 1"','24" Spaced Grommets'],
   ['Grommets: Every 12.5 inches','12.5" Spaced Grommets'],
   ['Grommets Every - 18','18" Spaced Grommets'],
   ['Grommet Options - Left, Right, Spacing (in.): 18','18" Spaced Grommets'],
   ['Grommet Options - 18" Spacing','18" Spaced Grommets'],
   ['Grommet Options - Every 18"','18" Spaced Grommets'],
   ['Grommet Spacing (inches): 36','36" Spaced Grommets'],
   ['Grommets: 12″ on center','12" Spaced Grommets'],
   ['Grommets: Every 3 ft','36" Spaced Grommets'],
   ['Grommets - Corners Only','Corner Grommets'],
  ]){
   const data=await read(product(part(stock,mods,1,'Grommets every 8 inches and hems')));
   check(data,{...standard,finish,width:'72',height:'36',sides:'1'});
  }
  check(await read(product(part('Vinyl printed banner - 18 oz - Double Sided',hem+grommets+', Spacing: 16',2))),
   {...standard,material:'18oz Banner',sides:'2',finish:'16" Spaced Grommets'});
  check(await read(product(part('9oz mesh banner',hem,2))),{...standard,material:'9oz Mesh Banner',sides:'2',finish:''});
  check(await read(product(part(stock,'Grommets: Custom spacing'))),{finish:'',review:'Check grommet spacing'});
  check(await read(product(part('Banner Stand'))),{material:'',graphics:'',finish:''});
  check(await read(product(part('ARLON 4500 calendered Vinyl Print'),'Vinyl (Arlon DPF 4500LX)')),
   {title:'Vinyl',material:'calendered vinyl',graphics:'Printed vinyl'});
  check(await read(product(part('Vinyl Print'),'Vinyl - ARLON 4500 - Clear')),
   {title:'Vinyl - Clear',material:'vinyl',graphics:'Printed vinyl'});
  check(await read(product(part('4 mm Coroplast')+part('Arlon 5000 Vinyl Cut - Single Color'),'ARLON5000 - Door sign')),
   {title:'Door sign',material:'4 mm Coroplast',graphics:'Single-color cut vinyl'});
  check(await read(product(part('ORACAL 651 Vinyl Cut'),'Window lettering')),
   {title:'Window lettering',material:'ORACAL 651 vinyl',graphics:'Cut vinyl'});
  console.log('PASS: banner modifiers, alternate stocks, double-sided suppression and vinyl naming');
  if(process.argv[2]){
   check(await read(fs.readFileSync(process.argv[2],'utf8')),{...standard,width:'48',height:'84',sides:'1'});
   console.log('PASS: local hem-only banner sample');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
