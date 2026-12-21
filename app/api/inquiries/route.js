import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { loadCatalog, makeInquiry } from '../../../lib/rental-inquiry.mjs'
import { notifyOwner, notification } from '../../../lib/inquiry-notification.mjs'

export const runtime='nodejs'
const stock=loadCatalog(readFileSync(join(process.cwd(),'public','studio','storefront.js'),'utf8'))
const recent=new Map(), limits=new Map()
const hash=value=>createHash('sha256').update(value).digest('hex')
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}})
const fail=status=>reply({ok:false},status)
const limit=16384

// Bounded per-instance duplicate suppression and throttling, with no contact records in either map.
function trim(map,now) {
  for (const [k,row] of map) if (row.expires<=now) map.delete(k)
  if (map.size>=2048) map.delete(map.keys().next().value)
}

async function parse(request){
  const reader=request.body?.getReader()
  if (!reader) throw new Error('empty')
  const bytes=new Uint8Array(limit)
  let size=0
  while (true) {
    const {done,value}=await reader.read()
    if (done) break
    if (size+value.length>limit) {
      await reader.cancel()
      throw new Error('size')
    }
    bytes.set(value,size)
    size+=value.length
  }
  return JSON.parse(new TextDecoder().decode(bytes.subarray(0,size)))
}

export async function POST(request){
  const headers=request.headers
  if (!/^application\/json(?:;|$)/i.test(headers.get('content-type')||'')) return fail(415)
  if (Number(headers.get('content-length'))>limit) return fail(413)
  const origin=headers.get('origin')
  // Next can reconstruct a loopback URL even when the browser used the public host.
  const host=headers.get('host')
  const local=host && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)
  const sameOrigin=host ? (origin==='https://'+host || (local && origin==='http://'+host)) : origin===new URL(request.url).origin
  // A same-origin fetch can omit Origin. Reject conflicting metadata or no browser signal.
  const site=headers.get('sec-fetch-site')
  if (site!==null && site!=='same-origin') return fail(403)
  if (origin!==null ? !sameOrigin : site!=='same-origin') return fail(403)
  let body
  try {body=await parse(request)} catch {return fail(400)}
  const inquiry=makeInquiry(body,stock)
  if (!inquiry) return fail(400)
  if (inquiry.changed) return fail(409)
  const now=Date.now()
  trim(recent,now)
  trim(limits,now)
  const digest=hash(JSON.stringify(inquiry))
  const last=recent.get(body.id)
  if (last && last.digest!==digest) return fail(409)
  let run=last?.run
  if (!run) {
    const ip=hash((headers.get('x-vercel-forwarded-for')||headers.get('x-forwarded-for')||'unknown').split(',')[0].trim())
    const bucket=limits.get(ip)||{count:0,expires:now+10*60*1000}
    if (++bucket.count>6) return fail(429)
    limits.set(ip,bucket)
    run=notifyOwner(inquiry).catch(err=>{
      console.warn('Inquiry transport unavailable',err?.name || 'Failure')
      return false
    })
    recent.set(body.id,{digest,run,expires:now+30*60*1000})
  }
  if (!await run) {
    recent.delete(body.id)
    // Return only this sender's validated fields, never a credential or another inquiry.
    return reply({ok:false,reference:inquiry.ref,retry:notification(inquiry)},503)
  }
  return reply({ok:true,reference:inquiry.ref})
}