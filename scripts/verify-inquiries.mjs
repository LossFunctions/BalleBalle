// Run with node scripts/verify-inquiries.mjs. No messages or orders are sent.
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {loadCatalog,makeInquiry} from '../lib/rental-inquiry.mjs'
import {notifyOwner} from '../lib/inquiry-notification.mjs'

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
  assert(single.fields['Open setup in 3D'].endsWith(id+':1'))
}
for(const [status,success,message,expected] of [[200,true,'Sent',true],[200,'true','Sent',true],
  [200,false,'No',false],[200,true,'Please activate',false],[502,true,'',false]]){
  const sent=await notifyOwner(sample,async (url,options)=>{
    const fields=JSON.parse(options.body)
    assert.equal(fields.email,base.email)
    assert.equal(fields._subject,sample.subject)
    assert(!url.includes(base.email))
    return Response.json({success,message},{status})
  })
  assert.equal(sent,expected)
}
console.log('Inquiry checks passed for',Object.keys(catalog).length,'catalog variants')
