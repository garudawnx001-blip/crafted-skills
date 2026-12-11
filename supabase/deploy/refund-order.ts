// refund-order (single-file build of supabase/functions/refund-order + _shared/util.ts)
// Shared helpers for Crafted Skills server functions (Supabase Edge Functions, Deno)
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'

export const SITE_ORIGINS = ['https://craftedskills.in', 'https://www.craftedskills.in', 'https://crafted-skills.vercel.app', 'https://garudawnx001-blip.github.io', 'http://localhost:4173', 'http://localhost:5173']

export function cors(req: Request) {
  const o = req.headers.get('origin') || ''
  return {
    'Access-Control-Allow-Origin': SITE_ORIGINS.includes(o) ? o : SITE_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}
export const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } })

export const env = (k: string) => { const v = Deno.env.get(k); if (!v) throw new Error(`Missing secret ${k}`); return v }

// Service-role client: bypasses row-level security, so only ever used on the server
export const admin = (): SupabaseClient => createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })

export async function userFrom(req: Request, db: SupabaseClient) {
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer /, '')
  if (!jwt) return null
  const { data } = await db.auth.getUser(jwt)
  return data.user ?? null
}

export async function hmacHex(secret: string, message: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message))
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
// constant-time compare
export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}

export const COMMISSION = 0.6 // direct seller only

// Marks an order paid once (called by both the browser confirmation and the Razorpay webhook)
export async function markOrderPaid(db: SupabaseClient, rzpOrderId: string, paymentId: string, method?: string) {
  const { data } = await db.from('orders')
    .update({ status: 'paid', paid_at: new Date().toISOString(), razorpay_payment_id: paymentId, method: method ?? null })
    .eq('razorpay_order_id', rzpOrderId).in('status', ['created', 'failed']).select('id').maybeSingle()
  return data?.id as string | undefined
}
// Team approves a refund: sends the money back through Razorpay and marks the order refunded (no commission).
// Body: { order: string }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) })
  try {
    const db = admin()
    const user = await userFrom(req, db)
    if (!user) return json(req, { error: 'Please log in again.' }, 401)
    const { data: p } = await db.from('profiles').select('is_team').eq('id', user.id).single()
    if (!p?.is_team) return json(req, { error: 'Only the Crafted Skills team can do this.' }, 403)

    const { order } = await req.json()
    const { data: o } = await db.from('orders').select('id, amount, status, razorpay_payment_id, payout_id').eq('id', order).maybeSingle()
    if (!o || o.status !== 'refund_requested') return json(req, { error: 'This order has no refund request.' }, 400)
    if (o.payout_id) return json(req, { error: 'Commission for this sale was already paid out. Check with the affiliate before refunding.' }, 400)
    if (!o.razorpay_payment_id) return json(req, { error: 'No Razorpay payment found for this order.' }, 400)

    const r = await fetch(`https://api.razorpay.com/v1/payments/${o.razorpay_payment_id}/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + btoa(`${env('RAZORPAY_KEY_ID')}:${env('RAZORPAY_KEY_SECRET')}`) },
      body: JSON.stringify({ amount: o.amount * 100, speed: 'normal', notes: { order: o.id } }),
    })
    const rf = await r.json()
    if (!r.ok) { console.error('razorpay refund', rf); return json(req, { error: rf?.error?.description || 'Razorpay could not start the refund.' }, 502) }

    await db.from('orders').update({ status: 'refunded' }).eq('id', o.id).eq('status', 'refund_requested')
    return json(req, { ok: true, refund: rf.id })
  } catch (e) {
    console.error(e); return json(req, { error: 'Something went wrong. Please try again.' }, 500)
  }
})
