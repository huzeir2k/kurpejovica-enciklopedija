/**
 * Authentication Middleware
 * 
 * Verifies JWT tokens and attaches user information to the request.
 * Required for protected routes.
 */

import { verifyToken } from '../utils/jwt.js'
import { findUserById } from '../models/User.js'

/**
 * Find the active account a token belongs to
 *
 * The account is re-read from the database on every request, so a role change,
 * new password or deactivation applies immediately instead of when the token expires.
 * @param {string} token - JWT token
 * @returns {Promise<Object>} User object
 * @throws {Error} With status 401 for any authentication failure
 */
const userFromToken = async (token) => {
  const refuse = (message) => Object.assign(new Error(message), { status: 401 })
  if (!token) throw refuse('Access token required')

  let decoded
  try {
    decoded = verifyToken(token)
  } catch (error) {
    throw refuse('Invalid or expired token')
  }

  const user = await findUserById(decoded.id)
  if (!user || !user.active) throw refuse('Account not found or deactivated')

  const { token_version, ...account } = user
  // Tokens from before versions existed count as version 0
  if ((decoded.version ?? 0) !== token_version) throw refuse('The password was changed; log in again')
  return account
}

/** Send authentication failures as a plain 401; pass anything else on */
const authenticate = (readToken) => async (req, res, next) => {
  try {
    req.user = await userFromToken(readToken(req))
    next()
  } catch (error) {
    if (error.status === 401) return res.status(401).json({ error: error.message })
    next(error)
  }
}

/**
 * Middleware that requires a JWT token in the Authorization header
 * Responds 401 for any authentication failure; 403 is reserved for missing roles.
 */
export const authenticateToken = authenticate(
  (req) => req.headers['authorization']?.split(' ')[1] // Bearer TOKEN
)

/**
 * Photos are loaded by <img> tags, which cannot send an Authorization header.
 * Logging in therefore also sets this cookie, which is sent to, and accepted
 * by, the photo files only.
 */
const PHOTO_COOKIE = 'photo_token'
const photoCookieOptions = (req) => ({
  path: '/images',
  httpOnly: true,
  sameSite: 'lax',
  secure: req.secure,
})

export const setPhotoCookie = (req, res, token) => {
  const expires = new Date(verifyToken(token).exp * 1000)
  res.cookie(PHOTO_COOKIE, token, { ...photoCookieOptions(req), expires })
}

export const clearPhotoCookie = (req, res) => {
  res.clearCookie(PHOTO_COOKIE, photoCookieOptions(req))
}

/** Middleware that requires the photo cookie */
export const authenticatePhoto = authenticate(
  (req) => req.headers.cookie?.match(/(?:^|;\s*)photo_token=([^;]+)/)?.[1]
)

/**
 * Middleware to check if user has admin role
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
export const requireAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' })
  }
  next()
}

/**
 * Middleware to check if user can edit content
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
export const requireEditor = (req, res, next) => {
  if (!['admin', 'editor'].includes(req.user?.role)) {
    return res.status(403).json({ error: 'Editor access required' })
  }
  next()
}
