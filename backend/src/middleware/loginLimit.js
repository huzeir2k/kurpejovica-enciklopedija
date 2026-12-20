/**
 * Login Rate Limiting
 *
 * Slows down password guessing. Only failed attempts count, and the counts are
 * kept in memory, so restarting the server clears them.
 */

import { rateLimit } from 'express-rate-limit'

const limitFailures = (options) => rateLimit({
  windowMs: 15 * 60 * 1000,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many failed logins. Try again in 15 minutes.' },
  ...options,
})

export const limitLogins = [
  // Per connection. A household shares one, so leave room for several people.
  limitFailures({ limit: 20 }),
  // Per account, for guesses spread over many connections
  limitFailures({
    limit: 50,
    keyGenerator: (req) => String(req.body?.email).trim().toLowerCase(),
  }),
]
