import { createClient } from '@supabase/supabase-js'

type ApiResponse = { status(code: number): ApiResponse; json(value: unknown): void }
type ApiRequest = { method?: string; headers: Record<string, string | string[] | undefined> }

export default async function handler(request: ApiRequest, response: ApiResponse) {
  if (request.method !== 'GET') return response.status(405).json({ error: 'Method not allowed.' })
  const supabaseUrl = process.env.SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SECRET_KEY
  const adminEmails = (process.env.ADMIN_EMAILS || '').split(',').map((email) => email.trim().toLowerCase()).filter(Boolean)
  if (!supabaseUrl || !serviceKey || adminEmails.length === 0) return response.status(503).json({ error: 'The admin dashboard is not configured yet.' })

  const authorization = request.headers.authorization
  const bearer = Array.isArray(authorization) ? authorization[0] : authorization
  const accessToken = bearer?.startsWith('Bearer ') ? bearer.slice(7) : ''
  if (!accessToken) return response.status(401).json({ error: 'Please sign in as an event administrator.' })

  const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: userData, error: userError } = await supabase.auth.getUser(accessToken)
  if (userError || !userData.user?.email || !adminEmails.includes(userData.user.email.toLowerCase())) {
    return response.status(403).json({ error: 'This account is not authorised to view guest records.' })
  }

  const { data, error } = await supabase.from('guest_invitations')
    .select('id, full_name, email, phone, invitation_token, created_at, checked_in_at')
    .order('created_at', { ascending: false })
  if (error) {
    console.error('Could not load guest list', error.message)
    return response.status(500).json({ error: 'Could not load guest records.' })
  }
  return response.status(200).json({ guests: data ?? [] })
}
