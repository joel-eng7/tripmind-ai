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
 * Ensures relational tables and forward-compatible columns exist idempotently.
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
        role TEXT NOT NULL DEFAULT 'customer',
        home_city TEXT,
        home_country TEXT,
        home_currency TEXT DEFAULT 'USD',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'customer'`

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
    await sql`
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        order_ref TEXT NOT NULL UNIQUE,
        user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        trip_id TEXT NOT NULL,
        idempotency_key TEXT UNIQUE,
        currency TEXT NOT NULL DEFAULT 'USD',
        subtotal_cents INTEGER NOT NULL DEFAULT 0,
        fee_cents INTEGER NOT NULL DEFAULT 0,
        discount_cents INTEGER NOT NULL DEFAULT 0,
        total_cents INTEGER NOT NULL DEFAULT 0,
        inr_reporting_paise INTEGER NOT NULL DEFAULT 0,
        inr_fx_rate NUMERIC(14, 6) NOT NULL DEFAULT 85.2,
        fx_rate NUMERIC(14, 6) NOT NULL DEFAULT 1,
        fx_source TEXT NOT NULL DEFAULT 'USD Base',
        pricing_snapshot JSONB NOT NULL,
        payment_status TEXT NOT NULL DEFAULT 'created',
        supplier_status TEXT NOT NULL DEFAULT 'draft',
        gateway TEXT NOT NULL,
        traveler_name TEXT NOT NULL,
        traveler_email TEXT NOT NULL,
        traveler_phone TEXT,
        cancellation_policy TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `
    await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS inr_reporting_paise INTEGER NOT NULL DEFAULT 0`
    await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS inr_fx_rate NUMERIC(14, 6) NOT NULL DEFAULT 85.2`

    await sql`
      CREATE TABLE IF NOT EXISTS affiliate_referrals (
        id TEXT PRIMARY KEY,
        referral_token TEXT NOT NULL UNIQUE,
        user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        trip_id TEXT NOT NULL,
        partner_id TEXT NOT NULL,
        supplier_name TEXT NOT NULL,
        category TEXT NOT NULL,
        item_title TEXT NOT NULL,
        destination_city TEXT,
        target_url TEXT NOT NULL,
        affiliate_tagged BOOLEAN NOT NULL DEFAULT false,
        external_booking_ref TEXT,
        customer_reported_status TEXT NOT NULL DEFAULT 'redirected',
        notes TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `
    await sql`
      CREATE TABLE IF NOT EXISTS payments (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        gateway TEXT NOT NULL,
        gateway_order_id TEXT UNIQUE,
        gateway_payment_id TEXT,
        payment_intent_id TEXT,
        amount_cents INTEGER NOT NULL,
        currency TEXT NOT NULL,
        status TEXT NOT NULL,
        signature_verified BOOLEAN NOT NULL DEFAULT false,
        raw_status TEXT,
        paid_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `
    await sql`
      CREATE TABLE IF NOT EXISTS payment_events (
        event_id TEXT PRIMARY KEY,
        gateway TEXT NOT NULL,
        event_type TEXT NOT NULL,
        order_id TEXT,
        payload JSONB NOT NULL,
        processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `
    await sql`
      CREATE TABLE IF NOT EXISTS supplier_bookings (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        category TEXT NOT NULL,
        item_title TEXT NOT NULL,
        supplier_name TEXT NOT NULL,
        supplier_status TEXT NOT NULL DEFAULT 'awaiting_supplier_activation',
        supplier_ref TEXT,
        metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `
    await sql`
      CREATE TABLE IF NOT EXISTS refunds (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        payment_id TEXT REFERENCES payments(id) ON DELETE SET NULL,
        gateway TEXT NOT NULL,
        gateway_refund_id TEXT UNIQUE,
        amount_cents INTEGER NOT NULL,
        currency TEXT NOT NULL,
        reason TEXT NOT NULL,
        status TEXT NOT NULL,
        created_by TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `
    await sql`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        actor_user_id TEXT,
        actor_email TEXT,
        action TEXT NOT NULL,
        resource_type TEXT NOT NULL,
        resource_id TEXT,
        ip_address TEXT,
        metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `
    await sql`
      CREATE TABLE IF NOT EXISTS support_tickets (
        id TEXT PRIMARY KEY,
        user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        order_ref TEXT,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        category TEXT NOT NULL,
        subject TEXT NOT NULL,
        message TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open',
        admin_notes TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `
    return true
  })().catch((err) => {
    schemaReadyPromise = null
    throw err
  })

  return schemaReadyPromise
}
