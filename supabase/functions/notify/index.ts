// Crafted Skills: automatic emails. Called by the database (pg_net) whenever something happens.
// It is given only {kind, id}; it reads the real row itself and sends each email at most once,
// so calling it from outside can never send anything that did not really happen.
import { createClient } from 'npm:@supabase/supabase-js@2'
import nodemailer from 'npm:nodemailer@6.9.16'

const env = (k: string, d?: string) => Deno.env.get(k) ?? d ?? ''
const SITE = env('SITE_URL', 'https://craftedskills.in')
const FROM = env('MAIL_FROM', 'hello.craftedskills@gmail.com')
const TEAM = env('TEAM_EMAIL', 'hello.craftedskills@gmail.com')
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })
const mailer = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: FROM, pass: env('GMAIL_APP_PASSWORD').replace(/\s+/g, '') } })

const inr = (n: number) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
const page = (title: string, body: string, cta?: [string, string]) => `<!doctype html><html><body style="margin:0;background:#f6f3fb;font-family:Arial,Helvetica,sans-serif;color:#24163f">
<div style="max-width:560px;margin:0 auto;padding:28px 18px"><div style="font-size:20px;font-weight:700;color:#4b1f8f;margin-bottom:18px">Crafted Skills</div>
<div style="background:#fff;border-radius:14px;padding:26px 24px;line-height:1.6;font-size:15px"><h2 style="margin:0 0 12px;font-size:20px">${esc(title)}</h2>${body}
${cta ? `<p style="margin:22px 0 4px"><a href="${cta[1]}" style="background:#4b1f8f;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;display:inline-block;font-weight:700">${esc(cta[0])}</a></p>` : ''}</div>
<p style="font-size:12px;color:#7a6f8c;margin-top:16px">Crafted Skills · Learn digital skills in Kannada · <a href="${SITE}" style="color:#7a6f8c">${SITE.replace(/^https?:\/\//, '')}</a></p></div></body></html>`

// Claims an email so it is sent only once; if sending then fails, the claim is released so the next event retries it.
async function once(claimed: string[], key: string) { const { error } = await db.from('notifications_sent').insert({ key }); if (!error) claimed.push(key); return !error }
async function send(to: string | null | undefined, subject: string, html: string) {
  if (!to) return
  await mailer.sendMail({ from: `Crafted Skills <${FROM}>`, to, subject, html })
}
async function profile(id?: string | null) {
  if (!id) return null
  const { data } = await db.from('profiles').select('name, email, phone').eq('id', id).maybeSingle()
  return data
}
async function bundleName(slug: string) {
  const { data } = await db.from('bundles').select('name').eq('slug', slug).maybeSingle()
  return data?.name || slug
}

