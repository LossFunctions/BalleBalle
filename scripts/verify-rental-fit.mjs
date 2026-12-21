import {makeInquiry} from '../lib/rental-inquiry.mjs'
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
  piece('function rentalUnit','// Product detail is'),
  piece('const roomNotes=','function openGallery'),
  piece('const placements=','window.bbStudio='),
  piece('function dayFour','function dateView'),
  '({showPack,physicalCounts,placements,cost,rows})'
].join('\n'))
let panel
const ctx={kits,standard,stock:obj,previews,bag:{},method:'pickup',selectedKit:'standard',
  show:(title,body)=>{panel=body},media:()=>'',photoClass:()=>'',act:(action,label)=>'<button data-act="'+action+'">'+label+'</button>',stepper:()=>''}
const ui=render.runInNewContext(ctx)
ui.requestText=date=>{
 const fields=makeInquiry({id:'87809980-1000-4000-8000-fa163eaae643',name:'Sample Customer',phone:'2125550123',email:'test@example.com',event:date,date,method:'pickup',items:ctx.bag,estimate:ui.cost(ctx.bag)},stock,new Date('2026-10-01')).fields
 return Object.values(fields).join('\n')
}
const expected={rang:[4,5,4,22],emerald:[4,5,6,22],blush:[4,5,4,22],saffron:[4,5,6,24],gulab:[0,5,4,0],noor:[4,5,6,16],standard:[2,10,6,10]}
assert.equal(Object.keys(stock).length,64)
assert(html.includes('storefront.js?v=bb-room-3')&&site.includes('.html?v=bb-room-3'))
const styles=html.split('<style>')[1].split('</style>')[0]
assert(styles.includes('.builder{display:grid')&&styles.includes('.piece-layout{display:grid'))
for(const source of [html,site]){
 assert(source.includes('<div id="projection">')&&!source.includes('Open room gallery'))
 assert(source.includes('tel:+13474292996')&&source.includes('sms:+13474292996'))
}
assert(!/^\.item\{/m.test(src('room.html')),'Product card padding clips compact item controls')
assert(src('room.html').includes('\n.items{overflow:auto;'),'Keep the standalone product list scrollable')
const details=piece('function showItem','function switchView')
assert.equal((details.match(/data-photo=/g)||[]).length,2)
assert(details.includes('View in 3D')&&details.includes('Add to cart'))
assert(!/Close-up|Other end|Keep browsing|Size guide|In my setup/i.test(details))
for(const [id,x] of Object.entries(stock)){
 assert(models.some(r=>r.key===id&&r.role==='catalog'),'No live model for '+id)
 if(x.group.includes('cushion'))assert.equal(x.cat,'Pillows & cushions')
 if(x.group.startsWith('garland-'))assert.equal(x.cat,'Garlands')
 if(/chair|bench$/.test(x.group))assert.equal(x.cat,'Benches & chairs')
}
const supports=new Script(room.split('/* Small WebGL')[0]+'\n'+room.slice(room.indexOf('function previewSupports'),room.indexOf('function showFallback'))+'\npreviewSupports').runInNewContext()
const notice=new Script(piece('function supportNotice','function cartPreview')+'\nsupportNotice').runInNewContext({stock})
const cloth='phulkari-bench-cloth--olive-mix'
assert.equal(notice({}),'')
assert.equal(notice({'six-cushions':1}),'')
assert.equal(notice({[cloth]:1,'cane-bench':1}),'')
assert.match(notice({[cloth]:1}),/Bench not added/)
assert.match(notice({[cloth]:3,'tufted-bench':1}),/2 benches not added/)
assert.equal(notice({[cloth]:1,'garland-1':1}).match(/data-category=/g).length,2)
for(const [id,x] of Object.entries(stock))if(x.color){
 assert.match(x.paint,/^#[a-f0-9]{6}$/i)
 const row=models.find(r=>r.key===id)
 assert.equal(row.color,x.color)
 assert.equal(row.swatch,x.paint)
}
assert.deepEqual(Object.values(stock).filter(x=>x.photoSide).map(x=>x.color),['Green','Red','White','Yellow'])
for(const bench of ['tufted-bench','cane-bench'])for(const n of [0,1,2,3]){
 const bag={[cloth]:2,'embroidered-bench-cloth':1,[bench]:n,'garland-1':1}
 const scene=layout(models,bag)
 const cost=ui.cost(bag)
 supports(scene)
 const ghosts=scene.objects.filter(o=>o.color)
 assert.equal(ghosts.length,4-n)
 assert(ghosts.every(o=>o.color[3]<1&&o.tex===null))
 assert(!scene.warnings.some(w=>w.includes('seat height')))
 for(const o of ghosts.filter(o=>o.key==='tufted-bench')){
   assert(scene.objects.some(c=>c.key.includes('bench-cloth')&&c.p[0]===o.p[0]&&c.p[2]===o.p[2]))
 }
 assert.equal(ui.cost(bag),cost)
}
assert.equal(Object.values(stock).filter(x=>x.decorated).length,6)
assert(!/by request/i.test(site))
for(const [id,x] of Object.entries(stock).filter(([,x])=>x.decorated)){
 const set=layout(models,{[id]:1})
 supports(set)
 assert.deepEqual(Array.from(set.objects,o=>o.key),[id])
 assert.equal(ui.cost({[id]:1}),x.rate)
 ctx.bag={[id]:1}
 assert(!ui.requestText('2027-01-01').includes('We’ll confirm materials'))
 ctx.bag={}
 assert(!ui.rows({[id]:1}).includes('Frame included'))
 const mixed=layout(models,{[id]:1,'garland-1':2})
 supports(mixed)
 assert(mixed.objects[0].p[0]<0&&mixed.objects.find(o=>o.key===id).p[0]>0)
}
for(const id of ['garland-1','curtain-set--champagne']){
 const items={[id]:1},cost=ui.cost(items)
 const scene=layout(models,items)
 supports(scene)
 assert.equal(scene.objects[0].key,'backdrop-style-1')
 assert(scene.objects[0].color[3]<1)
 assert.equal(ui.cost(items),cost)
 assert.equal(Object.keys(items).length,1)
 const purchased=layout(models,{...items,'backdrop-style-2':1})
 supports(purchased)
 assert(!purchased.objects.some(o=>o.key==='backdrop-style-1'))
}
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
