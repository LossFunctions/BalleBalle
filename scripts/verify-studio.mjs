// Run "node scripts/verify-studio.mjs" before a showroom release. No browser or secrets needed.
import { readFileSync as read } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { strict as assert } from 'node:assert';
import { Script } from 'node:vm';
const base = new URL('../public/studio/', import.meta.url);
const file = name => read(new URL(name,base));
const str = name => file(name).toString('utf8');
const site = str('storefront.js');
const room = str('room.html');
const collection = str('collection.html');
const embedded = html => html.split('<script>')[1].split('</script>')[0];
for (const js of [site, embedded(room), embedded(collection)]) new Script(js);
function fromLine(source, name) {
  return JSON.parse(source.split('const '+name+'=')[1].split('\n')[0].replace(/;$/, ''));
}
const stock = fromLine(site,'stock');
const looks = fromLine(site,'kits');
const studies = fromLine(collection,'catalog');
const sets = fromLine(collection,'parts');
const rows = fromLine(room,'catalog');
const media = JSON.parse(site.split('const asset=')[1].split(';\nfunction flower')[0]);
const fabrics = JSON.parse(room.split('const fabricViews=')[1].split(';')[0]);
assert.equal(Object.keys(looks).length, 6);
assert.equal(Object.keys(stock).length,64);
assert.equal(rows.length,99);
assert.equal(studies.length,21);
assert.deepEqual(rows.filter(row=>row.role==='catalog').map(r=>r.key).sort(),Object.keys(stock).sort());
for (const [look,pieces] of Object.entries({...looks,standard:fromLine(site,'standard')})) {
  for (const [id,n] of Object.entries(pieces)) {
    assert(Object.hasOwn(stock,id),look+' has a non-rental item '+id);
    assert(Number.isSafeInteger(n)&&n>0,id);
  }
}
for (const url of [...Object.values(media),...studies.map(s=>s.pic).filter(Boolean)]) {
  assert(url.startsWith('/studio/'));
  assert(file(url.slice(8)).length>40,url);
}
function checkGlb(id,b) {
  assert.equal(b.toString('ascii',0,4),'glTF',id);
  assert.equal(b.readUInt32LE(4),2,id);
  assert.equal(b.readUInt32LE(8),b.length,id);
  const n=b.readUInt32LE(12);
  const doc=JSON.parse(b.toString('utf8',20,20+n));
  assert(doc.meshes.length&&doc.nodes.length,id);
  for(const view of doc.bufferViews)assert(28+n+(view.byteOffset||0)+view.byteLength<=b.length,id);
  for(const mat of doc.materials)if(mat.normalTexture)assert(doc.textures[mat.normalTexture.index],id);
  if(id==='single-ivory'){
    assert(doc.materials.some(mat=>mat.name.includes('jaal')&&mat.normalTexture),id);
    assert(doc.materials.some(mat=>mat.name.includes('cord')&&mat.normalTexture),id);
    assert(doc.materials.some(mat=>mat.name.includes('brass')),id);
  }
}
// Use the actual layout, including styling pieces that must stay out of checkout.
const mounts = fromLine(room,'mounts');
const setups = fromLine(site,'previews');
const buildRoom = new Script(embedded(room).split('/* Small WebGL')[0]+'\nlayout').runInNewContext();
for(const key of Object.keys(mounts)){
  assert(!Object.hasOwn(stock,key));
  checkGlb(key,gunzipSync(file('room-asset-'+key+'.glb.gz')));
}
for(const look of ['emerald','saffron']){
  const cart = {...looks[look],...setups[look]};
  const {objects,setupMeters}=buildRoom(rows,cart);
  const installed=objects.filter(({key})=>Object.hasOwn(mounts,key));
  assert.equal(installed.length,look==='emerald'?2:3);
  assert(!objects.some(({key})=>key.startsWith('umbrella-')));
  assert(installed.every(({p})=>p[1]>3));
  assert(Math.abs(installed.at(-1).p[0]+installed[0].p[0])<1e-6);
  const halfRail=rows.find(row=>row.key==='backdrop-style-1').dimensions.inches.span*.0254/2;
  const edge=halfRail-Math.abs(installed[0].p[0]);
  if(look==='emerald')assert(Math.abs(edge-.204)<.001,'Mount the mirrorwork pair 8 inches in from each post');
  assert(Number.isFinite(setupMeters.width));
  if(look==='saffron')assert.equal(installed[1].key,'hanging--umbrella-1');
  assert(!buildRoom(rows,setups[look]).objects.some(({key})=>Object.hasOwn(mounts,key)));
}
for(const [key,width] of [['mehndi',75.6],['dholki',45.8]]){
  const {bounds}=studies.find(row=>row.key===key);
  assert(Math.abs((bounds[1][0]-bounds[0][0])/.0254-width)<.05);
  assert(!Object.hasOwn(stock,key));
}
for (const {key,role} of rows) {
  checkGlb(key,gunzipSync(file('room-asset-'+key+'.glb.gz')));
  if(role!=='part')assert(file('room-proof-'+key+'.jpg').length>100,key);
  if(fabrics[key])assert(file('room-fabric-'+key+'.jpg').length>100,key);
}
for (const {key,cat} of studies) {
  const bytes = cat==='Rooms' ? gunzipSync(Buffer.concat(sets[key].map(file))) : file('model-'+key+'.glb');
  checkGlb(key,bytes);
}
assert(!site.includes('Sample prices')&&!site.includes('Design preview only.'));
console.log('Verified six looks, all 64 rental variants, 99 studio models, 19 concepts and both assembled rooms.');


