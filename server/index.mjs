import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'

// Load .env.local automatically for local `npm run server` / `npm run dev:full`
const envLocalPath = path.resolve(process.cwd(), '.env.local')
if (fs.existsSync(envLocalPath)) {
  try {
    process.loadEnvFile(envLocalPath)
  } catch {
    // Ignore if already loaded
  }
}

import healthHandler from '../api/health.js'
import planHandler from '../api/ai/plan.js'
import replanHandler from '../api/ai/replan.js'
import weatherHandler from '../api/weather/[city].js'
import checkoutHandler from '../api/bookings/checkout.js'
import verifyStripeHandler from '../api/bookings/verify-stripe.js'
import bookingsIndexHandler from '../api/bookings/index.js'
import geoDetectHandler from '../api/geo/detect.js'
import hiddenGemsHandler from '../api/hidden-gems.js'
import offlineSyncHandler from '../api/offline/sync.js'
import liveDestinationHandler from '../api/destinations/live.js'
import authRegisterHandler from '../api/auth/register.js'
import authLoginHandler from '../api/auth/login.js'
import authLogoutHandler from '../api/auth/logout.js'
import authMeHandler from '../api/auth/me.js'
import tripsHandler from '../api/trips/index.js'

const PORT = Number(process.env.PORT) || 8787

function wrapRes(res) {
  return {
    setHeader(name, value) {
      if (!res.headersSent) {
        res.setHeader(name, value)
      }
      return this
    },
    status(code) {
      res.statusCode = code
      return this
    },
    json(payload) {
      if (!res.headersSent) {
        res.setHeader('Content-Type', 'application/json')
        res.setHeader('Access-Control-Allow-Origin', '*')
      }
      res.end(JSON.stringify(payload))
    },
  }
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    })
    return res.end()
  }

  let body = {}
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method || '')) {
    const chunks = []
    for await (const c of req) chunks.push(c)
    try {
      body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
    } catch {
      body = {}
    }
  }

  const url = new URL(req.url || '/', `http://localhost:${PORT}`)
  const adaptedReq = {
    method: req.method,
    body,
    query: Object.fromEntries(url.searchParams.entries()),
    headers: req.headers,
  }
  const adaptedRes = wrapRes(res)

  if (url.pathname === '/api/health') return healthHandler(adaptedReq, adaptedRes)
  if (url.pathname === '/api/auth/register') return authRegisterHandler(adaptedReq, adaptedRes)
  if (url.pathname === '/api/auth/login') return authLoginHandler(adaptedReq, adaptedRes)
  if (url.pathname === '/api/auth/logout') return authLogoutHandler(adaptedReq, adaptedRes)
  if (url.pathname === '/api/auth/me') return authMeHandler(adaptedReq, adaptedRes)
  if (url.pathname === '/api/trips') return tripsHandler(adaptedReq, adaptedRes)
  if (url.pathname === '/api/bookings') return bookingsIndexHandler(adaptedReq, adaptedRes)
  if (url.pathname === '/api/bookings/checkout') return checkoutHandler(adaptedReq, adaptedRes)
  if (url.pathname === '/api/bookings/verify-stripe') return verifyStripeHandler(adaptedReq, adaptedRes)
  if (url.pathname === '/api/geo/detect') return geoDetectHandler(adaptedReq, adaptedRes)
  if (url.pathname === '/api/hidden-gems') return hiddenGemsHandler(adaptedReq, adaptedRes)
  if (url.pathname === '/api/destinations/live') return liveDestinationHandler(adaptedReq, adaptedRes)
  if (url.pathname === '/api/offline/sync') return offlineSyncHandler(adaptedReq, adaptedRes)
  if (url.pathname === '/api/ai/plan') return planHandler(adaptedReq, adaptedRes)
  if (url.pathname === '/api/ai/replan') return replanHandler(adaptedReq, adaptedRes)
  if (url.pathname.startsWith('/api/weather/')) {
    adaptedReq.query.city = decodeURIComponent(url.pathname.replace('/api/weather/', ''))
    return weatherHandler(adaptedReq, adaptedRes)
  }

  res.statusCode = 404
  res.end(JSON.stringify({ error: 'Not found' }))
})

server.listen(PORT, () => {
  console.log(`TripMind AI secure API proxy running on http://localhost:${PORT}`)
})
