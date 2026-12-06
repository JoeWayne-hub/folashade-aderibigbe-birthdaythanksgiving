import { Suspense, lazy, useState, type FormEvent } from 'react'
import { CalendarDays, Check, Clock3, Download, LoaderCircle, MapPin, Sparkles, X } from 'lucide-react'
import QRCode from 'qrcode'
import './App.css'

const AdminDashboard = lazy(() => import('./AdminDashboard'))

type Invitation = { guestName: string; token: string; qrDataUrl: string }
type RegistrationResponse = { guestName?: string; token?: string; error?: string }

const eventDetails = {
  date: 'Saturday, 19 December 2026',
  time: '2:00 PM',
  venue: 'MORE2MUCH Event-Center',
  address: '32 Ijaye Rd, Marketing Bus Stop, Ogba, Ikeja',
}

function escapeXml(value: string) {
  return value.replace(/[<>&"']/g, (character) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[character] ?? character)
}

function downloadInvitation(invitation: Invitation) {
  const name = escapeXml(invitation.guestName)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="980" viewBox="0 0 720 980"><rect width="720" height="980" fill="#173b1a"/><rect x="22" y="22" width="676" height="936" rx="8" fill="none" stroke="#e6b958" stroke-width="2"/><text x="360" y="90" text-anchor="middle" fill="#f5dfa7" font-family="Georgia,serif" font-size="19" letter-spacing="5">A DAY OF GRATITUDE</text><text x="360" y="180" text-anchor="middle" fill="#f5dfa7" font-family="Georgia,serif" font-size="76">60<tspan font-size="28" baseline-shift="super">th</tspan></text><text x="360" y="225" text-anchor="middle" fill="#fff8e9" font-family="Georgia,serif" font-size="29">BIRTHDAY THANKSGIVING</text><text x="360" y="270" text-anchor="middle" fill="#f5dfa7" font-family="Arial,sans-serif" font-size="15" letter-spacing="2">PASTOR (MRS.) FOLASHADE ADERIBIGBE</text><path d="M100 300H620" stroke="#d6ad60"/><text x="360" y="350" text-anchor="middle" fill="#fff8e9" font-family="Arial,sans-serif" font-size="18">A special invitation for</text><text x="360" y="398" text-anchor="middle" fill="#f5dfa7" font-family="Georgia,serif" font-size="36">${name}</text><text x="360" y="455" text-anchor="middle" fill="#fff8e9" font-family="Arial,sans-serif" font-size="18">${eventDetails.date} · ${eventDetails.time}</text><text x="360" y="487" text-anchor="middle" fill="#fff8e9" font-family="Arial,sans-serif" font-size="17">${eventDetails.venue}</text><text x="360" y="516" text-anchor="middle" fill="#dedfcf" font-family="Arial,sans-serif" font-size="14">${eventDetails.address}</text><rect x="226" y="552" width="268" height="268" rx="8" fill="#fff8e9"/><image x="238" y="564" width="244" height="244" href="${invitation.qrDataUrl}"/><text x="360" y="865" text-anchor="middle" fill="#f5dfa7" font-family="Arial,sans-serif" font-size="15" letter-spacing="3">PRESENT THIS CODE AT THE DOOR</text><text x="360" y="915" text-anchor="middle" fill="#dedfcf" font-family="Arial,sans-serif" font-size="13">Strictly by invitation</text></svg>`
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `Folashade-Aderibigbe-Invitation-${invitation.guestName.replace(/[^a-z0-9]+/gi, '-')}.svg`
  link.click()
  URL.revokeObjectURL(url)
}

function LandingPage() {
  const [formOpen, setFormOpen] = useState(false)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [invitation, setInvitation] = useState<Invitation | null>(null)

  async function registerGuest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName: fullName.trim(), email: email.trim(), phone: phone.trim() || undefined }),
      })
      const result = await response.json().catch(() => ({})) as RegistrationResponse
      if (!response.ok || !result.token || !result.guestName) {
        throw new Error(result.error || 'We could not complete your registration. Please try again or RSVP by phone.')
      }
      const qrDataUrl = await QRCode.toDataURL(result.token, {
        errorCorrectionLevel: 'H', margin: 1, width: 360,
        color: { dark: '#183c1b', light: '#fff8e9' },
      })
      setInvitation({ guestName: result.guestName, token: result.token, qrDataUrl })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'We could not complete your registration. Please RSVP by phone.')
    } finally {
      setBusy(false)
    }
  }

  function closeForm() {
    if (busy) return
    setFormOpen(false)
    setError('')
    setInvitation(null)
  }

  return (
    <main className="invitation-page">
      <div className="grain" aria-hidden="true" />
      <header className="topline">
        <span className="topline-mark"><Sparkles size={15} /> A day of gratitude</span>
        <span className="topline-rule" />
        <span className="topline-date">19 · 12 · 2026</span>
      </header>

      <section className="hero" aria-labelledby="celebrant-name">
        <div className="hero-copy">
          <p className="eyebrow">You are cordially invited</p>
          <p className="invitation-to">to celebrate the</p>
          <div className="milestone" aria-label="60th birthday thanksgiving">
            <span className="milestone-number">60</span><span className="ordinal">th</span>
          </div>
          <p className="milestone-label">Birthday Thanksgiving</p>
          <p className="of">in honour of</p>
          <p className="title-prefix">Pastor (Mrs.)</p>
          <h1 id="celebrant-name">Folashade<br />Aderibigbe</h1>
          <p className="hero-message">Join us as we give thanks to God<br className="desktop-break" /> for a life of grace, faith and unending love.</p>
          <button className="rsvp-button" type="button" onClick={() => { setFormOpen(true); setError(''); setInvitation(null) }}><Check size={16} /> Accept Invite</button>
        </div>

        <div className="portrait-wrap">
          <div className="portrait-frame">
            <img className="portrait-main" src="/folashade-full.jpg" alt="Pastor Mrs. Folashade Aderibigbe in regal gold attire" />
          </div>
          <div className="portrait-detail-frame">
            <img className="portrait-detail" src="/folashade-portrait.jpg" alt="A close portrait of Pastor Mrs. Folashade Aderibigbe" />
          </div>
          <span className="portrait-caption">A milestone of grace</span>
        </div>
      </section>

      <section className="event-card" aria-label="Event details">
        <div className="event-note"><span className="note-line" />With joyful hearts, we invite you<span className="note-line" /></div>
        <div className="details-grid">
          <div className="detail-item"><CalendarDays aria-hidden="true" /><div><span className="detail-label">Saturday</span><strong>19 December 2026</strong></div></div>
          <div className="detail-item"><Clock3 aria-hidden="true" /><div><span className="detail-label">Celebration begins</span><strong>2:00 PM</strong></div></div>
          <div className="detail-item venue-item"><MapPin aria-hidden="true" /><div><span className="detail-label">Venue</span><strong>MORE2MUCH Event-Center</strong><span className="address">32 Ijaye Rd, Marketing Bus Stop,<br />Ogba, Ikeja</span></div></div>
        </div>
        <div className="dress-code">
          <div><span className="detail-label">Dress code</span><strong>English Regal</strong></div>
          <span className="dress-divider" />
          <div><span className="detail-label">Colour of the day</span><strong><i className="olive-swatch" /> Olive Green</strong></div>
        </div>
        <div className="rsvp-phones" id="rsvp">For RSVP <a href="tel:+2348089563127">0808 956 3127</a><span>·</span><a href="tel:+2348038892069">0803 889 2069</a></div>
      </section>

      <footer className="footer"><span>Strictly by invitation</span><span className="footer-star">✳</span><span>Come celebrate a beautiful legacy</span><a href="/admin" className="admin-link">Admin</a></footer>

      {formOpen && (
        <div className="invite-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) closeForm() }}>
          <section className="invite-dialog" role="dialog" aria-modal="true" aria-labelledby="invite-dialog-title">
            <button className="dialog-close" type="button" onClick={closeForm} aria-label="Close invitation form"><X size={20} /></button>
            {!invitation ? (
              <>
                <p className="dialog-kicker">A personal invitation</p>
                <h2 id="invite-dialog-title">Join us in celebration</h2>
                <p className="dialog-intro">Enter your details to receive your invitation and entry QR code.</p>
                <form className="guest-form" onSubmit={registerGuest}>
                  <label>Full name<input required maxLength={100} autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Your full name" /></label>
                  <label>Email address<input required type="email" maxLength={254} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
                  <label>Phone number <span className="optional-label">(optional)</span><input type="tel" maxLength={30} autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Your phone number" /></label>
                  {error && <p className="form-error" role="alert">{error} Please contact RSVP: <a href="tel:+2348089563127">0808 956 3127</a>.</p>}
                  <button className="submit-invite" type="submit" disabled={busy}>{busy ? <><LoaderCircle className="spin" size={18} /> Preparing your invitation…</> : 'Submit and create my invitation'}</button>
                </form>
                <p className="privacy-note">Your QR code contains a private invitation token, not your name or email.</p>
              </>
            ) : (
              <div className="guest-ticket">
                <p className="dialog-kicker">You’re on the guest list</p>
                <h2 id="invite-dialog-title">Your invitation</h2>
                <p className="ticket-guest">Prepared for <strong>{invitation.guestName}</strong></p>
                <div className="ticket-qr-wrap"><img src={invitation.qrDataUrl} alt="Your private event entry QR code" /></div>
                <p className="ticket-event">{eventDetails.date}<br />{eventDetails.time} · {eventDetails.venue}<br />{eventDetails.address}</p>
                <p className="ticket-reminder">Save this invitation and show the QR code at the entrance.</p>
                <button className="submit-invite download-invite" type="button" onClick={() => downloadInvitation(invitation)}><Download size={17} /> Download your invitation</button>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  )
}

function App() {
  return window.location.pathname === '/admin'
    ? <Suspense fallback={<main className="admin-loading">Opening the secure guest dashboard…</main>}><AdminDashboard /></Suspense>
    : <LandingPage />
}

export default App
