// Razorpay webhook: records payments even if the buyer closes the page before confirmation, and marks refunds.
// Razorpay dashboard → Webhooks → URL: https://<project>.supabase.co/functions/v1/razorpay-webhook
// Events: payment.captured, order.paid, refund.processed. Secret = RAZORPAY_WEBHOOK_SECRET.
import { admin, env, hmacHex, markOrderPaid, safeEqual } from '../_shared/util.ts'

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
