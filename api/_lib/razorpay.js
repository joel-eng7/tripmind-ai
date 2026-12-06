import crypto from 'node:crypto'

export function isRazorpayConfigured() {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET)
}

function authHeader() {
  const creds = `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
  return `Basic ${Buffer.from(creds).toString('base64')}`
}

export async function createRazorpayOrder({ amountPaise, currency = 'INR', receipt, notes = {} }) {
  if (!isRazorpayConfigured()) {
    throw new Error('Razorpay credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured.')
  }
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: authHeader(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: Math.round(amountPaise),
      currency: String(currency || 'INR').toUpperCase(),
      receipt: String(receipt).slice(0, 40),
      payment_capture: 1,
      notes,
    }),
  })
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data?.error?.description || 'Razorpay order creation failed.')
  }
  return data
}

export function verifyRazorpayCheckoutSignature({ orderId, paymentId, signature }) {
  const secret = process.env.RAZORPAY_KEY_SECRET
  if (!secret || !orderId || !paymentId || !signature) return false
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex')
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(String(signature), 'utf8')
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

export function verifyRazorpayWebhookSignature({ rawBody, signatureHeader }) {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET
  if (!webhookSecret || !rawBody || !signatureHeader) return false
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex')
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(String(signatureHeader), 'utf8')
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

export async function fetchRazorpayPayment(paymentId) {
  if (!isRazorpayConfigured()) {
    throw new Error('Razorpay credentials are not configured.')
  }
  const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: authHeader() },
  })
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data?.error?.description || 'Could not retrieve Razorpay payment.')
  }
  return data
}

export async function createRazorpayRefund({ paymentId, amountPaise, notes = {} }) {
  if (!isRazorpayConfigured()) {
    throw new Error('Razorpay credentials are not configured.')
  }
  const body = { notes }
  if (Number.isFinite(amountPaise) && amountPaise > 0) {
    body.amount = Math.round(amountPaise)
  }
  const res = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`,
    {
      method: 'POST',
      headers: {
        Authorization: authHeader(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    },
  )
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data?.error?.description || 'Razorpay refund request failed.')
  }
  return data
}
