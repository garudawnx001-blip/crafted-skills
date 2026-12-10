// Lesson list + player. Only buyers (and the team) can play.
// Videos live in the private 'videos' store in Supabase: the player asks for a link that expires in a few hours
// (the database checks the person bought the bundle) and puts the viewer's name and phone over the video.
// Lessons not yet moved from the old site still play from their old address; YouTube lessons play from YouTube.
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/pay'
import { useStore } from '../lib/store'

type Lesson = { id: string; title: string; minutes: number | null; section: string | null }
type Media = { lesson_id: string; kind: 'mp4' | 'youtube' | 'storage'; ref: string }
type Screen = { kind: 'video' | 'youtube'; src: string } | null
const LINK_SECONDS = 4 * 3600

export function Lessons({ bundle, course, onPlay }: { bundle: string; course: string; onPlay?: () => void }) {
  const { user } = useStore()
  const [list, setList] = useState<Lesson[] | null>(null)
  const [media, setMedia] = useState<Map<string, Media>>(new Map())
  const [cur, setCur] = useState<string>(); const [screen, setScreen] = useState<Screen>(null); const [err, setErr] = useState('')
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let live = true; setList(null); setScreen(null); setCur(undefined); setMedia(new Map())
    void supabase().then(async (sb) => {
      const { data } = await sb.from('lessons').select('id, title, minutes, section').eq('bundle', bundle).eq('course', course).order('position')
      const ids = (data || []).map((l) => l.id)
      const m = ids.length ? (await sb.from('lesson_media').select('lesson_id, kind, ref').in('lesson_id', ids)).data || [] : []
      if (live) { setList(data || []); setMedia(new Map((m as Media[]).map((x) => [x.lesson_id, x]))) }
    })
    return () => { live = false }
  }, [bundle, course])
  const play = async (l: Lesson) => {
    setCur(l.id); setScreen(null); setErr(''); onPlay?.()
    const m = media.get(l.id); if (!m) return
    if (m.kind === 'storage') {
      const { data, error } = await (await supabase()).storage.from('videos').createSignedUrl(m.ref, LINK_SECONDS)
      if (error || !data?.signedUrl) { setErr('This video could not be loaded. Please check your internet and try again.'); return }
      setScreen({ kind: 'video', src: data.signedUrl })
    } else if (m.kind === 'mp4') setScreen({ kind: 'video', src: m.ref })
    else setScreen({ kind: 'youtube', src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(m.ref)}?rel=0&modestbranding=1&autoplay=1` })
  }
  const full = () => { const el = box.current; if (!el) return; if (document.fullscreenElement) void document.exitFullscreen(); else void el.requestFullscreen?.().catch(() => {}) }
  if (!list?.length) return null
  const mark = [user?.name, user?.phone || user?.email].filter(Boolean).join(' · ')
  return <div className="lessons">
    <div className="lscreen" ref={box}>
      {screen?.kind === 'video' ? <>
        <video key={screen.src} src={screen.src} controls autoPlay playsInline disablePictureInPicture controlsList="nodownload nofullscreen noremoteplayback"
          onContextMenu={(e) => e.preventDefault()} onError={() => setErr('This video could not be played. Please try again.')} />
        {mark && <Watermark text={mark} />}
        <button className="lfull" onClick={full} aria-label="Full screen">⛶</button>
      </> : screen ? <iframe key={screen.src} src={screen.src} title="Lesson video" allow="autoplay; encrypted-media; fullscreen" allowFullScreen />
        : <div className="dim" style={{ display: 'grid', placeItems: 'center', height: '100%', color: '#fff', padding: 16, textAlign: 'center' }}>{err || (cur ? 'Loading…' : 'Choose a lesson to start')}</div>}
    </div>
    <ol className="llist">{list.map((l, i) => { const ok = media.has(l.id); return <li key={l.id}>
      {l.section && l.section !== list[i - 1]?.section && <div className="lsec">{l.section}</div>}
      <button className={cur === l.id ? 'on' : ''} disabled={!ok} onClick={() => void play(l)}>
        <span>{i + 1}</span><b>{l.title}</b><small>{ok ? (l.minutes ? `${l.minutes} min` : '▶') : 'Coming soon'}</small></button></li> })}</ol>
  </div>
}

// The viewer's name and phone drift to a new spot every few seconds, so a screen recording shows who shared it.
function Watermark({ text }: { text: string }) {
  const [pos, setPos] = useState({ x: 8, y: 10 })
  useEffect(() => { const t = setInterval(() => setPos({ x: 4 + Math.random() * 56, y: 6 + Math.random() * 74 }), 6000); return () => clearInterval(t) }, [])
  return <div className="lmark" style={{ left: pos.x + '%', top: pos.y + '%' }} aria-hidden="true">{text}</div>
}
