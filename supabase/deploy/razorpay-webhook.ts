// razorpay-webhook (single-file build of supabase/functions/razorpay-webhook + _shared/util.ts)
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
// Razorpay webhook: records payments even if the buyer closes the page before confirmation, and marks refunds.
// Razorpay dashboard → Webhooks → URL: https://<project>.supabase.co/functions/v1/razorpay-webhook
// Events: payment.captured, order.paid, refund.processed. Secret = RAZORPAY_WEBHOOK_SECRET.

Deno.serve(async (req) => {
  const raw = await req.text()
  const sig = req.headers.get('x-razorpay-signature') || ''
  const expected = await hmacHex(env('RAZORPAY_WEBHOOK_SECRET'), raw)
  if (!safeEqual(expected, sig)) return new Response('bad signature', { status: 400 })

  const ev = JSON.parse(raw)
  const db = admin()
  const pay = ev.payload?.payment?.entity
  try {
    if ((ev.event === 'payment.captured' || ev.event === 'order.paid') && pay?.order_id) {
      await markOrderPaid(db, pay.order_id, pay.id, pay.method)
    } else if (ev.event === 'refund.processed') {
      const ref = ev.payload?.refund?.entity
      // Refunded sales earn no commission. Already-paid-out sales are left for the team to review.
      await db.from('orders').update({ status: 'refunded' }).eq('razorpay_payment_id', ref?.payment_id).is('payout_id', null)
    } else if (ev.event === 'payment.failed' && pay?.order_id) {
      await db.from('orders').update({ status: 'failed' }).eq('razorpay_order_id', pay.order_id).eq('status', 'created')
    }
  } catch (e) { console.error(e); return new Response('error', { status: 500 }) } // Razorpay retries
  return new Response('ok')
})
