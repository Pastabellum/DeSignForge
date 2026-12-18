const vm=require('vm'),fs=require('fs'),assert=require('assert')
const read=n=>fs.readFileSync(n+".jsx","utf8").replace(/^#target[^\n]*\n/,'')
const save=read('Save Symbol').replace('alert((function(){','(function(){').replace('}()));','}());')
const files=new Map(), dirs=new Set(['/docs','/user/Adobe/Adobe Illustrator 30 Settings/en_US/x64','/tmp'])
let refuse=false,last=null
function Folder(p){return {fsName:p,toString:()=>p,get exists(){return dirs.has(p)},get name(){return p.split('/').pop()},get parent(){return Folder(p.slice(0,p.lastIndexOf('/')))},create(){dirs.add(p);return true}}}
Folder.myDocuments=Folder('/docs');Folder.userData=Folder('/user');Folder.temp=Folder('/tmp')
function File(p){return {fsName:p,name:p.split('/').pop(),get exists(){return files.has(p)},get length(){return files.get(p)?.length},copy(x){if(refuse)return false;files.set(x,files.get(p));return true},remove(){return files.delete(p)},open(m){return m=='w'||files.has(p)},read(){return files.get(p)},write(s){files.set(p,s);return true},close(){}}}
function group(){
 const g={pageItems:[],placedItems:[],remove(){g.removed=true},typename:'GroupItem'}
 g.placedItems.add=()=>{let i={visibleBounds:[0,90,80,0],translate(x,y){this.offset=[x,y]},move(){this.moved=true},embed(){g.placedItems.length=0;g.pageItems.push({name:'paths'});this.embedded=true}};g.placedItems.push(i);last=i;return i};return g
}
function make(file){
 const symbols=file?JSON.parse(files.get(file.fsName)):[]
 symbols.add=()=>{let ref={typename:"Symbol"};symbols.push(ref);return ref}
 let layers=[{visible:true,locked:false,groupItems:{add:group}}];layers.add=()=>{let item={placedItems:[],groupItems:{add:group},remove(){layers.shift()}};layers.unshift(item);return item}
 let d={symbols,placedItems:[],layers,activeLayer:layers[0],documentColorSpace:'RGB',views:[{centerPoint:[100,100]}],save(){files.set(file.fsName,JSON.stringify(symbols))},saveAs(f){file=f;this.save()},activate(){app.activeDocument=this},close(){},symbolItems:{add(sym){if(sym.invalid)throw Error("Invalid instance");return {typename:"SymbolItem",symbol:sym,visibleBounds:[0,100,100,0],resize(){},remove(){},duplicate(layer){let def={...sym};src.symbols.push(def);return {symbol:def,remove(){}}}}}},imageCapture(f){files.set(f.fsName,'preview')}}
 return d
}
let app={version:'30.8',locale:'en_US',documents:[],open(f){let x=make(f);x.activate();return x}}
app.documents.add=()=>{let d=make();d.activate();return d}
let ctx={app,Folder,File,SaveOptions:{},ElementPlacement:{},DocumentColorSpace:{RGB:'RGB'},IllustratorSaveOptions:function(){},ImageCaptureOptions:function(){},UserInteractionLevel:{},alert(){}}
let run=(script)=>vm.runInNewContext(script,ctx,{timeout:1500})
const req=o=>run(save.replace('/*STUDIO_REQUEST*/null',JSON.stringify(o)))
let folder=req({folderOnly:true}).split('|')[1]
const pack=folder+'/Client.ai'
assert.equal(req({create:true,library:'Client'}),'CREATED|'+pack)
assert.equal(files.get(pack),'[]')
assert.match(req({create:true,library:'Client'}),/already exists/)
for(let library of ['My Signs','..','bad%logo','bad/logo','con','file.ai'])assert.match(req({create:true,library}),/^Error/)
let src=make();src.activate();app.documents.push(src)
assert.match(req({check:true}),/Select one/)
src.selection=[{geometricBounds:[0,12,12,0],duplicate(){assert.equal(app.activeDocument,src);return {typename:'PathItem'}}}]
const add=(name,library='Client',art=null)=>req({name,library,art,folder})
assert.match(add('Logo'),/^Saved/)
assert.match(add('Logo'),/already exists/)
assert.match(add('Bolt','My Symbols'),/^Saved/)
files.set('/brand.ai','graphic')
assert.match(add('Alternate','Client','/brand.ai'),/^Saved/)
assert(last.embedded)
assert.equal(app.activeDocument,src)
refuse=true;assert.match(add('Third'),/back up/);refuse=false
assert.deepEqual(JSON.parse(files.get(pack)).map(s=>s.name),['Logo','Alternate'])
const dir='/docs/SignForge/Index7/'+'a'.repeat(64)
files.set('/docs/SignForge/index-request7.txt',['Symbols',pack,dir].join('\n'))
assert.match(run(read('Index Library')),/^Indexed 2/)
assert.deepEqual(files.get(dir+'/items.txt').split('\n').slice(1),['Logo','Alternate'])
assert(files.has(dir+'/0.png')&&files.has(dir+'/1.png'))
src.symbols.push({name:'Logo',brand:'other'})
files.set('/docs/SignForge/preset5.txt',['Symbols','Logo',pack,'0'].join('\n'))
assert.match(run(read('Apply Preset')),/^OK Logo \(2\)/)
assert.equal(src.symbols[0].brand,'other');assert.equal(src.symbols[1].name,'Logo (2)')
assert.equal(JSON.parse(files.get(pack))[0].name,'Logo')
for(let embed of [false,true]){
 let result=run(read('Place Artwork').replace('/*ART_REQUEST*/null',JSON.stringify({file:'/brand.ai',embed})))
 assert.match(result,/^OK/);assert.strictEqual(!!last.embedded,embed);assert.equal(!!last.moved,!embed);assert.deepEqual(last.offset,[60,55])
}
console.log('Native file creation, validation, duplicate names, backups, separate symbol previews, cross-client collisions, linked and embedded artwork passed')
const brushNames=['3 pt. Round','10 pt. Round','5 pt. Flat','Touch Calligraphic Brush','Charcoal - Pencil',"Cat's Tongue",'Leather Seam']
let brushes=brushNames.map(name=>({name,typename:'Brush'}))
let original=files.get(pack)
app.open=f=>{let d=make(f);d.brushes=brushes;d.symbols.splice(0,0,...brushes);d.symbols.push({name:'Broken',typename:'Symbol',invalid:true},{name:'Leather Seam',typename:'Symbol'});d.imageCapture=()=>{throw Error('Preview unavailable')};return d}
let result=run(read('Index Library'))
assert.match(result,/Indexed 3 Symbols.*8 skipped.*3 without previews/)
assert.deepEqual(files.get(dir+'/items.txt').split('\n').slice(1),['Logo','Alternate','Leather Seam'])
assert.equal(files.get(pack),original)
assert(brushNames.every(n=>files.get(dir+'/report.txt').includes('Skipped Brush   /   '+n)))
app.open=f=>{let d=make(f);d.brushes=brushes;d.symbols.splice(0,2,...brushes);return d}
assert.match(run(read('Index Library')),/^Indexed 0 Symbols.*7 skipped/)
assert.equal(files.get(dir+'/items.txt').trim(),'VerifiedSymbols2\t'+original.length)
console.log('All seven brush names rejected by type. Valid symbol with matching name retained. Source unchanged.')
const lib={brushes:brushNames,items:['Logo','Alternate']}
for (let mix of [false,true]){
 app.open=f=>{let d=make(f);d.brushes=lib.brushes.map(name=>({name,typename:'Brush'}));d.symbols.splice(0,2,...lib.items.map(name=>({name,typename:'Symbol'})));if(mix)d.symbols.push(...d.brushes);return d}
 console.log(run(read('Index Library')))
 assert.deepStrictEqual(files.get(dir+'/items.txt').split('\n').slice(1),lib.items)
}
