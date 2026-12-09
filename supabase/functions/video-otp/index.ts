// Gives a buyer a short-lived VdoCipher playback token for one lesson, with a moving watermark of their name and phone.
// Body: { lesson: uuid }. Secret: VDOCIPHER_API_SECRET.
import { admin, cors, env, json, userFrom } from '../_shared/util.ts'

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
