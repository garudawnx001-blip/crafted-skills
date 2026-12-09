import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Icon, Seo, waLink } from '../components/ui'
import { ADULT_AGE, AFF_MIN_AGE, mask, submitApplication, useStore, type Doc } from '../lib/store'
const mobile10 = (v: string) => { const d = v.replace(/\D/g, ''); return d.length === 12 && d.startsWith('91') ? d.slice(2) : d.length === 11 && d.startsWith('0') ? d.slice(1) : d }
import { PageHero } from './Public'

const STEPS = ['Personal details', 'ID document', 'Bank details']

// Photos are shrunk in the browser before upload so the form stays quick on mobile data
function shrink(file: File, max: number, q = 0.8): Promise<string> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image()
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas')
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url)
      res(c.toDataURL('image/jpeg', q))
    }
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('That file could not be opened. Upload a JPG or PNG photo.')) }
    img.src = url
  })
}
async function readDoc(file: File): Promise<Doc> {
  if (file.type.startsWith('image/')) return { name: file.name, type: 'image/jpeg', data: await shrink(file, 1400, 0.72) }
  if (file.type === 'application/pdf') {
    if (file.size > 1.5e6) throw new Error('PDF is too large. Upload a file under 1.5 MB, or a clear photo instead.')
    return { name: file.name, type: file.type, data: await new Promise<string>((r) => { const f = new FileReader(); f.onload = () => r(String(f.result)); f.readAsDataURL(file) }) }
  }
  throw new Error('Upload a photo (JPG/PNG) or a PDF.')
}

function Upload({ id, label, hint, value, onPick, round }: { id: string; label: string; hint: string; value?: Doc | string; onPick: (f: File) => void; round?: boolean }) {
  const src = typeof value === 'string' ? value : value?.type.startsWith('image/') ? value.data : undefined
  return <label htmlFor={id} className={`upl ${round ? 'round' : ''} ${value ? 'has' : ''}`}>
    <input id={id} type="file" accept={round ? 'image/*' : 'image/*,application/pdf'} onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = '' }} />
    <span className="upl-img">{src ? <img src={src} alt="" /> : value ? <Icon n="receipt" /> : <Icon n={round ? 'user' : 'upload'} />}</span>
    <span><b>{label}</b><small>{value && typeof value !== 'string' && !src ? value.name : value ? 'Tap to change' : hint}</small></span>
  </label>
}

const Field = ({ id, label, err, children }: { id: string; label: string; err?: string; children: ReactNode }) =>
  <div className="field"><label htmlFor={id}>{label}</label>{children}{err && <small className="ferr" role="alert">{err}</small>}</div>

