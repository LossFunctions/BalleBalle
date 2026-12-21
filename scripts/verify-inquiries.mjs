// Run with node scripts/verify-inquiries.mjs. No messages or orders are sent.
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {loadCatalog,makeInquiry} from '../lib/rental-inquiry.mjs'
import {notification} from '../lib/inquiry-notification.mjs'

const catalog=loadCatalog(readFileSync(new URL('../public/studio/storefront.js',import.meta.url),'utf8'))
const base={
  id:'01234567-cdef-4012-a678-123456789abc',method:'pickup',name:'Sample Customer',
  email:'sample@example.com',phone:'(212) 555-0123',date:'2026-12-30',event:'2027-01-01',
  items:{'set-lights':1,'single-ivory':2},estimate:235
}
const check=patch=>makeInquiry({...base,...patch},catalog,new Date('2026-12-20T12:00:00Z'))
const sample=check({})
assert.equal(sample.ref,'BB-01234567')
assert.match(sample.fields['Rental dates'],/2027-01-02/)
assert.match(sample.fields['Requested setup'],/2 × Ivory dhol/)
assert.match(sample.fields['Next step'],/Check backdrop/)
assert.equal(sample.fields['Open setup in 3D'],'https://balle-balle.vercel.app/?view=review&pieces=set-lights:1,single-ivory:2')
assert.match(check({method:'delivery',area:'11102',estimate:435}).fields['Estimated total'],/\$435/)
assert.equal(check({estimate:2}).changed,true)
for(const patch of [{name:'  '},{email:'x'},{phone:'123'},{website:'ad'},{date:'2026-12-19'},
  {date:'2026-02-31'},{event:'2026-12-29'},{event:'2027-01-03'},{method:'delivery'},{method:'other'},
  {items:{}},{items:{toString:1}},{items:{'set-lights':-1}},{items:{'single-ivory':1.5}},{items:{'single-ivory':257}}]){
  assert.equal(check(patch),null)
}
for(const [id,item] of Object.entries(catalog)){
  const single=check({items:{[id]:1},estimate:item.rate})
  assert(single.fields['Requested setup'].includes(item.name))
  assert.equal(single.fields['Next step'].includes('Check backdrop'),id.startsWith('set-'))
  assert.equal(single.fields['Requested setup'].includes('confirm sourcing'),id.startsWith('set-'))
  assert(single.fields['Open setup in 3D'].endsWith(id+':1'))
}
const outgoing=notification(sample)
assert.equal(outgoing.payload.email,base.email)
assert.equal(outgoing.payload._subject,sample.subject)
assert.equal(outgoing.payload['Requested setup'],sample.fields['Requested setup'])
assert(!outgoing.url.includes(base.email))
assert(!Object.hasOwn(outgoing.payload,'_cc'))
console.log('Inquiry checks passed for',Object.keys(catalog).length,'catalog variants')
