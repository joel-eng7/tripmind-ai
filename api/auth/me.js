import { getAuthenticatedUser } from '../_lib/auth.js'
import { hasDatabaseConfigured } from '../_lib/db.js'

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }
  if (!hasDatabaseConfigured()) {
    return res.status(200).json({
      authenticated: false,
      databaseConfigured: false,
      user: null,
    })
  }
  try {
    const user = await getAuthenticatedUser(req)
    if (!user) {
      return res.status(200).json({
        authenticated: false,
        databaseConfigured: true,
        user: null,
      })
    }
    return res.status(200).json({
      authenticated: true,
      databaseConfigured: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        homeCity: user.homeCity,
        homeCountry: user.homeCountry,
        homeCurrency: user.homeCurrency,
      },
    })
  } catch (err) {
    console.error('[auth/me]', err)
    return res.status(200).json({
      authenticated: false,
      databaseConfigured: true,
      user: null,
    })
  }
}
