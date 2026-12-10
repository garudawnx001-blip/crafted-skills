// Crafted Skills founders' control panel: business overview, course catalogue (with video upload),
// students, leads and systeme.io import. Reads the database directly; row-level security allows the team only.
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BUNDLES } from '../data/site'
import { affiliateStats, leaderboard, refreshAll, useStore, type Order } from '../lib/store'
import { SB_URL, supabase } from '../lib/pay'
import { Icon } from '../components/ui'

const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN')
const DAY = 864e5
const fmt = (t: number) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
const ago = (t: number) => { const m = Math.round((Date.now() - t) / 6e4); return m < 60 ? `${m || 1} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : fmt(t) }
const bundleName = (s: string) => BUNDLES.find((b) => b.slug === s)?.name || s

function Head({ title, sub, right }: { title: string; sub?: ReactNode; right?: ReactNode }) {
  return <div className="dtop"><div><h1 className="h2">{title}</h1>{sub && <p className="muted" style={{ marginTop: 6 }}>{sub}</p>}</div>{right}</div>
}
function Stat({ l, v, e, tone }: { l: string; v: ReactNode; e?: ReactNode; tone?: 'up' | 'warn' }) {
  return <div className={`mstat ${tone || ''}`}><small>{l}</small><b>{v}</b>{e && <span>{e}</span>}</div>
}

/* ---------- charts (plain SVG, no libraries) ---------- */
export function AreaChart({ data, money = true, h = 190 }: { data: { l: string; v: number }[]; money?: boolean; h?: number }) {
  const W = 640, H = h, P = 26, max = Math.max(1, ...data.map((d) => d.v))
  const x = (i: number) => P + (i * (W - P * 2)) / Math.max(1, data.length - 1), y = (v: number) => H - 22 - (v / max) * (H - 44)
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.v).toFixed(1)}`).join('')
  const [hov, setHov] = useState<number | null>(null)
  return <div className="achart" onMouseLeave={() => setHov(null)}>
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Chart, highest ${money ? inr(max) : max}`}>
      <defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7c3aed" stopOpacity=".32" /><stop offset="1" stopColor="#7c3aed" stopOpacity="0" /></linearGradient></defs>
      {[0, .5, 1].map((f) => <line key={f} x1={P} x2={W - P} y1={y(max * f)} y2={y(max * f)} stroke="#ece6f7" />)}
      <path d={`${line}L${x(data.length - 1)},${H - 22}L${x(0)},${H - 22}Z`} fill="url(#ag)" />
      <path d={line} fill="none" stroke="#5b21b6" strokeWidth="2.5" strokeLinejoin="round" />
      {data.map((_, i) => <rect key={i} x={x(i) - (W - P * 2) / data.length / 2} y={0} width={(W - P * 2) / data.length} height={H} fill="transparent" onMouseEnter={() => setHov(i)} onTouchStart={() => setHov(i)} />)}
      {hov !== null && <><line x1={x(hov)} x2={x(hov)} y1={12} y2={H - 22} stroke="#c4b5fd" strokeDasharray="4 4" /><circle cx={x(hov)} cy={y(data[hov].v)} r="5" fill="#5b21b6" stroke="#fff" strokeWidth="2" /></>}
      {data.map((d, i) => (i % Math.ceil(data.length / 6) === 0 || i === data.length - 1) && <text key={i} x={x(i)} y={H - 4} textAnchor="middle" fontSize="11" fill="#8a7fa3">{d.l}</text>)}
    </svg>
    {hov !== null && <div className="atip" style={{ left: `${(x(hov) / W) * 100}%` }}><b>{money ? inr(data[hov].v) : data[hov].v}</b><span>{data[hov].l}</span></div>}
  </div>
}
function HBars({ rows, money }: { rows: { l: string; v: number; s?: string }[]; money?: boolean }) {
  const max = Math.max(1, ...rows.map((r) => r.v))
  return <div className="hbars">{rows.map((r) => <div key={r.l}><div className="hb-l"><span>{r.l}</span><b>{money ? inr(r.v) : r.v}{r.s && <small> {r.s}</small>}</b></div><div className="hb-t"><i style={{ width: `${(r.v / max) * 100}%` }} /></div></div>)}</div>
}
function series(orders: Order[], days: number, pick: (o: Order) => number) {
  const start = new Date(); start.setHours(0, 0, 0, 0); const s0 = +start - (days - 1) * DAY
  const out = Array.from({ length: days }, (_, i) => ({ l: fmt(s0 + i * DAY), v: 0 }))
  for (const o of orders) { const i = Math.floor((o.createdAt - s0) / DAY); if (i >= 0 && i < days) out[i].v += pick(o) }
  return out
}

/* ---------- 1. Business overview ---------- */
export function BusinessOverview() {
  const { db } = useStore()
  const [range, setRange] = useState<7 | 30 | 90>(30)
  const owners = db.orders.filter((o) => o.status === 'paid' || o.status === 'refund-requested')
  const paid = owners.filter((o) => o.method !== 'enrolment') // free course access given on the old site is not a sale
  const sum = (a: Order[]) => a.reduce((s, o) => s + o.amount, 0)
  const since = (d: number) => paid.filter((o) => o.createdAt >= Date.now() - d * DAY)
  const t0 = new Date(); t0.setHours(0, 0, 0, 0)
  const today = paid.filter((o) => o.createdAt >= +t0)
  const prev = paid.filter((o) => o.createdAt >= Date.now() - 2 * range * DAY && o.createdAt < Date.now() - range * DAY)
  const cur = since(range), growth = sum(prev) ? Math.round(((sum(cur) - sum(prev)) / sum(prev)) * 100) : null
  const students = new Set(owners.map((o) => o.userId)).size
  const realUsers = db.users.filter((u) => !u.legacy && !u.id.startsWith('buyer-'))
  const newSignups = realUsers.filter((u) => u.createdAt >= Date.now() - range * DAY).length
  const affs = db.users.filter((u) => u.aff?.status === 'approved'), pending = db.users.filter((u) => u.aff?.status === 'pending')
  const lb = leaderboard()
  const comm = lb.map((r) => affiliateStats(r.code)), due = comm.reduce((a, s) => a + s.due, 0), hold = comm.reduce((a, s) => a + s.hold, 0)
  // commission earned on the old site by affiliates who have not signed up here yet (owed, paid once they join)
  const oldOwed = lb.filter((r) => r.code.startsWith('old-')).reduce((a, r) => a + r.earned, 0)
  const refunds = db.orders.filter((o) => o.status === 'refund-requested')
  const visits = db.clicks.filter((c) => c.at >= Date.now() - range * DAY).length, viaLink = cur.filter((o) => o.refCode).length
  const byBundle = BUNDLES.map((b) => ({ l: b.name, v: sum(cur.filter((o) => o.bundle === b.slug)), s: `· ${cur.filter((o) => o.bundle === b.slug).length} sold` })).sort((a, b) => b.v - a.v)
  const userName = (id: string) => db.users.find((u) => u.id === id)?.name || 'Someone'
  const feed = [
    ...paid.map((o) => ({ t: o.createdAt, icon: 'rupee', text: <><b>{userName(o.userId)}</b> bought {bundleName(o.bundle)}{o.refCode && <> via <b>{o.refCode}</b></>}{o.method === 'systeme.io' && <> on systeme.io</>}</>, amt: inr(o.amount) })),
    ...realUsers.map((u) => ({ t: u.createdAt, icon: 'user', text: <><b>{u.name || u.email}</b> created an account</>, amt: '' })),
    ...db.users.filter((u) => u.aff).map((u) => ({ t: u.aff!.submittedAt, icon: 'shield', text: <><b>{u.aff!.fullName}</b> applied to become an affiliate</>, amt: '' })),
    ...db.payouts.map((p) => ({ t: p.at, icon: 'wallet', text: <>Payout sent to <b>{p.code}</b></>, amt: inr(p.amount) })),
    ...db.messages.map((m) => ({ t: m.at, icon: 'mail', text: <><b>{m.name}</b> sent a message</>, amt: '' })),
  ].sort((a, b) => b.t - a.t).slice(0, 14)
  const todo = [
    pending.length && { to: '/manage/affiliates', text: `${pending.length} affiliate application${pending.length > 1 ? 's' : ''} to review` },
    due > 0 && { to: '/manage/payouts', text: `${inr(due)} commission ready to pay` },
    refunds.length && { to: '/manage/orders', text: `${refunds.length} refund request${refunds.length > 1 ? 's' : ''}` },
  ].filter(Boolean) as { to: string; text: string }[]
  return <>
    <Head title="Business overview" sub={`Today · ${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}`}
      right={<div className="seg" style={{ gridTemplateColumns: 'repeat(3,1fr)', width: 220 }}>{([7, 30, 90] as const).map((d) => <button key={d} className={range === d ? 'on' : ''} onClick={() => setRange(d)}>{d} days</button>)}</div>} />
    {todo.length > 0 && <div className="mtodo">{todo.map((t) => <Link key={t.to} to={t.to}><Icon n="bell" s={16} />{t.text}<span>→</span></Link>)}</div>}
    <div className="mstats">
      <Stat l={`Revenue · ${range} days`} v={inr(sum(cur))} e={growth === null ? `${cur.length} orders` : <span className={growth >= 0 ? 'gup' : 'gdown'}>{growth >= 0 ? '▲' : '▼'} {Math.abs(growth)}% vs previous {range} days</span>} tone="up" />
      <Stat l="Today" v={inr(sum(today))} e={`${today.length} order${today.length === 1 ? '' : 's'}`} />
      <Stat l="All-time revenue" v={inr(sum(paid))} e={`${paid.length} orders · avg ${inr(paid.length ? sum(paid) / paid.length : 0)}`} />
      <Stat l="Students" v={students} e={`${newSignups} new sign-ups in ${range} days`} />
      <Stat l="Affiliates" v={affs.length} e={<Link className="link" to="/manage/affiliates">{pending.length} waiting for approval</Link>} />
      <Stat l="Commission to pay" v={inr(due)} e={oldOwed ? `+ ${inr(oldOwed)} owed to old-site affiliates once they sign up` : hold ? `${inr(hold)} still in 24-h refund window` : 'Paid every 15 days'} tone={due ? 'warn' : undefined} />
      <Stat l="Link visits" v={visits} e={`${viaLink} sales from links · ${visits ? Math.round((viaLink / visits) * 100) : 0}% conversion`} />
      <Stat l="Refund requests" v={refunds.length} e={<Link className="link" to="/manage/orders">Review</Link>} tone={refunds.length ? 'warn' : undefined} />
    </div>
    <div className="mgrid">
      <div className="panel"><div className="ph"><h2>Revenue</h2><small>Last {range} days</small></div><AreaChart data={series(paid, range, (o) => o.amount)} /></div>
      <div className="panel"><div className="ph"><h2>Live activity</h2><span className="live">● Live</span></div>
        <ul className="feed">{feed.length ? feed.map((f, i) => <li key={i}><i><Icon n={f.icon} s={15} /></i><p>{f.text}<small>{ago(f.t)}</small></p>{f.amt && <b>{f.amt}</b>}</li>) : <li><p className="dim">Activity shows up here as it happens.</p></li>}</ul></div>
      <div className="panel"><div className="ph"><h2>Sales by bundle</h2><small>Last {range} days</small></div><HBars rows={byBundle} money /></div>
      <div className="panel"><div className="ph"><h2>New sign-ups</h2><small>Last {range} days</small></div><AreaChart money={false} h={150} data={series(realUsers.map((u) => ({ createdAt: u.createdAt } as Order)), range, () => 1)} /></div>
      <div className="panel"><div className="ph"><h2>Top affiliates</h2><Link className="link" to="/manage/leaderboard">Leaderboard</Link></div>
        <HBars rows={lb.slice(0, 6).map((r) => ({ l: r.name, v: r.earned, s: `· ${r.sales} sales` }))} money /></div>
      <div className="panel"><div className="ph"><h2>Commission</h2><Link className="link" to="/manage/payouts">Payouts</Link></div>
        <HBars rows={[{ l: 'Earned by affiliates (all time)', v: comm.reduce((a, s) => a + s.earned, 0) + oldOwed }, { l: 'Paid out', v: comm.reduce((a, s) => a + s.paid, 0) }, { l: 'Ready to pay', v: due }, { l: 'In refund window', v: hold }, { l: 'Owed to old-site affiliates (not signed up yet)', v: oldOwed }]} money /></div>
    </div>
  </>
}

/* ---------- 2. Course catalogue: bundles, prices, courses, lessons, video upload ---------- */
type CRow = { id: string; bundle: string; name: string; status: 'live' | 'soon'; position: number }
type LRow = { id: string; bundle: string; course: string; title: string; position: number; minutes: number | null; section?: string | null; lesson_media?: { kind: string } | { kind: string }[] | null }
const mediaOf = (l: LRow) => { const m = Array.isArray(l.lesson_media) ? l.lesson_media[0] : l.lesson_media; return m?.kind }
type BRow = { slug: string; name: string; price: number; active: boolean }
export function Catalog({ slug }: { slug?: string }) {
  const [bundles, setBundles] = useState<BRow[]>([]); const [courses, setCourses] = useState<CRow[]>([]); const [lessons, setLessons] = useState<LRow[]>([])
  const [msg, setMsg] = useState(''); const [tick, setTick] = useState(0); const [moving, setMoving] = useState('')
  useEffect(() => { void (async () => {
    const sb = await supabase()
    const [b, c, l] = await Promise.all([sb.from('bundles').select('*').order('price'), sb.from('courses').select('*').order('position'), sb.from('lessons').select('*, lesson_media(kind)').order('position')])
    setBundles(b.data || []); setCourses(c.data || []); setLessons(l.data || [])
  })() }, [tick])
  const reload = () => { setTick((t) => t + 1); void refreshAll() }
  const run = async (p: PromiseLike<{ error: { message: string } | null }>, ok: string) => { const { error } = await p; setMsg(error ? 'Could not save: ' + error.message : ok); reload() }
  const oldAll = lessons.filter((l) => mediaOf(l) === 'mp4')
  if (!slug) return <>
    <Head title="Courses & bundles" sub="Prices, courses and lesson videos. Changes show on the website straight away." />
    {msg && <div className="alert info" style={{ marginBottom: 14 }}>{msg}</div>}
    {oldAll.length > 0 && <div className="alert info" style={{ marginBottom: 14, display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
      <span>{moving || `${oldAll.length} lesson videos still play from systeme.io. Move them into Crafted Skills' own storage before closing systeme.io.`}</span>
      <button className="btn btn-p btn-sm" disabled={!!moving} onClick={() => void (async () => { const r = await moveVideos(oldAll, setMoving); setMoving(''); setMsg(r); reload() })()}>{moving ? 'Moving… keep this page open' : 'Move all videos'}</button></div>}
    <div className="catgrid">{bundles.map((b) => { const cs = courses.filter((c) => c.bundle === b.slug), ls = lessons.filter((l) => l.bundle === b.slug)
      const img = BUNDLES.find((x) => x.slug === b.slug)?.image
      return <Link key={b.slug} to={`/manage/courses/${b.slug}`} className="catcard">{img && <img src={img} alt="" loading="lazy" />}<div><h3>{b.name}</h3>
        <p>{cs.length} courses · {cs.filter((c) => c.status === 'live').length} live · {ls.filter((l) => mediaOf(l)).length} videos</p><b>{inr(b.price)}</b>{!b.active && <span className="badge warn">Hidden</span>}</div></Link> })}</div>
  </>
  const b = bundles.find((x) => x.slug === slug); if (!b) return <p className="dim">Loading…</p>
  const cs = courses.filter((c) => c.bundle === slug)
  return <>
    <Head title={b.name} sub={<Link className="link" to="/manage/courses">← All bundles</Link>} />
    {msg && <div className="alert info" style={{ marginBottom: 14 }}>{msg}</div>}
    <div className="panel" style={{ marginBottom: 16 }}><h2>Price</h2>
      <form className="row-f" onSubmit={(e) => { e.preventDefault(); const v = Number(new FormData(e.currentTarget).get('p')); if (v > 0) void run((async () => (await supabase()).from('bundles').update({ price: v }).eq('slug', slug))(), 'Price saved. New orders use this price.') }}>
        <label>₹ <input name="p" className="input" inputMode="numeric" defaultValue={b.price} key={b.price} style={{ width: 140 }} /></label><button className="btn btn-p btn-sm">Save price</button>
        <label className="check" style={{ marginLeft: 'auto' }}><input type="checkbox" checked={b.active} onChange={(e) => void run((async () => (await supabase()).from('bundles').update({ active: e.target.checked }).eq('slug', slug))(), e.target.checked ? 'Bundle is on sale.' : 'Bundle is hidden from checkout.')} /><span>On sale</span></label>
      </form><p className="dim" style={{ fontSize: 13 }}>The price is shown only inside the Razorpay payment window, never on the website.</p></div>
    {cs.map((c, i) => <CourseBox key={c.id} c={c} first={i === 0} last={i === cs.length - 1} prevId={cs[i - 1]?.id} nextId={cs[i + 1]?.id} lessons={lessons.filter((l) => l.bundle === slug && l.course === c.name)} run={run} setMsg={setMsg} reload={reload} />)}
    <form className="panel row-f" onSubmit={(e) => { e.preventDefault(); const n = String(new FormData(e.currentTarget).get('n') || '').trim(); if (n) void run((async () => (await supabase()).from('courses').insert({ bundle: slug, name: n, status: 'soon', position: cs.length }))(), `${n} added as Coming Soon.`); e.currentTarget.reset() }}>
      <input name="n" className="input" placeholder="New course name, e.g. Reels Editing" /><button className="btn btn-p btn-sm"><Icon n="plus" s={16} />Add course</button></form>
  </>
}
function CourseBox({ c, first, last, prevId, nextId, lessons, run, setMsg, reload }: { c: CRow; first: boolean; last: boolean; prevId?: string; nextId?: string; lessons: LRow[]; run: (p: PromiseLike<{ error: { message: string } | null }>, ok: string) => Promise<void>; setMsg: (s: string) => void; reload: () => void }) {
  const [open, setOpen] = useState(false); const [up, setUp] = useState<{ name: string; pct: number; step?: string } | null>(null); const [moving, setMoving] = useState('')
  const sb = () => supabase()
  const swap = (otherId: string, dir: number) => run((async () => { const s = await sb(); await s.from('courses').update({ position: c.position + dir }).eq('id', c.id); return s.from('courses').update({ position: c.position }).eq('id', otherId) })(), 'Order saved.')
  // Upload a video for a lesson (new, or replacing the old one). Big files go up in small pieces and resume after a drop.
  const attach = async (lessonId: string, file: File) => {
    try {
      const minutes = await videoMinutes(file)
      setUp({ name: file.name, pct: 0, step: 'Making it lighter' })
      const small = await shrinkVideo(file, (pct) => setUp({ name: file.name, pct, step: 'Making it lighter' }))
      const path = await uploadVideo(c.bundle, small, (pct) => setUp({ name: file.name, pct, step: 'Uploading' }), file.name)
      const s = await sb()
      const { error } = await s.from('lesson_media').upsert({ lesson_id: lessonId, kind: 'storage', ref: path })
      if (error) throw new Error('Video uploaded but could not be linked: ' + error.message)
      if (minutes) await s.from('lessons').update({ minutes }).eq('id', lessonId)
      setMsg('Video ready. Buyers can watch it now.')
    } catch (x) { setMsg((x as Error).message) } finally { setUp(null); reload() }
  }
  const addLesson = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const form = e.currentTarget; const f = new FormData(form); const title = String(f.get('t') || '').trim(); const file = f.get('f') as File | null
    if (!title) return setMsg('Give the lesson a title.')
    const { data, error } = await (await sb()).from('lessons').insert({ bundle: c.bundle, course: c.name, title, position: lessons.length }).select('id').single()
    if (error || !data) return setMsg('Could not save: ' + (error?.message || 'try again'))
    form.reset()
    if (file && file.size) await attach(data.id, file); else { setMsg('Lesson added without a video (shows as Coming soon). Use "Add video" on it any time.'); reload() }
  }
  const moveOld = async (ls: LRow[]) => { const r = await moveVideos(ls, setMoving); setMoving(''); setMsg(r); reload() }
  const old = lessons.filter((l) => mediaOf(l) === 'mp4')
  return <div className="panel cbox">
    <div className="cb-h">
      <button className="cb-t" onClick={() => setOpen(!open)} aria-expanded={open}><Icon n="play" s={16} /><b>{c.name}</b><small>{lessons.length} lesson{lessons.length === 1 ? "" : "s"}</small></button>
      <select className="input" value={c.status} aria-label={`Status of ${c.name}`} onChange={(e) => void run((async () => (await sb()).from('courses').update({ status: e.target.value }).eq('id', c.id))(), `${c.name} is now ${e.target.value === 'live' ? 'Available now' : 'Coming Soon'}.`)}><option value="live">Available now</option><option value="soon">Coming Soon</option></select>
      <div className="cb-a">
        <button className="iconbtn" disabled={first} onClick={() => prevId && void swap(prevId, -1)} aria-label="Move up">↑</button>
        <button className="iconbtn" disabled={last} onClick={() => nextId && void swap(nextId, 1)} aria-label="Move down">↓</button>
        <button className="iconbtn" aria-label="Rename" onClick={() => { const n = prompt('New course name', c.name)?.trim(); if (n && n !== c.name) void run((async () => (await sb()).rpc('rename_course', { p_id: c.id, p_name: n }))(), 'Renamed.') }}>✎</button>
        <button className="iconbtn" aria-label="Delete course" onClick={() => { if (confirm(`Delete ${c.name} and its ${lessons.length} lessons? Students lose access to them.`)) void run((async () => { const s = await sb(); await s.from('lessons').delete().eq('bundle', c.bundle).eq('course', c.name); return s.from('courses').delete().eq('id', c.id) })(), 'Course deleted.') }}>🗑</button>
      </div>
    </div>
    {open && <div className="cb-b">
      {old.length > 0 && <div className="alert info" style={{ marginBottom: 10, display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <span>{moving || `${old.length} video${old.length === 1 ? ' still plays' : 's still play'} from systeme.io.`}</span>
        <button className="btn btn-p btn-sm" disabled={!!moving || !!up} onClick={() => void moveOld(old)}>{moving ? 'Moving…' : 'Move them here'}</button></div>}
      {lessons.length ? <ol className="llist">{lessons.map((l, i) => { const k = mediaOf(l); return <li key={l.id} className="lrow2"><span>{i + 1}</span><b>{l.title}{l.section && <div className="dim" style={{ fontSize: 12, fontWeight: 500 }}>{l.section}</div>}</b>
        <small>{k === 'storage' ? `Video ✓${l.minutes ? ` · ${l.minutes} min` : ''}` : k === 'youtube' ? 'YouTube video ✓' : k === 'mp4' ? 'Video ✓ · on systeme.io' : 'No video yet'}</small>
        <label className="iconbtn" title={k ? 'Replace video' : 'Add video'} aria-label={k ? `Replace video of ${l.title}` : `Add video to ${l.title}`} style={{ cursor: up ? 'default' : 'pointer' }}>⬆<input type="file" accept="video/*" hidden disabled={!!up} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void attach(l.id, f) }} /></label>
        <button className="iconbtn" aria-label="Delete lesson" onClick={() => { if (confirm(`Delete lesson "${l.title}"?`)) void run((async () => (await sb()).from('lessons').delete().eq('id', l.id))(), 'Lesson deleted.') }}>🗑</button></li> })}</ol>
        : <p className="dim">No lessons yet.</p>}
      <form className="lform" onSubmit={addLesson}>
        <input name="t" className="input" placeholder="Lesson title" />
        <label className="filebtn"><Icon n="upload" s={16} /><span>Choose video</span><input name="f" type="file" accept="video/*" /></label>
        <button className="btn btn-p btn-sm" disabled={!!up}>{up ? `${up.step || 'Uploading'} ${up.pct}%` : 'Add lesson'}</button>
      </form>
      {up && <><div className="prog" style={{ marginTop: 8 }}><i style={{ width: up.pct + '%' }} /></div><p className="dim" style={{ fontSize: 12, marginTop: 6 }}>{up.step === 'Making it lighter' ? `Making ${up.name} lighter so it streams fast (same quality). Keep this page open.` : `Uploading ${up.name}. Keep this page open; if the internet drops, it carries on from where it stopped.`}</p></>}
    </div>}
  </div>
}
// Copies old systeme.io videos into Crafted Skills' own storage, one at a time. Returns a message for the team.
async function moveVideos(ls: LRow[], status: (s: string) => void): Promise<string> {
  const s = await supabase()
  for (let i = 0; i < ls.length; i++) {
    status(`Moving ${i + 1} of ${ls.length}: ${ls[i].title}`)
    const { data, error } = await s.functions.invoke('video-import', { body: { lesson: ls[i].id } })
    let fail = error || data?.error ? (data?.error || 'the move could not start. Please try again.') : ''
    // the copy runs on the server; wait until the lesson switches to the new copy (up to 10 minutes)
    for (let t = 0; !fail && t < 120; t++) {
      await new Promise((r) => setTimeout(r, 5000))
      const { data: m } = await s.from('lesson_media').select('kind, move_error').eq('lesson_id', ls[i].id).single()
      if (m?.kind === 'storage') break
      if (m?.move_error) fail = 'the copy failed. Please try again.'
      if (t === 119) fail = 'it is taking too long. Please try again.'
    }
    if (fail) return `Stopped at "${ls[i].title}" (${i} moved): ${fail}`
  }
  return `${ls.length} video${ls.length === 1 ? '' : 's'} moved into Crafted Skills' own storage.`
}
// Shrinks a lesson video in the browser before upload (720p H.264, ~1 Mbps), using the computer's own video chip.
// Screen recordings and talking-head lessons look the same but are 3–4x smaller, so they stream faster and use less data.
// Files that are already small, or browsers that can't convert, upload the original.
const TARGET_KBPS = 1100
async function shrinkVideo(file: File, onPct: (n: number) => void): Promise<Blob> {
  try {
    if (!('VideoEncoder' in window)) return file
    const mb = await import('mediabunny')
    const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS })
    const secs = await input.computeDuration(); const vt = await input.getPrimaryVideoTrack()
    if (!secs || !vt) return file
    const kbps = (file.size * 8) / secs / 1000
    if (kbps < TARGET_KBPS * 1.4 && vt.displayHeight <= 720) return file // already light
    if (!(await mb.canEncodeVideo('avc', { width: 1280, height: 720, bitrate: TARGET_KBPS * 1000 }))) return file
    const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new mb.BufferTarget() })
    const conv = await mb.Conversion.init({ input, output,
      video: { codec: 'avc', bitrate: TARGET_KBPS * 1000, ...(vt.displayHeight > 720 ? { height: 720 } : {}), hardwareAcceleration: 'prefer-hardware', keyFrameInterval: 4, forceTranscode: true },
      audio: { codec: 'aac', bitrate: 96000, numberOfChannels: 2, sampleRate: 48000 } })
    if (!conv.isValid) return file
    conv.onProgress = (p) => onPct(Math.round(p * 100))
    await conv.execute()
    const buf = (output.target as InstanceType<typeof mb.BufferTarget>).buffer
    if (!buf || buf.byteLength > file.size * 0.9) return file // not worth it
    return new Blob([buf], { type: 'video/mp4' })
  } catch (e) { console.warn('video shrink skipped', e); return file }
}
// Length of a video file in whole minutes, read in the browser before upload
function videoMinutes(file: File): Promise<number | null> {
  return new Promise((res) => {
    const v = document.createElement('video'), url = URL.createObjectURL(file); v.preload = 'metadata'
    const done = (n: number | null) => { URL.revokeObjectURL(url); res(n) }
    v.onloadedmetadata = () => done(Number.isFinite(v.duration) ? Math.max(1, Math.round(v.duration / 60)) : null); v.onerror = () => done(null)
    setTimeout(() => done(null), 15000); v.src = url
  })
}
// Resumable upload into the private 'videos' store (team only). Returns the stored path.
async function uploadVideo(bundle: string, file: Blob, onPct: (n: number) => void, name = 'video.mp4'): Promise<string> {
  const sb = await supabase()
  const { data: { session } } = await sb.auth.getSession()
  if (!session) throw new Error('Please log in again.')
  const ext = file.type === 'video/mp4' ? 'mp4' : (name.match(/\.(mp4|mov|m4v|webm)$/i)?.[1] || 'mp4').toLowerCase()
  const path = `${bundle}/${crypto.randomUUID()}.${ext}`
  const { Upload } = await import('tus-js-client')
  await new Promise<void>((res, rej) => {
    const u = new Upload(file, {
      endpoint: SB_URL.replace('.supabase.co', '.storage.supabase.co') + '/storage/v1/upload/resumable',
      retryDelays: [0, 3000, 5000, 10000, 20000, 30000, 60000],
      headers: { authorization: `Bearer ${session.access_token}`, 'x-upsert': 'false' },
      uploadDataDuringCreation: true, removeFingerprintOnSuccess: true, chunkSize: 6 * 1024 * 1024,
      metadata: { bucketName: 'videos', objectName: path, contentType: file.type || 'video/mp4', cacheControl: '3600' },
      onProgress: (a, b) => onPct(Math.round((a / b) * 100)),
      onError: (e) => rej(new Error(/413|too large|maximum/i.test(String(e)) ? 'This video is larger than the storage allows. Raise the file size limit in Supabase Storage settings.' : 'Upload failed. Check your internet and try again.')),
      onSuccess: () => res(),
    })
    void u.findPreviousUploads().then((prev) => { if (prev.length) u.resumeFromPreviousUpload(prev[0]); u.start() })
  })
  return path
}

