import http from 'node:http'
import healthHandler from '../api/health.js'
import planHandler from '../api/ai/plan.js'
import replanHandler from '../api/ai/replan.js'
import weatherHandler from '../api/weather/[city].js'
import checkoutHandler from '../api/bookings/checkout.js'
import geoDetectHandler from '../api/geo/detect.js'
import hiddenGemsHandler from '../api/hidden-gems.js'
import offlineSyncHandler from '../api/offline/sync.js'
import liveDestinationHandler from '../api/destinations/live.js'

const PORT = Number(process.env.PORT) || 8787

function wrapRes(res) {
  return {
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
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    })
    return res.end()
  }

  let body = {}
  if (req.method === 'POST') {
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

  if (url.pathname === '/api/health') {
    return healthHandler(adaptedReq, adaptedRes)
  }
  if (url.pathname === '/api/geo/detect') {
    return geoDetectHandler(adaptedReq, adaptedRes)
  }
  if (url.pathname === '/api/hidden-gems') {
    return hiddenGemsHandler(adaptedReq, adaptedRes)
  }
  if (url.pathname === '/api/destinations/live') {
    return liveDestinationHandler(adaptedReq, adaptedRes)
  }
  if (url.pathname === '/api/offline/sync') {
    return offlineSyncHandler(adaptedReq, adaptedRes)
  }
  if (url.pathname === '/api/ai/plan') {
    return planHandler(adaptedReq, adaptedRes)
  }
  if (url.pathname === '/api/ai/replan') {
    return replanHandler(adaptedReq, adaptedRes)
  }
  if (url.pathname === '/api/bookings/checkout') {
    return checkoutHandler(adaptedReq, adaptedRes)
  }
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
