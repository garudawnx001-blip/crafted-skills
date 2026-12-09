// Preview backend: everything is stored in this browser (localStorage).
// The same function names will be backed by Supabase (Auth + Postgres) once the database is connected,
// so pages don't change. See supabase/schema.sql.
import { useSyncExternalStore } from 'react'
import { bundleBySlug, type Bundle } from '../data/site'

export type Role = 'learner' | 'affiliate' | 'admin'
export type User = {
  id: string; name: string; email: string; phone: string; roles: Role[]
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
export const ACCOUNTS = import.meta.env.VITE_ACCOUNTS === '1' // affiliate system on (preview builds only for now)
export const COMMISSION = 0.6 // direct seller only, no second level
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

let db: DB = (() => { try { return { ...empty, ...JSON.parse(safeGet(KEY) || '{}') } } catch { return { ...empty } } })()
// The login lives only in this browser tab (sessionStorage): opening the site link fresh is always logged out.
const sGet = (k: string) => { try { return sessionStorage.getItem(k) } catch { return null } }
const sSet = (k: string, v: string) => { try { sessionStorage.setItem(k, v) } catch { /* */ } }
const sDel = (k: string) => { try { sessionStorage.removeItem(k) } catch { /* */ } }
safeDel(SKEY) // drop the old always-logged-in session
let session: string | null = sGet(SKEY)
const subs = new Set<() => void>()
let version = 0
function commit() { safeSet(KEY, JSON.stringify(db)); version++; subs.forEach((f) => f()) }
export function useStore() {
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => version)
  return { db, user: currentUser() }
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
export const normEmail = (e: string) => e.trim().toLowerCase()

export async function signUp(input: { name: string; email: string; phone: string; password: string; role: Role }) {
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
  if (normEmail(emailIn) === DEMO_FOUNDER.email && password === DEMO_FOUNDER.password && !db.users.some((x) => x.email === DEMO_FOUNDER.email))
    { const u = await signUp({ ...DEMO_FOUNDER, role: 'learner' }); return u }
  const u = db.users.find((x) => x.email === normEmail(emailIn))
  if (!u || (await hashPw(password, u.salt)) !== u.hash) throw new Error('Email or password is incorrect.')
  session = u.id; sSet(SKEY, u.id); commit(); return u
}
export function logOut() { session = null; sDel(SKEY); commit() }
export function emailExists(e: string) { return db.users.some((u) => u.email === normEmail(e)) }
export async function resetPassword(emailIn: string, newPw: string) {
  const u = db.users.find((x) => x.email === normEmail(emailIn)); if (!u) throw new Error('No account found with this email.')
  u.salt = rid('s'); u.hash = await hashPw(newPw, u.salt); commit()
}
export async function changePassword(oldPw: string, newPw: string) {
  const u = currentUser(); if (!u) throw new Error('Please log in again.')
  if ((await hashPw(oldPw, u.salt)) !== u.hash) throw new Error('Current password is incorrect.')
  u.salt = rid('s'); u.hash = await hashPw(newPw, u.salt); commit()
}
export function updateProfile(p: Partial<Pick<User, 'name' | 'phone' | 'payout'>>) {
  const u = currentUser(); if (!u) return; Object.assign(u, p); commit()
}
const today = () => new Date().toISOString().slice(0, 10)
function touchDay(u: User) { u.days = [...new Set([...(u.days || []), today()])].slice(-60) }
export function startCourse(name: string) { const u = currentUser(); if (u) { u.started = [...new Set([...(u.started || []), name])]; touchDay(u); commit() } }
export function completeCourse(name: string) { const u = currentUser(); if (!u) return; if (!u.started?.includes(name)) u.started = [...(u.started || []), name]; if (!u.done?.some((d) => d.name === name)) u.done = [...(u.done || []), { name, at: Date.now() }]; touchDay(u); commit() }
export function saveNote(course: string, text: string) { const u = currentUser(); if (!u) return; u.notes = { ...(u.notes || {}), [course]: text }; commit() }

// Referral tracking: approved affiliates share craftedskills.in/r/<name>. Last link opened wins, for 30 days.
export const affBySlug = (slug: string) => db.users.find((u) => u.aff?.status === 'approved' && u.refCode === slug)
export function captureRef(code: string, path: string) {
  const c = code.trim().toLowerCase(); if (!/^[a-z0-9-]{2,30}$/.test(c) || !affBySlug(c)) return false
  safeSet(RKEY, JSON.stringify({ code: c, at: Date.now() }))
  const last = db.clicks[db.clicks.length - 1]
  if (!(last && last.code === c && Date.now() - last.at < 30000)) { db.clicks.push({ code: c, at: Date.now(), path }); commit() }
  return true
}
export function getStoredRef(): string | undefined {
  try { const r = JSON.parse(safeGet(RKEY) || 'null'); if (r && Date.now() - r.at < 30 * 864e5 && affBySlug(r.code)) return r.code } catch { /* */ }
  return undefined
}

// Become an Affiliate
function slugFor(name: string) {
  const base = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g, '').trim().split(/\s+/).slice(0, 2).join('-') || 'partner'
  let s = base, n = 2
  while (db.users.some((u) => u.refCode === s)) s = `${base}-${n++}`
  return s
}
export function submitApplication(a: Omit<Application, 'status' | 'submittedAt'>) {
  const u = currentUser(); if (!u) throw new Error('Please log in again.')
  if (u.aff?.status === 'approved') throw new Error('You are already an approved affiliate.')
  u.aff = { ...a, status: 'pending', submittedAt: Date.now() }
  if (!u.phone) u.phone = a.phone
  try { commit() } catch { throw new Error('Could not save the documents on this device. Try smaller photos.') }
}
const team = () => !!currentUser()?.roles.includes('admin')
export function decideApplication(userId: string, approve: boolean, reason = '') {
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
  if (ref) o.commission = Math.round(o.amount * COMMISSION)
  db.orders.push(o); commit(); return o
}
export function requestRefund(id: string) { const o = db.orders.find((x) => x.id === id); if (o) { o.status = 'refund-requested'; commit() } }
export function saveMessage(m: Omit<Message, 'at'>) { db.messages.push({ ...m, at: Date.now() }); commit() }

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
  return db.users.filter((u) => u.aff?.status === 'approved').map((u) => {
    const s = affiliateStats(u.refCode), m0 = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime()
    return { id: u.id, name: u.aff!.fullName || u.name, photo: u.aff!.photo, code: u.refCode, sales: s.sales.length, earned: s.earned, month: s.sales.filter((o) => o.createdAt >= m0).reduce((a, o) => a + (o.commission || 0), 0) }
  }).sort((a, b) => b.earned - a.earned || b.sales - a.sales)
}
// Monthly commission for the last n months (for graphs)
export function monthly(code?: string, n = 6) {
  const now = new Date(); return Array.from({ length: n }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - n + 1 + i, 1), e = new Date(d.getFullYear(), d.getMonth() + 1, 1)
    const v = db.orders.filter((o) => o.status === 'paid' && o.refCode && (!code || o.refCode === code) && o.createdAt >= +d && o.createdAt < +e).reduce((s, o) => s + (o.commission || 0), 0)
    return { l: d.toLocaleString('en-IN', { month: 'short' }), v }
  })
}
// The team releases payouts by hand (bank / UPI transfer), then records them here
export function markPaid(code: string, utr: string) {
  if (!team()) return
  const u = affBySlug(code); const due = db.orders.filter((o) => o.refCode === code && o.status === 'paid' && !o.payoutId && o.commission && Date.now() - o.createdAt >= REFUND_MS)
  if (!u || !due.length) return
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
}
export function toggleCoupon(code: string) { const c = db.coupons.find((x) => x.code === code); if (c && team()) { c.active = !c.active; commit() } }
export const couponUses = (code: string) => db.orders.filter((o) => o.coupon === code && o.status !== 'refunded').length
export function setBlocked(userId: string, block: boolean) {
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
export function resolveRefund(id: string, approve: boolean) { const o = db.orders.find((x) => x.id === id); if (o) { o.status = approve ? 'refunded' as Order['status'] : 'paid'; commit() } }