/* ---------- 3. Students ---------- */
export function Students() {
  const { db } = useStore(); const [q, setQ] = useState('')
  const rows = useMemo(() => {
    const owned = new Map<string, Order[]>()
    db.orders.filter((o) => o.status === 'paid' || o.status === 'refund-requested').forEach((o) => owned.set(o.userId, [...(owned.get(o.userId) || []), o]))
    const live = db.users.filter((u) => !u.id.startsWith('buyer-') && !u.roles.includes('admin')).map((u) => ({ key: u.id, name: u.name, email: u.email, phone: u.phone, bundles: (owned.get(u.id) || []).map((o) => bundleName(o.bundle)), spent: (owned.get(u.id) || []).reduce((s, o) => s + o.amount, 0), joined: u.legacy ? 0 : u.createdAt, status: u.legacy ? 'From systeme.io · not logged in yet' : u.aff?.status === 'approved' ? 'Affiliate' : (owned.get(u.id) || []).length ? 'Student' : 'Signed up' }))
    return live.filter((r) => !q || `${r.name} ${r.email} ${r.phone}`.toLowerCase().includes(q.toLowerCase()))
  }, [db, q])
  return <>
    <Head title="Students" sub={`${rows.length} people`} right={<button className="btn btn-g btn-sm" onClick={() => csvDownload('crafted-skills-students.csv', [['Name', 'Email', 'Phone', 'Status', 'Bundles', 'Spent'], ...rows.map((r) => [r.name, r.email, r.phone, r.status, r.bundles.join(' | '), String(r.spent)])])}>Download list</button>} />
    <input className="input" placeholder="Search name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 14, maxWidth: 360 }} />
    <div className="panel tscroll"><table className="table"><thead><tr><th>Name</th><th>Contact</th><th>Bundles</th><th>Spent</th><th>Status</th></tr></thead><tbody>
      {rows.map((r) => <tr key={r.key}><td><b>{r.name || '—'}</b>{r.joined > 0 && <div className="dim" style={{ fontSize: 12 }}>Joined {fmt(r.joined)}</div>}</td><td style={{ fontSize: 13 }}>{r.email}<div className="dim">{r.phone}</div></td>
        <td style={{ fontSize: 13 }}>{r.bundles.join(', ') || '—'}</td><td>{r.spent ? inr(r.spent) : '—'}</td><td><span className={`badge ${r.status === 'Signed up' ? 'warn' : 'ok'}`}>{r.status}</span></td></tr>)}
    </tbody></table></div>
  </>
}

