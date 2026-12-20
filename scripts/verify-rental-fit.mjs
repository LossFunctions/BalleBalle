// No network, renderer, browser or checkout credentials needed.
import {strict as assert} from 'node:assert'
import {readFileSync as read,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Script} from 'node:vm'
const dir=new URL('../public/studio/',import.meta.url)
const src=name=>read(new URL(name,dir),'utf8')
const html=src('index.html'),site=src('storefront.js')
const embedded=name=>src(name+'.html').split('<script>')[1].split('</script>')[0]
const room=embedded('room'),collection=embedded('collection')
for(const script of [site,room,collection])new Script(script)
const parse=(s,k)=>JSON.parse(s.split('const '+k+'=')[1].split('\n')[0].replace(/;$/,''))
const kits=parse(site,'kits'),standard=parse(site,'standard'),stock=parse(site,'stock'),previews=parse(site,'previews'),models=parse(room,'catalog')
const layout=new Script(room.split('/* Small WebGL')[0]+'\nlayout').runInNewContext()
const points=new Script(collection.slice(collection.indexOf('function fitNoorTable'),collection.indexOf('async function inflateGLB'))+'\nfitNoorTable').runInNewContext()
const piece=(start,end)=>site.slice(site.indexOf(start),site.indexOf(end,site.indexOf(start)+1))
const obj=JSON.parse(JSON.stringify(stock))
const render=new Script([
  piece('const catalog=','let heroInView'),
  piece('const cost=','const ic='),
  piece('const looks=','let galleryPart='),
  piece('function variantLabel','function stepper'),
  piece('function rentalUnit','function productPhoto'),
  piece('const roomNotes=','function openGallery'),
  piece('const placements=','window.bbStudio='),
  piece('function dayFour','function dateView'),
  '({showPack,physicalCounts,placements,cost,requestText,rows})'
].join('\n'))
let panel
const ctx={kits,standard,stock:obj,previews,bag:{},method:'pickup',selectedKit:'standard',
  show:(title,body)=>{panel=body},media:()=>'',photoClass:()=>'',act:(action,label)=>'<button data-act="'+action+'">'+label+'</button>',stepper:()=>''}
const ui=render.runInNewContext(ctx)
const expected={rang:[4,5,4,22],emerald:[4,5,6,22],blush:[4,5,4,22],saffron:[4,5,6,24],gulab:[0,5,4,0],noor:[4,5,6,16],standard:[2,10,6,10]}
assert.equal(Object.keys(stock).length,58)
assert(html.includes('storefront.js?v=fit-3')&&site.includes('.html?v=fit-3'))
for(const [key,cart] of Object.entries({...kits,standard})){
 const view=key==='standard'?standard:ui.placements['included-'+key].items
 assert.deepEqual({...view},cart)
 assert.deepEqual(Object.values(ui.physicalCounts(view)),expected[key])
 assert(Object.keys(view).every(k=>Object.hasOwn(stock,k)))
 const built=layout(models,view)
 assert(built.objects.every(x=>x.p.every(Number.isFinite)))
 assert(!built.objects.some(o=>/^(umbrella|hanging|thaal|mehndi|dholki)/.test(o.key)))
 const panels=built.objects.filter(o=>o.key.includes('curtain-set--'))
 assert.equal(panels.length,expected[key][0])
 assert.equal(built.objects.filter(o=>o.key.startsWith('pillow-')).length,expected[key][1])
 assert.equal(built.objects.filter(o=>o.key.startsWith('full-cushion-set')).length,expected[key][2])
 if(key==='noor')assert.equal(panels.map(o=>o.key.split('--').at(-1)).join(','),'dark-red,dark-blue,dark-blue,dark-red')
 ctx.bag={}
 ui.showPack(key)
 assert(panel.includes('What you get')&&panel.includes('rental3d')&&!panel.includes('undefined'))
 assert(panel.includes('$'+ui.cost(view).toLocaleString('en-US')))
 ctx.bag={...view}
 const email=ui.requestText('2026-12-30')
 assert(email.includes('2027-01-02'))
 assert(!/umbrella|thaal|custom sign|dholki sign|flower wall/i.test(email))
 assert(email.includes(expected[key][1]+' filled pillows'))
 assert(!/amazon\.com|etsy\.com|supplier|wholesale/i.test(panel))
 console.log(key,expected[key].join('/'),'·',ui.cost(view),'USD')
}
for(const key of ['saffron','emerald']){
 const staged=layout(models,{...kits[key],...previews[key]})
 const canopies=staged.objects.filter(o=>o.key.startsWith('hanging--'))
 assert.equal(canopies.length,key==='saffron'?3:2)
 if(key==='emerald')assert(Math.abs(canopies[0].p[0]+1.32)<.001)
 else assert.equal(canopies[1].key,'hanging--umbrella-1')
}
const catalog=parse(collection,'catalog')
for(const [sign,w,h] of [['mehndi',75.6,15.5],['dholki',45.8,21.4]]){
 const {bounds:[lo,hi]}=catalog.find(e=>e.key===sign)
 assert(Math.abs((hi[0]-lo[0])/.0254-w)<.06&&Math.abs((hi[1]-lo[1])/.0254-h)<.06)
}
const files=parse(collection,'parts').noor
let nodes
if(process.argv[2]){
 nodes=JSON.parse(read(process.argv[2],'utf8')).nodes
}else{
 assert(existsSync(new URL(files[0],dir)))
 const glb=gunzipSync(Buffer.concat(files.map(f=>read(new URL(f,dir)))))
 nodes=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12))).nodes
}
const original=JSON.stringify(nodes.slice(0,62))
points(nodes)
assert.equal(JSON.stringify(nodes.slice(0,62)),original)
const table=nodes.find(n=>n.name.startsWith('bajot_')).translation
const props=nodes.filter(n=>n.translation[1]>.2&&n.translation[2]>1.1)
const get=id=>props.find(n=>n.name.startsWith(id+'_'))
const coord=(node,i)=>(node.translation[i]-table[i])/.0254
const holder=get('holder'),light=get('candle')
assert(Math.abs(coord(holder,0)-14.75)<.001)
for(let i of [0,2])assert.equal(holder.translation[i],light.translation[i])
const boxes=[]
for(const p of props){
 const key=p.name.split('_')[0]
 if(!['holder','kalash','bangles','potli','potli-jade'].includes(key))continue
 const [a,b]=catalog.find(t=>t.key===key).bounds
 const rect=[0,2].map(i=>[coord(p,i)+a[i]/.0254,coord(p,i)+b[i]/.0254])
 assert(rect[0][0]>-19.5&&rect[0][1]<19.5&&rect[1][0]>-9.5&&rect[1][1]<9.5,key+' overhang')
 for(const other of boxes)assert(rect.some(([l,h],i)=>h<other[i][0]||l>other[i][1]),key+' collision')
 boxes.push(rect)
}
assert.equal(boxes.length,6)
console.log('PASS · seven package lists, inquiries, rental layouts, five canopies, both signs and the Noor tabletop')
