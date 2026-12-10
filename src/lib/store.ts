// Preview backend: everything is stored in this browser (localStorage).
// The same function names will be backed by Supabase (Auth + Postgres) once the database is connected,
// so pages don't change. See supabase/schema.sql.
import { useSyncExternalStore } from 'react'
import { BUNDLES, bundleBySlug, type Bundle } from '../data/site'

export type Role = 'learner' | 'affiliate' | 'admin'
export type User = {
  id: string; name: string; email: string; phone: string; roles: Role[]
  legacy?: boolean // bought on systeme.io, has not signed up here yet
  refCode: string; referredBy?: string; createdAt: number
  salt: string; hash: string
  payout?: { upi?: string; holder?: string; bank?: string; ifsc?: string; account?: string }
  started?: string[] // course names started
  done?: { name: string; at: number }[] // completed courses (for certificates)
  days?: string[] // yyyy-mm-dd days with learning activity
  notes?: Record<string, string>
  aff?: Application // the Become-an-Affiliate application (KYC + bank); the affiliate role is given only on approval
}
// KYC documents and bank details. In Supabase: a private table + private storage bucket that only the
// Crafted Skills team can read (row-level security); the affiliate sees only masked values after submitting.
export type Doc = { name: string; type: string; data?: string } // data = small data URL (preview only)
export type Application = {
  status: 'pending' | 'approved' | 'rejected' | 'blocked'
  fullName: string; age: number; phone: string; city: string; photo: string
  guardian?: { name: string; relation: string } // under 18: applies with a parent's Aadhaar and consent
  idType: string; idFront: Doc; idBack?: Doc
  bank: { holder: string; account: string; ifsc: string; upi: string }
  submittedAt: number; decidedAt?: number; reason?: string
}
export type Order = {
  id: string; userId: string; bundle: string; amount: number; method: string
  refCode?: string; status: 'paid' | 'refund-requested' | 'refunded'; createdAt: number; paymentId: string
  commission?: number; payoutId?: string // 60% of the amount paid (incl. GST) to the affiliate whose link was used
  coupon?: string; listPrice?: number
}
export type Coupon = { code: string; kind: 'pct' | 'flat'; value: number; active: boolean; at: number }
export type Payout = { id: string; code: string; amount: number; orderIds: string[]; at: number; utr: string; to: string }
export type Click = { code: string; at: number; path: string }
export type Message = { name: string; email: string; subject: string; message: string; at: number }
export type Lesson = { title: string; url: string }
export type SellerCourse = { id: string; sellerId: string; sellerName: string; title: string; category: string; price: number; description: string; lessons: Lesson[]; status: 'draft' | 'review' | 'published' | 'rejected'; createdAt: number }
type DB = { users: User[]; orders: Order[]; clicks: Click[]; messages: Message[]; courses: SellerCourse[]; payouts: Payout[]; coupons: Coupon[] }

const KEY = 'cs_db_v1', SKEY = 'cs_session', RKEY = 'cs_ref'
const empty: DB = { users: [], orders: [], clicks: [], messages: [], courses: [], payouts: [], coupons: [] }
export const ACCOUNTS = import.meta.env.VITE_ACCOUNTS === '1' // accounts + affiliate system on
// With accounts on, everything lives in the Crafted Skills database (Supabase); the old in-browser store is only for local tests
export const REMOTE = ACCOUNTS && import.meta.env.VITE_LOCAL !== '1'
export const COMMISSION = 0.6 // direct seller only, no second level
export const MIN_PAYOUT = 500 // as on systeme.io: smaller amounts wait for the next payout
export const AFF_MIN_AGE = 15, ADULT_AGE = 18 // 15–17 apply with a parent's Aadhaar
export const REFUND_MS = 24 * 3600e3 // commission is payable after the 24-hour refund window
// Preview only: accounts with these emails get the admin panel. In Supabase this is a server-side role.
export const ADMIN_EMAILS = ['hello.craftedskills@gmail.com', 'founder@craftedskills.in']
// Preview-only founder account (dummy) so the founders can try the manage area on any device.
// Remove when the real backend (Supabase) goes live.
const DEMO_FOUNDER = { email: 'founder@craftedskills.in', password: 'Crafted@2026', name: 'Crafted Skills Founder', phone: '' }

function safeGet(k: string) { try { return localStorage.getItem(k) } catch { return null } }
function safeSet(k: string, v: string) { try { localStorage.setItem(k, v) } catch { /* storage blocked */ } }
function safeDel(k: string) { try { localStorage.removeItem(k) } catch { /* */ } }