// Keep the poster, the animation and the product views in agreement.
const html = str('index.html');
const hero = html.match(/<button id="projection"[^>]*>(.*?)<\/button>/s)?.[1];
assert(hero?.includes('poster="'+media.rangStart+'"'),'Wrong first frame in the static hero');
assert(hero?.includes('src="'+media.rang+'"'),'Wrong finished room in the static hero');
const covered = new Set();
const variants = fromLine(site,'groups');
for(const [key,row] of Object.entries(stock)){
  assert(variants[row.group].includes(key),'Missing color choice for '+key);
  assert(media[row.img]?.startsWith('/studio/'),'Missing photo for '+key);
  assert(!covered.has(media[row.img]),'Two products use the same photo at '+key);
  covered.add(media[row.img]);
  if(key.includes('bench-cloth')||row.group==='full-cushion-set')assert(fabrics[key],'Missing close-up for '+key);
}
for(const key of Object.keys(looks)){
  assert(media[key] && media[key+'Start'] && media[key+'Film'],'Missing room media for '+key);
  assert.equal(file(media[key+'Film'].slice(8)).toString('ascii',4,8),'ftyp','Invalid video for '+key);
}

// A successful play must never swap the video for a differently rendered still.
// Exercise the site's actual controller without downloading a browser in CI.
const controller=new Script(site.slice(site.indexOf('let playback='),site.indexOf('function selectLook(')));
for(const mode of ['autoplay','reduce','saveData','blocked']){
  const classes=new Set(['preplay']);
  const listeners={},button={hidden:true};
  const video={
    ended:false,currentTime:0,
    addEventListener(type,callback){listeners[type]=callback},
    getAttribute(key){return this[key]},
    play(){this.ended=false;return mode==='blocked'?Promise.reject(new Error('Autoplay refused')):Promise.resolve()}
  };
  const frame={classList:{add:name=>classes.add(name),remove:name=>classes.delete(name)}};
  const context={
    $:selector=>({'#movie':video,'.frame':frame,'.replay':button})[selector],
    activeLook:()=>({img:'rang'}),asset:media,reduced:{matches:mode==='reduce'},
    navigator:{connection:{saveData:mode==='saveData'}}
  };
  controller.runInNewContext(context);
  context.motionController();
  await Promise.resolve();
  assert(!classes.has('preplay'));
  if(mode!=='autoplay'){
    assert(!classes.has('show-film')&&!button.hidden,mode+' must display the fallback');
    if(mode!=='blocked')assert(!video.src,mode+' must skip downloading the movie');
    continue;
  }
  assert.equal(video.src,media.rangFilm);
  assert(classes.has('show-film')&&button.hidden);
  video.ended=true;
  video.currentTime=97/30;
  await listeners.ended();
  assert(classes.has('show-film')&&!button.hidden,'Ending playback must only reveal Replay');
  assert.equal(video.currentTime,97/30);
  context.runMovie();
  assert(classes.has('show-film')&&button.hidden&&video.currentTime===0);
  listeners.error();
  assert(!classes.has('show-film')&&!button.hidden,'Failed playback needs a usable still');
}
console.log('Verified the held frame, replay, reduced motion, data saving and playback fallbacks.');

if(process.argv.includes('--animation')){
  // Optional pixel regression test. Decode to the same size for all six looks.
  const {execFileSync}=await import('node:child_process');
  const {fileURLToPath}=await import('node:url');
  const width=440,height=352,frame=width*height*3;
  const decode=key=>execFileSync('ffmpeg',[
    '-v','error','-nostdin','-threads','2','-i',fileURLToPath(new URL(media[key].slice(8),base)),
    '-filter_threads','1','-vf','scale=440:352:flags=area','-pix_fmt','rgb24','-f','rawvideo','-'
  ],{maxBuffer:frame*110});
  function change(one,two,regions=[[0,0,width,height]]){
    let diff=0,count=0,large=0;
    for(const [x1,y1,x2,y2] of regions){
      for(let y=y1;y<y2;y++)for(let x=x1;x<x2;x++){
        const offset=(y*width+x)*3;
        let sum=0;
        for(let c=offset;c<offset+3;c++)sum+=Math.abs(one[c]-two[c]);
        count++;
        diff+=sum;
        if(sum>105)large++;
      }
    }
    return {mean:diff/(3*count),large:large/count};
  }
  // The bench is stationary during these frames. Exclude objects falling in front of it.
  const checks={
    rang:[40,[[126,236,173,302],[265,236,311,302]]],
    blush:[52,[[147,238,165,296],[289,245,302,289]]],
    saffron:[44,[[128,223,165,267],[273,223,303,267]]]
  };
  for(const name of Object.keys(looks)){
    const movie=fileURLToPath(new URL(media[name+'Film'].slice(8),base));
    const stream=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0',
      '-show_entries','stream=color_primaries,color_transfer,color_space','-of','json',movie])).streams[0];
    assert.deepEqual([stream.color_primaries,stream.color_transfer,stream.color_space],
      ['bt709','iec61966-2-1','bt709'],name+' must preserve the sRGB render');
    const clip=decode(name+'Film'),count=clip.length/frame;
    assert.equal(count,97,'Unexpected frame count in '+name);
    const at=i=>clip.subarray(i*frame,(i+1)*frame);
    assert(change(at(0),decode(name+'Start')).mean<8,'Opening poster mismatch in '+name);
    assert(change(at(count-1),decode(name)).mean<2,'Finished room mismatch in '+name);
    for(let i=count-2;i<count;i++){
      assert(change(at(i-1),at(i)).mean<.25,'Unexpected shift at the end of '+name);
    }
    if(checks[name]){
      const [i,regions]=checks[name];
      const jump=change(at(i-1),at(i),regions);
      assert(jump.large<.06,name+' bench changed between frames '+(i-1)+' and '+i);
    }
    console.log(name+' · '+count+' frames, both posters matched');
  }
}
