// create-order (single-file build of supabase/functions/create-order + _shared/util.ts)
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

// ----- function -----
// Creates a Razorpay order for a bundle. The price is read on the server; the browser never sends or shows it.
// Body: { bundle: string, ref: string, coupon?: string }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) })
  try {
    const db = admin()
    const user = await userFrom(req, db)
    if (!user) return json(req, { error: 'Please log in to continue.' }, 401)
    const { bundle, ref, coupon } = await req.json()

    const { data: b } = await db.from('bundles').select('slug, name, price').eq('slug', bundle).eq('active', true).maybeSingle()
    if (!b) return json(req, { error: 'This bundle is not available.' }, 400)

    // Courses are sold only through an approved affiliate's link
    const { data: aff } = await db.from('affiliates').select('user_id, slug').eq('slug', String(ref || '').toLowerCase()).eq('status', 'approved').maybeSingle()
    if (!aff) return json(req, { error: 'This course is sold through a Crafted Skills affiliate link.' }, 400)
    const refSlug = aff.user_id === user.id ? null : aff.slug // no commission on your own purchase

    const { count } = await db.from('orders').select('id', { count: 'exact', head: true })
      .eq('user_id', user.id).eq('bundle', b.slug).in('status', ['paid', 'refund_requested'])
    if (count) return json(req, { error: 'You already own this bundle.' }, 400)

    let amount = b.price, code: string | null = null
    if (coupon) {
      const { data: c } = await db.from('coupons').select('code, kind, value').eq('code', String(coupon).trim().toUpperCase()).eq('active', true).maybeSingle()
      if (!c) return json(req, { error: 'This coupon is not valid.' }, 400)
      amount = Math.max(1, Math.round(c.kind === 'pct' ? b.price * (1 - c.value / 100) : b.price - c.value)); code = c.code
    }

    const id = 'CS' + Date.now().toString().slice(-9) + Math.floor(Math.random() * 10)
    const keyId = env('RAZORPAY_KEY_ID')
    const r = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + btoa(`${keyId}:${env('RAZORPAY_KEY_SECRET')}`) },
      body: JSON.stringify({ amount: amount * 100, currency: 'INR', receipt: id, notes: { bundle: b.slug, user: user.id, ref: refSlug ?? '' } }),
    })
    const rz = await r.json()
    if (!r.ok) { console.error('razorpay', rz); return json(req, { error: 'Payment could not be started. Please try again.' }, 502) }

    const { error } = await db.from('orders').insert({
      id, user_id: user.id, bundle: b.slug, list_price: b.price, amount, coupon: code, ref_slug: refSlug,
      commission: refSlug ? Math.round(amount * COMMISSION) : null, status: 'created', razorpay_order_id: rz.id,
    })
    if (error) throw error

    const { data: p } = await db.from('profiles').select('name, email, phone').eq('id', user.id).single()
    return json(req, { key: keyId, order_id: rz.id, amount: rz.amount, currency: 'INR', receipt: id, bundle: b.name, prefill: { name: p?.name, email: p?.email, contact: p?.phone } })
  } catch (e) {
    console.error(e); return json(req, { error: 'Something went wrong. Please try again.' }, 500)
  }
})