let db: DB = (() => { if (REMOTE) return { ...empty }; try { return { ...empty, ...JSON.parse(safeGet(KEY) || '{}') } } catch { return { ...empty } } })()
// The login lives only in this browser tab (sessionStorage): opening the site link fresh is always logged out.
const sGet = (k: string) => { try { return sessionStorage.getItem(k) } catch { return null } }
const sSet = (k: string, v: string) => { try { sessionStorage.setItem(k, v) } catch { /* */ } }
const sDel = (k: string) => { try { sessionStorage.removeItem(k) } catch { /* */ } }
safeDel(SKEY) // drop the old always-logged-in session
let session: string | null = sGet(SKEY)
const subs = new Set<() => void>()
let version = 0
function commit() { if (!REMOTE) safeSet(KEY, JSON.stringify(db)); version++; subs.forEach((f) => f()) }
export function useStore() {
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => version)
  return { db, user: currentUser(), ready: !REMOTE || ready, recovery }
}

const rid = (p: string) => p + '_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
const enc = new TextEncoder()
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
async function hashPw(pw: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 120000, hash: 'SHA-256' }, key, 256)
  return hex(bits)
}
function makeRefCode(name: string) {
  const base = name.replace(/[^a-z]/gi, '').slice(0, 5).toUpperCase() || 'CS'
  let code = ''
  do { code = base + Math.floor(100 + Math.random() * 900) } while (db.users.some((u) => u.refCode === code))
  return code
}

export function currentUser(): User | null { return db.users.find((u) => u.id === session) || null }
export const normEmail = (e: string) => e.trim().toLowerCase().replace(/\s+/g, "").replace(/[.,;]+$/, "")

export async function signUp(input: { name: string; email: string; phone: string; password: string; role: Role }) {
  if (REMOTE) return r_signUp(input)
  const email = normEmail(input.email)
  if (db.users.some((u) => u.email === email)) throw new Error('An account with this email already exists. Please log in.')
  const salt = rid('s')
  const ref = getStoredRef()
  const user: User = {
    id: rid('u'), name: input.name.trim(), email, phone: input.phone.trim(),
    roles: ['learner', ...(ADMIN_EMAILS.includes(email) ? ['admin' as Role] : [])],
    refCode: makeRefCode(input.name), referredBy: ref && db.users.some((u) => u.refCode === ref) ? ref : undefined,
    createdAt: Date.now(), salt, hash: await hashPw(input.password, salt), started: [],
  }
  db.users.push(user); session = user.id; sSet(SKEY, user.id); commit()
  return user
}
export async function logIn(emailIn: string, password: string) {
  if (REMOTE) return r_logIn(emailIn, password)
  if (normEmail(emailIn) === DEMO_FOUNDER.email && password === DEMO_FOUNDER.password && !db.users.some((x) => x.email === DEMO_FOUNDER.email))
    { const u = await signUp({ ...DEMO_FOUNDER, role: 'learner' }); return u }
  const u = db.users.find((x) => x.email === normEmail(emailIn))
  if (!u || (await hashPw(password, u.salt)) !== u.hash) throw new Error('Email or password is incorrect.')
  session = u.id; sSet(SKEY, u.id); commit(); return u
}
export function logOut() { if (REMOTE) { void r_logOut(); return } session = null; sDel(SKEY); commit() }
export function emailExists(e: string) { return !REMOTE && db.users.some((u) => u.email === normEmail(e)) }
export async function resetPassword(emailIn: string, newPw: string) {
  const u = db.users.find((x) => x.email === normEmail(emailIn)); if (!u) throw new Error('No account found with this email.')
  u.salt = rid('s'); u.hash = await hashPw(newPw, u.salt); commit()
}
export async function changePassword(oldPw: string, newPw: string) {
  if (REMOTE) return r_changePassword(oldPw, newPw)
  const u = currentUser(); if (!u) throw new Error('Please log in again.')
  if ((await hashPw(oldPw, u.salt)) !== u.hash) throw new Error('Current password is incorrect.')
  u.salt = rid('s'); u.hash = await hashPw(newPw, u.salt); commit()
}
export function updateProfile(p: Partial<Pick<User, 'name' | 'phone' | 'payout'>>) {
  const u = currentUser(); if (!u) return; Object.assign(u, p); commit()
  if (REMOTE) void call(sb!.from('profiles').update({ name: u.name, phone: u.phone }).eq('id', u.id))
}
const today = () => new Date().toISOString().slice(0, 10)
function touchDay(u: User) { u.days = [...new Set([...(u.days || []), today()])].slice(-60) }
export function startCourse(name: string) { const u = currentUser(); if (u) { u.started = [...new Set([...(u.started || []), name])]; touchDay(u); commit(); if (REMOTE) void call(sb!.from('progress').upsert({ user_id: u.id, course: name })) } }
export function completeCourse(name: string) { const u = currentUser(); if (!u) return; if (!u.started?.includes(name)) u.started = [...(u.started || []), name]; if (!u.done?.some((d) => d.name === name)) u.done = [...(u.done || []), { name, at: Date.now() }]; touchDay(u); commit(); if (REMOTE) void call(sb!.from('progress').upsert({ user_id: u.id, course: name, completed_at: new Date().toISOString() })) }
export function saveNote(course: string, text: string) { const u = currentUser(); if (!u) return; u.notes = { ...(u.notes || {}), [course]: text }; commit(); if (REMOTE) void call(sb!.from('progress').upsert({ user_id: u.id, course, note: text })) }

