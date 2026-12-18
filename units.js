const a=require('assert').strict,fs=require('fs')
let code=fs.readFileSync('ProofPress.jsx','utf8').replace(/^#target illustrator/,'')
new Function(code)
let pref=2,writes=0,app={preferences:{getIntegerPreference(k){a.equal(k,'rulerType');return pref},setIntegerPreference(k,v){a.equal(k,'rulerType');writes++;pref=v}},startupPresetsList:['Print'],documents:{addDocument(name,p,show){a.equal(show,false);a.equal(p.colorMode,'RGB');a.equal(p.units,'mm');pref=0;return {documentColorSpace:'RGB',artboards:[{artboardRect:[0,10,1,0]}]}}}}
const {collect,layout,paired,previewPercent,withUnits,newProof}=new Function('app','DocumentPreset','DocumentColorSpace','alert','return '+code.slice(code.indexOf('(function(){'),code.indexOf('try{withUnits(main)'))+'return {collect,layout,paired,previewPercent,withUnits,newProof};})();')(app,function(){},{RGB:'RGB'},a.fail)
let art=(name,b)=>({name,typename:'RasterItem',geometricBounds:b,parent:{typename:'Layer',name:'Art'}})
let b=[0,720,2160,0],r=art('logo',b),m=art('Mockup',[0,360,720,0]),d={rulerUnits:'mm',selection:[r],pageItems:[r],artboards:[{artboardRect:b,name:'test'}]}
d.artboards.getActiveArtboardIndex=()=>0
for(let f of [undefined,1,10]){
 d.scaleFactor=f
 for(let mode of [0,1,2,3,4]){
 d.selection=mode==4?[r,m]:[r]
 let p=collect(d,mode,1)[0]
 a.equal(p.w,30*(f||1));a.equal(p.h,10*(f||1));a.deepEqual(p.box,b)
 if(mode==4){a.equal(p.mock.w,10*(f||1));a.equal(paired(p.w,p.h,1,1,0,0,p.mock,false).area,layout(p.w,p.h,1,1).area)}
 }}
d.selection=[r,art('CutContour',[0,360,720,0])]
a.equal(collect(d,0)[0].w,100)
let L=layout(300,100,1,1)
a.equal(L.area,'208.333')
for(let n of [1,10]){
 let pct=previewPercent(b,b.map(x=>x*n),L.w/2160)
 a.ok(Math.abs(2160*n*pct/100-L.w)<1e-6)
 a.equal(previewPercent([0,10,0,0],[0,10*n,0,0],.5),50/n)
}
let doc=withUnits(()=>newProof(d,L));a.deepEqual(doc.artboards[0].artboardRect,[0,10,L.W,10-L.H]);a.equal(pref,2)
withUnits(()=>{});a.equal(writes,1)
withUnits(()=>{pref=0;return null});a.equal(pref,2)
a.throws(()=>withUnits(()=>{pref=0;throw Error('failed')}),/failed/);a.equal(pref,2)
console.log('Passed all five collection modes, cut, layout, mockup, copy ratios, units, error and cancel')
