// The same catalog that renders the storefront determines every amount in the email.
export function loadCatalog(source) {
  const line = source.split('\n').find(s => s.startsWith('const stock='))
  if (!line) throw new Error('Catalog missing')
  return JSON.parse(line.slice(12).replace(/;$/, ''))
}

function clean(value, max) {
  if (typeof value !== 'string' || value.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) return ''
  return value.replace(/\s+/g, ' ').trim()
}

function amount(value) {
  return '$' + value.toLocaleString('en-US', {maximumFractionDigits: 2})
}

function rentalWindow(start, now) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return null
  const day = new Date(start + 'T12:00:00Z')
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0,10) !== start) return null
  const today = new Intl.DateTimeFormat('sv-SE', {timeZone:'America/New_York'}).format(now)
  if (start < today || start.slice(0,4)==='9999') return null
  day.setUTCDate(day.getUTCDate()+3)
  return day.toISOString().slice(0,10)
}

function quantity(group, count) {
  if (group === 'six-cushions') return ' (' + count*5 + ' filled pillows)'
  if (group === 'curtain-set') return ' (' + count*2 + ' panels)'
  if (group === 'full-cushion-set') return ' (' + count + ' filled cushion' + (count===1?'':'s') + ')'
  if (group.startsWith('garland-')) return ' (' + count + ' strand' + (count===1?'':'s') + ')'
  return ''
}

export function makeInquiry(body, stock, now = new Date()) {
  if (!body || typeof body.id!=='string' || typeof body !== 'object' || body.website ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.id || '')) return null
  const {method, items, date, event} = body
  const delivery = method==='delivery'
  const name=clean(body.name,90), email=clean(body.email,254), phone=clean(body.phone,30)
  const area=clean(body.area,100), notes=clean(body.notes || '',700)
  if (!name || !/^[^\s@<>,;:"\\]+@[^\s@<>,;:"\\]+\.[^\s@<>,;:"\\]+$/.test(email) ||
      !/^\+?[\d ().-]+$/.test(phone) || !/^\d{10,15}$/.test(phone.replace(/\D/g,''))) return null
  if ((!delivery && method!=='pickup') || (delivery && !area) ||
      typeof date!=='string' || (body.notes && !notes && String(body.notes).trim())) return null
  const end = rentalWindow(date,now)
  if (!end || typeof event!=='string' || !rentalWindow(event,now) || event<date || event>end || !items || Array.isArray(items) || typeof items!=='object' || !Object.keys(items).length) return null
  const setup = []
  let subtotal=0, needsSourcing=false
  for (const [id,count] of Object.entries(items)) {
    if (!Object.hasOwn(stock,id) || !Number.isInteger(count) || count<1 || count>256) return null
    const item=stock[id]
    if (!Number.isFinite(item.rate) || item.rate<0) return null
    const label=item.name+(item.color?' · '+item.color:'')
    const line=count*item.rate
    setup.push(count+' × '+label+quantity(item.group,count)+' @ '+amount(item.rate)+' = '+amount(line)+(item.decorated?' · confirm sourcing':''))
    needsSourcing ||= !!item.decorated
    subtotal+=line
  }
  const total=subtotal+(delivery?200:0)
  if (total !== body.estimate) return {changed:true}
  const ref='BB-'+body.id.slice(0,8).toUpperCase()
  const title=delivery?'Delivery':'Queens pickup'
  const fields={
    'Inquiry':ref+' · awaiting confirmation',
    'Name':name,
    'email':email,
    'Phone':phone,
    'Event date':event,
    'Rental dates':date+' through '+end+' (four days)',
    'Fulfillment':delivery?'Delivery · '+area:'Pickup in Maspeth, Queens',
    'Requested setup':setup.join('\n'),
    'Open setup in 3D':'https://balle-balle.vercel.app/?view=review&pieces='+Object.entries(items).map(([id,n])=>encodeURIComponent(id)+':'+n).join(','),
    'Estimated total':amount(subtotal)+(delivery?' + $200 delivery':' + free pickup')+' = '+amount(total),
    'Customer notes':notes || 'None',
    'Next step':(needsSourcing?'Check backdrop materials and support. ':'')+'Confirm availability and pricing within one business day. No reservation or payment has been made.'
  }
  return {ref,fields,subject:'Balle Balle · '+event+' · '+title+' · '+amount(total)+' · '+ref}
}