// Referral tracking: approved affiliates share craftedskills.in/r/<name>. Last link opened wins, for 30 days.
export const affBySlug = (slug: string) => db.users.find((u) => u.aff?.status === 'approved' && u.refCode === slug)
export function captureRef(code: string, path: string) {
  const c = code.trim().toLowerCase()
  if (REMOTE) { // remember now, confirm with the server (approved affiliates only)
    if (!/^[a-z0-9-]{2,30}$/.test(c)) return false
    safeSet(RKEY, JSON.stringify({ code: c, at: Date.now() })); commit()
    void whenReady().then(() => sb!.rpc('record_click', { p_slug: c, p_path: path.slice(0, 200) })).then((r) => { if (r && r.data === false) { safeDel(RKEY); commit() } })
    return true
  }
  if (!/^[a-z0-9-]{2,30}$/.test(c) || !affBySlug(c)) return false
  safeSet(RKEY, JSON.stringify({ code: c, at: Date.now() }))
  const last = db.clicks[db.clicks.length - 1]
  if (!(last && last.code === c && Date.now() - last.at < 30000)) { db.clicks.push({ code: c, at: Date.now(), path }); commit() }
  return true
}
export function getStoredRef(): string | undefined {
  try { const r = JSON.parse(safeGet(RKEY) || 'null'); if (r && Date.now() - r.at < 30 * 864e5 && (REMOTE || affBySlug(r.code))) return r.code } catch { /* */ }
  return undefined
}

// Become an Affiliate
function slugFor(name: string) {
  const base = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g, '').trim().split(/\s+/).slice(0, 2).join('-') || 'partner'
  let s = base, n = 2
  while (db.users.some((u) => u.refCode === s)) s = `${base}-${n++}`
  return s
}
export async function submitApplication(a: Omit<Application, 'status' | 'submittedAt'>) {
  if (REMOTE) return r_submitApplication(a)
  const u = currentUser(); if (!u) throw new Error('Please log in again.')
  if (u.aff?.status === 'approved') throw new Error('You are already an approved affiliate.')
  u.aff = { ...a, status: 'pending', submittedAt: Date.now() }
  if (!u.phone) u.phone = a.phone
  try { commit() } catch { throw new Error('Could not save the documents on this device. Try smaller photos.') }
}
const team = () => !!currentUser()?.roles.includes('admin')
export function decideApplication(userId: string, approve: boolean, reason = '') {
  if (REMOTE) return r_rpc('decide_application', { p_user: userId, p_approve: approve, p_reason: reason })
  if (!team()) return
  const u = db.users.find((x) => x.id === userId); if (!u?.aff) return
  u.aff.status = approve ? 'approved' : 'rejected'; u.aff.decidedAt = Date.now(); u.aff.reason = approve ? undefined : reason.trim()
  if (approve) { if (!u.roles.includes('affiliate')) u.roles.push('affiliate'); if (!/^[a-z0-9-]+$/.test(u.refCode)) u.refCode = slugFor(u.aff.fullName || u.name) }
  else u.roles = u.roles.filter((r) => r !== 'affiliate')
  commit()
}

// Orders (test-mode payments)
export function ownsBundle(slug: string, u = currentUser()) { return !!u && db.orders.some((o) => o.userId === u.id && o.bundle === slug && o.status === 'paid') }
// A product is either a Crafted Skills bundle or a course the founders published from admin
export function getProduct(slug: string): (Bundle & { seller?: string }) | undefined {
  const b = bundleBySlug(slug); if (b) return b
  const c = db.courses.find((x) => 'c-' + x.id === slug && x.status === 'published')
  return c ? { slug, name: c.title, price: c.price, image: 'img/hero-collage.webp', tint: '#cbb8ff', courses: c.lessons.map((l) => ({ name: l.title, status: 'Available now' as const })) } : undefined
}
export function placeOrder(slug: string, method: string, couponCode?: string): Order {
  const u = currentUser(); const b = getProduct(slug)
  if (!u || !b) throw new Error('Please log in to continue.')
  // Courses are sold only through an approved affiliate's link
  let ref = getStoredRef()
  if (!ref) throw new Error('This course is sold through a Crafted Skills affiliate link.')
  if (ref === u.refCode) ref = undefined // no commission on your own purchase
  const o: Order = { id: 'CS' + Date.now().toString().slice(-8), userId: u.id, bundle: slug, amount: b.price, method, refCode: ref, status: 'paid', createdAt: Date.now(), paymentId: 'pay_test_' + Math.random().toString(36).slice(2, 12) }
  const cp = couponCode ? findCoupon(couponCode) : undefined
  if (cp) { o.coupon = cp.code; o.listPrice = b.price; o.amount = priceAfter(b.price, cp) }
  if (ref) o.commission = Math.round(o.amount * COMMISSION * 100) / 100 // to the paisa, same as the server
  db.orders.push(o); commit(); return o
}
export function requestRefund(id: string) { if (REMOTE) return r_rpc('request_refund', { p_order: id }); const o = db.orders.find((x) => x.id === id); if (o) { o.status = 'refund-requested'; commit() } }
export async function saveMessage(m: Omit<Message, 'at'>) {
  const clean = { name: m.name.trim().slice(0, 120), email: m.email.trim().slice(0, 200), subject: (m.subject || '').trim().slice(0, 200), message: m.message.trim().slice(0, 5000) }
  if (REMOTE) { const { error } = await sb!.from('messages').insert(clean); if (error) throw new Error('Your message could not be sent. Please try again or WhatsApp us.'); return }
  db.messages.push({ ...clean, at: Date.now() }); commit()
}

