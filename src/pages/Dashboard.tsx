import { BACKEND } from '../lib/pay'
import { BusinessOverview, Catalog, ImportPage, Leads, OldAffiliates, Students } from './Manage'
import { Lessons } from '../components/Lessons'
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { BUNDLES, SITE, inr, type Bundle } from '../data/site'
import { Brand, Icon, Mark, PasswordInput, Seo, Toast, waLink } from '../components/ui'
import { Count } from '../components/motion'
import {
  COMMISSION, REMOTE, refreshAll, affiliateStats, couponLabel, couponUses, saveCoupon, setBlocked, toggleCoupon, changePassword, decideApplication, deleteCourse, getProduct, leaderboard, logOut, markPaid, mask, monthly, requestRefund, resolveRefund,
  saveCourse, setCourseStatus, startCourse, completeCourse, saveNote, updateProfile, useStore, type SellerCourse, type User,
  MIN_PAYOUT,
} from '../lib/store'

const fmtDate = (t: number) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const fmtTime = (t: number) => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
const roleName = (r: string) => ({ admin: 'Founder', affiliate: 'Affiliate', learner: 'Learner' } as Record<string, string>)[r] || r
const siteUrl = () => location.origin + location.pathname.replace(/index\.html$/, '')

type Item = { to: string; label: string; icon: string; end?: boolean }
function navFor(u: User): { title: string; items: Item[] }[] {
  const g = [{ title: 'Learning', items: [
    { to: '/dashboard', label: 'Overview', icon: 'grid', end: true }, { to: '/dashboard/learning', label: 'My learning', icon: 'book' },
    { to: '/dashboard/purchases', label: 'Purchases', icon: 'receipt' }, { to: '/dashboard/certificates', label: 'Certificates', icon: 'award' },
    { to: '/courses', label: 'Browse bundles', icon: 'cap' }] }]
  if (u.roles.includes('affiliate')) g.push({ title: 'Affiliate', items: [
    { to: '/partner', label: 'Earnings', icon: 'rupee', end: true }, { to: '/partner/links', label: 'My links', icon: 'link' },
    { to: '/partner/sales', label: 'My sales', icon: 'users' }, { to: '/partner/leaderboard', label: 'Leaderboard', icon: 'trophy' }, { to: '/partner/payouts', label: 'Payouts', icon: 'wallet' }] })
  if (u.roles.includes('admin')) g.push({ title: 'Manage', items: [
    { to: '/manage', label: 'Overview', icon: 'grid', end: true }, { to: '/manage/courses', label: 'Courses & videos', icon: 'play' },
    { to: '/manage/students', label: 'Students', icon: 'users' }, { to: '/manage/affiliates', label: 'Affiliates', icon: 'shield' }, { to: '/manage/payouts', label: 'Payouts', icon: 'wallet' },
    { to: '/manage/orders', label: 'Orders & refunds', icon: 'receipt' }, { to: '/manage/coupons', label: 'Coupons', icon: 'receipt' }, { to: '/manage/leaderboard', label: 'Leaderboard', icon: 'trophy' },
    { to: '/manage/leads', label: 'Leads', icon: 'user' }, { to: '/manage/import', label: 'Import', icon: 'upload' }, { to: '/manage/messages', label: 'Messages', icon: 'mail' }] })
  g.push({ title: 'Account', items: [{ to: '/dashboard/profile', label: 'Profile & security', icon: 'cog' }] })
  return g
}