async function handle(kind: string, id: string, claimed: string[]) {
  if (kind === 'application') {
    const { data: a } = await db.from('affiliates').select('user_id, status, full_name, phone, city, slug, reason').eq('user_id', id).maybeSingle()
    if (!a) return 'missing'
    const p = await profile(a.user_id)
    if (a.status === 'pending' && await once(claimed, `app:${id}:${a.full_name}`)) {
      await send(TEAM, `New affiliate application: ${a.full_name}`, page('New affiliate application',
        `<p><b>${esc(a.full_name)}</b> applied to become an affiliate.</p><p>Phone: ${esc(a.phone)}<br>City: ${esc(a.city)}<br>Email: ${esc(p?.email)}</p>`,
        ['Review application', `${SITE}/#/manage/affiliates/${id}`]))
    }
    if (a.status === 'approved' && await once(claimed, `app:${id}:approved`)) {
      await send(p?.email, 'You are now a Crafted Skills affiliate', page(`Welcome aboard, ${a.full_name}!`,
        `<p>Your affiliate application is approved. Share your link and earn <b>60%</b> on every course bought through it.</p><p>Your link: <a href="${SITE}/r/${a.slug}">${SITE.replace(/^https?:\/\//, '')}/r/${esc(a.slug)}</a></p><p>Earnings are paid every 15 days once you have ₹500 or more.</p>`,
        ['Open my affiliate dashboard', `${SITE}/#/partner`]))
    }
    if (a.status === 'rejected' && await once(claimed, `app:${id}:rejected`)) {
      await send(p?.email, 'About your Crafted Skills affiliate application', page('Application update',
        `<p>Thank you for applying, ${esc(a.full_name)}. We could not approve your application this time.</p>${a.reason ? `<p>Reason: ${esc(a.reason)}</p>` : ''}<p>You can reply to this email if you have questions.</p>`))
    }
    return 'ok'
  }
  if (kind === 'order') {
    const { data: o } = await db.from('orders').select('id, user_id, bundle, amount, ref_slug, commission, status, method').eq('id', id).maybeSingle()
    if (!o || o.method === 'systeme.io' || o.method === 'enrolment') return 'skip'
    const name = await bundleName(o.bundle); const buyer = await profile(o.user_id)
    if (o.status === 'paid' && await once(claimed, `order:${id}:paid`)) {
      await send(buyer?.email, `Payment received – ${name}`, page('Thank you for your purchase!',
        `<p>Hi ${esc(buyer?.name || 'there')}, your payment of <b>${inr(o.amount)}</b> for <b>${esc(name)}</b> is confirmed.</p><p>Order ID: ${esc(o.id)}</p><p>All lessons are now open in your account.</p>`,
        ['Start learning', `${SITE}/#/dashboard/learn/${o.bundle}`]))
      await send(TEAM, `New sale: ${name} – ${inr(o.amount)}`, page('New sale',
        `<p>${esc(buyer?.name)} (${esc(buyer?.email)}, ${esc(buyer?.phone)}) bought <b>${esc(name)}</b> for <b>${inr(o.amount)}</b>.</p><p>Order ID: ${esc(o.id)}${o.ref_slug ? `<br>Affiliate: ${esc(o.ref_slug)} · commission ${inr(o.commission)}` : ''}</p>`,
        ['Open orders', `${SITE}/#/manage/orders`]))
      if (o.ref_slug && Number(o.commission) > 0) {
        const { data: a } = await db.from('affiliates').select('user_id, full_name').eq('slug', o.ref_slug).maybeSingle()
        const ap = await profile(a?.user_id)
        await send(ap?.email, `You earned ${inr(o.commission)} 🎉`, page(`New sale through your link`,
          `<p>Hi ${esc(a?.full_name)}, someone bought <b>${esc(name)}</b> through your link.</p><p>Your commission: <b>${inr(o.commission)}</b>. It becomes payable after the 24-hour refund window.</p>`,
          ['See my earnings', `${SITE}/#/partner`]))
      }
    }
    if (o.status === 'refund_requested' && await once(claimed, `order:${id}:refund_requested`)) {
      await send(TEAM, `Refund requested: ${name}`, page('Refund requested',
        `<p>${esc(buyer?.name)} (${esc(buyer?.email)}) asked for a refund of <b>${inr(o.amount)}</b> for ${esc(name)}.</p><p>Order ID: ${esc(o.id)}</p>`,
        ['Review refunds', `${SITE}/#/manage/orders`]))
    }
    if (o.status === 'refunded' && await once(claimed, `order:${id}:refunded`)) {
      await send(buyer?.email, `Refund approved – ${name}`, page('Your refund is approved',
        `<p>Hi ${esc(buyer?.name || 'there')}, your refund of <b>${inr(o.amount)}</b> for ${esc(name)} is approved. It usually reaches your account in 5–7 working days.</p><p>Order ID: ${esc(o.id)}</p>`))
    }
    return 'ok'
  }
  if (kind === 'payout') {
    const { data: p } = await db.from('payouts').select('id, affiliate, amount, utr, paid_to').eq('id', id).maybeSingle()
    if (!p || !(await once(claimed, `payout:${id}`))) return 'skip'
    const { data: a } = await db.from('affiliates').select('full_name').eq('user_id', p.affiliate).maybeSingle()
    const ap = await profile(p.affiliate)
    await send(ap?.email, `Payout sent: ${inr(p.amount)}`, page('Your payout is on its way',
      `<p>Hi ${esc(a?.full_name)}, we have paid <b>${inr(p.amount)}</b> to ${esc(p.paid_to)}.</p><p>Reference (UTR): ${esc(p.utr)}</p>`,
      ['See payouts', `${SITE}/#/partner/payouts`]))
    return 'ok'
  }
  if (kind === 'message') {
    const { data: m } = await db.from('messages').select('id, name, email, subject, message').eq('id', id).maybeSingle()
    if (!m || !(await once(claimed, `message:${id}`))) return 'skip'
    await mailer.sendMail({ from: `Crafted Skills website <${FROM}>`, to: TEAM, replyTo: m.email, subject: `Website message: ${m.subject || m.name}`,
      html: page('New message from the website', `<p><b>${esc(m.name)}</b> (${esc(m.email)})</p><p style="white-space:pre-wrap">${esc(m.message)}</p><p style="color:#7a6f8c">Reply to this email to answer them directly.</p>`) })
    return 'ok'
  }
  return 'unknown'
}

Deno.serve(async (req) => {
  try {
    const { kind, id } = await req.json()
    if (typeof kind !== 'string' || id == null) return new Response('bad request', { status: 400 })
    const claimed: string[] = []
    let r: string
    try { r = await handle(kind, String(id), claimed) } catch (e) {
      if (claimed.length) await db.from('notifications_sent').delete().in('key', claimed)
      throw e
    }
    return new Response(JSON.stringify({ r }), { headers: { 'content-type': 'application/json' } })
  } catch (e) {
    console.error('notify failed', e)
    return new Response(JSON.stringify({ error: String((e as Error).message || e) }), { status: 500, headers: { 'content-type': 'application/json' } })
  }
})
