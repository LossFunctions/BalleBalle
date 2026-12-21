import {execFileSync,spawn} from 'node:child_process'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {readFileSync} from 'node:fs'

if (process.env.VERCEL_ENV!=='preview' || process.env.VERCEL_GIT_COMMIT_REF!=='codex/bb-inquiry-qa-8') process.exit(0)
const check=(...info)=>console.log('Delivery check',...info)
for(const test of ['verify-inquiries','verify-rental-fit']){
 try {execFileSync('node',['scripts/'+test+'.mjs'],{stdio:'inherit'});check(test,'passed')}
 catch { check(test,'FAILED') }
}
const nft='.next/server/app/api/inquiries/route.js.nft.json'
try { check('catalog in trace',JSON.parse(readFileSync(nft,'utf8')).files.some(f=>f.endsWith('/studio/storefront.js'))) } catch { check('trace unavailable') }
const url='http://127.0.0.1:3539'
const server=spawn('node',['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3539'],{stdio:'inherit'})
let browser
try {
 for(let n=0;n<60;n++){
  try { if((await fetch(url)).ok)break } catch{}
  await wait(250)
 }
 const api=sample=>fetch(url+'/api/inquiries',{method:'POST',headers:{origin:url,'content-type':'application/json'},body:JSON.stringify(sample)})
 assert.equal((await api({})).status,400)
 for(const [headers,status] of [
  [{},403],[{'sec-fetch-site':'same-origin'},400],[{'sec-fetch-site':'same-site'},403],
  [{origin:'https://example.com','sec-fetch-site':'same-origin'},403],[{origin:url,'sec-fetch-site':'cross-site'},403],
 ]){
   const invalid=await fetch(url+'/api/inquiries',{method:'POST',headers:{...headers,'content-type':'application/json'},body:'{}'})
   assert.equal(invalid.status,status)
 }
 assert.equal((await fetch(url+'/api/checkout',{method:'POST'})).status,409)
 check('invalid request and checkout guard passed')
 const home='/tmp/bb-inquiry-preview'
 execFileSync('npm',['install','--ignore-scripts','--no-audit','--no-fund','--no-save','--package-lock=false','--prefix',home,'@sparticuz/chromium@133.0.0','playwright-core@1.50.1'],{stdio:'inherit',timeout:65000})
 const use=createRequire(home+'/package.json')
 const chrome=use('@sparticuz/chromium')
 browser=await use('playwright-core').chromium.launch({args:chrome.args.filter(flag=>!flag.includes('disable-web-security')&&!flag.includes('disable-site-isolation')),executablePath:await chrome.executablePath(),headless:true})
 const page=await browser.newPage({viewport:{width:375,height:750},reducedMotion:'reduce'})
 page.setDefaultTimeout(6000)
 page.on('pageerror',err=>check('browser error',err.message.slice(0,120)))
 let calls=0, sample
 await page.route('**/api/inquiries',async route=>{
  calls++
  sample=route.request().postDataJSON()
  if(calls===1)return route.fulfill({status:503,json:{ok:false}})
  if(calls===2)return route.continue()
  return route.abort()
 })
 await page.addInitScript(()=>sessionStorage.setItem('balle-balle-setup-1',JSON.stringify({bag:{'set-lights':1,'single-ivory':2},method:'pickup'})))
 await page.goto(url+'/?view=setup',{waitUntil:'domcontentloaded'})
 await page.click('button[data-act="plan"]')
 assert.equal(await page.locator('input[name=area]').count(),0)
 await page.fill('input[name=name]','Balle Balle TEST ONLY')
 await page.fill('#eventdate','2027-02-20')
 await page.selectOption('#rentalstart','2027-02-19')
 assert.match(await page.innerText('#window'),/Feb 22/)
 await page.click('form [data-act=bag]')
 await page.click('[data-method=delivery]')
 await page.click('button[data-act=plan]')
 assert.equal(await page.inputValue('input[name=name]'),'Balle Balle TEST ONLY')
 assert.equal(await page.inputValue('#rentalstart'),'2027-02-19')
 await page.fill('input[name=area]','Astoria, Queens')
 await page.fill('input[name=email]','test@example.com')
 await page.fill('input[name=phone]','123')
 await page.fill('textarea[name=notes]','TEST ONLY. Website delivery check. No reservation or reply needed.')
 await page.click('#send-request')
 assert.equal(calls,0)
 await page.fill('input[name=phone]','212-555-0123')
 for(const width of [375,1280]){
   await page.setViewportSize({width,height:750})
   const overflow=await page.locator('dialog.inquiry').evaluate(el=>el.scrollWidth-el.clientWidth)
   check('layout',width,overflow)
   assert(overflow<3)
 }
 await page.click('#send-request')
 await page.waitForSelector('#request-error:visible')
 assert.equal(await page.inputValue('input[name=email]'),'test@example.com')
 assert.equal(sample.estimate,435)
 assert.equal(sample.method,'delivery')
 assert.equal((await api({...sample,estimate:5})).status,409)
 check('pickup and delivery UI, retry, estimate checks passed')
 const last=sample.id
 await page.unroute('**/api/inquiries')
 let accepted=0, notice
 await page.route('https://formsubmit.co/**',async route=>{
   notice=route.request().postDataJSON()
   accepted++
   return route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},json:{success:accepted>1?'true':'false'}})
 })
 page.on('request',request=>{
   if(request.url().endsWith('/api/inquiries')){
     calls++
     sample=request.postDataJSON()
     request.allHeaders().then(h=>check('browser origin',h.origin,h.host,h['sec-fetch-site']))
   }
 })
 const responsePromise=page.waitForResponse(r=>r.url().includes('/api/inquiries'),{timeout:23000})
 await page.click('#send-request')
 const response=await responsePromise
 check('email response',response.status())
 assert.equal(response.status(),200)
 await page.waitForSelector('#request-error:visible')
 assert.equal(await page.inputValue('input[name=email]'),'test@example.com')
 assert.equal(accepted,1)
 assert.match(notice['Estimated total'],/435/)
 assert.equal(notice['Event date'],'2027-02-20')
 assert.equal(notice['email'],'test@example.com')
 assert.match(notice['Open setup in 3D'],/set-lights:1,single-ivory:2/)
 await page.click('#send-request')
 await page.waitForSelector('.confirmation',{timeout:6000})
 assert.equal(last,sample.id)
 assert.match(await page.innerText('.confirmation'),/one business day/)
 assert.match(await page.innerText('.confirmation'),/pending/)
 assert.equal(calls,3)
 assert.equal(accepted,2)
 check('confirmation passed',last.slice(0,8))
 await page.goto(url+'/?view=review&pieces=set-lights:1,single-ivory:2',{waitUntil:'domcontentloaded'})
 await page.waitForSelector('#bb-studio[open]')
 assert.deepEqual(await page.evaluate(()=>window.bbStudio.inputs().resume),{'set-lights':1,'single-ivory':2})
 check('review link passed')
} catch(e) {
 check('FAILED',e.name,e.message.slice(0,160),e.stack?.split('\n').filter(l=>l.includes('preview-inquiry')).at(-1)?.slice(-65))
 process.exitCode=1
} finally {
 if (browser)await browser.close()
 server.kill()
}
