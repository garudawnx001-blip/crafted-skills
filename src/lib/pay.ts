// Real Razorpay Checkout. Used once the database is connected (VITE_SUPABASE_URL set); the preview keeps its test window.
// The amount is decided on the server and shown only inside Razorpay's own payment window.
import type { SupabaseClient } from '@supabase/supabase-js'

// Public project address and publishable key (safe to ship; row-level security protects the data)
export const SB_URL = import.meta.env.VITE_SUPABASE_URL || 'https://ezucrcqmgvywneqpoewe.supabase.co'
const SB_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_xTJBP82b99HuahLN0Qd_SA_zLuPD2yv'
export const BACKEND = import.meta.env.VITE_ACCOUNTS === '1' && import.meta.env.VITE_LOCAL !== '1'

let client: SupabaseClient | undefined
export async function supabase() {
  if (!client) {
    const { createClient } = await import('@supabase/supabase-js')
    client = createClient(SB_URL, SB_KEY, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true } })
  }
  return client
}

type RzpResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
declare global { interface Window { Razorpay?: new (o: Record<string, unknown>) => { open(): void; on(e: string, f: (r: unknown) => void): void } } }

function loadCheckout() {
  return new Promise<void>((res, rej) => {
    if (window.Razorpay) return res()
    const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.async = true
    s.onload = () => res(); s.onerror = () => rej(new Error('Could not open the payment window. Check your internet and try again.'))
    document.head.appendChild(s)
  })
}

export async function payWithRazorpay(opts: { bundle: string; ref: string; coupon?: string }): Promise<{ order: string }> {
  const sb = await supabase()
  const [, made] = await Promise.all([loadCheckout(), sb.functions.invoke('create-order', { body: opts })])
  if (made.error || made.data?.error) throw new Error(made.data?.error || (await made.error?.context?.json?.().catch(() => null))?.error || 'Payment could not be started.')
  const o = made.data
  return new Promise((resolve, reject) => {
    let failed = false
    const rzp = new window.Razorpay!({
      key: o.key, order_id: o.order_id, amount: o.amount, currency: o.currency,
      name: 'Crafted Skills', description: o.bundle, image: `${location.origin}${import.meta.env.BASE_URL}icon-192.png`,
      prefill: o.prefill, theme: { color: '#3a0a80' }, notes: { receipt: o.receipt },
      handler: async (r: RzpResponse) => {
        const v = await sb.functions.invoke('verify-payment', { body: r })
        // Even if this check fails, the Razorpay webhook records the payment on the server
        if (v.error || v.data?.error) reject(new Error('Payment received, but confirmation is taking a moment. Your course will appear in your dashboard shortly.'))
        else resolve({ order: v.data.order })
      },
      modal: { ondismiss: () => reject(new Error(failed ? 'Payment failed. No money was taken; please try again.' : 'Payment cancelled.')) },
    })
    // Razorpay keeps its window open after a failed attempt so the buyer can retry; only closing it ends the flow
    rzp.on('payment.failed', () => { failed = true })
    rzp.open()
  })
}