function Shell({ user, children }: { user: User; children: ReactNode }) {
  const nav = useNavigate(); const groups = navFor(user); const loc = useLocation()
  // phone tab strip: slide so the section you're on is always in view
  useEffect(() => { const strip = document.querySelector<HTMLElement>('.app-tabs'), a = strip?.querySelector<HTMLElement>('a.on')
    if (!strip || !a || strip.scrollWidth <= strip.clientWidth) return
    strip.scrollTo({ left: a.offsetLeft - (strip.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' }) }, [loc.pathname])
  return <div className="app">
    <aside className="side" aria-label="Dashboard">
      <Brand />
      <div style={{ overflowY: 'auto', flex: 1 }}>
        {groups.map((g) => <div key={g.title}><div className="sl">{g.title}</div>{g.items.map((i) => <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => isActive ? 'on' : ''}><Icon n={i.icon} />{i.label}</NavLink>)}</div>)}
        {!user.roles.includes('affiliate') && <><div className="sl">Earn</div><NavLink to="/become-affiliate"><Icon n="rupee" />{user.aff?.status === 'pending' ? 'Affiliate application' : 'Become an affiliate'}</NavLink></>}
      </div>
      <div className="me"><span className="avatar">{(user.name || "?")[0].toUpperCase()}</span><div style={{ minWidth: 0 }}><b>{user.name}</b><small>{user.roles.filter((r) => r !== 'learner').map(roleName).join(' · ') || 'Learner'}</small></div>
        <button aria-label="Log out" style={{ marginLeft: 'auto', color: 'var(--muted)' }} onClick={() => { logOut(); nav('/') }}><Icon n="logout" /></button></div>
    </aside>
    <div style={{ minWidth: 0 }}>
      <nav className="app-tabs" aria-label="Dashboard sections">
        <Link to="/" aria-label="Home" style={{ padding: '4px 8px', border: 0 }}><Mark className="bm" /></Link>
        {groups.flatMap((g) => g.items).filter((i) => i.to !== '/courses').map((i) => <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => isActive ? 'on' : ''}>{i.label}</NavLink>)}
        <a onClick={() => { logOut(); nav('/') }} role="button" tabIndex={0}>Log out</a>
      </nav>
      <main className="main">
        {!REMOTE && <div className="preview-note">Preview mode · accounts, orders and links are saved on this device until the Crafted Skills database is connected. Payments are in test mode.</div>}
        {children}
      </main>
    </div>
  </div>
}

const Top = ({ title, sub, right }: { title: ReactNode; sub?: ReactNode; right?: ReactNode }) => <div className="topbar"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{right}</div>
const Empty = ({ icon, title, text, children }: { icon: string; title: string; text: string; children?: ReactNode }) => <div className="empty"><div className="ei"><Icon n={icon} /></div><h3>{title}</h3><p>{text}</p>{children && <div style={{ marginTop: 18, display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>{children}</div>}</div>
const Kpi = ({ l, v, e }: { l: string; v: ReactNode; e?: ReactNode }) => <div className="kpi"><small>{l}</small><b>{typeof v === 'number' ? <Count to={v} /> : v}</b>{e && <em>{e}</em>}</div>

function useMine(u: User) {
  const { db } = useStore()
  return useMemo(() => {
    const orders = db.orders.filter((o) => o.userId === u.id)
    const bought = orders.filter((o) => o.status !== 'refunded').map((o) => getProduct(o.bundle)).filter(Boolean) as Bundle[]
    // the team can open every bundle to check lessons
    const owned = u.roles.includes('admin') ? BUNDLES.map((b) => getProduct(b.slug)).filter(Boolean) as Bundle[] : [...new Map(bought.map((b) => [b.slug, b])).values()]
    return { orders, owned }
  }, [db.orders, u.id, db])
}

function progressOf(u: User, b: Bundle) { const n = b.courses.length; const s = b.courses.reduce((a, c) => a + (u.done?.some((d) => d.name === c.name) ? 1 : u.started?.includes(c.name) ? .4 : 0), 0); return Math.round((s / n) * 100) }

/* ---------------- learner ---------------- */
function Overview({ u }: { u: User }) {
  const { owned, orders } = useMine(u); const [q] = useSearchParams()
  const live = owned.flatMap((b) => b.courses.filter((c) => c.status === 'Available now'))
  return <>
    <div className="hello"><Mark className="bm hello-mark" />
      <div><span className="hello-k kn" lang="kn">{SITE.kannadaLine}</span><h1>{q.get('welcome') ? 'Welcome' : 'Hi'}, {u.name.split(' ')[0]} 👋</h1>
        <p>{owned.length ? `You have ${owned.length} bundle${owned.length > 1 ? 's' : ''} and ${live.length} course${live.length === 1 ? '' : 's'} ready to learn.` : 'Your learning space is ready. Pick a bundle to unlock your first lessons.'}</p></div>
      <Link to={owned.length ? '/dashboard/learning' : '/courses'} className="btn btn-w btn-sm">{owned.length ? 'Continue learning' : 'Browse bundles'}</Link></div>
    <div className="kpis" style={{ marginBottom: 18 }}>
      <Kpi l="My bundles" v={owned.length} /><Kpi l="Courses unlocked" v={owned.reduce((s, b) => s + b.courses.length, 0)} e={`${live.length} available now`} />
      <Kpi l="Started" v={u.started?.length || 0} /><Kpi l="Total invested" v={inr(orders.filter((o) => o.status !== 'refunded').reduce((s, o) => s + o.amount, 0))} />
    </div>
    <div className="g2" style={{ gap: 18, marginBottom: 18 }}>
      <div className="panel"><h2>This week</h2><p className="muted" style={{ fontSize: 14.5 }}>Learn a little every day. Days you learn light up.</p>
        <div className="week">{Array.from({ length: 7 }, (_, i) => { const dt = new Date(); dt.setDate(dt.getDate() - dt.getDay() + i); const k = dt.toISOString().slice(0, 10); return <span key={i} className={`${u.days?.includes(k) ? 'on' : ''} ${i === new Date().getDay() ? 'today' : ''}`}>{'SMTWTFS'[i]}</span> })}</div></div>
      <div className="panel" style={{ display: 'flex', gap: 18, alignItems: 'center' }}>{(() => { const total = owned.reduce((a, b) => a + b.courses.filter((c) => c.status === 'Available now').length, 0); const dn = (u.done || []).length; const v = total ? Math.round((dn / total) * 100) : 0
        return <><div className="pring" style={{ ['--pv' as string]: v, background: 'conic-gradient(var(--indigo) calc(var(--pv) * 1%), var(--lav) 0)' }}><b>{v}%</b></div><div><h2 style={{ marginBottom: 4 }}>Overall progress</h2><p className="muted" style={{ fontSize: 14.5 }}>{dn} of {total} available courses completed{dn ? ` · ${dn} certificate${dn > 1 ? 's' : ''} earned` : ''}.</p></div></> })()}</div>
    </div>
    {owned.length ? <div className="panel"><h2>Continue learning</h2><div style={{ display: 'grid', gap: 12 }}>{owned.map((b) => <BundleRow key={b.slug} u={u} b={b} />)}</div></div>
      : <div className="panel"><Empty icon="book" title="Your learning space is ready" text="Choose a course bundle to unlock your first Kannada lessons. They'll appear here right after payment."><Link to="/courses" className="btn btn-p">Explore Our Courses</Link><a className="btn btn-g" href={waLink('Hi Crafted Skills, please help me choose a bundle.')} target="_blank" rel="noopener">Ask which bundle fits</a></Empty></div>}
    {(u.roles.includes('admin') || u.roles.includes('affiliate')) && <div className="g2 jump" style={{ gap: 18, marginTop: 18 }}>
      {u.roles.includes('admin') && <div className="panel jump-p"><div><h2 style={{ marginBottom: 4 }}>Your business</h2><p className="muted">Orders, students, affiliates and your courses.</p></div>
        <div className="jump-a"><Link to="/manage" className="btn btn-p btn-sm">Open business</Link><Link to="/manage/courses/new" className="btn btn-g btn-sm">Add a course</Link></div></div>}
      {u.roles.includes('affiliate') && <div className="panel jump-p"><div><h2 style={{ marginBottom: 4 }}>Affiliate earnings</h2><p className="muted">Your links, clicks, sales and payouts.</p></div>
        <div className="jump-a"><Link to="/partner" className="btn btn-p btn-sm">Open earnings</Link><Link to="/partner/links" className="btn btn-g btn-sm">My links</Link></div></div>}
    </div>}
    {!u.roles.includes('affiliate') && <div className="panel" style={{ marginTop: 18, display: 'flex', gap: 18, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
      <div><h2 style={{ marginBottom: 4 }}>Recommend &amp; earn</h2><p className="muted">Recommend Crafted Skills and earn exciting commissions for every successful signup!</p></div>
      <AffBtn /></div>}
  </>
}
function AffBtn() { return <Link className="btn btn-p" to="/become-affiliate">Become an affiliate</Link> }

function BundleRow({ u, b }: { u: User; b: Bundle }) {
  const p = progressOf(u, b)
  return <div className="lrow"><img src={b.image} alt="" loading="lazy" />
    <div><h3>{b.name}</h3><div className="chips">{b.courses.map((c) => <span key={c.name} className={`chip ${c.status === 'Available now' ? 'live' : ''}`}>{c.name}{c.status !== 'Available now' ? ' · soon' : ''}</span>)}</div>
      <div className="prog" aria-label={`${p}% started`}><i style={{ width: Math.max(p, 2) + '%' }} /></div></div>
    <Link to={`/dashboard/learn/${b.slug}`} className="btn btn-p btn-sm">{p ? 'Continue' : 'Start'}</Link></div>
}

function Learning({ u }: { u: User }) {
  const { owned } = useMine(u); const [q] = useSearchParams()
  const paid = q.get('paid') || q.get('new'); const got = !!paid && owned.some((b) => b.slug === paid)
  const [waited, setWaited] = useState(0)
  // right after a real payment the order can take a few seconds to be recorded: keep checking for about a minute
  useEffect(() => {
    if (!paid || got || waited >= 15) return
    const t = setTimeout(() => { void refreshAll().finally(() => setWaited((w) => w + 1)) }, 4000)
    return () => clearTimeout(t)
  }, [paid, got, waited])
  return <>
    <Top title="My learning" sub="All your bundles and courses in one place." />
    {paid && got && <div className="alert ok" style={{ marginBottom: 16 }}>Payment successful. {getProduct(paid)?.name} is unlocked. Enjoy learning!</div>}
    {paid && !got && <div className="alert info" style={{ marginBottom: 16 }} role="status">{waited < 15 ? 'Payment received. Confirming it with the bank, this usually takes a few seconds…' : `Your payment is still being confirmed. If ${getProduct(paid)?.name || 'your bundle'} doesn't appear soon, message us on WhatsApp with your payment ID.`}</div>}
    {owned.length ? <div style={{ display: 'grid', gap: 12 }}>{owned.map((b) => <BundleRow key={b.slug} u={u} b={b} />)}</div>
      : <div className="panel"><Empty icon="book" title="No bundles yet" text="When you enroll in a bundle, its courses appear here."><Link to="/courses" className="btn btn-p">Explore Our Courses</Link></Empty></div>}
  </>
}

function Player({ u, slug }: { u: User; slug: string }) {
  const { owned } = useMine(u); const b = owned.find((x) => x.slug === slug)
  const [cur, setCur] = useState(() => b?.courses.find((c) => c.status === 'Available now')?.name || b?.courses[0]?.name || '')
  const [tab, setTab] = useState<'overview' | 'notes' | 'help'>('overview'); const [withLessons, setWithLessons] = useState('')
  const [note, setNote] = useState(u.notes?.[cur] || ''); const [toast, setToast] = useState('')
  useEffect(() => { setNote(u.notes?.[cur] || '') }, [cur]) // eslint-disable-line
  if (!b) return <Navigate to="/dashboard/learning" replace />
  const c = b.courses.find((x) => x.name === cur)!
  const isLive = c.status === 'Available now'
  const done = (n: string) => !!u.done?.some((d) => d.name === n)
  const p = progressOf(u, b)
  return <>
    <Top title={b.name} sub={<Link to="/dashboard/learning" className="link">← My learning</Link>} right={<div style={{ display: 'flex', gap: 12, alignItems: 'center' }}><div className="pring" style={{ width: 52, height: 52, ['--pv' as string]: p, background: 'conic-gradient(var(--indigo) calc(var(--pv) * 1%), var(--lav) 0)' }}><b style={{ width: 40, height: 40, fontSize: 12 }}>{p}%</b></div><span className="muted" style={{ fontSize: 14 }}>bundle progress</span></div>} />
    <div className="player">
      <div>
        {withLessons === c.name ? <div className="cbar"><div><b>{c.name}</b><small>Mark the course complete when you finish to get your certificate.</small></div>
          <button className="btn btn-p btn-sm" disabled={done(c.name)} onClick={() => { completeCourse(c.name); setToast('Course completed — certificate unlocked 🎉') }}>{done(c.name) ? 'Completed ✓' : 'Mark as complete'}</button></div>
        : <div className="screen"><div><Mark /><h3 className="h3">{c.name}</h3>
          <p style={{ maxWidth: 440, margin: '10px auto 0' }}>{isLive ? 'Pick a lesson below to watch. Mark the course complete when you finish to get your certificate.' : 'This course is coming soon. It unlocks here automatically on release.'}</p>
          {isLive && <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 18, flexWrap: 'wrap' }}>
            {!u.started?.includes(c.name) && <button className="btn btn-w btn-sm" onClick={() => startCourse(c.name)}>Start course</button>}
            <button className="btn btn-o btn-sm" disabled={done(c.name)} onClick={() => { completeCourse(c.name); setToast('Course completed — certificate unlocked 🎉') }}>{done(c.name) ? 'Completed ✓' : 'Mark as complete'}</button></div>}</div></div>}
        {BACKEND && isLive && <Lessons bundle={b.slug} course={c.name} onCount={(n) => setWithLessons(n ? c.name : '')} onPlay={() => { if (!u.started?.includes(c.name)) startCourse(c.name) }} />}
        <div className="ptabs" role="tablist">{([['overview', 'Overview'], ['notes', 'My notes'], ['help', 'Ask mentor']] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
        {tab === 'overview' && <div><h2 className="h3" style={{ fontSize: 24 }}>{c.name}</h2><p className="muted" style={{ marginTop: 8 }}>Learn {c.name} in Kannada — beginner-friendly and practical, at your own pace. Part of {b.name}.</p>
          <div className="chips" style={{ marginTop: 14 }}><span className="chip">Kannada</span><span className="chip">Beginner-Friendly</span><span className={`chip ${isLive ? 'live' : ''}`}>{c.status}</span></div></div>}
        {tab === 'notes' && <div className="form"><textarea className="input" placeholder={`Write notes for ${c.name}…`} value={note} onChange={(e) => setNote(e.target.value)} /><button className="btn btn-p btn-sm" style={{ justifySelf: 'start' }} onClick={() => { saveNote(c.name, note); setToast('Notes saved') }}>Save notes</button></div>}
        {tab === 'help' && <div className="panel"><p className="muted">Stuck on something in {c.name}? Message Crafted Skills customer support on WhatsApp — in Kannada or English.</p><a className="btn btn-p btn-sm" style={{ marginTop: 14 }} href={waLink(`Hi, I'm ${u.name}. I have a question about ${c.name} (${b.name}).`)} target="_blank" rel="noopener">Ask on WhatsApp</a></div>}
      </div>
      <div className="panel" style={{ alignSelf: 'start' }}><h2>Course content</h2>
        <div style={{ display: 'grid', gap: 8 }}>{b.courses.map((x, i) => <button key={x.name} className={`lesson ${x.name === cur ? 'on' : ''}`} onClick={() => setCur(x.name)}>
          <span className={`n ${done(x.name) ? 'done' : ''}`}>{done(x.name) ? '✓' : i + 1}</span>
          <span style={{ flex: 1 }}><b style={{ display: 'block', fontSize: 14.5, color: 'var(--ink)' }}>{x.name}</b><span className={`st ${x.status === 'Available now' ? 'live' : 'soon'}`} style={{ display: 'inline-block', marginTop: 4 }}>{x.status}</span></span></button>)}</div>
      </div>
    </div>
    {toast && <Toast msg={toast} onDone={() => setToast('')} />}
  </>
}

function Purchases({ u }: { u: User }) {
  const { orders } = useMine(u); const [rec, setRec] = useState<string | null>(null); const [toast, setToast] = useState('')
  const within24 = (t: number) => Date.now() - t < 24 * 3600e3
  const o = orders.find((x) => x.id === rec)
  return <>
    <Top title="Purchases" sub="Receipts and refund requests." />
    {orders.length ? <div className="panel tscroll"><table className="table"><thead><tr><th>Order</th><th>Bundle</th><th>Date</th><th>Amount</th><th>Status</th><th /></tr></thead><tbody>
      {[...orders].reverse().map((x) => <tr key={x.id}><td><b>{x.id}</b></td><td>{getProduct(x.bundle)?.name}</td><td>{fmtDate(x.createdAt)}</td><td><b>{inr(x.amount)}</b></td>
        <td><span className={`badge ${x.status === 'paid' ? 'ok' : 'warn'}`}>{x.status === 'paid' ? 'Paid' : x.status === 'refunded' ? 'Refunded' : 'Refund requested'}</span></td>
        <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}><button className="link" onClick={() => setRec(x.id)}>Receipt</button>
          {x.status === 'paid' && within24(x.createdAt) && <button className="link" style={{ marginLeft: 14 }} onClick={async () => { try { await requestRefund(x.id); setToast('Refund request sent to Crafted Skills') } catch (e) { setToast((e as Error).message) } }}>Request refund</button>}</td></tr>)}
    </tbody></table></div> : <div className="panel"><Empty icon="receipt" title="No purchases yet" text="Your receipts will appear here."><Link to="/courses" className="btn btn-p">Explore Our Courses</Link></Empty></div>}
    {o && <div className="pay-veil" onClick={(e) => e.target === e.currentTarget && setRec(null)}><div className="pay" style={{ padding: 28 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}><Mark className="bm" /><div><b style={{ fontSize: 18 }}>Crafted Skills</b><div style={{ color: '#6b5e86', fontSize: 13 }}>Payment receipt · test mode</div></div></div>
      {[['Order', o.id], ['Bundle', getProduct(o.bundle)?.name], ['Billed to', `${u.name} · ${u.email}`], ['Date', fmtTime(o.createdAt)], ['Method', o.method], ['Payment ID', o.paymentId], ['Amount', inr(o.amount)]].map(([k, v]) =>
        <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: 14, padding: '9px 0', borderBottom: '1px solid #eee', fontSize: 14.5 }}><span style={{ color: '#6b5e86' }}>{k}</span><b style={{ textAlign: 'right' }}>{v}</b></div>)}
      <div style={{ display: 'flex', gap: 10, marginTop: 20 }}><button className="btn btn-p" style={{ flex: 1 }} onClick={() => { try { window.print() } catch { /* blocked in preview frame */ } }}>Print / save PDF</button><button className="btn" style={{ color: '#5a17c4' }} onClick={() => setRec(null)}>Close</button></div>
    </div></div>}
    {toast && <Toast msg={toast} onDone={() => setToast('')} />}
  </>
}

// prints only the chosen certificate; "Save as PDF" in the print window gives the learner a file
function printCert(el: Element) {
  el.classList.add('printme'); document.body.classList.add('printcert')
  const done = () => { el.classList.remove('printme'); document.body.classList.remove('printcert'); removeEventListener('afterprint', done) }
  addEventListener('afterprint', done); print()
}

function Certificates({ u }: { u: User }) {
  const { owned } = useMine(u); const list = u.done || []
  return <><Top title="Certificates" sub="Earned when you complete a course." />
    {list.length ? <div className="g2" style={{ gap: 18 }}>{list.map((d) => <div key={d.name} className="panel">
      <div className="cert"><div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Mark /><b style={{ fontFamily: 'var(--display)', fontWeight: 400, fontSize: 18, color: 'var(--indigo)' }}>Crafted Skills</b></div>
        <div><div className="dim" style={{ fontSize: 12, letterSpacing: '.16em', textTransform: 'uppercase' }}>Certificate of completion</div><h4>{u.name}</h4><div className="muted" style={{ fontSize: 14 }}>has completed <b style={{ color: 'var(--ink)' }}>{d.name}</b></div></div>
        <div className="csigs">{[['Trainer', 'Vaishnavi & Rachana'], ['Founder', 'Vaishnavi'], ['Co-founder', 'Rachana']].map(([r, n]) => <span key={r}><i>{n}</i><small>{r}</small></span>)}</div>
        <div style={{ fontSize: 11, color: 'var(--muted)', textAlign: 'center' }}>Awarded {fmtDate(d.at)}</div></div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
        <button className="btn btn-p btn-sm" onClick={(e) => printCert(e.currentTarget.closest('.panel')!.querySelector('.cert')!)}>Download / print</button>
        <a className="btn btn-g btn-sm" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent(`I completed ${d.name} with Crafted Skills 🎉`)}`}>Share on WhatsApp</a></div>
    </div>)}</div>
      : <div className="panel"><Empty icon="award" title="No certificates yet" text={owned.length ? 'Open a course and mark it complete — your Crafted Skills certificate appears here, ready to share.' : 'Enroll in a bundle and complete a course to earn your first certificate.'}>{owned.length ? <Link to="/dashboard/learning" className="btn btn-p">Go to my learning</Link> : <Link to="/courses" className="btn btn-p">Explore Our Courses</Link>}</Empty></div>}</>
}

function Profile({ u }: { u: User }) {
  const [f, setF] = useState({ name: u.name, phone: u.phone }); const [pw, setPw] = useState({ old: '', nw: '' })
  const [toast, setToast] = useState(''); const [err, setErr] = useState('')
  const save = (e: FormEvent) => { e.preventDefault(); if (f.name.trim().length < 2) return setErr('Please enter your name.'); updateProfile({ name: f.name.trim(), phone: f.phone.trim() }); setErr(''); setToast('Profile saved') }
  const savePw = async (e: FormEvent) => { e.preventDefault(); setErr(''); if (pw.nw.length < 8) return setErr('New password needs at least 8 characters.'); try { await changePassword(pw.old, pw.nw); setPw({ old: '', nw: '' }); setToast('Password changed') } catch (x) { setErr((x as Error).message) } }
  return <><Top title="Profile & security" sub={u.email} />
    {err && <div className="alert bad" style={{ marginBottom: 14 }}>{err}</div>}
    <div className="g2">
      <form className="panel form" onSubmit={save}><h2>Your details</h2>
        <div className="field"><label htmlFor="pn">Full name</label><input id="pn" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <div className="field"><label htmlFor="pp">Mobile (WhatsApp)</label><input id="pp" className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
        <div className="field"><label>Email</label><input className="input" value={u.email} readOnly /></div>
        <button className="btn btn-p">Save changes</button></form>
      <form className="panel form" onSubmit={savePw}><h2>Change password</h2>
        <div className="field"><label htmlFor="po">Current password</label><PasswordInput id="po" value={pw.old} onChange={(e) => setPw({ ...pw, old: e.target.value })} autoComplete="current-password" /></div>
        <div className="field"><label htmlFor="pw2">New password</label><PasswordInput id="pw2" value={pw.nw} onChange={(e) => setPw({ ...pw, nw: e.target.value })} autoComplete="new-password" /></div>
        <button className="btn btn-g">Update password</button>
        <div style={{ borderTop: '1px solid var(--line)', paddingTop: 16, marginTop: 6 }}><h2 style={{ marginBottom: 6 }}>Roles</h2><p className="muted" style={{ marginBottom: 12 }}>One account for learning, earning and teaching.</p>
          <div className="chips">{u.roles.map((r) => <span className="chip live" key={r}>{roleName(r)}</span>)}</div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>{!u.roles.includes('affiliate') && <Link className="btn btn-g btn-sm" to="/become-affiliate">Become an affiliate</Link>}</div></div>
      </form>
    </div>
    {toast && <Toast msg={toast} onDone={() => setToast('')} />}</>
}

/* ---------------- affiliate ---------------- */
// Name links: craftedskills.in/r/<name> (and /r/<name>/<bundle>). Outside the live domain, the in-app form is used.
const affLink = (code: string, slug?: string) => {
  const tail = `r/${code}${slug ? '/' + slug : ''}`
  return /(^|\.)craftedskills\.in$|vercel\.app$/.test(location.hostname) ? `${location.origin}/${tail}` : `${siteUrl()}#/${tail}`
}
function useCopy() {
  const [toast, setToast] = useState('')
  const copy = (t: string) => navigator.clipboard?.writeText(t).then(() => setToast('Link copied'), () => setToast('Copy failed — select and copy manually'))
  return { copy, toastEl: toast ? <Toast msg={toast} onDone={() => setToast('')} /> : null }
}
export function MonthChart({ data }: { data: { l: string; v: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.v))
  if (!data.some((d) => d.v > 0)) return <p className="dim" style={{ margin: '8px 0' }}>No commission from new-site sales in the last {data.length} months yet.</p>
  return <div className="mchart" style={{ ['--n' as string]: data.length }} role="img" aria-label={'Commission by month: ' + data.map((d) => `${d.l} ${inr(d.v)}`).join(', ')}>
    {data.map((d, i) => <div key={i}>{d.v > 0 && <em>{inr(d.v)}</em>}<i style={{ height: `${Math.max(3, (d.v / max) * 78)}%`, animationDelay: i * 60 + 'ms' }} /><span>{d.l}</span></div>)}
  </div>
}
export function LeaderList({ me, limit }: { me?: string; limit?: number }) {
  const rows = leaderboard(); const top = Math.max(1, rows[0]?.earned || 0)
  const shown = limit ? rows.slice(0, limit) : rows
  const rewards = <div className="alert info" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Icon n="trophy" s={16} /><span><b>Rewards for top affiliates</b> · Coming soon</span></div>
  if (!rows.length) return <div className="lb">{rewards}<Empty icon="trophy" title="The board is waiting" text="Approved affiliates appear here with their earnings." /></div>
  const mine = me ? rows.findIndex((r) => r.code === me) : -1
  const star = rows.reduce((b, r) => (r.month > (b?.month || 0) ? r : b), undefined as (typeof rows)[number] | undefined)
  const row = (r: (typeof rows)[number], i: number) => <div key={r.id} className={`lb-row ${r.code === me ? 'me' : ''}`}>
    <span className="rk">{['🥇', '🥈', '🥉'][i] || i + 1}</span>{r.photo ? <img src={r.photo} alt="" loading="lazy" /> : <span className="av" aria-hidden="true">{r.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()}</span>}
    <div style={{ minWidth: 0 }}><b>{r.name}{r.code === me && ' (you)'}</b><div className="lb-meta"><span>{r.sales} {r.sales === 1 ? 'sale' : 'sales'}</span>{star?.code === r.code && <span className="badge ok">⭐ Top this month</span>}</div><div className="bar"><i style={{ width: `${(r.earned / top) * 100}%`, animationDelay: i * 50 + 'ms' }} /></div></div>
    <span className="amt">{inr(r.earned)}</span></div>
  return <div className="lb">{rewards}{shown.map(row)}{mine >= shown.length && <>{<div className="dim" style={{ textAlign: 'center' }}>…</div>}{row(rows[mine], mine)}</>}</div>
}
function Partner({ u }: { u: User }) {
  const s = affiliateStats(u.refCode); const { copy, toastEl } = useCopy(); const rank = leaderboard().findIndex((r) => r.code === u.refCode) + 1
  return <>
    <Top title={`Hi ${(u.aff?.fullName || u.name).split(' ')[0]}`} sub={<>Your link <b style={{ color: 'var(--indigo)' }}>{affLink(u.refCode).replace(/^https?:\/\//, '')}</b></>} right={<Link to="/partner/links" className="btn btn-p btn-sm">My links</Link>} />
    <div className="kpis" style={{ marginBottom: 18 }}>
      <Kpi l="Commission earned" v={inr(s.earned)} e={`${Math.round(COMMISSION * 100)}% of every sale`} /><Kpi l="Paid to you" v={inr(s.paid)} e={`Paid every 15 days · min ₹${MIN_PAYOUT}`} /><Kpi l="To be paid" v={inr(s.due + s.hold)} e={s.hold ? `${inr(s.hold)} in 24-hour refund window` : undefined} />
      <Kpi l="Sales" v={s.sales.length} e={`${s.clicks.length} link visits${rank ? ` · rank #${rank}` : ''}`} />
    </div>
    <div className="g2" style={{ gap: 18 }}>
      <div className="panel"><h2>Your earnings</h2><MonthChart data={monthly(u.refCode)} /></div>
      <div className="panel"><h2>Your link</h2><div className="copyrow"><input className="input" readOnly value={affLink(u.refCode)} onFocus={(e) => e.target.select()} aria-label="Your affiliate link" /><button className="btn btn-p btn-sm" onClick={() => copy(affLink(u.refCode))}><Icon n="copy" s={16} />Copy</button></div>
        <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}><a className="btn btn-g btn-sm" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent('Learn digital skills in Kannada with Crafted Skills 💜 ' + affLink(u.refCode))}`}>Share on WhatsApp</a><Link to="/partner/leaderboard" className="btn btn-g btn-sm">Leaderboard</Link></div>
        <p className="dim" style={{ fontSize: 13, marginTop: 12 }}>Courses can be bought only through an affiliate link. When someone opens your link, their purchase in the next 30 days counts for you.</p></div>
    </div>
    {toastEl}
  </>
}
function Links({ u }: { u: User }) {
  const { copy, toastEl } = useCopy()
  return <><Top title="My links" sub="Your main link, plus one for each bundle." />
    <div style={{ display: 'grid', gap: 12 }}>{[undefined, ...BUNDLES].map((b) => { const l = affLink(u.refCode, b?.slug); const name = b ? b.name : 'All courses'; return <div key={name} className="lrow">{b ? <img src={b.image} alt="" loading="lazy" /> : <span className="av" style={{ width: '100%', height: '100%', borderRadius: 14, display: 'grid', placeItems: 'center' }}><Mark /></span>}
      <div><h3>{name}</h3><p className="muted" style={{ fontSize: 14 }}>{b ? `${b.courses.length} courses` : 'Opens the Courses page'}</p><div className="copyrow" style={{ marginTop: 10 }}><input className="input" readOnly value={l} onFocus={(e) => e.target.select()} aria-label={`Affiliate link for ${name}`} /></div></div>
      <div style={{ display: 'grid', gap: 8 }}><button className="btn btn-p btn-sm" onClick={() => copy(l)}><Icon n="copy" s={16} />Copy</button><a className="btn btn-g btn-sm" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent(`${name} – learn in Kannada with Crafted Skills 💜 ${l}`)}`}>WhatsApp</a></div></div> })}</div>
    {toastEl}</>
}
function Sales({ u }: { u: User }) {
  const { db } = useStore(); const s = affiliateStats(u.refCode)
  return <><Top title="My sales" sub="Every course bought through your link." />
    <div className="panel tscroll">{s.sales.length ? <table className="table"><thead><tr><th>Date</th><th>Buyer</th><th>Bundle</th><th>Your commission</th><th>Status</th></tr></thead><tbody>
      {[...s.sales].reverse().map((o) => { const b = db.users.find((x) => x.id === o.userId)?.name.split(' ') || ['Customer']; return <tr key={o.id}><td>{fmtDate(o.createdAt)}</td><td><b>{b[0]} {b[1]?.[0] ? b[1][0] + '.' : ''}</b></td><td>{getProduct(o.bundle)?.name}</td><td><b>{inr(o.commission || 0)}</b></td><td><span className={`badge ${o.payoutId ? 'ok' : 'warn'}`}>{o.payoutId ? 'Paid' : 'To be paid'}</span></td></tr> })}
    </tbody></table> : <Empty icon="users" title="No sales yet" text="Share your link on WhatsApp, Instagram or Facebook. Every sale shows up here."><Link to="/partner/links" className="btn btn-p">Get my links</Link></Empty>}</div></>
}
function Board({ u }: { u: User }) {
  return <><Top title="Leaderboard" sub="All-time commission earned by every affiliate. Only affiliates and the Crafted Skills team can see this." />
    <div className="g2" style={{ alignItems: 'start' }}><div className="panel"><h2>Top affiliates</h2><LeaderList me={u.refCode} /></div>
      <div className="panel"><h2>All affiliates, by month</h2><MonthChart data={monthly()} /></div></div></>
}
function Payouts({ u }: { u: User }) {
  const s = affiliateStats(u.refCode); const bk = u.aff!.bank
  const na = <span className="dim">Not added yet</span>
  return <><Top title="Payouts" sub="Crafted Skills transfers your commission to the account below every 15 days." />
    <div className="g2">
      <div className="panel"><h2>Payout account</h2>
        <dl className="jsum" style={{ display: 'block' }}><dl style={{ marginTop: 0, paddingTop: 0, borderTop: 0 }}><dt>Name</dt><dd>{bk.holder || na}</dd><dt>Account</dt><dd className="reveal">{mask(bk.account) || na}</dd><dt>IFSC</dt><dd>{bk.ifsc || na}</dd><dt>UPI</dt><dd>{bk.upi || na}</dd></dl></dl>
        <p className="dim" style={{ fontSize: 13, marginTop: 14 }}>To change these details, <a className="link" href={waLink('Hi Crafted Skills, I want to change my affiliate payout account.')} target="_blank" rel="noopener">message us on WhatsApp</a>. Changes are verified again for your safety.</p></div>
      <div className="panel"><h2>Payout history</h2><div className="kpis" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: 16 }}><Kpi l="Paid to you" v={inr(s.paid)} /><Kpi l="To be paid" v={inr(s.due + s.hold)} e="Paid every 15 days" /></div>
        {s.payouts.length ? <table className="table"><thead><tr><th>Date</th><th>Amount</th><th>Reference</th></tr></thead><tbody>{[...s.payouts].reverse().map((p) => <tr key={p.id}><td>{fmtDate(p.at)}</td><td><b>{inr(p.amount)}</b><div className="dim" style={{ fontSize: 12 }}>{p.orderIds.length} sale{p.orderIds.length > 1 ? 's' : ''} · {p.to}</div></td><td>{p.utr || '—'}</td></tr>)}</tbody></table>
          : <Empty icon="wallet" title="No payouts yet" text="When Crafted Skills transfers your commission, it shows here with the bank reference." />}</div>
    </div></>
}

/* ---------------- courses (founders add them from admin) ---------------- */
const stLabel: Record<SellerCourse['status'], [string, string]> = { draft: ['Draft', 'warn'], review: ['Draft', 'warn'], published: ['Live', 'ok'], rejected: ['Hidden', 'warn'] }
function DelBtn({ onYes }: { onYes: () => void }) {
  const [ask, setAsk] = useState(false)
  useEffect(() => { if (!ask) return; const t = setTimeout(() => setAsk(false), 3500); return () => clearTimeout(t) }, [ask])
  return <button className="link" style={{ marginLeft: 14, color: ask ? 'var(--bad)' : undefined }} onClick={() => ask ? onYes() : setAsk(true)}>{ask ? 'Tap again to delete' : 'Delete'}</button>
}
function CourseList() {
  const { db } = useStore(); const [toast, setToast] = useState('')
  const paid = db.orders.filter((o) => o.status === 'paid')
  const list = [...db.courses].sort((a, b) => b.createdAt - a.createdAt)
  return <><div className="kpis" style={{ marginBottom: 18 }}><Kpi l="Bundles" v={BUNDLES.length} e="from the website" /><Kpi l="Added courses" v={list.length} /><Kpi l="Live" v={list.filter((c) => c.status === 'published').length} /><Kpi l="Course sales" v={inr(paid.filter((o) => o.bundle.startsWith('c-')).reduce((a, o) => a + o.amount, 0))} /></div>
    <div className="panel tscroll">{list.length ? <table className="table"><thead><tr><th>Course</th><th>Price</th><th>Lessons</th><th>Students</th><th>Status</th><th /></tr></thead><tbody>
    {list.map((c) => <tr key={c.id}><td><b>{c.title}</b><div className="dim" style={{ fontSize: 13 }}>{c.category}</div></td><td>{inr(c.price)}</td><td>{c.lessons.length}</td><td>{new Set(paid.filter((o) => o.bundle === 'c-' + c.id).map((o) => o.userId)).size}</td><td><span className={`badge ${stLabel[c.status][1]}`}>{stLabel[c.status][0]}</span></td>
      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
        {c.status === 'published' ? <button className="link" onClick={() => { setCourseStatus(c.id, 'draft'); setToast('Course hidden from the website') }}>Unpublish</button> : <button className="link" onClick={() => { setCourseStatus(c.id, 'published'); setToast('Course is live') }}>Publish</button>}
        <Link className="link" style={{ marginLeft: 14 }} to={`/manage/courses/edit/${c.id}`}>Edit</Link>{c.status === 'published' && <Link className="link" style={{ marginLeft: 14 }} to={`/courses/c-${c.id}`}>View</Link>}<DelBtn onYes={() => deleteCourse(c.id)} /></td></tr>)}
  </tbody></table> : <Empty icon="play" title="Add your first course" text="Give it a title, price and lessons. Publish it and it shows on the Courses page."><Link to="/manage/courses/new" className="btn btn-p">Add a course</Link></Empty>}</div>
  {toast && <Toast msg={toast} onDone={() => setToast('')} />}</>
}
function CourseEditor({ id }: { id?: string }) {
  const { db } = useStore(); const nav = useNavigate(); const ex = db.courses.find((c) => c.id === id)
  const [f, setF] = useState({ title: ex?.title || '', category: ex?.category || '', price: ex ? String(ex.price) : '', description: ex?.description || '' })
  const [lessons, setLessons] = useState(ex?.lessons.length ? ex.lessons : [{ title: '', url: '' }]); const [err, setErr] = useState('')
  if (id && !ex) return <Navigate to="/manage/courses" replace />
  const save = (status: SellerCourse['status']) => {
    setErr(''); const price = Number(f.price)
    if (f.title.trim().length < 4) return setErr('Give the course a clear title.')
    if (!price || price < 99) return setErr('Set a price of at least ₹99.')
    const ls = lessons.filter((l) => l.title.trim())
    if (status === 'published' && !ls.length) return setErr('Add at least one lesson before publishing.')
    try { saveCourse({ id: ex?.id, title: f.title.trim(), category: f.category.trim() || 'General', price, description: f.description.trim(), lessons: ls, status }); nav('/manage/courses') } catch (y) { setErr((y as Error).message) }
  }
  return <><Top title={ex ? 'Edit course' : 'Add a course'} sub="Published courses appear on the Courses page straight away." />
    {err && <div className="alert bad" style={{ marginBottom: 14 }}>{err}</div>}
    <div className="g2" style={{ alignItems: 'start' }}>
      <div className="panel form"><h2>Course details</h2>
        <div className="field"><label htmlFor="ct">Title</label><input id="ct" className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Canva for beginners in Kannada" /></div>
        <div className="g2" style={{ gap: 12 }}><div className="field"><label htmlFor="cc">Category</label><input id="cc" className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} placeholder="Design" /></div><div className="field"><label htmlFor="cp">Price (₹)</label><input id="cp" className="input" inputMode="numeric" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value.replace(/\D/g, '') })} /></div></div>
        <div className="field"><label htmlFor="cd">Description</label><textarea id="cd" className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div></div>
      <div className="panel form"><h2>Lessons</h2>
        {lessons.map((l, i) => <div key={i} style={{ display: 'grid', gap: 8, paddingBottom: 12, borderBottom: '1px solid var(--line)' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><b className="dim" style={{ width: 24 }}>{i + 1}</b><input className="input" placeholder="Lesson title" value={l.title} onChange={(e) => setLessons(lessons.map((x, k) => k === i ? { ...x, title: e.target.value } : x))} />{lessons.length > 1 && <button className="btn btn-g btn-sm" onClick={() => setLessons(lessons.filter((_, k) => k !== i))} aria-label="Remove lesson">✕</button>}</div>
          <input className="input" placeholder="Video link (YouTube unlisted, Vimeo or Drive)" value={l.url} onChange={(e) => setLessons(lessons.map((x, k) => k === i ? { ...x, url: e.target.value } : x))} style={{ marginLeft: 32, width: 'calc(100% - 32px)' }} /></div>)}
        <button className="btn btn-g btn-sm" onClick={() => setLessons([...lessons, { title: '', url: '' }])}>+ Add lesson</button>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 8 }}><button className="btn btn-p" onClick={() => save('published')}>Publish course</button><button className="btn btn-g" onClick={() => save('draft')}>Save draft</button></div>
      </div>
    </div></>
}

