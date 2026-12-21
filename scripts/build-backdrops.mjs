// Procedural set pieces for the Balle Balle room. All dimensions are metres.
// Build once on the server. Only the selected compressed mesh goes to the client.
import {writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
const PI=Math.PI, tau=PI*2, {sin,cos,hypot}=Math, eight=2.4384
const parts=new Map(), gold='d69b39', brass='a36b30', sage='577646'
let seed=2026
function random(){seed=seed*16807%2147483647;return seed/2147483647}
const choice=arr=>arr[Math.floor(random()*arr.length)]
const diff=(a,b)=>a.map((x,i)=>x-b[i])
function normal(a,b){
 const v=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
 const d=hypot(...v)
 return d?v.map(x=>x/d):[0,0,1]
}
// Sample continuous folds and petal surfaces. Join vertices only within a patch.
function patch(color,m,n,point){
 if(!parts.has(color))parts.set(color,{pos:[],norm:[],ix:[]})
 const {pos,norm,ix}=parts.get(color),start=pos.length/3
 const grid=Array.from({length:n+1},(_,j)=>Array.from({length:m+1},(_,i)=>point(i/m,j/n)))
 for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
  const row=grid[j],p=row[i],k=start+j*(m+1)+i
  pos.push(...p)
  norm.push(...normal(diff(row[i+1]||p,row[i-1]||p),diff(grid[j+1]?.[i]||p,grid[j-1]?.[i]||p)))
  if(i<m&&j<n)ix.push(k,k+1,k+m+2,k,k+m+2,k+m+1)
 }
}
function bud(c,x,y,z,r,h=r,d=r,steps=7){
 patch(c,steps,4,(u,v)=>{
  const a=tau*u,b=PI*(v-.5)
  return [x+r*cos(a)*cos(b),y+h*sin(b),z+d*sin(a)*cos(b)]
 })
}
function box(c,x,y,z,w,h,d){
 const size=[w,h,d]
 for(let i=0;i<3;i++)for(const t of [-1,1])
  patch(c,1,1,(u,v)=>[x,y,z].map((k,j)=>k+size[j]*(j===i?t/2:j===(i+1)%3?u-.5:v-.5)))
}
function frame(w,h){
 for(const i of [-1,1]){
  const x=i*(w/2-.038)
  box('504338',x,.009,-.046,.38,.018,.41)
  box(brass,x,h/2,-.065,.035,h,.035)
 }
 box(brass,0,h-.025,-.065,w,.04,.04)
}
function cloth(w,h,c,folds=20){
 patch(c,folds*12,23,(u,v)=>{
  const a=tau*(folds*u+.15*sin(28*u+v*2)+.14*sin(u*51)*(1-v))
  return [(u-.5)*(w-.024*(1-v)),.009+v*(h-.01)+.006*sin(a)*(1-v),
   .014+(.034+.012*v)*cos(a)+.009*sin(2*a+u*9)+.024*(1-v)**8]
 })
}
const blush=['f1939c','ffddd2','ed979b','ffc8c2','e47e8b','ffe1d7','f9b3b6']
const white=['fffaf1','fffcf8','fff8ee','f7f5e9','f5eadf']
function rose(x,y,z,r,palette){
 const a=random()*tau,c=choice(palette),tilt=random()*.52-.26
 // Cupped, overlapping whorls turn inward toward the heart.
 for(let i=0;i<3;i++){
  const phase=a+i*2.4,R=r*[1,.72,.39][i],petals=6-i
  patch(c,petals*4,3,(s,t)=>{
   const u=tau*s+phase+t*.43,flute=cos(s*tau*petals)
   const size=R*(.24+.72*t+.075*flute*t)
   return [x+size*cos(u),y+size*sin(u),z+r*(.06*i+.68*sin(t*1.75)-.14*t**5+.095*flute*t+.02*sin(3*u))+tilt*size*cos(u)]
  })
 }
 bud(palette===white?'e4c69b':'df777c',x,y,z+.67*r,.17*r,.17*r,.19*r,5)
}
function leaf(x,y,z,r,a){
 patch(choice([sage,'779055','406347','91a075']),2,4,(u,v)=>{
  const t=r*v,k=(u-.5)*r*.63*sin(PI*v)
  return [x+cos(a)*t-sin(a)*k,y+sin(a)*t+cos(a)*k,z+.035*sin(PI*v)-.02*Math.abs(u-.5)]
 })
}
function wall(palette){
 frame(eight,eight)
 box(palette===white?'d8cfc2':'c37a7b',0,eight/2,.008,eight,.995*eight,.074)
 for(let j=0;j<21;j++)for(let i=0;i<20;i++){
  const x=(i+.33+.33*(j%2)+.26*(random()-.5))*eight/20-eight/2
  const y=.101+j*(eight-.202)/20+.022*(random()-.5)*sin(PI*j/20),z=.052+.043*random()
  if(palette===white&&random()<.24){
   for(let k=0;k<7;k++){
    const a=k*tau/6,dist=k===6?0:.049
    bud(choice(white),x+dist*cos(a),y+dist*sin(a),z+(k===6?.042:.017),.041,.041,.038,6)
   }
  }else rose(x,y,z,.078+.022*random(),palette)
 }
}
function marigolds(){
 frame(eight,eight);cloth(eight,eight,'ffdf9c')
 for(let i=0;i<16;i++){
  const x=(i-7.5)*.151
  for(let j=0;j<39;j++){
   const col=(i+Math.floor(j/5))%2?['f66b06','f78a0e','ec5604']:['ffcb12','ffac07','ffdd35']
   const y=eight-(j+.53)*.062,a=random()*tau
   patch(choice(col),12,6,(s,t)=>{
    const u=tau*s+a,v=PI*(t-.5),r=.048*(1+.16*sin(u*5+v*4)+.05*cos(3*v))
    return [x+r*cos(v)*cos(u),y+.044*sin(v),.119+r*cos(v)*sin(u)]
   })
  }
 }
}
function mirror(){
 frame(eight,eight);cloth(eight,eight,'075448',24)
 box('881435',0,2.296,.096,2,.20,.014)
 for(const y of [2.211,2.386])box(gold,0,y,.108,2,.012,.01)
 for(let i=-6;i<=6;i++){
  const x=i*.149
  for(let j=0;j<10;j++){
   const a=j*tau/10
   bud(j%2?'ec563c':gold,x+.051*cos(a),2.3+.051*sin(a),.114,.013,.013,.009)
  }
  bud(gold,x,2.3,.118,.038,.038,.014)
  bud('cee4e7',x,2.3,.127,.029,.029,.011,10)
 }
 for(let i=-4.5;i<=4.5;i++){
  const x=i*.211,length=.84
  box(gold,x,2.18-length/2,.103,.004,length,.003)
  for(let j=0;j<7;j++){
   const y=2.12-j*.126
   bud(gold,x,y,.11,.036,.036,.008,10)
   bud('cee4e7',x,y,.118,.027,.027,.006,10)
   bud(gold,x,y-.06,.112,.01)
  }
  bud(gold,x,1.34,.11,.022)
  patch(i%2?'de492d':'ffb52c',12,3,(u,v)=>[x+.031*cos(tau*u)*(1-v),1.23+.11*v,.11+.031*sin(tau*u)*(1-v)])
 }
}
function lights(){
 const w=3.048
 frame(w,w);cloth(w,w,'fff2d8',26)
 // The top valance gathers into two soft scallops.
 for(const side of [-1,1])patch('ffedcf',80,35,(u,v)=>{
  const fall=sin(PI*u)**.75,fold=tau*6*v
  return [side*u*w/2,w-.03-.16*v-fall*(.04+.43*v+.026*cos(fold)),.14+.08*fall+.025*sin(fold)]
 })
 for(let i=0;i<10;i++){
  const x=(i-4.5)*.307
  box('edce9e',x,1.53,.089,.002,2.99,.002)
  for(let j=0;j<30;j++){
   const y=.083+j*.1+.018*sin(i)
   bud('f7ae3d',x,y,.093,.015,.021,.014,6)
   bud('fff4a8',x,y,.102,.012,.016,.012,6)
  }
 }
}
function jhoola(){
 frame(eight,eight);cloth(eight,eight,'fff5e4')
 for(const dir of [-1,1]){
  for(let j=0;j<17;j++){
   const t=j/16,x=dir*(1.02+.026*sin(t*9)),y=2.25-1.76*t
   leaf(x,y,.126,.16,random()*tau)
   rose(x,y,.14,.067,j%3?white:blush)
  }
  for(let i=0;i<4;i++)for(let j=0;j<33;j++){
   const t=j/32,x=dir*(.93-t*.93),y=2.25-.36*(1-(1-t)**2)-.08*i
   bud(j%8===4?'ee7d87':choice(white),x,y,.119+i*.015,.022,.024,.023,6)
  }
  for(let k=0;k<47;k++){
   const t=k/46,x=dir*(1.16-t*(dir===1?.57:.98)),y=2.22+.079*sin(k*2.4)
   leaf(x,y,.137,.16,random()*tau)
   rose(x,y,.173+random()*.04,.066+.036*random(),k%4?blush:white)
  }
 }
}
const models={marigold:marigolds,mirror,nikkah:()=>wall(white),blush:()=>wall(blush),lights,jhoola}
function encode(){
 const primitives=[],chunks=[],doc={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,translation:[0,0,0]}],meshes:[{primitives}],buffers:[],bufferViews:[],accessors:[],materials:[]}
 let length=0,triangles=0
 const lo=[Infinity,Infinity,Infinity],hi=lo.map(v=>-v)
 function attribute(values,index=false,position=false){
  const data=Buffer.from(new (index?Uint32Array:Float32Array)(values).buffer)
  const bufferView=doc.bufferViews.push({buffer:0,byteLength:data.length,byteOffset:length})-1
  length+=data.length;chunks.push(data)
  const acc={bufferView,componentType:index?5125:5126,count:index?values.length:values.length/3,type:index?'SCALAR':'VEC3'}
  if(position){
   acc.min=[Infinity,Infinity,Infinity];acc.max=acc.min.map(v=>-v)
   values.forEach((v,i)=>{const d=i%3;v=Math.fround(v);acc.min[d]=Math.min(acc.min[d],v);acc.max[d]=Math.max(acc.max[d],v);lo[d]=Math.min(lo[d],v);hi[d]=Math.max(hi[d],v)})
  }
  return doc.accessors.push(acc)-1
 }
 for(const [hex,{pos,norm,ix}] of parts){
  const silver=hex==='cee4e7',metal=silver||hex===brass||hex===gold
  const rgb=hex.match(/../g).map(v=>(parseInt(v,16)/255)**2.2)
  const material=doc.materials.push({name:hex,pbrMetallicRoughness:{baseColorFactor:[...rgb,1],metallicFactor:metal?.55:0,roughnessFactor:silver?.13:metal?.4:.83}})-1
  primitives.push({attributes:{POSITION:attribute(pos,false,true),NORMAL:attribute(norm)},indices:attribute(ix,true),material})
  triangles+=ix.length/3
 }
 doc.buffers.push({byteLength:length})
 let json=JSON.stringify(doc)
 json=json.padEnd(Math.ceil(json.length/4)*4)
 const words=(...ns)=>Buffer.from(new Uint32Array(ns).buffer)
 const glb=Buffer.concat([words(0x46546c67,2,28+json.length+length,json.length,0x4e4f534a),Buffer.from(json),words(length,0x004e4942),...chunks])
 return {glb,bounds:[lo,hi],triangles}
}
for(const [name,build] of Object.entries(models)){
 parts.clear();build()
 const {glb,bounds,triangles}=encode()
 const key='set-'+name
 writeFileSync(new URL('../public/studio/room-asset-'+key+'.glb.gz',import.meta.url),gzipSync(glb,{level:6}))
 console.log(JSON.stringify({key,bounds,triangles}))
}
