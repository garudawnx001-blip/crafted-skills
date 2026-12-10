// Team only: copies one lesson's video from the old systeme.io storage into Crafted Skills' own private
// 'videos' store, then points the lesson at the new copy. The file streams server to server.
// Body: { lesson: uuid }
import { admin, cors, env, json, userFrom } from '../_shared/util.ts'

const OLD_HOSTS = ['d1yei2z3i6k35z.cloudfront.net']

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) })
  try {
    const db = admin()
    const user = await userFrom(req, db)
    if (!user) return json(req, { error: 'Please log in again.' }, 401)
    const { data: p } = await db.from('profiles').select('is_team').eq('id', user.id).single()
    if (!p?.is_team) return json(req, { error: 'Only the Crafted Skills team can do this.' }, 403)

    const { lesson } = await req.json()
    const { data: m } = await db.from('lesson_media').select('kind, ref, lessons(bundle)').eq('lesson_id', lesson).maybeSingle()
    if (!m) return json(req, { error: 'This lesson has no video.' }, 404)
    if (m.kind === 'storage') return json(req, { ok: true, already: true })
    if (m.kind !== 'mp4') return json(req, { error: 'Only videos from the old site can be moved.' }, 400)
    const src = new URL(m.ref)
    if (!OLD_HOSTS.includes(src.host)) return json(req, { error: 'This video is not on the old site.' }, 400)

    // Large files take minutes: copy in the background; the panel checks until the lesson switches over.
    const copy = async () => {
      const got = await fetch(src)
      if (!got.ok || !got.body) throw new Error(`old site ${got.status}`)
      const bundle = (m.lessons as unknown as { bundle: string }).bundle
      const path = `${bundle}/${crypto.randomUUID()}.mp4`
      const put = await fetch(`${env('SUPABASE_URL')}/storage/v1/object/videos/${path}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${env('SUPABASE_SERVICE_ROLE_KEY')}`, 'Content-Type': 'video/mp4', 'Cache-Control': '3600', 'x-upsert': 'false',
                   ...(got.headers.get('content-length') ? { 'Content-Length': got.headers.get('content-length')! } : {}) },
        body: got.body,
        // @ts-ignore Deno streams request bodies
        duplex: 'half',
      })
      if (!put.ok) throw new Error(`storage ${put.status} ${await put.text()}`)

      const { error } = await db.from('lesson_media').update({ kind: 'storage', ref: path }).eq('lesson_id', lesson)
      if (error) throw error
    }
    await db.from('lesson_media').update({ move_error: null }).eq('lesson_id', lesson)
    const task = copy().catch(async (e) => { console.error('video-import', lesson, e); await db.from('lesson_media').update({ move_error: String(e).slice(0, 300) }).eq('lesson_id', lesson) })
    // @ts-ignore EdgeRuntime exists on Supabase
    if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(task); else await task
    return json(req, { ok: true, started: true })
  } catch (e) {
    console.error(e); return json(req, { error: 'Something went wrong. Please try again.' }, 500)
  }
})
