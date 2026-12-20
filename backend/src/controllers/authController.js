/**
 * Authentication Controller
 * 
 * Handles user login, registration, and authentication endpoints.
 */

import * as User from '../models/User.js'
import { generateToken } from '../utils/jwt.js'
import { hashPassword, verifyPassword } from '../utils/password.js'
import { setPhotoCookie, clearPhotoCookie } from '../middleware/auth.js'
import { logAudit } from '../services/auditService.js'

// Checked when the email is unknown, so the response time does not give away
// which addresses have an account
const NO_USER_HASH = await hashPassword('no such user')

/**
 * User login endpoint
 * POST /auth/login
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body

    // Find user by email
    const user = await User.findUserByEmail(email)

    // Verify password
    const isValidPassword = await verifyPassword(password, user?.password_hash ?? NO_USER_HASH)
    if (!user || !isValidPassword) {
      return res.status(401).json({ error: 'Invalid email or password' })
    }

    // Check if user is active
    if (!user.active) {
      return res.status(403).json({ error: 'User account is deactivated' })
    }

    // Generate JWT token
    const token = generateToken(user)
    setPhotoCookie(req, res, token)

    // Return token and user info (without password)
    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * User logout endpoint
 * POST /auth/logout
 * The client discards its own token; only the photo cookie needs the server
 */
export const logout = (req, res) => {
  clearPhotoCookie(req, res)
  res.status(204).end()
}

/**
 * Get current user info
 * GET /auth/me (requires authentication)
 */
export const getCurrentUser = (req, res) => {
  // Covers anyone who logged in before photos needed the cookie
  setPhotoCookie(req, res, req.headers['authorization'].split(' ')[1])
  res.json(req.user)
}

/**
 * Change your own password
 * PUT /auth/password (requires authentication)
 */
export const changePassword = async (req, res, next) => {
  try {
    const { current_password, new_password } = req.body

    // 403, not 401: the session is fine, so the client must not log out
    const { password_hash } = await User.findUserByEmail(req.user.email)
    if (!(await verifyPassword(current_password, password_hash))) {
      return res.status(403).json({ error: 'The current password is wrong' })
    }

    const user = await User.updatePassword(req.user.id, new_password)
    await logAudit(req.user.id, 'users', user.id, 'UPDATE', null, { password: 'changed' })

    // Every older token just stopped working, including this session's
    const token = generateToken(user)
    setPhotoCookie(req, res, token)
    res.json({ token })
  } catch (error) {
    next(error)
  }
}

/**
 * Register new user (admin only)
 * POST /auth/register
 */
export const register = async (req, res, next) => {
  try {
    const { email, password, name, role } = req.body

    // Check if user already exists
    const existingUser = await User.findUserByEmail(email)
    if (existingUser) {
      return res.status(409).json({ error: 'Email already registered' })
    }

    // Create new user
    const newUser = await User.createUser({
      email,
      password,
      name,
      role: role || 'viewer',
    })

    await logAudit(req.user.id, 'users', newUser.id, 'INSERT', null, newUser)

    res.status(201).json({
      message: 'User registered successfully',
      user: newUser,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * List all users (admin only)
 * GET /auth/users
 */
export const getUsers = async (req, res, next) => {
  try {
    res.json({ users: await User.getAllUsers() })
  } catch (error) {
    next(error)
  }
}

/**
 * Change a user's role (admin only)
 * PUT /auth/users/:id/role
 */
export const updateRole = async (req, res, next) => {
  try {
    const user = await User.findUserById(req.params.id)
    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }

    // Admins cannot demote themselves, so at least one admin always remains
    if (user.id === req.user.id) {
      return res.status(400).json({ error: 'You cannot change your own role' })
    }

    const updated = await User.updateUserRole(user.id, req.body.role)
    await logAudit(req.user.id, 'users', user.id, 'UPDATE', { role: user.role }, { role: updated.role })

    res.json({ user: updated })
  } catch (error) {
    next(error)
  }
}

/**
 * Give a user a new password (admin only)
 * PUT /auth/users/:id/password
 */
export const resetPassword = async (req, res, next) => {
  try {
    const user = await User.findUserById(req.params.id)
    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }

    // Changing your own needs the current password
    if (user.id === req.user.id) {
      return res.status(400).json({ error: 'Use "Change password" for your own account' })
    }

    await User.updatePassword(user.id, req.body.password)
    await logAudit(req.user.id, 'users', user.id, 'UPDATE', null, { password: 'changed' })

    res.json({ message: 'Password changed' })
  } catch (error) {
    next(error)
  }
}

/**
 * Deactivate a user (admin only)
 * DELETE /auth/users/:id
 */
export const deactivateUser = async (req, res, next) => {
  try {
    const user = await User.findUserById(req.params.id)
    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }

    if (user.id === req.user.id) {
      return res.status(400).json({ error: 'You cannot deactivate your own account' })
    }

    const updated = await User.deactivateUser(user.id)
    await logAudit(req.user.id, 'users', user.id, 'UPDATE', { active: user.active }, { active: false })

    res.json({ user: updated })
  } catch (error) {
    next(error)
  }
}