/* ---------------- manage: affiliates ---------------- */
const stA: Record<string, [string, string]> = { pending: ['In review', 'warn'], approved: ['Approved', 'ok'], rejected: ['Not approved', 'warn'], blocked: ['Paused', 'warn'] }
function DocView({ d, label }: { d?: { name: string; type: string; data?: string }; label: string }) {
  if (!d) return null
  return d.data ? <a href={d.data} target="_blank" rel="noopener" download={d.type === 'application/pdf' ? d.name : undefined}>{d.type.startsWith('image/') ? <img src={d.data} alt={label} /> : <span className="doc" style={{ padding: 30, textAlign: 'center' }}><Icon n="receipt" s={32} /></span>}<small>{label} · {d.name}</small></a>
    : <div className="doc"><small>{label} · {d.name}</small></div>
}
function Applicants() {
  const { db } = useStore(); const [tab, setTab] = useState<'pending' | 'approved' | 'rejected' | 'blocked'>('pending')
  const all = db.users.filter((u) => u.aff), list = all.filter((u) => u.aff!.status === tab).sort((a, b) => b.aff!.submittedAt - a.aff!.submittedAt)
  return <><Top title="Affiliates" sub="Check documents, approve, and see each affiliate's numbers." />
    <div className="seg" role="tablist" style={{ gridTemplateColumns: 'repeat(4,1fr)', maxWidth: 620, marginBottom: 16 }}>{(['pending', 'approved', 'rejected', 'blocked'] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{stA[t][0]} ({all.filter((u) => u.aff!.status === t).length})</button>)}</div>
    <div className="panel tscroll">{list.length ? <table className="table"><thead><tr><th>Affiliate</th><th>Age · City</th><th>Applied</th>{tab === 'approved' && <><th>Sales</th><th>Earned</th><th>To pay</th></>}<th /></tr></thead><tbody>
      {list.map((u) => { const a = u.aff!; const s = affiliateStats(u.refCode); return <tr key={u.id}>
        <td><div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><img className="av" src={a.photo} alt="" style={{ width: 38, height: 38 }} /><div><Link to={`/manage/affiliates/${u.id}`} style={{ color: 'inherit' }}><b>{a.fullName}</b></Link><div className="dim" style={{ fontSize: 12 }}>{a.phone}{tab === 'approved' && ` · /r/${u.refCode}`}</div></div></div></td>
        <td>{a.age}{a.guardian && <span className="badge warn" style={{ marginLeft: 6 }}>under 18</span>} · {a.city}</td><td>{fmtDate(a.submittedAt)}</td>
        {tab === 'approved' && <><td>{s.sales.length}</td><td><b>{inr(s.earned)}</b></td><td>{inr(s.due)}</td></>}
        <td style={{ textAlign: 'right' }}><Link className="link" to={`/manage/affiliates/${u.id}`}>{tab === 'pending' ? 'Review' : 'Open'}</Link></td></tr> })}
    </tbody></table> : <Empty icon="shield" title={tab === 'pending' ? 'No applications waiting' : 'Nobody here yet'} text="New Become-an-Affiliate forms appear under In review." />}</div>{REMOTE && <OldAffiliates />}</>
}
function Applicant({ id }: { id: string }) {
  const { db } = useStore(); const u = db.users.find((x) => x.id === id); const [show, setShow] = useState(false); const [reason, setReason] = useState(''); const [toast, setToast] = useState('')
  if (!u?.aff) return <Navigate to="/manage/affiliates" replace />
  const a = u.aff, s = affiliateStats(u.refCode)
  return <><Top title={a.fullName} sub={<><span className={`badge ${stA[a.status][1]}`}>{stA[a.status][0]}</span> · applied {fmtTime(a.submittedAt)}</>} right={<Link to="/manage/affiliates" className="btn btn-g btn-sm">All affiliates</Link>} />
    <div className="g2" style={{ alignItems: 'start' }}>
      <div className="panel jsum"><img src={a.photo} alt="" /><div><b>{a.fullName}</b><small>{a.age} years · {a.city}</small></div><span />
        <dl>{a.guardian && <><dt>Parent</dt><dd>{a.guardian.name} ({a.guardian.relation}) — Aadhaar is the parent’s</dd></>}<dt>Mobile</dt><dd><a className="link" href={`tel:${a.phone}`}>{a.phone}</a></dd><dt>Email</dt><dd>{u.email}</dd><dt>Account name</dt><dd>{u.name}</dd>
          <dt>Bank name</dt><dd>{a.bank.holder}{a.bank.holder.trim().toLowerCase() !== (a.guardian?.name || a.fullName).trim().toLowerCase() && a.bank.holder.trim().toLowerCase() !== a.fullName.trim().toLowerCase() && <span className="badge warn" style={{ marginLeft: 8 }}>differs from ID name</span>}</dd>
          <dt>Account no.</dt><dd className="reveal">{show ? a.bank.account : mask(a.bank.account)} <button className="link" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button></dd>
          <dt>IFSC</dt><dd>{a.bank.ifsc}</dd><dt>UPI</dt><dd>{a.bank.upi}</dd>
          {a.status === 'approved' && <><dt>Link</dt><dd>{affLink(u.refCode)}</dd></>}{a.reason && <><dt>Reason</dt><dd>{a.reason}</dd></>}</dl></div>
      <div className="panel"><h2>{a.idType}</h2><div className="kyc"><DocView d={a.idFront} label="Front" /><DocView d={a.idBack} label="Back" /></div>
        {a.status === 'pending' && <div className="form" style={{ marginTop: 16 }}>
          <button className="btn btn-p" onClick={async () => { try { await decideApplication(u.id, true); setToast('Approved. Their link is live.') } catch (e) { setToast((e as Error).message) } }}><Icon n="check" s={16} />Approve affiliate</button>
          <div className="field"><label htmlFor="rr">Reason if not approving (the applicant sees this)</label><input id="rr" className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. ID photo is blurred, please upload again" /></div>
          <button className="btn btn-g" disabled={!reason.trim()} onClick={async () => { try { await decideApplication(u.id, false, reason); setToast('Marked as not approved') } catch (e) { setToast((e as Error).message) } }}>Do not approve</button></div>}
        {a.status === 'approved' && <><div className="kpis" style={{ gridTemplateColumns: '1fr 1fr', margin: '16px 0' }}><Kpi l="Sales" v={s.sales.length} e={`${s.clicks.length} link visits`} /><Kpi l="Earned" v={inr(s.earned)} e={`${inr(s.due)} to pay`} /></div>
          <MonthChart data={monthly(u.refCode)} />
          <button className="btn btn-g btn-sm" style={{ marginTop: 14 }} onClick={async () => { try { await setBlocked(u.id, true); setToast('Affiliate paused. Their link has stopped working.') } catch (e) { setToast((e as Error).message) } }}>Pause this affiliate</button></>}
        {a.status === 'blocked' && <><p className="dim" style={{ marginTop: 12 }}>Paused: their link does not work and they do not appear on the leaderboard.</p><button className="btn btn-p btn-sm" style={{ marginTop: 10 }} onClick={async () => { try { await setBlocked(u.id, false); setToast('Affiliate active again') } catch (e) { setToast((e as Error).message) } }}>Make active again</button></>}
        {a.status === 'rejected' && <p className="dim" style={{ marginTop: 12 }}>The applicant can correct the form and send it again.</p>}
      </div>
    </div>{toast && <Toast msg={toast} onDone={() => setToast('')} />}</>
}
function PayoutDesk() {
  const { db } = useStore(); const [utr, setUtr] = useState<Record<string, string>>({}); const [toast, setToast] = useState('')
  // old systeme.io affiliates appear on the leaderboard before they sign up; they are paid once they join with the same email
  const old = leaderboard().filter((r) => r.code.startsWith('old-') && r.earned > 0)
  const rows = leaderboard().map((r) => ({ ...r, s: affiliateStats(r.code), u: db.users.find((x) => x.refCode === r.code) }))
    .filter((r): r is typeof r & { u: User } => !!r.u?.aff && r.s.due > 0)
  const total = rows.reduce((a, r) => a + r.s.due, 0)
  const hold = leaderboard().reduce((a, r) => a + affiliateStats(r.code).hold, 0)
  return <><Top title="Payouts" sub={`Every 15 days: transfer from the bank or UPI app, then record it here with the reference number. Minimum payout ₹${MIN_PAYOUT}; smaller amounts wait for the next cycle.`} />
    <div className="kpis" style={{ marginBottom: 18 }}><Kpi l="To pay now" v={inr(total)} e={`${rows.length} affiliate${rows.length === 1 ? '' : 's'}`} /><Kpi l="In refund window" v={inr(hold)} e="Payable after 24 hours" /><Kpi l="Paid so far" v={inr(db.payouts.reduce((a, p) => a + p.amount, 0))} e={`${db.payouts.length} transfers`} /></div>
    {old.length > 0 && <div className="alert info" style={{ marginBottom: 18 }}><b>{inr(old.reduce((a, r) => a + r.earned, 0))} is owed to {old.length} affiliate{old.length === 1 ? '' : 's'} from the old site</b> ({old.map((r) => r.name).join(', ')}). It moves here for payment as soon as each of them signs up with the same email and is approved.</div>}
    <div className="panel tscroll" style={{ marginBottom: 18 }}>{rows.length ? <table className="table paytbl"><thead><tr><th>Affiliate</th><th>Pay to</th><th>Amount</th><th>Reference (UTR)</th><th /></tr></thead><tbody>
      {rows.map((r) => { const b = r.u.aff!.bank; return <tr key={r.id}><td><b>{r.name}</b><div className="dim" style={{ fontSize: 12 }}>{r.s.sales.filter((o) => !o.payoutId).length} unpaid sales{r.u.aff!.status === 'blocked' ? ' · paused' : ''}</div></td>
        <td style={{ fontSize: 13 }}>{b.upi}<div className="dim">{b.holder} · {b.account} · {b.ifsc}</div></td><td><b>{inr(r.s.due)}</b></td>
        <td><input className="input" style={{ minWidth: 150 }} placeholder="UTR / UPI ref" value={utr[r.code] || ''} onChange={(e) => setUtr({ ...utr, [r.code]: e.target.value })} aria-label={`Payment reference for ${r.name}`} /></td>
        <td><button className="btn btn-p btn-sm" onClick={async () => { try { await markPaid(r.code, utr[r.code]); setToast(`Marked ${inr(r.s.due)} as paid`) } catch (e) { setToast((e as Error).message) } }} disabled={!utr[r.code]?.trim() || r.s.due < MIN_PAYOUT} title={r.s.due < MIN_PAYOUT ? `Minimum payout is ₹${MIN_PAYOUT}` : undefined}>Mark paid</button></td></tr> })}
    </tbody></table> : <Empty icon="wallet" title="Nothing to pay" text="Commission from new sales appears here." />}</div>
    {db.payouts.length > 0 && <div className="panel tscroll"><h2>History</h2><table className="table"><thead><tr><th>Date</th><th>Affiliate</th><th>Amount</th><th>Paid to</th><th>Reference</th></tr></thead><tbody>
      {[...db.payouts].reverse().map((p) => <tr key={p.id}><td>{fmtDate(p.at)}</td><td>{leaderboard().find((r) => r.code === p.code)?.name || p.code}</td><td><b>{inr(p.amount)}</b></td><td>{p.to}</td><td>{p.utr}</td></tr>)}</tbody></table></div>}
    {toast && <Toast msg={toast} onDone={() => setToast('')} />}</>
}

