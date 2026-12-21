// This form has one recipient. Customer input can never select an email destination.
const recipient = 'umihuss@gmail.com'
const site = 'https://balle-balle.vercel.app/'

// A validated request can also be submitted with FormSubmit's browser AJAX transport.
export function notification(inquiry) {
  return {
    url:'https://formsubmit.co/ajax/'+recipient,
    payload:{_subject:inquiry.subject,_template:'table',_url:site,...inquiry.fields}
  }
}

export async function notifyOwner(inquiry, send=fetch) {
  const {url,payload}=notification(inquiry)
  const response=await send(url,{
    method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000),
    headers:{'Content-Type':'application/json',Accept:'application/json',Origin:site.slice(0,-1),Referer:site},
    body:JSON.stringify(payload)
  })
  if (!response.ok) {
    console.warn('Inquiry transport HTTP status', response.status)
    return false
  }
  const data=await response.json()
  const accepted=(data.success===true || data.success==='true') && !/activat|confirm your email/i.test(data.message||'')
  if(!accepted)console.warn('Inquiry provider rejected notification')
  return accepted
}