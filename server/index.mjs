import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'

const envLocalPath = path.resolve(process.cwd(), '.env.local')
if (fs.existsSync(envLocalPath)) {
  try {
    process.loadEnvFile(envLocalPath)
  } catch {
    // Ignore if already loaded
  }
}

import healthHandler from '../api/health.js'
import aiActionHandler from '../api/ai/[action].js'
import bookingsActionHandler from '../api/bookings/[action].js'
import webhooksProviderHandler from '../api/webhooks/[provider].js'
import adminActionHandler from '../api/admin/[action].js'
import geoDetectHandler from '../api/geo/detect.js'
import hiddenGemsHandler from '../api/hidden-gems.js'
import offlineSyncHandler from '../api/offline/sync.js'
import liveDestinationHandler from '../api/destinations/live.js'
import authActionHandler from '../api/auth/[action].js'
import tripsHandler from '../api/trips/index.js'

const PORT = Number(process.env.PORT) || 8787

function allowOriginHeader(req) {
  const origin = req.headers?.origin
  if (typeof origin === 'string' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
    return origin
  }
  return ''
}

function wrapRes(req, res) {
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
        const allowedOrigin = allowOriginHeader(req)
        if (allowedOrigin) {
          res.setHeader('Access-Control-Allow-Origin', allowedOrigin)
          res.setHeader('Access-Control-Allow-Credentials', 'true')
        }
      }
      res.end(JSON.stringify(payload))
    },
  }
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    const allowedOrigin = allowOriginHeader(req)
    res.writeHead(204, {
      ...(allowedOrigin ? { 'Access-Control-Allow-Origin': allowedOrigin, 'Access-Control-Allow-Credentials': 'true' } : {}),
      'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    })
    return res.end()
  }

  let rawBody = ''
  let body = {}
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method || '')) {
    const chunks = []
    for await (const c of req) chunks.push(c)
    rawBody = Buffer.concat(chunks).toString('utf8')
    try {
      body = JSON.parse(rawBody || '{}')
    } catch {
      body = {}
    }
  }

  const url = new URL(req.url || '/', `http://localhost:${PORT}`)
  const adaptedReq = {
    method: req.method,
    url: req.url,
    rawBody,
    body,
    query: Object.fromEntries(url.searchParams.entries()),
    headers: req.headers,
  }
  const adaptedRes = wrapRes(req, res)

  if (url.pathname === '/api/health') return healthHandler(adaptedReq, adaptedRes)
  if (url.pathname.startsWith('/api/auth/')) {
    adaptedReq.query.action = decodeURIComponent(url.pathname.replace('/api/auth/', ''))
    return authActionHandler(adaptedReq, adaptedRes)
  }
  if (url.pathname === '/api/trips') return tripsHandler(adaptedReq, adaptedRes)
  if (url.pathname === '/api/bookings') {
    adaptedReq.query.action = 'list'
    return bookingsActionHandler(adaptedReq, adaptedRes)
  }
  if (url.pathname.startsWith('/api/bookings/')) {
    adaptedReq.query.action = decodeURIComponent(url.pathname.replace('/api/bookings/', ''))
    return bookingsActionHandler(adaptedReq, adaptedRes)
  }
  if (url.pathname.startsWith('/api/webhooks/')) {
    adaptedReq.query.provider = decodeURIComponent(url.pathname.replace('/api/webhooks/', ''))
    return webhooksProviderHandler(adaptedReq, adaptedRes)
  }
  if (url.pathname.startsWith('/api/admin/')) {
    adaptedReq.query.action = decodeURIComponent(url.pathname.replace('/api/admin/', ''))
    return adminActionHandler(adaptedReq, adaptedRes)
  }
  if (url.pathname.startsWith('/api/ai/')) {
    adaptedReq.query.action = decodeURIComponent(url.pathname.replace('/api/ai/', ''))
    return aiActionHandler(adaptedReq, adaptedRes)
  }
  if (url.pathname === '/api/geo/detect') return geoDetectHandler(adaptedReq, adaptedRes)
  if (url.pathname === '/api/hidden-gems') return hiddenGemsHandler(adaptedReq, adaptedRes)
  if (url.pathname === '/api/destinations/live') return liveDestinationHandler(adaptedReq, adaptedRes)
  if (url.pathname === '/api/offline/sync') return offlineSyncHandler(adaptedReq, adaptedRes)
  if (url.pathname.startsWith('/api/weather/')) {
    adaptedReq.query.weatherCity = decodeURIComponent(url.pathname.replace('/api/weather/', ''))
    return geoDetectHandler(adaptedReq, adaptedRes)
  }

  res.statusCode = 404
  res.end(JSON.stringify({ error: 'Not found' }))
})

server.listen(PORT, () => {
  console.log(`TripMind AI secure API proxy running on http://localhost:${PORT}`)
})