function Coupons() {
  const { db } = useStore(); const [f, setF] = useState({ code: '', kind: 'pct' as 'pct' | 'flat', value: '' }); const [err, setErr] = useState('')
  const add = (e: FormEvent) => { e.preventDefault(); try { saveCoupon({ code: f.code, kind: f.kind, value: Number(f.value) }); setF({ code: '', kind: f.kind, value: '' }); setErr('') } catch (y) { setErr((y as Error).message) } }
  return <><Top title="Coupons" sub="Discount codes buyers can enter at checkout. Commission is 60% of what the buyer actually pays." />
    <div className="g2" style={{ alignItems: 'start' }}>
      <form className="panel form" onSubmit={add} noValidate><h2>New coupon</h2>{err && <div className="alert bad">{err}</div>}
        <div className="field"><label htmlFor="cc">Code</label><input id="cc" className="input" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} placeholder="NEWYEAR10" /></div>
        <div className="g2" style={{ gap: 12 }}><div className="field"><label htmlFor="ck">Type</label><select id="ck" className="input" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as 'pct' | 'flat' })}><option value="pct">Percent off</option><option value="flat">Rupees off</option></select></div>
          <div className="field"><label htmlFor="cv">{f.kind === 'pct' ? 'Percent' : 'Amount (₹)'}</label><input id="cv" className="input" inputMode="numeric" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value.replace(/\D/g, '') })} /></div></div>
        <button className="btn btn-p">Create coupon</button></form>
      <div className="panel tscroll"><h2>All coupons</h2>{db.coupons.length ? <table className="table"><thead><tr><th>Code</th><th>Discount</th><th>Used</th><th>Status</th><th /></tr></thead><tbody>
        {[...db.coupons].reverse().map((c) => <tr key={c.code}><td><b>{c.code}</b></td><td>{couponLabel(c)}</td><td>{couponUses(c.code)}</td><td><span className={`badge ${c.active ? 'ok' : 'warn'}`}>{c.active ? 'Active' : 'Off'}</span></td><td><button className="link" onClick={() => toggleCoupon(c.code)}>{c.active ? 'Turn off' : 'Turn on'}</button></td></tr>)}
      </tbody></table> : <Empty icon="receipt" title="No coupons yet" text="Create a code like NEWYEAR10 and share it with buyers or affiliates." />}</div>
    </div></>
}

