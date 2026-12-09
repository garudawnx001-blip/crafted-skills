// Lesson list + player. Only buyers (and the team) can play:
// VdoCipher lessons get a 5-minute server token with a moving watermark; lessons moved from the old site
// play from their saved address, which only buyers are allowed to read.
import { useEffect, useState } from 'react'
import { supabase } from '../lib/pay'

type Lesson = { id: string; title: string; minutes: number | null; video_id: string | null; section: string | null }
type Media = { lesson_id: string; kind: 'mp4' | 'youtube'; ref: string }
type Screen = { kind: 'vdo' | 'mp4' | 'youtube'; src: string } | null

export function Lessons({ bundle, course, onPlay }: { bundle: string; course: string; onPlay?: () => void }) {
  const [list, setList] = useState<Lesson[] | null>(null)
  const [media, setMedia] = useState<Map<string, Media>>(new Map())
  const [cur, setCur] = useState<string>(); const [screen, setScreen] = useState<Screen>(null); const [err, setErr] = useState('')
  useEffect(() => {
    let live = true; setList(null); setScreen(null); setCur(undefined); setMedia(new Map())
    void supabase().then(async (sb) => {
      const { data } = await sb.from('lessons').select('id, title, minutes, video_id, section').eq('bundle', bundle).eq('course', course).order('position')
      const ids = (data || []).map((l) => l.id)
      const m = ids.length ? (await sb.from('lesson_media').select('lesson_id, kind, ref').in('lesson_id', ids)).data || [] : []
      if (live) { setList(data || []); setMedia(new Map((m as Media[]).map((x) => [x.lesson_id, x]))) }
    })
    return () => { live = false }
  }, [bundle, course])
  const play = async (l: Lesson) => {
    setCur(l.id); setScreen(null); setErr(''); onPlay?.()
    if (l.video_id) {
      const { data, error } = await (await supabase()).functions.invoke('video-otp', { body: { lesson: l.id } })
      if (error || data?.error) { setErr(data?.error || 'Video could not be loaded. Please try again.'); return }
      setScreen({ kind: 'vdo', src: `https://player.vdocipher.com/v2/?otp=${encodeURIComponent(data.otp)}&playbackInfo=${encodeURIComponent(data.playbackInfo)}` })
      return
    }
    const m = media.get(l.id)
    if (m?.kind === 'mp4') setScreen({ kind: 'mp4', src: m.ref })
    else if (m?.kind === 'youtube') setScreen({ kind: 'youtube', src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(m.ref)}?rel=0&modestbranding=1&autoplay=1` })
  }
  if (!list?.length) return null
  const playable = (l: Lesson) => !!l.video_id || media.has(l.id)
  return <div className="lessons">
    <div className="lscreen">
      {screen?.kind === 'mp4' ? <video key={screen.src} src={screen.src} controls autoPlay playsInline controlsList="nodownload" onContextMenu={(e) => e.preventDefault()} />
        : screen ? <iframe key={screen.src} src={screen.src} title="Lesson video" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
        : <div className="dim" style={{ display: 'grid', placeItems: 'center', height: '100%', color: '#fff', padding: 16, textAlign: 'center' }}>{err || (cur ? 'Loading…' : 'Choose a lesson to start')}</div>}
    </div>
    <ol className="llist">{list.map((l, i) => <li key={l.id}>
      {l.section && l.section !== list[i - 1]?.section && <div className="lsec">{l.section}</div>}
      <button className={cur === l.id ? 'on' : ''} disabled={!playable(l)} onClick={() => void play(l)}>
        <span>{i + 1}</span><b>{l.title}</b><small>{playable(l) ? (l.minutes ? `${l.minutes} min` : '▶') : 'Coming soon'}</small></button></li>)}</ol>
  </div>
}
