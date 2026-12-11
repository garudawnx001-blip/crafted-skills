// video-otp (single-file build of supabase/functions/video-otp + _shared/util.ts)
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
// Gives a buyer a short-lived VdoCipher playback token for one lesson, with a moving watermark of their name and phone.
// Body: { lesson: uuid }. Secret: VDOCIPHER_API_SECRET.

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) })
  try {
    const db = admin()
    const user = await userFrom(req, db)
    if (!user) return json(req, { error: 'Please log in again.' }, 401)
    const { lesson } = await req.json()
    const { data: l } = await db.from('lessons').select('bundle, video_id').eq('id', lesson).maybeSingle()
    if (!l?.video_id) return json(req, { error: 'This lesson is coming soon.' }, 404)

    const { data: p } = await db.from('profiles').select('name, phone, is_team').eq('id', user.id).single()
    if (!p?.is_team) {
      const { count } = await db.from('orders').select('id', { count: 'exact', head: true })
        .eq('user_id', user.id).eq('bundle', l.bundle).in('status', ['paid', 'refund_requested'])
      if (!count) return json(req, { error: 'Buy this bundle to watch the lessons.' }, 403)
    }

    const mark = [{ type: 'rtext', text: `${p?.name || ''} ${p?.phone || user.email || ''}`.trim(), alpha: '0.45', color: '0xFFFFFF', size: '14', interval: '5000' }]
    const r = await fetch(`https://dev.vdocipher.com/api/videos/${l.video_id}/otp`, {
      method: 'POST',
      headers: { Authorization: `Apisecret ${env('VDOCIPHER_API_SECRET')}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ ttl: 300, annotate: JSON.stringify(mark) }),
    })
    const v = await r.json()
    if (!r.ok) { console.error('vdocipher', v); return json(req, { error: 'Video could not be loaded. Please try again.' }, 502) }
    return json(req, { otp: v.otp, playbackInfo: v.playbackInfo })
  } catch (e) {
    console.error(e); return json(req, { error: 'Something went wrong. Please try again.' }, 500)
  }
})