export default function Join() {
  const { user, ready } = useStore()
  const [step, setStep] = useState(0); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [errs, setErrs] = useState<Record<string, string>>({})
  const [p, setP] = useState({ fullName: user?.aff?.fullName || user?.name || '', age: user?.aff ? String(user.aff.age) : '', phone: user?.aff?.phone || user?.phone?.replace(/^\+91/, '') || '', city: user?.aff?.city || '', photo: user?.aff?.photo || '' })
  const [id, setId] = useState<{ idFront?: Doc; idBack?: Doc }>({ idFront: user?.aff?.idFront, idBack: user?.aff?.idBack })
  const [gd, setGd] = useState({ name: user?.aff?.guardian?.name || '', relation: user?.aff?.guardian?.relation || 'Mother' })
  const [bk, setBk] = useState({ holder: '', account: '', account2: '', ifsc: '', upi: '', agree: false })
  if (!ready) return null
  if (!user) return <Navigate to="/signup?role=affiliate" replace />
  const a = user.aff
  if (a && a.status !== 'rejected') return <Status />

  const pick = async (f: File, set: (v: string | Doc) => void, photo?: boolean) => {
    setErr(''); try { set(photo ? await shrink(f, 360, 0.82) : await readDoc(f)) } catch (y) { setErr((y as Error).message) }
  }
  const next = async (e: FormEvent) => {
    e.preventDefault(); const x: Record<string, string> = {}
    if (step === 0) {
      if (p.fullName.trim().split(/\s+/).length < 1 || p.fullName.trim().length < 3) x.fullName = 'Enter your full name as on your ID.'
      const age = Number(p.age); if (!age || age < AFF_MIN_AGE || age > 100) x.age = `You need to be ${AFF_MIN_AGE} or older.`
      if (!/^[6-9]\d{9}$/.test(mobile10(p.phone))) x.phone = 'Enter a 10-digit mobile number.'
      if (p.city.trim().length < 2) x.city = 'Enter your town or city.'
      if (!p.photo) x.photo = 'Add a clear photo of your face. It shows on the leaderboard.'
      if (age >= AFF_MIN_AGE && age < ADULT_AGE && gd.name.trim().length < 3) x.guardian = 'Enter your parent’s full name as on their Aadhaar.'
    } else if (step === 1) {
      if (!id.idFront) x.idFront = 'Upload the front of the Aadhaar card.'
      if (!id.idBack) x.idBack = 'Upload the back of the Aadhaar card.'
    } else {
      if (bk.holder.trim().length < 3) x.holder = 'Enter the name exactly as in your bank account.'
      if (!/^\d{9,18}$/.test(bk.account)) x.account = 'Account number should be 9 to 18 digits.'
      else if (bk.account !== bk.account2) x.account2 = 'Account numbers do not match.'
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(bk.ifsc)) x.ifsc = 'IFSC looks like SBIN0001234.'
      if (!/^[\w.-]{2,}@[a-z]{2,}$/i.test(bk.upi)) x.upi = 'Enter your UPI ID, like name@okaxis.'
      if (!bk.agree) x.agree = 'Please confirm the details are yours and correct.'
    }
    setErrs(x); if (Object.keys(x).length) return
    if (step < 2) { setStep(step + 1); scrollTo({ top: 0, behavior: 'smooth' }); return }
    setBusy(true); setErr('')
    try {
      await submitApplication({ fullName: p.fullName.trim(), age: Number(p.age), phone: '+91' + mobile10(p.phone), city: p.city.trim(), photo: p.photo,
        idType: minor ? 'Parent’s Aadhaar card' : 'Aadhaar card', guardian: minor ? { name: gd.name.trim(), relation: gd.relation } : undefined, idFront: id.idFront!, idBack: id.idBack, bank: { holder: bk.holder.trim(), account: bk.account, ifsc: bk.ifsc, upi: bk.upi.trim().toLowerCase() } })
      scrollTo({ top: 0 })
    } catch (y) { setErr((y as Error).message) } finally { setBusy(false) }
  }
  const minor = Number(p.age) >= AFF_MIN_AGE && Number(p.age) < ADULT_AGE
  const inp = (k: keyof typeof p, extra: object = {}) => ({ id: 'j-' + k, className: 'input', value: p[k], onChange: (e: { target: { value: string } }) => setP({ ...p, [k]: e.target.value }), ...extra })

  return <>
    <Seo title="Become an Affiliate | Crafted Skills" />
    <PageHero eyebrow="Crafted Skills affiliate" title="Become an Affiliate" lead="Earn 60% of every sale you bring. Fill in your details once; after your documents are verified, you get your own link to share." />
    <section className="sec tight"><div className="wrap join">
      {a?.status === 'rejected' && <div className="alert bad" style={{ marginBottom: 16 }}>Your last application was not approved{a.reason ? `: ${a.reason}` : '.'} Please correct it and send again.</div>}
      <ol className="jsteps" aria-label="Steps">{STEPS.map((t, i) => <li key={t} className={i === step ? 'on' : i < step ? 'done' : ''}><i>{i < step ? <Icon n="check" s={14} /> : i + 1}</i><span>{t}</span></li>)}</ol>
      <form className="panel form" onSubmit={next} noValidate>
        {err && <div className="alert bad" role="alert">{err}</div>}
        {step === 0 && <>
          <h2>Personal details</h2>
          <Upload id="j-photo" round label="Your photo" hint="A clear face photo" value={p.photo} onPick={(f) => pick(f, (v) => setP((o) => ({ ...o, photo: v as string })), true)} />
          {errs.photo && <small className="ferr" role="alert">{errs.photo}</small>}
          <Field id="j-fullName" label="Full name (as on your ID)" err={errs.fullName}><input {...inp('fullName', { autoComplete: 'name' })} /></Field>
          <div className="g2" style={{ gap: 12 }}>
            <Field id="j-age" label="Age" err={errs.age}><input {...inp('age', { inputMode: 'numeric', maxLength: 3 })} onChange={(e) => setP({ ...p, age: e.target.value.replace(/\D/g, '') })} /></Field>
            <Field id="j-phone" label="Mobile number" err={errs.phone}><input {...inp('phone', { type: 'tel', inputMode: 'numeric', autoComplete: 'tel-national', maxLength: 10, placeholder: '98765 43210' })} onChange={(e) => setP({ ...p, phone: e.target.value.replace(/\D/g, '') })} /></Field>
          </div>
          {minor && <div className="panel" style={{ background: '#fcfaff', padding: 16, display: 'grid', gap: 12 }}>
            <p style={{ fontSize: 14, margin: 0 }}><b>Under 18?</b> You can join with your parent’s permission. Next, you will upload your parent’s Aadhaar card.</p>
            <div className="g2" style={{ gap: 12 }}>
              <Field id="j-gn" label="Parent’s full name" err={errs.guardian}><input id="j-gn" className="input" value={gd.name} onChange={(e) => setGd({ ...gd, name: e.target.value })} /></Field>
              <Field id="j-gr" label="Relation"><select id="j-gr" className="input" value={gd.relation} onChange={(e) => setGd({ ...gd, relation: e.target.value })}>{['Mother', 'Father', 'Guardian'].map((r) => <option key={r}>{r}</option>)}</select></Field>
            </div></div>}
          <Field id="j-city" label="Town / city" err={errs.city}><input {...inp('city', { autoComplete: 'address-level2' })} /></Field>
          <Field id="j-email" label="Email"><input id="j-email" className="input" value={user.email} readOnly /></Field>
        </>}
        {step === 1 && <>
          <h2>{minor ? `${gd.relation === 'Guardian' ? 'Guardian' : 'Parent'}’s Aadhaar card` : 'Aadhaar card'}</h2>
          <p className="muted" style={{ fontSize: 14 }}>{minor ? `Upload the Aadhaar card of ${gd.name.trim() || 'your parent'}. ` : ''}Used only to verify you. Only the Crafted Skills team can see it.</p>
          <Upload id="j-idf" label="Front side" hint="Photo or PDF, all corners visible" value={id.idFront} onPick={(f) => pick(f, (v) => setId((o) => ({ ...o, idFront: v as Doc })))} />
          {errs.idFront && <small className="ferr" role="alert">{errs.idFront}</small>}
          <Upload id="j-idb" label="Back side" hint="Photo or PDF" value={id.idBack} onPick={(f) => pick(f, (v) => setId((o) => ({ ...o, idBack: v as Doc })))} />
          {errs.idBack && <small className="ferr" role="alert">{errs.idBack}</small>}
        </>}
        {step === 2 && <>
          <h2>Bank details</h2>
          <p className="muted" style={{ fontSize: 14 }}>Your commission is paid here every 15 days. {minor ? 'You can give your parent’s account.' : 'The account must be in your own name.'}</p>
          <Field id="j-h" label="Account holder name" err={errs.holder}><input id="j-h" className="input" value={bk.holder} onChange={(e) => setBk({ ...bk, holder: e.target.value })} /></Field>
          <div className="g2" style={{ gap: 12 }}>
            <Field id="j-a" label="Account number" err={errs.account}><input id="j-a" className="input" inputMode="numeric" autoComplete="off" value={bk.account} onChange={(e) => setBk({ ...bk, account: e.target.value.replace(/\D/g, '') })} /></Field>
            <Field id="j-a2" label="Re-enter account number" err={errs.account2}><input id="j-a2" className="input" inputMode="numeric" autoComplete="off" value={bk.account2} onPaste={(e) => e.preventDefault()} onChange={(e) => setBk({ ...bk, account2: e.target.value.replace(/\D/g, '') })} /></Field>
          </div>
          <div className="g2" style={{ gap: 12 }}>
            <Field id="j-i" label="IFSC code" err={errs.ifsc}><input id="j-i" className="input" maxLength={11} value={bk.ifsc} onChange={(e) => setBk({ ...bk, ifsc: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} /></Field>
            <Field id="j-u" label="UPI ID" err={errs.upi}><input id="j-u" className="input" placeholder="name@okaxis" value={bk.upi} onChange={(e) => setBk({ ...bk, upi: e.target.value.trim() })} /></Field>
          </div>
          <label className="check"><input type="checkbox" checked={bk.agree} onChange={(e) => setBk({ ...bk, agree: e.target.checked })} /><span>I confirm these are my own details and agree to the <Link to="/affiliate-terms" target="_blank" className="link">Affiliate Terms</Link>{minor ? ', and my parent agrees to my joining' : ''}.</span></label>
          {errs.agree && <small className="ferr" role="alert">{errs.agree}</small>}
        </>}
        <div className="jnav">
          {step > 0 && <button type="button" className="btn btn-g" onClick={() => { setStep(step - 1); setErrs({}) }}>Back</button>}
          <button className="btn btn-p" disabled={busy}>{step < 2 ? 'Continue' : busy ? 'Sending…' : 'Submit for verification'}</button>
        </div>
      </form>
    </div></section>
  </>
}

function Status() {
  const { user } = useStore(); const a = user!.aff!
  const ok = a.status === 'approved'
  return <>
    <Seo title="Affiliate application | Crafted Skills" />
    <PageHero eyebrow="Crafted Skills affiliate" title={ok ? 'You are approved 🎉' : a.status === 'pending' ? 'Application received' : a.status === 'blocked' ? 'Affiliate account paused' : 'Application not approved'}
      lead={ok ? 'Your link is ready in your affiliate dashboard.' : a.status === 'pending' ? 'We are verifying your documents. Your link appears in your dashboard as soon as you are approved.' : a.status === 'blocked' ? 'Your link is paused. Please contact Crafted Skills on WhatsApp.' : (a.reason || 'Please check your details and apply again.')} />
    <section className="sec tight"><div className="wrap join"><div className="panel jsum">
      <img src={a.photo} alt="" width="72" height="72" />
      <div><b>{a.fullName}</b><small>{a.city} · {a.phone}</small></div>
      <span className={`badge ${ok ? 'ok' : 'warn'}`}>{ok ? 'Approved' : a.status === 'pending' ? 'In review' : a.status === 'blocked' ? 'Paused' : 'Not approved'}</span>
      <dl><dt>ID</dt><dd>{a.idType}{a.guardian ? ` (${a.guardian.relation}: ${a.guardian.name})` : ''}</dd><dt>Bank</dt><dd>{a.bank.holder} · A/c {mask(a.bank.account)} · {a.bank.ifsc}</dd><dt>UPI</dt><dd>{a.bank.upi}</dd></dl>
      <div className="jnav">{ok ? <Link to="/partner" className="btn btn-p">Open my affiliate dashboard</Link> : <a className="btn btn-g" href={waLink('Hi Crafted Skills, I applied to become an affiliate.')} target="_blank" rel="noopener">Questions? WhatsApp us</a>}
        <Link to="/dashboard" className="btn btn-g">My account</Link></div>
    </div></div></section>
  </>
}