export function affiliateStats(code: string) {
  const clicks = db.clicks.filter((c) => c.code === code)
  const sales = db.orders.filter((o) => o.refCode === code && o.status === 'paid')
  const earned = sales.reduce((s, o) => s + (o.commission || 0), 0)
  const paid = sales.filter((o) => o.payoutId).reduce((s, o) => s + (o.commission || 0), 0)
  const hold = sales.filter((o) => !o.payoutId && Date.now() - o.createdAt < REFUND_MS).reduce((s, o) => s + (o.commission || 0), 0)
  return { clicks, sales, earned, paid, hold, due: earned - paid - hold, payouts: db.payouts.filter((p) => p.code === code) }
}
// All-time commission earned, highest first. Visible only to affiliates and the Crafted Skills team.
export function leaderboard() {
  if (REMOTE) return cache.lb
  return db.users.filter((u) => u.aff?.status === 'approved').map((u) => {
    const s = affiliateStats(u.refCode), m0 = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime()
    return { id: u.id, name: u.aff!.fullName || u.name, photo: u.aff!.photo, code: u.refCode, sales: s.sales.length, earned: s.earned, month: s.sales.filter((o) => o.createdAt >= m0).reduce((a, o) => a + (o.commission || 0), 0) }
  }).sort((a, b) => b.earned - a.earned || b.sales - a.sales)
}
// Monthly commission for the last n months (for graphs)
export function monthly(code?: string, n = 6) {
  if (REMOTE && !code && !team() && cache.monthly.length) return cache.monthly.slice(-n)
  const now = new Date(); return Array.from({ length: n }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - n + 1 + i, 1), e = new Date(d.getFullYear(), d.getMonth() + 1, 1)
    const v = db.orders.filter((o) => o.status === 'paid' && o.refCode && (!code || o.refCode === code) && o.createdAt >= +d && o.createdAt < +e).reduce((s, o) => s + (o.commission || 0), 0)
    return { l: d.toLocaleString('en-IN', { month: 'short' }), v }
  })
}
// The team releases payouts by hand (bank / UPI transfer), then records them here
export async function markPaid(code: string, utr: string) {
  if (REMOTE) { await r_rpc('mark_paid', { p_slug: code, p_utr: utr }); return }
  if (!team()) return
  const u = affBySlug(code); const due = db.orders.filter((o) => o.refCode === code && o.status === 'paid' && !o.payoutId && o.commission && Date.now() - o.createdAt >= REFUND_MS)
  if (!u || !due.length) return
  if (due.reduce((t, o) => t + (o.commission || 0), 0) < MIN_PAYOUT) throw new Error(`Minimum payout is ₹${MIN_PAYOUT}.`)
  const p: Payout = { id: rid('po'), code, amount: due.reduce((s, o) => s + (o.commission || 0), 0), orderIds: due.map((o) => o.id), at: Date.now(), utr: utr.trim(), to: u.aff!.bank.upi || `A/c …${u.aff!.bank.account.slice(-4)}` }
  due.forEach((o) => { o.payoutId = p.id }); db.payouts.push(p); commit()
}
// Discount coupons (made by the team). Prices stay hidden: the buyer sees only "10% off" until the payment window.
export const findCoupon = (code: string) => db.coupons.find((c) => c.active && c.code === code.trim().toUpperCase())
export const priceAfter = (price: number, c: Coupon) => Math.max(1, Math.round(c.kind === 'pct' ? price * (1 - c.value / 100) : price - c.value))
export const couponLabel = (c: Coupon) => c.kind === 'pct' ? `${c.value}% off` : `₹${c.value} off`
export function saveCoupon(c: Omit<Coupon, 'at' | 'active'>) {
  if (!team()) return; const code = c.code.trim().toUpperCase()
  if (!/^[A-Z0-9]{3,20}$/.test(code)) throw new Error('Use 3–20 letters or numbers, like NEWYEAR10.')
  if (!(c.value > 0) || (c.kind === 'pct' && c.value > 90)) throw new Error(c.kind === 'pct' ? 'Discount should be 1–90%.' : 'Enter the discount amount.')
  if (db.coupons.some((x) => x.code === code)) throw new Error('That code already exists.')
  db.coupons.push({ ...c, code, active: true, at: Date.now() }); commit()
  if (REMOTE) void call(sb!.from('coupons').insert({ code, kind: c.kind, value: c.value }), true)
}
export function toggleCoupon(code: string) { const c = db.coupons.find((x) => x.code === code); if (c && team()) { c.active = !c.active; commit(); if (REMOTE) void call(sb!.from('coupons').update({ active: c.active }).eq('code', code), true) } }
export const couponUses = (code: string) => db.orders.filter((o) => o.coupon === code && o.status !== 'refunded').length
export function setBlocked(userId: string, block: boolean) {
  if (REMOTE) return r_rpc('set_blocked', { p_user: userId, p_block: block })
  if (!team()) return; const u = db.users.find((x) => x.id === userId); if (!u?.aff) return
  u.aff.status = block ? 'blocked' : 'approved'; u.aff.decidedAt = Date.now()
  u.roles = block ? u.roles.filter((r) => r !== 'affiliate') : [...new Set([...u.roles, 'affiliate' as Role])]; commit()
}
export const mask = (v: string, keep = 4) => v ? '•'.repeat(Math.max(0, Math.min(8, v.length - keep))) + v.slice(-keep) : ''

