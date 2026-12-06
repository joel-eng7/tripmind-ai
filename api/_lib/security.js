import crypto from 'node:crypto'

const RATE_BUCKETS = new Map()

export function getClientIp(req) {
  const xff = req?.headers?.['x-forwarded-for']
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim().slice(0, 64)
  }
  const realIp = req?.headers?.['x-real-ip']
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim().slice(0, 64)
  }
  return 'unknown'
}

export function checkRateLimit(bucket, ip, maxRequests = 30, windowMs = 60_000) {
  const key = `${bucket}:${ip}`
  const now = Date.now()
  const cutoff = now - windowMs
  const existing = (RATE_BUCKETS.get(key) || []).filter((ts) => ts > cutoff)

  if (RATE_BUCKETS.size > 5000) {
    for (const [k, list] of RATE_BUCKETS.entries()) {
      if (!list.length || list[list.length - 1] <= cutoff) {
        RATE_BUCKETS.delete(k)
      }
    }
  }

  if (existing.length >= maxRequests) {
    RATE_BUCKETS.set(key, existing)
    return { allowed: false, retryAfterSec: Math.ceil((existing[0] + windowMs - now) / 1000) }
  }

  existing.push(now)
  RATE_BUCKETS.set(key, existing)
  return { allowed: true, retryAfterSec: 0 }
}

/**
 * Validates Origin/Referer on mutating browser requests against known safe hosts
 * to prevent cross-site request forgery alongside SameSite=Lax cookies.
 */
export function verifySameOrigin(req) {
  if (!req || ['GET', 'HEAD', 'OPTIONS'].includes(req.method || 'GET')) {
    return true
  }
  const origin = req.headers?.origin
  const referer = req.headers?.referer
  const candidate = origin || referer
  // Allow non-browser server/CLI calls that omit both Origin & Referer unless strict cookie auth conflicts
  if (!candidate || typeof candidate !== 'string') {
    return true
  }
  try {
    const parsed = new URL(candidate)
    const host = parsed.hostname.toLowerCase()
    const requestHost = String(req.headers?.['x-forwarded-host'] || req.headers?.host || '')
      .split(':')[0]
      .toLowerCase()

    if (host === 'localhost' || host === '127.0.0.1') return true
    if (requestHost && host === requestHost) return true
    if (host.endsWith('.vercel.app')) return true
    const extraAllowed = String(process.env.ALLOWED_ORIGIN || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
    if (extraAllowed.some((a) => candidate.toLowerCase().startsWith(a) || host === a)) {
      return true
    }
    return false
  } catch {
    return false
  }
}

export function applySecurityHeaders(res) {
  if (typeof res?.setHeader !== 'function') return
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Cache-Control', 'no-store')
}

export function isAdminEmail(email) {
  if (typeof email !== 'string' || !email.trim()) return false
  const list = String(process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
  return list.includes(email.trim().toLowerCase())
}

export async function recordAuditLog(sql, { actorUserId, actorEmail, action, resourceType, resourceId, req, metadata }) {
  try {
    if (!sql) return
    await sql`
      INSERT INTO audit_logs (
        id, actor_user_id, actor_email, action, resource_type, resource_id, ip_address, metadata
      )
      VALUES (
        ${`aud_${crypto.randomUUID()}`},
        ${actorUserId || null},
        ${actorEmail || null},
        ${String(action || 'unknown').slice(0, 80)},
        ${String(resourceType || 'system').slice(0, 60)},
        ${resourceId ? String(resourceId).slice(0, 120) : null},
        ${getClientIp(req)},
        ${JSON.stringify(metadata || {})}::jsonb
      )
    `
  } catch {
    // Never break critical transaction flow on secondary audit write failure
  }
}
