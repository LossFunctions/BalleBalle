// npm run test:composition — no browser, GPU, network or payment credentials.
import {strict as assert} from 'node:assert'
import {readFileSync as read,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Script} from 'node:vm'
import {performance} from 'node:perf_hooks'
const file=s=>new URL('../public/studio/'+s,import.meta.url)
const room=read(file('room.html'),'utf8').split('<script>')[1].split('</script>')[0]
const shop=read(file('storefront.js'),'utf8')
new Script(room)
new Script(shop)
const json=(s,key)=>JSON.parse(s.split('const '+key+'=')[1].split('\n')[0].replace(/;$/,''))
const models=json(room,'catalog'),kits=json(shop,'kits'),standard=json(shop,'standard')
const plan=room.split('/* Small WebGL')[0]
const support=room.slice(room.indexOf('function previewSupports('),room.indexOf('function showFallback('))
const {layout,studioModels,fitComposition,previewSupports}=new Script(plan+'\n'+support+'\n({layout,studioModels,fitComposition,previewSupports})').runInNewContext()
const index=studioModels(models)
const build=cart=>{const scene=layout(models,cart);previewSupports(scene);return scene}
const drum=o=>index.get(o.key).step==='dhol'
const pad=o=>o.key.startsWith('pillow-')||o.key.startsWith('full-cushion-set')
const floor=o=>drum(o)||pad(o)||index.get(o.key).step==='add-ons'
const byKey=(scene,k)=>scene.objects.filter(o=>o.key===k)
const pos=(scene)=>scene.objects.map(o=>[o.key,...o.p,o.r])
const sample={'single-ivory':1,'six-cushions':1}
const solo=build(sample),pair=build({...sample,'single-ivory':2})
const one=solo.objects.find(drum)
assert.equal(one.p[0],0)
assert.equal(solo.objects.filter(pad).length,5)
assert(solo.objects.filter(pad).every(o=>o.p[2]<one.p[2]))
const two=pair.objects.filter(drum)
assert(two[0].p[0]<-.4&&two[1].p[0]>.4&&two[0].p[0]===-two[1].p[0])
const seated=build({...sample,'cane-bench':1,'garland-1':1})
assert.equal(seated.objects.filter(o=>pad(o)&&o.p[1]>.40).length,3)
assert.equal(byKey(seated,'garland-1')[0].p[0],0)
assert.equal(byKey(seated,'cane-bench')[0].p[0],0)
assert.deepEqual(pos(build(sample)),pos(solo))
assert.equal(byKey(build({'garland-1':1}),'backdrop-style-1')[0].color[3],.35)
assert.equal(byKey(build({'garland-1':1,'backdrop-style-2':1}),'backdrop-style-1').length,0)
assert.equal(byKey(build(standard),'pillow-red').length,2)
// Independent projection of all eight corners using the live shader's perspective.
function project(obj,view,aspect){
  const {p,r,scale}=obj,b=index.get(obj.key).bounds
  const {angle:a,elevation:e,origin,distance}=view
  const c=Math.cos(r),s=Math.sin(r),ca=Math.cos(a),sa=Math.sin(a),ce=Math.cos(e),se=Math.sin(e)
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity
  for(let j=0;j<8;j++){
    const x=b[j&1][0]*scale[0],y=b[j>>1&1][1]*scale[1]+p[1]-origin[1],z=b[j>>2&1][2]*scale[2]
    const xx=p[0]-origin[0]+c*x+s*z,zz=p[2]-origin[2]-s*x+c*z
    const v=xx*sa+zz*ca,d=distance-ce*v-se*y
    assert(d>.01)
    const u=3.52*(xx*ca-zz*sa)/d,w=3.52*aspect*(ce*y-se*v)/d
    x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,w);y1=Math.max(y1,w)
  }
  return {x0,x1,y0,y1}
}
function overlap(a,b){
  return Math.max(0,Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0))*Math.max(0,Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0))/((a.x1-a.x0)*(a.y1-a.y0))
}
let checked=0,worst=0
function inspect(cart){
  const scene=build(cart),objects=scene.objects
  const reversed=Object.fromEntries(Object.entries(cart).reverse())
  assert.deepEqual(pos(scene),pos(build(reversed)))
  const {angle,elevation}=scene.viewing||{angle:0,elevation:.18}
  assert.equal(objects.filter(drum).length,Object.entries(cart).reduce((sum,[k,q])=>sum+(index.get(k).step==='dhol'?q:0),0))
  assert.equal(objects.filter(o=>o.key.startsWith('pillow-')).length,(cart['six-cushions']||0)*5)
  for(const aspect of [.82,1.3,1.54,1.96]){
    const margin=objects.some(o=>o.color?.[3]<1)?.15:0
    const controls=Math.max(0,48/(aspect===1.96?320:aspect===1.54?390:640)-.043)
    const view=fitComposition(objects,index,aspect,angle,elevation,margin,controls)
    const frames=objects.map(o=>project(o,view,aspect))
    for(const [i,b] of frames.entries()){
      assert(b.x0>=-.915&&b.x1<=.915-2*controls&&b.y0>=-.901&&b.y1<=.901-2*margin,'clipped '+objects[i].key+' '+JSON.stringify(cart))
      if(!drum(objects[i]))continue
      for(const [j,other] of objects.entries()){
        if(i===j||!floor(other)||other.p[2]<objects[i].p[2]-.001)continue
        const ratio=overlap(b,frames[j])
        worst=Math.max(worst,ratio)
        assert(ratio<.20,'obscured '+objects[i].key+' by '+other.key+' '+ratio+' '+JSON.stringify(cart))
      }
    }
    checked++
  }
}
const cases=[standard,...Object.values(kits),{'garland-1':1},{'single-ivory':1,'double-mixed':1,'mirror-festival':2,'six-cushions':2,'tufted-bench':2,'white-folding-chair':2,'full-cushion-set--pink':6}]
for(const id of ['single-ivory','double-mixed','mirror-festival'])for(const n of [1,2,3,4])
for(const pillows of [0,1,2])for(const seats of [0,1,2])for(const floorCount of [0,1,2,4,6])
for(const variant of [0,1,2]){
  const items={[id]:n}
  if(pillows)items['six-cushions']=pillows
  if(seats)items['tufted-bench']=seats
  if(floorCount)items['full-cushion-set--blue']=floorCount
  if(variant)items['garland-5--orange']=variant
  if(variant===2)Object.assign(items,{'backdrop-style-1':1,'curtain-set--ivory':1,'white-folding-chair':2})
  cases.push(items)
}
for(const c of cases)inspect(c)
console.log('PASS',cases.length,'carts,',checked,'views. Worst foreground overlap with a drum:',(100*worst).toFixed(1)+'%')
const times=[]
for(let i=0;i<1500;i++){
  const start=performance.now(),scene=build(cases[i%cases.length])
  fitComposition(scene.objects,index,1.54,0,.32)
  times.push(performance.now()-start)
}
times.sort((a,b)=>a-b)
console.log('Layout + framing only, ms. Median',times[750].toFixed(3),'p95',times[1425].toFixed(3))
if(existsSync(file('room-light-single-ivory.glb.gz'))){
  const keys=new Set([...solo.objects,...build({...sample,'full-cushion-set--pink':2,'garland-5--yellow':1}).objects].map(o=>o.key))
  function sizes(list){
    const result=[0,0]
    for(const key of list){
      const src=file('room-asset-'+key+'.glb.gz'),light=file('room-light-'+key+'.glb.gz')
      const raw=read(src)
      result[0]+=raw.length
      const display=existsSync(light)?read(light):raw
      result[1]+=display.length
      const bytes=gunzipSync(display)
      assert.equal(bytes.readUInt32LE(8),bytes.length)
    }
    return result
  }
  console.log('Single dhol + five pillows, bytes',sizes(solo.objects.map(o=>o.key)))
  console.log('With marigold, guide and two matching cushions, unique bytes',sizes(keys))
}
