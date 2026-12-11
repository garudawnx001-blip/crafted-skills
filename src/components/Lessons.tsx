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

// Which lessons this person has watched and where they stopped, kept on their device.
type Saved = { done: string[]; at: Record<string, number> }
const key = (uid?: string) => `cs.lessons.${uid || 'guest'}`
function loadSaved(uid?: string): Saved { try { const v = JSON.parse(localStorage.getItem(key(uid)) || ''); return { done: v.done || [], at: v.at || {} } } catch { return { done: [], at: {} } } }
function keep(uid: string | undefined, s: Saved) { try { localStorage.setItem(key(uid), JSON.stringify(s)) } catch { /* storage full or blocked */ } }

export function Lessons({ bundle, course, onPlay, onCount }: { bundle: string; course: string; onPlay?: () => void; onCount?: (n: number) => void }) {
  const { user } = useStore()
  const [list, setList] = useState<Lesson[] | null>(null)
  const [media, setMedia] = useState<Map<string, Media>>(new Map())
  const [cur, setCur] = useState<string>(); const [screen, setScreen] = useState<Screen>(null); const [err, setErr] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const [saved, setSaved] = useState<Saved>(() => loadSaved(user?.id))
  const [fake, setFake] = useState(false); const [next, setNext] = useState<Lesson | null>(null); const lastSave = useRef(0)
  useEffect(() => setSaved(loadSaved(user?.id)), [user?.id])
  const update = (f: (s: Saved) => Saved) => setSaved((s) => { const n = f(s); keep(user?.id, n); return n })
  useEffect(() => {
    let live = true; setList(null); setScreen(null); setCur(undefined); setMedia(new Map())
    void supabase().then(async (sb) => {
      const { data } = await sb.from('lessons').select('id, title, minutes, section').eq('bundle', bundle).eq('course', course).order('position')
      const ids = (data || []).map((l) => l.id)
      const m = ids.length ? (await sb.from('lesson_media').select('lesson_id, kind, ref').in('lesson_id', ids)).data || [] : []
      if (live) { setList(data || []); setMedia(new Map((m as Media[]).map((x) => [x.lesson_id, x]))); onCount?.((data || []).length) }
    })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bundle, course])
  const play = async (l: Lesson) => {
    setCur(l.id); setScreen(null); setErr(''); setNext(null); onPlay?.()
    if (box.current && box.current.getBoundingClientRect().top < 0) box.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    const m = media.get(l.id); if (!m) return
    if (m.kind === 'storage') {
      const { data, error } = await (await supabase()).storage.from('videos').createSignedUrl(m.ref, LINK_SECONDS)
      if (error || !data?.signedUrl) { setErr('This video could not be loaded. Please check your internet and try again.'); return }
      setScreen({ kind: 'video', src: data.signedUrl })
    } else if (m.kind === 'mp4') setScreen({ kind: 'video', src: m.ref })
    else setScreen({ kind: 'youtube', src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(m.ref)}?rel=0&modestbranding=1&autoplay=1` })
  }
  // Full screen keeps the name over the video. Phones that can't put a page element full screen (iPhone) get a full-window view instead.
  const full = () => {
    const el = box.current; if (!el) return
    if (document.fullscreenElement) { void document.exitFullscreen(); return }
    if (fake) { setFake(false); return }
    if (el.requestFullscreen) void el.requestFullscreen().catch(() => setFake(true)); else setFake(true)
  }
  useEffect(() => { if (!fake) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setFake(false) }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [fake])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!next) return; const t = setTimeout(() => void play(next), 6000); return () => clearTimeout(t) }, [next])
  if (!list?.length) return null
  const playable = list.filter((l) => media.has(l.id))
  const pos = playable.findIndex((l) => l.id === cur)
  const prev = pos > 0 ? playable[pos - 1] : null, after = pos >= 0 && pos < playable.length - 1 ? playable[pos + 1] : null
  const resume = playable.find((l) => !saved.done.includes(l.id)) || playable[0]
  const watched = playable.filter((l) => saved.done.includes(l.id)).length
  const onTime = (v: HTMLVideoElement) => {
    if (!cur || !v.duration) return
    if (v.currentTime / v.duration > .9 && !saved.done.includes(cur)) update((s) => ({ ...s, done: [...s.done, cur] }))
    if (Date.now() - lastSave.current > 5000) { lastSave.current = Date.now(); const t = Math.floor(v.currentTime); update((s) => ({ ...s, at: { ...s.at, [cur]: t } })) }
  }
  const onLoaded = (v: HTMLVideoElement) => { const t = cur ? saved.at[cur] : 0; if (t > 5 && t < v.duration - 15) v.currentTime = t }
  const onEnd = () => { if (cur) update((s) => ({ done: s.done.includes(cur) ? s.done : [...s.done, cur], at: { ...s.at, [cur]: 0 } })); if (after) setNext(after) }
  const mark = [user?.name, user?.phone || user?.email].filter(Boolean).join(' · ')
  return <div className="lessons">
    <div className={`lscreen ${fake ? 'lfake' : ''}`} ref={box}>
      {screen?.kind === 'video' ? <>
        <video key={screen.src} src={screen.src} controls autoPlay playsInline disablePictureInPicture controlsList="nodownload nofullscreen noremoteplayback"
          onContextMenu={(e) => e.preventDefault()} onError={() => setErr('This video could not be played. Please try again.')}
          onLoadedMetadata={(e) => onLoaded(e.currentTarget)} onTimeUpdate={(e) => onTime(e.currentTarget)} onEnded={onEnd} />
        {mark && <Watermark text={mark} />}
        <button className="lfull" onClick={full} aria-label={fake ? 'Exit full screen' : 'Full screen'}>{fake ? '✕' : '⛶'}</button>
        {next && <div className="lnext"><small>Up next</small><b>{next.title}</b>
          <div><button className="btn btn-w btn-sm" onClick={() => void play(next)}>Play now</button><button className="btn btn-g btn-sm lstay" onClick={() => setNext(null)}>Stay here</button></div></div>}
      </> : screen ? <iframe key={screen.src} src={screen.src} title="Lesson video" allow="autoplay; encrypted-media; fullscreen" allowFullScreen />
        : <div className="lidle">{err ? <p>{err}</p> : cur ? <p>Loading…</p> : resume && <>
          <p>{watched ? `${watched} of ${playable.length} lessons watched` : `${playable.length} lesson${playable.length > 1 ? 's' : ''} in this course`}</p>
          <button className="btn btn-w" onClick={() => void play(resume)}>▶ {watched ? 'Continue' : 'Start'}: {resume.title}</button></>}</div>}
    </div>
    {cur && <div className="lnav">
      <button className="btn btn-g btn-sm" disabled={!prev} onClick={() => prev && void play(prev)}>‹ Previous</button>
      <small>Lesson {pos + 1} of {playable.length} · {watched} watched</small>
      <button className="btn btn-g btn-sm" disabled={!after} onClick={() => after && void play(after)}>Next ›</button></div>}
    <ol className="llist">{list.map((l, i) => { const ok = media.has(l.id); return <li key={l.id}>
      {l.section && l.section !== list[i - 1]?.section && <div className="lsec">{l.section}</div>}
      <button className={cur === l.id ? 'on' : ''} disabled={!ok} onClick={() => void play(l)}>
        <span>{i + 1}</span><b>{l.title}</b><small>{!ok ? 'Coming soon' : saved.done.includes(l.id) ? '✓ Watched' : l.minutes ? `${l.minutes} min` : '▶'}</small></button></li> })}</ol>
  </div>
}

// The viewer's name and phone drift to a new spot every few seconds, so a screen recording shows who shared it.
function Watermark({ text }: { text: string }) {
  const [pos, setPos] = useState({ x: 8, y: 10 })
  useEffect(() => { const t = setInterval(() => setPos({ x: 4 + Math.random() * 56, y: 6 + Math.random() * 74 }), 6000); return () => clearInterval(t) }, [])
  return <div className="lmark" style={{ left: pos.x + '%', top: pos.y + '%' }} aria-hidden="true">{text}</div>
}