/* ---------------- admin ---------------- */
function Admin({ sec, arg, id }: { sec: string; arg?: string; id?: string }) {
  const { db } = useStore(); const [toast, setToast] = useState('')
  if (REMOTE) {
    if (sec === '') return <BusinessOverview />
    if (sec === 'courses') return <Catalog key={arg || ''} slug={arg} />
    if (sec === 'students') return <Students />
    if (sec === 'leads') return <Leads />
    if (sec === 'import') return <ImportPage />
  }
  if (sec === 'affiliates') return arg ? <Applicant key={arg} id={arg} /> : <Applicants />
  if (sec === 'payouts') return <PayoutDesk />
  if (sec === 'coupons') return <Coupons />
  if (sec === 'leaderboard') return <><Top title="Leaderboard" sub="All-time commission earned. Visible to affiliates and the team only." /><div className="g2" style={{ alignItems: 'start' }}><div className="panel"><LeaderList /></div><div className="panel"><h2>Commission by month</h2><MonthChart data={monthly()} /></div></div></>
  const paid = db.orders.filter((o) => o.status === 'paid'); const rev = paid.reduce((a, o) => a + o.amount, 0)
  const name = (id: string) => db.users.find((u) => u.id === id)?.name || '—'
  if (sec === 'orders') return <><Top title="Orders & refunds" sub="Approve refund requests within the 24-hour policy." />
    <div className="panel tscroll">{db.orders.length ? <table className="table"><thead><tr><th>Order</th><th>Student</th><th>Bundle</th><th>Affiliate</th><th>Amount</th><th>Status</th><th /></tr></thead><tbody>
      {[...db.orders].reverse().map((o, i) => <tr key={o.id + i}><td><b>{o.method === 'systeme.io' ? 'Old site (systeme.io)' : o.method === 'enrolment' ? 'Old site · given access' : o.id}</b><div className="dim" style={{ fontSize: 12 }}>{fmtTime(o.createdAt)}</div></td><td>{name(o.userId)}</td><td>{getProduct(o.bundle)?.name}</td><td>{o.refCode || '—'}</td><td><b>{inr(o.amount)}</b></td>
        <td><span className={`badge ${o.status === 'paid' ? 'ok' : 'warn'}`}>{o.status}</span></td>
        <td style={{ whiteSpace: 'nowrap' }}>{o.status === 'refund-requested' && <><button className="link" onClick={() => { if (confirm(`Refund ${inr(o.amount)} to this student through Razorpay? Their access and the affiliate's commission are removed.`)) resolveRefund(o.id, true).then(() => setToast('Refund sent through Razorpay'), (x) => setToast((x as Error).message)) }}>Approve & refund</button><button className="link" style={{ marginLeft: 12 }} onClick={() => void resolveRefund(o.id, false).then(() => setToast('Refund declined'), (x) => setToast((x as Error).message))}>Decline</button></>}</td></tr>)}
    </tbody></table> : <Empty icon="receipt" title="No orders yet" text="Orders appear here the moment a student pays." />}</div>{toast && <Toast msg={toast} onDone={() => setToast('')} />}</>
  if (sec === 'people') return <><Top title="Students & affiliates" sub={`${db.users.length} accounts`} />
    <div className="panel tscroll">{db.users.length ? <table className="table"><thead><tr><th>Name</th><th>Contact</th><th>Roles</th><th>Joined</th><th>Referred by</th><th>Spent</th></tr></thead><tbody>
      {db.users.map((u) => <tr key={u.id}><td><b>{u.name}</b>{u.roles.includes('affiliate') && <div className="dim" style={{ fontSize: 12 }}>code {u.refCode}</div>}</td><td>{u.email}<div className="dim" style={{ fontSize: 12 }}>{u.phone}</div></td><td>{u.roles.map(roleName).join(', ')}</td><td>{fmtDate(u.createdAt)}</td><td>{u.referredBy || '—'}</td><td><b>{inr(paid.filter((o) => o.userId === u.id).reduce((a, o) => a + o.amount, 0))}</b></td></tr>)}
    </tbody></table> : <Empty icon="users" title="No accounts yet" text="Sign-ups appear here." />}</div></>
  if (sec === 'courses') return arg === 'new' ? <CourseEditor /> : arg === 'edit' && id ? <CourseEditor key={id} id={id} /> : <><Top title="Courses" sub="Add, publish and edit the courses learners can buy." right={<Link to="/manage/courses/new" className="btn btn-p btn-sm">Add a course</Link>} /><CourseList /></>
  if (sec === 'messages') return <><Top title="Messages" sub="From the contact form." />
    <div style={{ display: 'grid', gap: 12 }}>{db.messages.length ? [...db.messages].reverse().map((m, i) => <div key={i} className="panel"><div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}><b>{m.name} · <a className="link" href={`mailto:${m.email}`}>{m.email}</a></b><span className="dim">{fmtTime(m.at)}</span></div>{m.subject && <p style={{ marginTop: 6, fontWeight: 600 }}>{m.subject}</p>}<p className="muted" style={{ marginTop: 6 }}>{m.message}</p></div>) : <div className="panel"><Empty icon="mail" title="No messages" text="Contact form messages appear here." /></div>}</div></>
  const affs = db.users.filter((u) => u.aff?.status === 'approved'), waiting = db.users.filter((u) => u.aff?.status === 'pending').length
  const comm = paid.reduce((a, o) => a + (o.commission || 0), 0), due = comm - db.payouts.reduce((a, p) => a + p.amount, 0)
  const byBundle = BUNDLES.map((b) => ({ b, n: paid.filter((o) => o.bundle === b.slug).length })).sort((a, c) => c.n - a.n)
  return <><Top title="Business overview" sub="Crafted Skills" />
    <div className="kpis" style={{ marginBottom: 18 }}><Kpi l="Revenue" v={inr(rev)} e={`${paid.length} paid orders`} /><Kpi l="Commission" v={inr(comm)} e={<Link className="link" to="/manage/payouts">{inr(due)} to pay</Link>} /><Kpi l="Affiliates" v={affs.length} e={<Link className="link" to="/manage/affiliates">{waiting} waiting for approval</Link>} /><Kpi l="Refund requests" v={db.orders.filter((o) => o.status === 'refund-requested').length} /></div>
    <div className="g2"><div className="panel"><h2>Bundles sold</h2><div style={{ display: 'grid', gap: 10 }}>{byBundle.map(({ b, n }) => <div key={b.slug}><div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}><span>{b.name}</span><b>{n}</b></div><div className="prog"><i style={{ width: (paid.length ? (n / paid.length) * 100 : 0) + '%' }} /></div></div>)}</div></div>
      <div className="panel"><h2>Top affiliates</h2><LeaderList limit={5} /></div></div></>
}

