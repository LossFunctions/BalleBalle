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
assert.equal(Object.keys(stock).length,58);
assert.equal(rows.length,93);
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
console.log('Verified six looks, all 58 rental variants, 93 studio models, 19 concepts and both assembled rooms.');