// Courses the founders add from the admin panel
export function saveCourse(c: Omit<SellerCourse, 'id' | 'sellerId' | 'sellerName' | 'createdAt'> & { id?: string }) {
  const u = currentUser(); if (!u) throw new Error('Please log in again.')
  if (!u.roles.includes('admin')) throw new Error('Only the Crafted Skills team can add courses.')
  if (c.id) { const x = db.courses.find((y) => y.id === c.id); if (x) Object.assign(x, c) }
  else db.courses.push({ ...c, id: rid('c'), sellerId: u.id, sellerName: 'Crafted Skills', createdAt: Date.now() })
  commit()
}
export function setCourseStatus(id: string, status: SellerCourse['status']) { const x = db.courses.find((y) => y.id === id); if (x) { x.status = status; commit() } }
export function deleteCourse(id: string) { const u = currentUser(); if (!u?.roles.includes('admin')) return; db.courses = db.courses.filter((c) => c.id !== id); commit() }
export async function resolveRefund(id: string, approve: boolean) {
  if (REMOTE) {
    if (!approve) { await r_rpc('resolve_refund', { p_order: id, p_approve: false }); return }
    // approving sends the money back through Razorpay
    const { data, error } = await sb!.functions.invoke('refund-order', { body: { order: id } })
    if (error || data?.error) throw new Error(data?.error || 'Refund could not be started. Try again, or refund from the Razorpay dashboard.')
    await refresh(); return
  }
  const o = db.orders.find((x) => x.id === id); if (o) { o.status = approve ? 'refunded' as Order['status'] : 'paid'; commit() }
}

/* ============================================================================================
   Database mode (Supabase). Loads what the logged-in person may see (row-level security decides),
   reshapes it into the same `db` the pages already use, and reloads after every change.
   ============================================================================================ */
type SB = import('@supabase/supabase-js').SupabaseClient
type LB = { id: string; name: string; photo: string; code: string; sales: number; earned: number; month: number }
let sb: SB | undefined, ready = false, recovery = false
const cache: { lb: LB[]; monthly: { l: string; v: number }[] } = { lb: [], monthly: [] }
let readyWaiters: (() => void)[] = []
const whenReady = () => ready ? Promise.resolve() : new Promise<void>((r) => readyWaiters.push(r))
const RERR = 'Something went wrong. Please check your internet and try again.'

async function call<T>(q: PromiseLike<{ data: T; error: { message: string } | null }>, reload = false): Promise<T> {
  const { data, error } = await q
  if (error) { console.error(error); throw new Error(friendly(error.message)) }
  if (reload) await refresh()
  return data
}
function friendly(m: string) {
  if (/invalid login credentials/i.test(m)) return 'Email or password is incorrect.'
  if (/email not confirmed/i.test(m)) return 'Please open the confirmation link we emailed you, then log in.'
  if (/already registered|already exists/i.test(m)) return 'An account with this email already exists. Please log in.'
  if (/password.*(least|short)/i.test(m)) return 'Use at least 8 characters for the password.'
  if (/email address .* is invalid|invalid email|validate email|invalid format/i.test(m)) return 'Please enter a real email address.'
  if (/sending (confirmation|recovery|magic)/i.test(m)) return 'We could not send the email right now. Please try again in a few minutes.'
  if (/rate limit|too many/i.test(m)) return 'Too many attempts. Please wait a minute and try again.'
  if (/Not allowed/.test(m)) return 'Only the Crafted Skills team can do this.'
  if (/^[A-Z][^_]{8,}\.$/.test(m)) return m // our own messages from the database
  return RERR
}
export async function refreshAll() { if (REMOTE) await refresh() }
async function r_rpc(fn: string, args: Record<string, unknown>) { return call(sb!.rpc(fn, args), true) }