/* ---------- 4. Leads ---------- */
export function Leads() {
  const { db } = useStore(); const [old, setOld] = useState<{ email: string; name: string | null; phone: string | null; tags: string | null; created_at: string | null }[]>([])
  useEffect(() => { void supabase().then((s) => s.from('legacy_contacts').select('*').order('created_at', { ascending: false })).then((r) => setOld(r.data || [])) }, [])
  const buyers = new Set(db.orders.map((o) => o.userId))
  const rows = [
    ...db.messages.map((m) => ({ k: 'm' + m.at, name: m.name, email: m.email, phone: '', src: 'Contact form', note: m.subject || m.message.slice(0, 80), t: m.at })),
    ...db.users.filter((u) => !buyers.has(u.id) && !u.aff && !u.roles.includes('admin') && !u.id.startsWith('buyer-')).map((u) => ({ k: u.id, name: u.name, email: u.email, phone: u.phone, src: 'Signed up, not bought', note: '', t: u.createdAt })),
    ...old.map((o) => ({ k: 'o' + o.email, name: o.name || '', email: o.email, phone: o.phone || '', src: 'systeme.io', note: o.tags || '', t: o.created_at ? Date.parse(o.created_at) : 0 })),
  ].sort((a, b) => b.t - a.t)
  return <>
    <Head title="Leads" sub={`${rows.length} people to follow up`} right={<button className="btn btn-g btn-sm" onClick={() => csvDownload('crafted-skills-leads.csv', [['Name', 'Email', 'Phone', 'Source', 'Note'], ...rows.map((r) => [r.name, r.email, r.phone, r.src, r.note])])}>Download list</button>} />
    <div className="panel tscroll"><table className="table"><thead><tr><th>Name</th><th>Contact</th><th>Source</th><th>Note</th><th /></tr></thead><tbody>
      {rows.map((r) => <tr key={r.k}><td><b>{r.name || '—'}</b>{r.t > 0 && <div className="dim" style={{ fontSize: 12 }}>{fmt(r.t)}</div>}</td><td style={{ fontSize: 13 }}>{r.email}<div className="dim">{r.phone}</div></td><td><span className="badge">{r.src}</span></td><td style={{ fontSize: 13, maxWidth: 280 }}>{r.note}</td>
        <td>{r.phone && <a className="link" target="_blank" rel="noopener" href={`https://wa.me/${r.phone.replace(/\D/g, '').replace(/^(\d{10})$/, '91$1')}`}>WhatsApp</a>}</td></tr>)}
    </tbody></table></div>
  </>
}

