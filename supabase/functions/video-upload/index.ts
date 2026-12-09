// Founders only: gets a one-time VdoCipher upload slot so a lesson video can be uploaded straight from the dashboard.
// Body: { title } → { videoId, upload: { uploadLink, policy, key, 'x-amz-*' } }
import { admin, cors, env, json, userFrom } from '../_shared/util.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) })
  try {
    const db = admin()
    const user = await userFrom(req, db)
    if (!user) return json(req, { error: 'Please log in again.' }, 401)
    const { data: p } = await db.from('profiles').select('is_team').eq('id', user.id).single()
    if (!p?.is_team) return json(req, { error: 'Only the Crafted Skills team can upload videos.' }, 403)
    const { title } = await req.json()
    const r = await fetch(`https://dev.vdocipher.com/api/videos?title=${encodeURIComponent(String(title || 'Lesson').slice(0, 120))}`, {
      method: 'PUT', headers: { Authorization: `Apisecret ${env('VDOCIPHER_API_SECRET')}`, Accept: 'application/json' },
    })
    const v = await r.json()
    if (!r.ok) { console.error('vdocipher', v); return json(req, { error: 'Video upload could not start. Check the VdoCipher key.' }, 502) }
    return json(req, { videoId: v.videoId, upload: v.clientPayload })
  } catch (e) {
    console.error(e); return json(req, { error: 'Something went wrong. Please try again.' }, 500)
  }
})