const pub = (path?: string | null) => path ? sb!.storage.from('avatars').getPublicUrl(path).data.publicUrl : ''
const oStatus = (s: string): Order['status'] => s === 'refund_requested' ? 'refund-requested' : (s as Order['status'])

async function refresh() {
  if (!sb) return
  const { data: { session: s } } = await sb.auth.getSession()
  if (!s) { db = { ...empty }; session = null; cache.lb = []; cache.monthly = []; return done() }
  const uid = s.user.id
  const { data: me } = await sb.from('profiles').select('*').eq('id', uid).maybeSingle()
  if (!me) { db = { ...empty }; session = null; return done() }
  const isTeam = !!me.is_team
  const all = <T,>(q: PromiseLike<{ data: T[] | null }>) => q.then((r) => r.data || [])
  const [profiles, affs, kycs, orders, payouts, coupons, clicks, messages, progress, oldBuys] = await Promise.all([
    isTeam ? all(sb.from('profiles').select('*').order('created_at')) : Promise.resolve([me]),
    all(sb.from('affiliates').select('*')),
    isTeam ? all(sb.from('affiliate_kyc').select('*')) : Promise.resolve([]),
    all(sb.from('orders').select('*').in('status', ['paid', 'refund_requested', 'refunded']).order('paid_at')),
    all(sb.from('payouts').select('*').order('at')),
    isTeam ? all(sb.from('coupons').select('*').order('created_at')) : Promise.resolve([]),
    isTeam ? all(sb.from('clicks').select('slug, path, at').order('at', { ascending: false }).limit(20000)) : Promise.resolve([]),
    isTeam ? all(sb.from('messages').select('*').order('at')) : Promise.resolve([]),
    all(sb.from('progress').select('*').eq('user_id', uid)),
    isTeam ? all(sb.from('legacy_access').select('*').is('claimed_by', null).eq('amount', 0)) : Promise.resolve([]), // paid old sales are in orders
  ])
  // private ID documents: short-lived links, only the team can create them
  const signed = new Map<string, string>()
  if (isTeam && kycs.length) {
    const paths = kycs.flatMap((k: { id_front_path: string; id_back_path: string }) => [k.id_front_path, k.id_back_path])
    const { data } = await sb.storage.from('kyc').createSignedUrls(paths, 3600)
    data?.forEach((d) => d.path && d.signedUrl && signed.set(d.path, d.signedUrl))
  }
  const myAff = affs.find((a: { user_id: string }) => a.user_id === uid)
  let myBank: { holder: string; account: string; ifsc: string; upi: string } | undefined
  if (!isTeam && myAff) { const { data } = await sb.rpc('my_payout_account'); myBank = data?.[0] }
  const slugById = new Map(affs.map((a: { user_id: string; slug: string | null }) => [a.user_id, a.slug]))
  const doc = (path: string, name: string) => ({ name, type: path.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg', data: signed.get(path) })

  const users: User[] = profiles.map((p: { id: string; name: string; email: string; phone: string; is_team: boolean; created_at: string }) => {
    const a = affs.find((x: { user_id: string }) => x.user_id === p.id)
    const k = kycs.find((x: { user_id: string }) => x.user_id === p.id)
    const u: User = { id: p.id, name: p.name || (p.email || "").split("@")[0] || "Team", email: p.email, phone: p.phone, createdAt: Date.parse(p.created_at), salt: '', hash: '',
      roles: ['learner', ...(a?.status === 'approved' ? ['affiliate' as Role] : []), ...(p.is_team ? ['admin' as Role] : [])], refCode: a?.slug || '' }
    if (a) u.aff = { status: a.status, fullName: a.full_name, age: a.age, phone: a.phone, city: a.city, photo: pub(a.photo_path),
      guardian: a.guardian_name ? { name: a.guardian_name, relation: a.guardian_relation } : undefined,
      idType: k?.id_type || 'Aadhaar card', idFront: k ? doc(k.id_front_path, 'Front') : { name: 'Front', type: 'image/jpeg' }, idBack: k ? doc(k.id_back_path, 'Back') : undefined,
      bank: k ? { holder: k.bank_holder, account: k.bank_account, ifsc: k.bank_ifsc, upi: k.bank_upi } : myBank || { holder: '', account: '', ifsc: '', upi: '' },
      submittedAt: Date.parse(a.submitted_at), decidedAt: a.decided_at ? Date.parse(a.decided_at) : undefined, reason: a.reason || undefined }
    if (p.id === uid) {
      u.started = progress.map((x: { course: string }) => x.course)
      u.done = progress.filter((x: { completed_at: string | null }) => x.completed_at).map((x: { course: string; completed_at: string }) => ({ name: x.course, at: Date.parse(x.completed_at) }))
      u.notes = Object.fromEntries(progress.filter((x: { note: string | null }) => x.note).map((x: { course: string; note: string }) => [x.course, x.note]))
    }
    return u
  })
  const mapOrder = (o: Record<string, never>): Order => ({ id: o.id, userId: o.user_id || 'old:' + (o.legacy_email || o.id), bundle: o.bundle, amount: o.amount, method: o.method || '', refCode: o.ref_slug || undefined,
    status: oStatus(o.status), createdAt: Date.parse(o.paid_at || o.created_at), paymentId: o.razorpay_payment_id || '', commission: o.commission == null ? undefined : Number(o.commission),
    payoutId: o.payout_id || undefined, coupon: o.coupon || undefined, listPrice: o.list_price })
  const next: DB = { ...empty, users, orders: orders.map(mapOrder), courses: db.courses,
    payouts: payouts.map((p: Record<string, never>) => ({ id: p.id, code: slugById.get(p.affiliate) || '', amount: Number(p.amount), orderIds: [], at: Date.parse(p.at), utr: p.utr, to: p.paid_to })),
    coupons: coupons.map((c: Record<string, never>) => ({ code: c.code, kind: c.kind, value: c.value, active: c.active, at: Date.parse(c.created_at) })),
    clicks: clicks.map((c: { slug: string; path: string; at: string }) => ({ code: c.slug, path: c.path, at: Date.parse(c.at) })),
    messages: messages.map((m: Record<string, never>) => ({ name: m.name, email: m.email, subject: m.subject || '', message: m.message, at: Date.parse(m.at) })) }

  // Old systeme.io buyers who have not signed up here yet: counted in the team's numbers
  // Old systeme.io sales whose buyer has not signed up here yet
  for (const o of orders as { user_id: string | null; legacy_email: string | null; legacy_name: string | null; legacy_phone: string | null; paid_at: string; id: string }[]) {
    if (o.user_id) continue
    const id = 'old:' + (o.legacy_email || o.id)
    if (!next.users.some((u) => u.id === id)) next.users.push({ id, name: o.legacy_name || (o.legacy_email || '').split('@')[0] || 'Old buyer', email: o.legacy_email || '', phone: o.legacy_phone || '', roles: ['learner'], refCode: '', createdAt: Date.parse(o.paid_at), salt: '', hash: '', legacy: true })
  }
  for (const l of oldBuys as { email: string; bundle: string; amount: number; paid_at: string; name: string | null; phone: string | null }[]) {
    const id = 'old:' + l.email
    if (!next.users.some((u) => u.id === id)) next.users.push({ id, name: l.name || l.email.split('@')[0], email: l.email, phone: l.phone || '', roles: ['learner'], refCode: '', createdAt: Date.parse(l.paid_at), salt: '', hash: '', legacy: true })
    next.orders.push({ id: 'systeme.io', userId: id, bundle: l.bundle, amount: l.amount, method: l.amount ? 'systeme.io' : 'enrolment', status: 'paid', createdAt: Date.parse(l.paid_at), paymentId: '' })
  }
  next.orders.sort((a, b) => a.createdAt - b.createdAt)

  // Approved affiliates (not the team) see their own sales through safe server functions
  const mySlug = myAff?.status === 'approved' ? myAff.slug : null
  if (mySlug && !isTeam) {
    const [{ data: sales }, { data: nums }] = await Promise.all([sb.rpc('my_sales'), sb.rpc('affiliate_numbers', { p_slug: mySlug })])
    for (const x of (sales || []) as { id: string; at: string; buyer: string; bundle: string; commission: number; paid: boolean }[]) {
      next.users.push({ id: 'buyer-' + x.id, name: x.buyer, email: '', phone: '', roles: ['learner'], refCode: '', createdAt: 0, salt: '', hash: '' })
      next.orders.push({ id: x.id, userId: 'buyer-' + x.id, bundle: x.bundle, amount: 0, method: '', refCode: mySlug, status: 'paid', createdAt: Date.parse(x.at), paymentId: '', commission: Number(x.commission), payoutId: x.paid ? 'paid' : undefined })
    }
    const n = Number(nums?.[0]?.clicks || 0)
    next.clicks = Array.from({ length: n }, () => ({ code: mySlug, at: 0, path: '' }))
  }
  if (mySlug || isTeam) {
    const [{ data: lb }, { data: mon }] = await Promise.all([sb.rpc('leaderboard'), sb.rpc('monthly_totals')])
    cache.lb = ((lb || []) as { slug: string; name: string; photo_path: string; sales: number; earned: number; month: number }[])
      .map((r) => ({ id: r.slug, name: r.name, photo: pub(r.photo_path), code: r.slug, sales: Number(r.sales), earned: Number(r.earned), month: Number(r.month) }))
    cache.monthly = ((mon || []) as { m: string; v: number }[]).map((r) => ({ l: new Date(r.m).toLocaleString('en-IN', { month: 'short' }), v: Number(r.v) }))
  } else { cache.lb = []; cache.monthly = [] }
  db = next; session = uid
  done()
}
function done() {
  if (!ready) { ready = true; readyWaiters.forEach((f) => f()); readyWaiters = [] }
  version++; subs.forEach((f) => f())
}

async function r_signUp(input: { name: string; email: string; phone: string; password: string }) {
  const { data, error } = await sb!.auth.signUp({ email: normEmail(input.email), password: input.password,
    options: { data: { name: input.name.trim(), phone: input.phone.trim() }, emailRedirectTo: location.origin + location.pathname } })
  if (error) throw new Error(friendly(error.message))
  if (data.user && !data.user.identities?.length) throw new Error('An account with this email already exists. Please log in.')
  if (!data.session) throw new Error('Almost done! We emailed you a confirmation link. Open it, then log in.')
  await refresh(); return currentUser()!
}
async function r_logIn(email: string, password: string) {
  const { error } = await sb!.auth.signInWithPassword({ email: normEmail(email), password })
  if (error) throw new Error(friendly(error.message))
  await refresh(); return currentUser()!
}
async function r_logOut() { await sb!.auth.signOut(); await refresh() }
async function r_changePassword(oldPw: string, newPw: string) {
  const u = currentUser(); if (!u) throw new Error('Please log in again.')
  const a = await sb!.auth.signInWithPassword({ email: u.email, password: oldPw })
  if (a.error) throw new Error('Current password is incorrect.')
  const b = await sb!.auth.updateUser({ password: newPw }); if (b.error) throw new Error(friendly(b.error.message))
}
export async function sendPasswordReset(email: string) {
  const { error } = await sb!.auth.resetPasswordForEmail(normEmail(email), { redirectTo: location.origin + location.pathname + '?reset=1' })
  if (error) throw new Error(friendly(error.message))
}
export async function setNewPassword(pw: string) {
  const { error } = await sb!.auth.updateUser({ password: pw }); if (error) throw new Error(friendly(error.message))
  recovery = false; await refresh()
}

const dataUrlBlob = async (d: string) => (await fetch(d)).blob()
async function upload(bucket: 'kyc' | 'avatars', uid: string, name: string, d: Doc | string) {
  const data = typeof d === 'string' ? d : d.data!
  const blob = await dataUrlBlob(data)
  const ext = blob.type === 'application/pdf' ? 'pdf' : 'jpg'
  const path = `${uid}/${name}-${Date.now()}.${ext}`
  const { error } = await sb!.storage.from(bucket).upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: false })
  if (error) { console.error(error); throw new Error('Could not upload the files. Please check your internet and try again.') }
  return path
}
async function r_submitApplication(a: Omit<Application, 'status' | 'submittedAt'>) {
  const u = currentUser(); if (!u) throw new Error('Please log in again.')
  const [photo, front, back] = await Promise.all([upload('avatars', u.id, 'photo', a.photo), upload('kyc', u.id, 'aadhaar-front', a.idFront), upload('kyc', u.id, 'aadhaar-back', a.idBack!)])
  await call(sb!.rpc('submit_application', { p_full_name: a.fullName, p_age: a.age, p_phone: a.phone, p_city: a.city, p_photo_path: photo,
    p_guardian_name: a.guardian?.name ?? null, p_guardian_relation: a.guardian?.relation ?? null, p_id_type: a.idType, p_id_front: front, p_id_back: back,
    p_holder: a.bank.holder, p_account: a.bank.account, p_ifsc: a.bank.ifsc, p_upi: a.bank.upi }), true)
}

if (REMOTE) {
  void (async () => {
    const { supabase } = await import('./pay')
    sb = await supabase()
    // live course list (names + Available now / Coming Soon) managed by the founders
    void sb.from('courses').select('bundle, name, status, position').order('position').then(({ data }) => {
      if (!data?.length) return
      for (const b of BUNDLES) { const cs = data.filter((c) => c.bundle === b.slug); if (cs.length) b.courses = cs.map((c) => ({ name: c.name, status: c.status === 'live' ? 'Available now' : 'Coming Soon' })) }
      version++; subs.forEach((f) => f())
    })
    const hs = sessionStorage.getItem('cs_hash_session')
    if (hs) {
      sessionStorage.removeItem('cs_hash_session')
      const q = new URLSearchParams(hs), at = q.get('access_token'), rt = q.get('refresh_token')
      if (at && rt) { await sb.auth.setSession({ access_token: at, refresh_token: rt }).catch(() => undefined); if (q.get('type') === 'recovery') recovery = true }
    }
    sb.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') recovery = true; if (ev !== 'INITIAL_SESSION') setTimeout(() => void refresh(), 0) })
    await refresh().catch((e) => { console.error(e); done() })
  })()
}
