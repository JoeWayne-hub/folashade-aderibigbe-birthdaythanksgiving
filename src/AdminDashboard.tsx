import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { createClient, type Session } from '@supabase/supabase-js'
import type { Html5Qrcode as Html5QrcodeInstance } from 'html5-qrcode'
import { Check, CircleAlert, Clock3, LogOut, QrCode, Search, ShieldCheck, UserCheck, Users, Video, VideoOff } from 'lucide-react'
import './AdminDashboard.css'

type Guest = {
  id: string
  full_name: string
  email: string
  phone: string | null
  invitation_token: string
  created_at: string
  checked_in_at: string | null
}

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
const supabase = supabaseUrl && supabasePublishableKey
  ? createClient(supabaseUrl, supabasePublishableKey)
  : null

export default function AdminDashboard() {
  const [session, setSession] = useState<Session | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [guests, setGuests] = useState<Guest[]>([])
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [message, setMessage] = useState('')
  const [messageKind, setMessageKind] = useState<'success' | 'error' | ''>('')
  const scannerRef = useRef<Html5QrcodeInstance | null>(null)
  const processingScan = useRef(false)

  async function loadGuests(accessToken: string) {
    const response = await fetch('/api/admin-guests', { headers: { Authorization: `Bearer ${accessToken}` } })
    const result = await response.json() as { guests?: Guest[]; error?: string }
    if (!response.ok) throw new Error(result.error || 'Could not load guest list.')
    setGuests(result.guests ?? [])
  }

  useEffect(() => {
    if (!supabase) return
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      if (data.session) void loadGuests(data.session.access_token).catch((cause: unknown) => setNotice(cause))
    })
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      if (nextSession) void loadGuests(nextSession.access_token).catch((cause: unknown) => setNotice(cause))
    })
    return () => {
      data.subscription.unsubscribe()
      if (scannerRef.current?.isScanning) void scannerRef.current.stop()
    }
  }, [])

  function setNotice(cause: unknown, kind: 'success' | 'error' = 'error') {
    setMessage(cause instanceof Error ? cause.message : String(cause))
    setMessageKind(kind)
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setBusy(true)
    setMessage('')
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (error) setNotice(error)
    else setPassword('')
  }

  async function handleCheckIn(token: string) {
    if (!session) return
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch('/api/check-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ token }),
      })
      const result = await response.json() as { status?: string; guestName?: string; error?: string }
      if (!response.ok) throw new Error(result.error || 'Could not verify this invitation.')
      if (result.status === 'checked_in') {
        setNotice(`${result.guestName} checked in successfully.`, 'success')
      } else if (result.status === 'already_checked_in') {
        setNotice(`${result.guestName} has already checked in.`, 'error')
      } else {
        setNotice('This invitation is not valid.', 'error')
      }
      await loadGuests(session.access_token)
    } catch (cause) {
      setNotice(cause)
    } finally {
      setBusy(false)
    }
  }

  async function startScanner() {
    setMessage('')
    try {
      const { Html5Qrcode } = await import('html5-qrcode')
      const cameras = await Html5Qrcode.getCameras()
      if (!cameras.length) throw new Error('No camera was found. You can still check in a guest from the list below.')
      const scanner = new Html5Qrcode('event-qr-reader')
      scannerRef.current = scanner
      await scanner.start(cameras[0].id, { fps: 10, qrbox: { width: 250, height: 250 } }, async (decodedText) => {
        if (processingScan.current) return
        processingScan.current = true
        try {
          if (scanner.isScanning) await scanner.stop()
          setScanning(false)
          await handleCheckIn(decodedText)
        } finally {
          scannerRef.current = null
          processingScan.current = false
        }
      }, () => undefined)
      setScanning(true)
    } catch (cause) {
      scannerRef.current = null
      setScanning(false)
      setNotice(cause)
    }
  }

  async function stopScanner() {
    if (scannerRef.current?.isScanning) await scannerRef.current.stop()
    scannerRef.current = null
    setScanning(false)
  }

  async function signOut() {
    if (scanning) await stopScanner()
    if (supabase) await supabase.auth.signOut()
    setGuests([])
    setSession(null)
  }

  const filteredGuests = useMemo(() => {
    const query = search.trim().toLowerCase()
    return guests.filter((guest) => !query || guest.full_name.toLowerCase().includes(query) || guest.email.toLowerCase().includes(query))
  }, [guests, search])
  const checkedIn = guests.filter((guest) => Boolean(guest.checked_in_at)).length
  const outstanding = guests.length - checkedIn

  return (
    <main className="admin-page">
      <header className="admin-header"><a href="/" className="admin-brand"><span className="admin-brand-mark">60</span><span>Birthday Thanksgiving<small>Guest administration</small></span></a>{session && <button className="admin-signout" type="button" onClick={() => void signOut()}><LogOut size={16} /> Sign out</button>}</header>
      {!supabase ? (
        <section className="admin-login"><ShieldCheck size={30} /><p className="admin-kicker">Secure event access</p><h1>Admin dashboard</h1><p>Connect the Supabase project first. Add the public project URL and anon key to the site, and keep the service role key on the server.</p><a className="admin-home-link" href="/">Return to invitation</a></section>
      ) : !session ? (
        <section className="admin-login"><ShieldCheck size={30} /><p className="admin-kicker">Secure event access</p><h1>Admin sign in</h1><p>Use the authorised Supabase account for this event.</p><form className="admin-login-form" onSubmit={(event) => void signIn(event)}><label>Email address<input type="email" required autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} /></label><label>Password<input type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label><button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button></form>{message && <p className="admin-alert error"><CircleAlert size={16} />{message}</p>}<a className="admin-home-link" href="/">Return to invitation</a></section>
      ) : (
        <div className="admin-content">
          <section className="admin-welcome"><div><p className="admin-kicker">19 December 2026 · Ogba, Ikeja</p><h1>Guest check-in</h1><p>Welcome, {session.user.email}. Verify each invitation once at the entrance.</p></div><button className="refresh-button" type="button" onClick={() => void loadGuests(session.access_token).catch((cause: unknown) => setNotice(cause))}>Refresh guest list</button></section>
          <section className="metric-grid" aria-label="Guest metrics"><article><Users /><span>Total accepted</span><strong>{guests.length}</strong></article><article><UserCheck /><span>Checked in</span><strong>{checkedIn}</strong></article><article><Clock3 /><span>Yet to arrive</span><strong>{outstanding}</strong></article></section>
          <section className="scanner-panel"><div className="scanner-heading"><div><p className="admin-kicker">Door check-in</p><h2>Scan invitation QR</h2><p>Each code can be checked in one time only.</p></div><QrCode size={28} /></div><div className="scanner-layout"><div id="event-qr-reader" className="qr-reader" aria-label="QR code camera scanner" />{!scanning ? <button className="scanner-button" type="button" onClick={() => void startScanner()} disabled={busy}><Video size={17} /> Start camera scanner</button> : <button className="scanner-button stop" type="button" onClick={() => void stopScanner()}><VideoOff size={17} /> Stop scanner</button>}</div>{message && <p className={`admin-alert ${messageKind}`}><Check size={16} />{message}</p>}</section>
          <section className="guest-list-panel"><div className="guest-list-heading"><div><p className="admin-kicker">Attendance</p><h2>Registered guests</h2></div><label className="guest-search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or email" /></label></div><div className="guest-table-wrap"><table><thead><tr><th>Guest</th><th>Email</th><th>Registration</th><th>Status</th><th /></tr></thead><tbody>{filteredGuests.map((guest) => <tr key={guest.id}><td data-label="Guest">{guest.full_name}</td><td data-label="Email">{guest.email}</td><td data-label="Registration">{new Date(guest.created_at).toLocaleDateString()}</td><td data-label="Status"><span className={`guest-status ${guest.checked_in_at ? 'arrived' : ''}`}>{guest.checked_in_at ? 'Checked in' : 'Not arrived'}</span></td><td data-label="Action">{guest.checked_in_at ? <span className="checked-mark"><Check size={16} /> Done</span> : <button className="manual-checkin" type="button" disabled={busy} onClick={() => void handleCheckIn(guest.invitation_token)}>Check in</button>}</td></tr>)}{filteredGuests.length === 0 && <tr><td colSpan={5} className="empty-guests">{guests.length ? 'No guests match your search.' : 'No guests registered yet.'}</td></tr>}</tbody></table></div></section>
          <p className="admin-security-note"><ShieldCheck size={14} /> Guest records and check-in verification are restricted to authorised administrators.</p>
        </div>
      )}
    </main>
  )
}
