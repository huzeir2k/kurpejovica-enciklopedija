/**
 * Authentication Routes
 * 
 * Public and protected endpoints for user authentication and authorization.
 */

import express from 'express'
import * as authController from '../controllers/authController.js'
import { authenticateToken, requireAdmin } from '../middleware/auth.js'
import { limitLogins } from '../middleware/loginLimit.js'
import { validate, loginSchema, registerSchema, updateRoleSchema } from '../validators/schemas.js'

const router = express.Router()

/**
 * POST /auth/login
 * Public endpoint for user login
 * Returns JWT token if credentials are valid
 * Responds 429 after too many failed attempts
 */
router.post('/login', limitLogins, validate(loginSchema), authController.login)

/**
 * POST /auth/logout
 * Public endpoint that ends access to the photos on this device
 */
router.post('/logout', authController.logout)

/**
 * GET /auth/me
 * Protected endpoint to get current authenticated user's info
 * Requires: Valid JWT token
 */
router.get('/me', authenticateToken, authController.getCurrentUser)

/**
 * POST /auth/register
 * Protected admin endpoint to create a user account
 * Body: email, password, name, role (optional, defaults to viewer)
 */
router.post('/register', authenticateToken, requireAdmin, validate(registerSchema), authController.register)

/**
 * GET /auth/users
 * Protected admin endpoint to list all user accounts
 */
router.get('/users', authenticateToken, requireAdmin, authController.getUsers)

/**
 * PUT /auth/users/:id/role
 * Protected admin endpoint to change a user's role
 * Body: role
 */
router.put('/users/:id/role', authenticateToken, requireAdmin, validate(updateRoleSchema), authController.updateRole)

/**
 * DELETE /auth/users/:id
 * Protected admin endpoint to deactivate a user
 * The row is kept because articles, images and audit logs reference it
 */
router.delete('/users/:id', authenticateToken, requireAdmin, authController.deactivateUser)

export default router
