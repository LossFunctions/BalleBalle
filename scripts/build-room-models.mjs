// Produce small room-view models at build time. Standalone product inspection
// continues to load the original full-resolution GLB. No decoder ships to the page.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {MeshoptSimplifier as simplify} from 'meshoptimizer'
import sharp from 'sharp'
import {strict as assert} from 'node:assert'
const root=new URL('../public/studio/',import.meta.url)
const path=name=>new URL(name,root)
const source=readFileSync(path('room.html'),'utf8')
const rows=JSON.parse(source.split('const catalog=')[1].split('\n')[0].replace(/;$/,''))
const roomModel=key=>/^(single-ivory|double-mixed|mirror-festival|full-cushion-set--|pillow-|garland-|.*bench-cloth|set-|tufted-bench|cane-bench|(?:gathered--)?curtain-set--)/.test(key)
const components={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}
const types={5126:Float32Array,5125:Uint32Array,5123:Uint16Array}
await simplify.ready
const report=[]
async function reduce(key,compressed){
  const original=gunzipSync(compressed)
  const end=20+original.readUInt32LE(12)
  const doc=JSON.parse(original.toString('utf8',20,end))
  const sourceViews=doc.bufferViews,sourceAccessors=doc.accessors
  const bytes=i=>{
    const view=sourceViews[i]
    assert(!view.byteStride)
    const start=end+8+(view.byteOffset||0)
    return original.subarray(start,start+view.byteLength)
  }
  const read=i=>{
    const a=sourceAccessors[i],b=bytes(a.bufferView),T=types[a.componentType]
    return new T(b.buffer,b.byteOffset+(a.byteOffset||0),a.count*components[a.type])
  }
  const chunks=[]
  doc.bufferViews=[];doc.accessors=[]
  let length=0,before=0,after=0
  const append=b=>{
    const pad=(4-b.length%4)%4
    const i=doc.bufferViews.push({buffer:0,byteOffset:length,byteLength:b.length})-1
    chunks.push(b,Buffer.alloc(pad));length+=b.length+pad
    return i
  }
  const attribute=(array,type,componentType=5126,bounds=false)=>{
    const count=array.length/components[type]
    const entry={bufferView:append(Buffer.from(array.buffer,array.byteOffset,array.byteLength)),componentType,count,type}
    if(bounds){
      entry.min=[Infinity,Infinity,Infinity];entry.max=[-Infinity,-Infinity,-Infinity]
      for(let i=0;i<array.length;i++){
        const j=i%3
        entry.min[j]=Math.min(entry.min[j],array[i]);entry.max[j]=Math.max(entry.max[j],array[i])
      }
    }
    return doc.accessors.push(entry)-1
  }
  for(const item of doc.images||[]){
    const raw=bytes(item.bufferView)
    const size=key.includes('bench-cloth')||key.startsWith('pillow-')?768:640
    const image=await sharp(raw).resize({width:size,height:size,fit:'inside',withoutEnlargement:true}).webp({quality:85,effort:2}).toBuffer()
    if(image.length<raw.length){
      item.bufferView=append(image);item.mimeType='image/webp'
    }else item.bufferView=append(raw)
  }
  for(const mesh of doc.meshes)for(const p of mesh.primitives){
    const a=p.attributes,pos=read(a.POSITION),n=read(a.NORMAL),uv=a.TEXCOORD_0==null?null:read(a.TEXCOORD_0)
    const old=Uint32Array.from(read(p.indices))
    before+=old.length/3
    let indices=old
    if(old.length>1600*3){
      const stride=uv?5:3,attributes=new Float32Array(pos.length/3*stride)
      for(let i=0;i<pos.length/3;i++){
        for(let j=0;j<3;j++)attributes[i*stride+j]=n[i*3+j]
        if(uv){attributes[i*stride+3]=uv[2*i];attributes[i*stride+4]=uv[2*i+1]}
      }
      const weights=uv?[.02,.02,.02,.11,.11]:[.02,.02,.02]
      const target=Math.max(1100,Math.floor(old.length/3*(key.startsWith('garland-')?.17:.29)))*3
      const [smaller]=simplify.simplifyWithAttributes(old,pos,3,attributes,stride,weights,null,target,.009,['Regularize'])
      if(smaller.length>0)indices=smaller
    }
    const [remap,count]=simplify.compactMesh(indices)
    assert(count>0&&indices.length%3===0&&indices.every(i=>i<count),key)
    after+=indices.length/3
    for(const [name,id] of Object.entries(a)){
      const input=read(id),type=sourceAccessors[id].type,stride=components[type]
      const data=new Float32Array(count*stride)
      const q=name==='POSITION'?8192:name==='TEXCOORD_0'?16384:512
      for(let i=0;i<remap.length;i++){
        const dst=remap[i]
        if(dst>=count)continue
        for(let k=0;k<stride;k++)data[dst*stride+k]=Math.round(input[i*stride+k]*q)/q
      }
      a[name]=attribute(data,type,5126,name==='POSITION')
    }
    p.indices=count<=65535?attribute(Uint16Array.from(indices),'SCALAR',5123):attribute(indices,'SCALAR',5125)
  }
  doc.buffers=[{byteLength:length}]
  const meta=Buffer.from(JSON.stringify(doc))
  const n=Math.ceil(meta.length/4)*4
  const words=(...v)=>Buffer.from(new Uint32Array(v).buffer)
  const glb=Buffer.concat([words(0x46546c67,2,28+n+length,n,0x4e4f534a),meta,Buffer.alloc(n-meta.length,32),words(length,0x004e4942),...chunks])
  assert.equal(glb.length,glb.readUInt32LE(8))
  const small=gzipSync(glb,{level:5})
  report.push({key,original:compressed.length,compact:Math.min(small.length,compressed.length),before,after:small.length<compressed.length?after:before})
  return small.length<compressed.length?small:compressed
}
for(const row of rows){
  const key=row.key
  if(!roomModel(key))continue
  const src=path('room-asset-'+key+'.glb.gz')
  assert(existsSync(src),'Missing original model '+key)
  const bytes=await reduce(key,readFileSync(src))
  writeFileSync(path('room-light-'+key+'.glb.gz'),bytes)
}
console.log('Room previews:',report.length,'models,',report.reduce((a,b)=>a+b.compact,0),'bytes')
