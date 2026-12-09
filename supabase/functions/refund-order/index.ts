// Team approves a refund: sends the money back through Razorpay and marks the order refunded (no commission).
// Body: { order: string }
import { admin, cors, env, json, userFrom } from '../_shared/util.ts'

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