/* ---------- 5. Import from systeme.io (CSV exports) ---------- */
const parseCsv = (text: string) => {
  const rows: string[][] = []; let row: string[] = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) { const ch = text[i]
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += ch }
    else if (ch === '"') q = true; else if (ch === ',' || ch === ';') { row.push(cell); cell = '' } else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = '' } else if (ch !== '\r') cell += ch }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((c) => c.trim()))
}
const col = (head: string[], ...names: RegExp[]) => head.findIndex((h) => names.some((n) => n.test(h)))
const bundleFrom = (s: string) => { const t = s.toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim()
  return BUNDLES.find((b) => t.includes(b.name.toLowerCase().replace('crafted ', '').split(' ')[0]) && t.includes(b.name.toLowerCase().split(' ').slice(-1)[0]))?.slug
    || BUNDLES.find((b) => t.includes(b.name.toLowerCase().split(' ')[1]))?.slug }
export function ImportPage() {
  const [kind, setKind] = useState<'students' | 'contacts' | 'affiliates'>('students'); const [rows, setRows] = useState<string[][]>([]); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false)
  const head = rows[0]?.map((h) => h.toLowerCase().trim()) || []
  const iE = col(head, /e-?mail/), iN = col(head, /^name|first name|full name|customer/), iP = col(head, /phone|mobile/), iB = col(head, /product|offer|bundle|course|item/), iA = col(head, /amount|price|total/), iD = col(head, /date|created/), iT = col(head, /tag/), iS = col(head, /sales/), iC = col(head, /commission/), iL = col(head, /lead/)
  const num = (s?: string) => Number(String(s || '').replace(/[^0-9.]/g, '')) || 0
  const doImport = async () => {
    setBusy(true); setMsg('')
    try {
      const sb = await supabase(); const body = rows.slice(1).filter((r) => r[iE]?.includes('@')); let res
      if (kind === 'students') {
        const recs = body.map((r) => ({ email: r[iE].trim().toLowerCase(), bundle: bundleFrom(r[iB] || ''), amount: Math.round(num(r[iA])), name: iN >= 0 ? r[iN] : null, phone: iP >= 0 ? r[iP] : null, paid_at: iD >= 0 && r[iD] && !isNaN(Date.parse(r[iD])) ? new Date(r[iD]).toISOString() : new Date().toISOString() }))
        const ok = recs.filter((r) => r.bundle), bad = recs.length - ok.length
        res = await sb.from('legacy_access').upsert(ok, { onConflict: 'email,bundle', ignoreDuplicates: true })
        if (!res.error) { const c = await sb.rpc('claim_all_legacy'); setMsg(`${ok.length} purchases imported${bad ? ` (${bad} rows had no matching bundle name and were skipped)` : ''}. ${c.data || 0} existing accounts got their courses now; others get them when they sign up with the same email.`) }
      } else if (kind === 'contacts') {
        res = await sb.from('legacy_contacts').upsert(body.map((r) => ({ email: r[iE].trim().toLowerCase(), name: iN >= 0 ? r[iN] : null, phone: iP >= 0 ? r[iP] : null, tags: iT >= 0 ? r[iT] : null, created_at: iD >= 0 && r[iD] && !isNaN(Date.parse(r[iD])) ? new Date(r[iD]).toISOString() : null })), { onConflict: 'email' })
        if (!res.error) setMsg(`${body.length} contacts imported into Leads.`)
      } else {
        res = await sb.from('legacy_affiliates').upsert(body.map((r) => ({ email: r[iE].trim().toLowerCase(), sales_amount: Math.round(num(r[iS])), commission: Math.round(num(r[iC]) * 100) / 100, leads: Math.round(num(r[iL])) })), { onConflict: 'email' })
        if (!res.error) setMsg(`${body.length} affiliates imported. Their old earnings count on the leaderboard once they are approved here.`)
      }
      if (res?.error) setMsg('Import failed: ' + res.error.message)
      void refreshAll()
    } finally { setBusy(false) }
  }
  return <>
    <Head title="Import from systeme.io" sub="Upload the CSV files exported from systeme.io. Nothing is lost: re-importing the same file does not make duplicates." />
    <div className="panel form" style={{ maxWidth: 760 }}>
      <div className="seg" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>{([['students', 'Students & purchases'], ['contacts', 'Contacts / leads'], ['affiliates', 'Affiliates']] as const).map(([k, l]) => <button key={k} type="button" className={kind === k ? 'on' : ''} onClick={() => { setKind(k); setRows([]); setMsg('') }}>{l}</button>)}</div>
      <p className="dim" style={{ fontSize: 13 }}>{kind === 'students' ? 'systeme.io → Sales → Orders (or Transactions) → Export. Needs email, product name and amount.' : kind === 'contacts' ? 'systeme.io → CRM → Contacts → Export.' : 'systeme.io → Sales → My affiliate program → Affiliates → Export (email, sales, commissions, leads).'}</p>
      <label className="upl"><input type="file" accept=".csv,text/csv" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setRows(parseCsv(await f.text())); setMsg('') }} /><span className="upl-img"><Icon n="upload" /></span><span><b>Choose CSV file</b><small>{rows.length ? `${rows.length - 1} rows found` : 'From your computer or phone'}</small></span></label>
      {rows.length > 1 && <div className="tscroll"><table className="table"><thead><tr>{rows[0].slice(0, 6).map((h, i) => <th key={i}>{h}</th>)}</tr></thead><tbody>{rows.slice(1, 6).map((r, i) => <tr key={i}>{r.slice(0, 6).map((c, j) => <td key={j} style={{ fontSize: 12 }}>{c}</td>)}</tr>)}</tbody></table></div>}
      {rows.length > 1 && iE < 0 && <div className="alert bad">This file has no email column.</div>}
      {msg && <div className="alert info">{msg}</div>}
      <button className="btn btn-p" disabled={busy || rows.length < 2 || iE < 0} onClick={() => void doImport()}>{busy ? 'Importing…' : `Import ${Math.max(0, rows.length - 1)} rows`}</button>
    </div>
  </>
}

