// This form has one recipient. Customer input can never select an email destination.
const recipient = 'umihuss@gmail.com'
const site = 'https://balle-balle.vercel.app/'

export async function notifyOwner(inquiry, send=fetch) {
  const {fields,subject}=inquiry
  const response=await send('https://formsubmit.co/ajax/'+recipient,{
    method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000),
    headers:{'Content-Type':'application/json',Accept:'application/json',Origin:site.slice(0,-1),Referer:site},
    body:JSON.stringify({_subject:subject,_template:'table',_url:site,...fields})
  })
  if (!response.ok) return false
  const data=await response.json()
  return (data.success===true || data.success==='true') && !/activat|confirm your email/i.test(data.message||'')
}