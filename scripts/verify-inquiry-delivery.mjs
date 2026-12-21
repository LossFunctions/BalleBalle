// Explicit delivery check for the owner's inbox on the isolated test branch only.
if(process.env.VERCEL_ENV==='preview' && process.env.VERCEL_GIT_COMMIT_REF==='codex/bb-inbox-check'){
 const recipient='umihuss@gmail.com'
 const subject='Balle Balle • TEST ONLY • Inquiry notification check'
 const setup='Test only. No booking. 1 × Cream curtain with warm lights, Queens pickup.'
 const key=process.env.BB_INQUIRY_RESEND_KEY || process.env.RESEND_API_KEY
 const site='https://balle-balle.vercel.app/'
 const go=async()=>{
  const reply=await fetch(key?'https://api.resend.com/emails':'https://formsubmit.co/ajax/'+recipient,{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(18000),
   headers:{'Content-Type':'application/json','Accept':'application/json',...(key?{Authorization:'Bearer '+key,'Idempotency-Key':'bb-inbox-check-20261220'}:{Origin:site.slice(0,-1),Referer:site})},
   body:JSON.stringify(key?{from:'Balle Balle <onboarding@resend.dev>',to:[recipient],subject,text:setup}:{_subject:subject,_template:'table',_url:site,Name:'Balle Balle test',Setup:setup})
  })
  const response=await reply.json().catch(()=>({}))
  console.log('Delivery check',key?'configured sender':'inquiry relay',reply.status,!!response.id||String(response.success)==='true',/activat|confirm/i.test(response.message||'')?'activation needed':'')
 }
 try{await go()}catch(e){console.log('Delivery check failed',e.name)}
}