function csvDownload(name: string, rows: string[][]) {
  const text = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

/* ---------- Affiliates from the old site ---------- */
export function OldAffiliates() {
  const { db } = useStore()
  const [rows, setRows] = useState<{ email: string; sales_amount: number; commission: number; name: string; phone: string }[]>([])
  useEffect(() => {
    void supabase().then(async (s) => {
      const [{ data: a }, { data: c }] = await Promise.all([s.from('legacy_affiliates').select('*').order('commission', { ascending: false }), s.from('legacy_contacts').select('email, name, phone')])
      const byEmail = new Map((c || []).map((x: { email: string; name: string | null; phone: string | null }) => [x.email, x]))
      setRows((a || []).map((x: { email: string; sales_amount: number; commission: number }) => ({ ...x, name: byEmail.get(x.email)?.name || x.email.split('@')[0], phone: byEmail.get(x.email)?.phone || '' })))
    })
  }, [])
  if (!rows.length) return null
  const joined = new Set(db.users.filter((u) => u.aff).map((u) => u.email))
  const invite = (name: string) => encodeURIComponent(`Hi ${name.split(' ')[0]}, Crafted Skills has a new website. Please apply again as an affiliate here so we can pay your commission: ${location.origin}${location.pathname}#/become-affiliate`)
  return <div className="panel tscroll" style={{ marginTop: 18 }}>
    <div className="ph"><h2>From the old site (systeme.io)</h2><small>{rows.length} affiliates · {inr(rows.reduce((a, r) => a + r.commission, 0))} commission earned there</small></div>
    <table className="table"><thead><tr><th>Affiliate</th><th>Sales there</th><th>Commission there</th><th>Here</th><th /></tr></thead><tbody>
      {rows.map((r) => <tr key={r.email}><td><b>{r.name}</b><div className="dim" style={{ fontSize: 12 }}>{r.email}</div></td><td>{inr(r.sales_amount)}</td><td><b>{inr(r.commission)}</b></td>
        <td><span className={`badge ${joined.has(r.email) ? 'ok' : 'warn'}`}>{joined.has(r.email) ? 'Applied' : 'Not applied yet'}</span></td>
        <td style={{ textAlign: 'right' }}>{r.phone && !joined.has(r.email) && <a className="link" target="_blank" rel="noopener" href={`https://wa.me/${r.phone.replace(/\D/g, '').replace(/^(\d{10})$/, '91$1')}?text=${invite(r.name)}`}>Invite on WhatsApp</a>}</td></tr>)}
    </tbody></table>
    <p className="dim" style={{ fontSize: 13, marginTop: 10 }}>When they are approved here, their old commission is added to their leaderboard total.</p>
  </div>
}
