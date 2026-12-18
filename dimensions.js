const fs=require('fs'),assert=require('assert')
let code=fs.readFileSync('ProofPress.jsx','utf8').split('\n').slice(1).join('\n');new Function(code)
let render=new Function('layer','app','Justification','X','Y','x','y','L','w','h','var names={Width:"width",Height:"height"},dimensionBlue={},overflow=[],sheet={dim:true,shape:0};'+code.slice(code.indexOf(' function text(name,str'),code.indexOf(' function staff('))+code.split('\n').find(l=>l.includes('function line(l,t'))+'\n'+code.slice(code.indexOf(' if(sheet.dim&&'),code.indexOf(' var values=[w+')))
for(let [width,height] of [[178.3,327.9],[646,100],[2,100],[220,3],[466,420],[100,240]]){
 let lines=[],labels=[]
 let layer={pathItems:{add:()=>({setEntirePath:p=>lines.push(p)})},textFrames:{add(){let t={textRange:{paragraphAttributes:{},characterAttributes:{}},get width(){return this.contents.length*this.textRange.characterAttributes.size*.53},get height(){return this.textRange.characterAttributes.size}};labels.push(t);return t}}}
 render(layer,{},{CENTER:2},80,792,73,174,{w:width,h:height},9.906,18.219)
 assert.equal(lines.length,4)
 for(let i=0;i<2;i++){
 const l=lines[i*2],r=lines[i*2+1],obj=labels[i],cx=obj.left+obj.width/2,cy=obj.top-obj.height/2
 assert.equal(obj.textRange.paragraphAttributes.justification,2)
 assert(Math.abs((l[1][0]+r[0][0])/2-cx)<.01&&Math.abs((l[1][1]+r[0][1])/2-cy)<.01)
 assert(i?l[1][1]>obj.top&&r[0][1]<obj.top-obj.height:l[1][0]<obj.left&&r[0][0]>obj.left+obj.width)
 }}
console.log('6 layout tests passed')
