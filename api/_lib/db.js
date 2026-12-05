import { neon } from '@neondatabase/serverless'

let cachedSql = null
let schemaReadyPromise = null

export function hasDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL)
}

/**
 * Lazily returns the Neon serverless SQL tagged-template client.
 * Never initialized at module load so builds without DATABASE_URL succeed.
 */
export function getSql() {
  if (cachedSql) return cachedSql
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL
  if (!url) {
    throw new Error('DATABASE_URL is not configured on this environment.')
  }
  cachedSql = neon(url)
  return cachedSql
}

/**
 * Ensures required relational tables exist idempotently.
 */
export async function ensureSchema() {
  if (!hasDatabaseConfigured()) return false
  if (schemaReadyPromise) return schemaReadyPromise

  schemaReadyPromise = (async () => {
    const sql = getSql()
    await sql`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        home_city TEXT,
        home_country TEXT,
        home_currency TEXT DEFAULT 'USD',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `
    await sql`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `
    await sql`
      CREATE TABLE IF NOT EXISTS trips (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        city_name TEXT NOT NULL,
        country_name TEXT NOT NULL,
        days_count INTEGER NOT NULL DEFAULT 4,
        data JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `
    await sql`
      CREATE TABLE IF NOT EXISTS user_state (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        saved_gem_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
        saved_attraction_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
        home_location JSONB,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `
    await sql`
      CREATE TABLE IF NOT EXISTS bookings (
        booking_ref TEXT PRIMARY KEY,
        user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        trip_id TEXT NOT NULL,
        stripe_session_id TEXT UNIQUE,
        traveler_name TEXT NOT NULL,
        traveler_email TEXT NOT NULL,
        total_paid_usd INTEGER NOT NULL,
        currency TEXT NOT NULL DEFAULT 'usd',
        status TEXT NOT NULL,
        payment_mode TEXT NOT NULL,
        record_json JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `
    return true
  })().catch((err) => {
    schemaReadyPromise = null
    throw err
  })

  return schemaReadyPromise
}
