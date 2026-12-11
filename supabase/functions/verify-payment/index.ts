// Confirms a payment right after Razorpay Checkout closes. The signature proves it really came from Razorpay.
// Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature }
import { admin, cors, env, hmacHex, json, markOrderPaid, safeEqual, userFrom } from '../_shared/util.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) })
  try {
    const db = admin()
    const user = await userFrom(req, db)
    if (!user) return json(req, { error: 'Please log in again.' }, 401)
    const { razorpay_order_id: o, razorpay_payment_id: p, razorpay_signature: s } = await req.json()
    if (!o || !p || !s) return json(req, { error: 'Missing payment details.' }, 400)

    const expected = await hmacHex(env('RAZORPAY_KEY_SECRET'), `${o}|${p}`)
    if (!safeEqual(expected, String(s))) return json(req, { error: 'Payment could not be verified.' }, 400)

    const { data: order } = await db.from('orders').select('id, user_id, status').eq('razorpay_order_id', o).maybeSingle()
    if (!order || order.user_id !== user.id) return json(req, { error: 'Order not found.' }, 404)
    if (order.status === 'created' || order.status === 'failed') await markOrderPaid(db, o, p) // a buyer can retry after a failed attempt on the same order
    return json(req, { ok: true, order: order.id })
  } catch (e) {
    console.error(e); return json(req, { error: 'Something went wrong. If money was taken, contact us with your payment reference.' }, 500)
  }
})
