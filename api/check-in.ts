import { createClient } from '@supabase/supabase-js'

type CheckInInput = { token?: unknown }
type ApiResponse = { status(code: number): ApiResponse; json(value: unknown): void }
type ApiRequest = { method?: string; body?: CheckInInput; headers: Record<string, string | string[] | undefined> }

export default async function handler(request: ApiRequest, response: ApiResponse) {
  if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed.' })
  const supabaseUrl = process.env.SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SECRET_KEY
  const adminEmails = (process.env.ADMIN_EMAILS || '').split(',').map((email) => email.trim().toLowerCase()).filter(Boolean)
  if (!supabaseUrl || !serviceKey || adminEmails.length === 0) return response.status(503).json({ error: 'Guest check-in is not configured yet.' })

  const authorization = request.headers.authorization
  const bearer = Array.isArray(authorization) ? authorization[0] : authorization
  const accessToken = bearer?.startsWith('Bearer ') ? bearer.slice(7) : ''
  if (!accessToken) return response.status(401).json({ error: 'Please sign in as an event administrator.' })

  const token = typeof request.body?.token === 'string' ? request.body.token.trim() : ''
  if (!/^[a-f0-9]{64}$/.test(token)) return response.status(400).json({ error: 'That QR code is not valid.' })

  const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: userData, error: userError } = await supabase.auth.getUser(accessToken)
  if (userError || !userData.user?.email || !adminEmails.includes(userData.user.email.toLowerCase())) {
    return response.status(403).json({ error: 'This account is not authorised to check in guests.' })
  }

  const { data, error } = await supabase.rpc('check_in_invitation', { scanned_token: token })
  if (error) {
    console.error('Guest check-in failed', error.message)
    return response.status(500).json({ error: 'Could not verify this invitation. Please try again.' })
  }
  return response.status(200).json(data)
}
