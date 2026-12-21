import {execFileSync} from 'node:child_process'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
if (process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='codex/bb-inquiry-qa-9'||Date.now()>1797815758089) process.exit(0)
const check=(...args)=>console.log('Delivery check',...args)
const base='https://balle-balle.vercel.app/'
for(let i=0;i<34;i++){
 const html=await (await fetch(base+'?view=setup')).text()
 if(html.includes('storefront.js?v=inquiry-3')) break
 if(i===33)throw new Error('Production deployment not yet ready')
 await wait(5000)
}
const home='/tmp/bb-inquiry-preview'
execFileSync('npm',['install','--ignore-scripts','--no-audit','--no-fund','--no-save','--package-lock=false','--prefix',home,'@sparticuz/chromium@133.0.0','playwright-core@1.50.1'],{stdio:'inherit',timeout:65000})
const use=createRequire(home+'/package.json'), chrome=use('@sparticuz/chromium')
const browser=await use('playwright-core').chromium.launch({args:chrome.args.filter(flag=>!flag.includes('disable-web-security')&&!flag.includes('disable-site-isolation')),executablePath:await chrome.executablePath(),headless:true})
try{
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
 page.setDefaultTimeout(14000)
 page.on('pageerror',e=>check('browser error',e.message.slice(0,110)))
 page.on('response',async r=>{
   if(r.url().startsWith('https://formsubmit.co/')){
     const v=await r.json().catch(()=>({}))
     check('browser delivery',r.status(),String(v.success),String(v.message||'').slice(0,80))
   }
 })
 page.on('requestfailed',request=>{
   if(request.url().startsWith('https://formsubmit.co/'))check('browser HTTP error',request.failure()?.errorText)
 })
 await page.goto(base+'?view=inquiry&items=set-nikkah:1,garland-5--mango:2&method=delivery',{waitUntil:'domcontentloaded'})
 assert.match(await page.innerText('.review summary'),/479/)
 await page.fill('#eventdate','2027-03-15')
 await page.selectOption('#rentalstart','2027-03-13')
 assert.match(await page.innerText('#window'),/Mar 16/)
 await page.fill('input[name=area]','Queens')
 await page.fill('input[name=name]','Balle Balle Website Test Only')
 await page.fill('input[name=email]','sample@example.com')
 await page.fill('input[name=phone]','718-555-0144')
 await page.fill('textarea[name=notes]','Final website test only. No booking, delivery or follow-up needed.')
 const whenPosted=page.waitForResponse(r=>r.url().endsWith('/api/inquiries'),{timeout:24000})
 await page.click('#send-request')
 const res=await whenPosted
 check('production response',res.status())
 assert.equal(res.status(),200)
 const data=await res.json()
 await page.waitForSelector('.confirmation',{timeout:29000})
 const confirmation=await page.innerText('.confirmation')
 assert(confirmation.includes(data.reference)&&confirmation.includes('one business day')&&confirmation.includes('No payment'))
 check('production confirmation passed',data.reference)
 await page.goto(base+'?view=review&pieces=set-nikkah:1,garland-5--mango:2',{waitUntil:'domcontentloaded'})
 await page.waitForSelector('#bb-studio[open]')
 assert.deepEqual(await page.evaluate(()=>window.bbStudio.inputs().resume),{'set-nikkah':1,'garland-5--mango':2})
 check('review link passed')
}catch(e){check('FAILED',e.name,e.message.slice(0,120))}finally{await browser.close()}
