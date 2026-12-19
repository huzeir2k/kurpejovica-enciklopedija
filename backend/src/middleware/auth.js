/**
 * Authentication Middleware
 * 
 * Verifies JWT tokens and attaches user information to the request.
 * Required for protected routes.
 */

import { verifyToken } from '../utils/jwt.js'
import { findUserById } from '../models/User.js'

/**
 * Middleware to verify JWT token
 *
 * The account is re-read from the database on every request, so a role change or
 * deactivation applies immediately instead of when the token expires.
 * Responds 401 for any authentication failure; 403 is reserved for missing roles.
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
export const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization']
  const token = authHeader && authHeader.split(' ')[1] // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Access token required' })
  }

  let decoded
  try {
    decoded = verifyToken(token)
  } catch (error) {
    return res.status(401).json({ error: 'Invalid or expired token' })
  }

  try {
    const user = await findUserById(decoded.id)
    if (!user || !user.active) {
      return res.status(401).json({ error: 'Account not found or deactivated' })
    }
    req.user = user
    next()
  } catch (error) {
    next(error)
  }
}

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
