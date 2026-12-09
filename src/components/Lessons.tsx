// Lesson list + VdoCipher player. Plays only for buyers: the server issues a 5-minute token with a moving watermark.
import { useEffect, useState } from 'react'
import { supabase } from '../lib/pay'

type Lesson = { id: string; title: string; minutes: number | null; video_id: string | null }

export function Lessons({ bundle, course }: { bundle: string; course: string }) {
  const [list, setList] = useState<Lesson[] | null>(null)
  const [cur, setCur] = useState<string>(); const [src, setSrc] = useState(''); const [err, setErr] = useState('')
  useEffect(() => {
    let live = true; setList(null); setSrc(''); setCur(undefined)
    supabase().then((sb) => sb.from('lessons').select('id, title, minutes, video_id').eq('bundle', bundle).eq('course', course).order('position'))
      .then(({ data }) => { if (live) setList(data || []) })
    return () => { live = false }
  }, [bundle, course])
  const play = async (l: Lesson) => {
    setCur(l.id); setSrc(''); setErr('')
    const { data, error } = await (await supabase()).functions.invoke('video-otp', { body: { lesson: l.id } })
    if (error || data?.error) { setErr(data?.error || 'Video could not be loaded. Please try again.'); return }
    setSrc(`https://player.vdocipher.com/v2/?otp=${encodeURIComponent(data.otp)}&playbackInfo=${encodeURIComponent(data.playbackInfo)}`)
  }
  if (!list?.length) return null
  return <div className="lessons">
    <div className="lscreen">{src ? <iframe src={src} title="Lesson video" allow="encrypted-media; fullscreen" allowFullScreen />
      : <div className="dim" style={{ display: 'grid', placeItems: 'center', height: '100%', color: '#fff' }}>{err || (cur ? 'Loading…' : 'Choose a lesson to start')}</div>}</div>
    <ol className="llist">{list.map((l, i) => <li key={l.id}><button className={cur === l.id ? 'on' : ''} disabled={!l.video_id} onClick={() => play(l)}>
      <span>{i + 1}</span><b>{l.title}</b><small>{l.video_id ? (l.minutes ? `${l.minutes} min` : '') : 'Coming soon'}</small></button></li>)}</ol>
  </div>
}
