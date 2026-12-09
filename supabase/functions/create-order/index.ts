// Creates a Razorpay order for a bundle. The price is read on the server; the browser never sends or shows it.
// Body: { bundle: string, ref: string, coupon?: string }
import { admin, COMMISSION, cors, env, json, userFrom } from '../_shared/util.ts'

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