/* ---------------- router ---------------- */
export default function Dashboard() {
  const { user, ready } = useStore(); const loc = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])
  if (!ready) return null
  if (!user) return <Navigate to={loc.pathname.startsWith('/manage') ? '/login' : `/login?next=${encodeURIComponent(loc.pathname)}`} replace />
  const p = loc.pathname.split('/').filter(Boolean)
  const [area, sec = '', arg, arg2] = p
  let body: ReactNode = null, title = 'Dashboard'
  if (area === 'dashboard') {
    title = 'My learning'
    body = sec === '' ? <Overview u={user} /> : sec === 'learning' ? <Learning u={user} /> : sec === 'learn' && arg ? <Player key={arg} u={user} slug={arg} /> : sec === 'purchases' ? <Purchases u={user} /> : sec === 'certificates' ? <Certificates u={user} /> : sec === 'profile' ? <Profile u={user} /> : <Navigate to="/dashboard" replace />
  } else if (area === 'partner') {
    if (!user.roles.includes('affiliate') || user.aff?.status !== 'approved') return user.aff ? <Navigate to="/become-affiliate" replace /> : <Shell user={user}><Top title="Affiliate program" sub="Recommend Crafted Skills and earn exciting commissions for every successful signup!" /><div className="panel"><Empty icon="rupee" title="Become an affiliate" text="Fill the form with your details, ID and bank account. After verification you get your own link."><AffBtn /></Empty></div></Shell>
    title = 'Affiliate'
    body = sec === '' ? <Partner u={user} /> : sec === 'links' ? <Links u={user} /> : sec === 'sales' ? <Sales u={user} /> : sec === 'leaderboard' ? <Board u={user} /> : sec === 'payouts' ? <Payouts u={user} /> : <Navigate to="/partner" replace />
  } else if (area === 'studio') {
    return <Navigate to={user.roles.includes('admin') ? '/manage/courses' : '/dashboard'} replace />
  } else if (area === 'manage') {
    if (!user.roles.includes('admin')) return <Navigate to="/dashboard" replace />
    title = 'Manage'; body = <Admin sec={sec} arg={arg} id={arg2} />
  }
  return <Shell user={user}><Seo title={`${title} | Crafted Skills`} />{body}</Shell>
}
