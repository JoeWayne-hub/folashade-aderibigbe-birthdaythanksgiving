import { createClient } from '@supabase/supabase-js'
import { randomBytes } from 'node:crypto'

type GuestInput = { fullName?: unknown; email?: unknown; phone?: unknown }
type ApiResponse = { status(code: number): ApiResponse; json(value: unknown): void }
type ApiRequest = { method?: string; body?: GuestInput }

export default async function handler(request: ApiRequest, response: ApiResponse) {
  if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed.' })

  const fullName = typeof request.body?.fullName === 'string' ? request.body.fullName.trim() : ''
  const email = typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : ''
  const phone = typeof request.body?.phone === 'string' ? request.body.phone.trim() : null
  if (fullName.length < 2 || fullName.length > 100) return response.status(400).json({ error: 'Please enter a name between 2 and 100 characters.' })
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return response.status(400).json({ error: 'Please enter a valid email address.' })
  if (phone && phone.length > 30) return response.status(400).json({ error: 'Please enter a shorter phone number.' })

  const supabaseUrl = process.env.SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SECRET_KEY
  if (!supabaseUrl || !serviceKey) return response.status(503).json({ error: 'Guest registration is not connected yet. Please RSVP by phone.' })

  const invitationToken = randomBytes(32).toString('hex')
  const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await supabase.from('guest_invitations').insert({
    full_name: fullName,
    email,
    phone: phone || null,
    invitation_token: invitationToken,
  }).select('full_name, invitation_token').single()

  if (error || !data) {
    console.error('Guest registration failed', error?.message)
    return response.status(500).json({ error: 'We could not complete your registration. Please try again or RSVP by phone.' })
  }
  return response.status(201).json({ guestName: data.full_name, token: data.invitation_token })
}
