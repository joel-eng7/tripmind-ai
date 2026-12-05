import { clearSessionCookie, revokeSessionByRequest } from '../_lib/auth.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }
  try {
    await revokeSessionByRequest(req)
  } catch {
    // Still clear cookie even if session delete fails
  }
  clearSessionCookie(req, res)
  return res.status(200).json({ ok: true, authenticated: false })
}
