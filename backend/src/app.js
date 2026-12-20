/**
 * Express Application
 *
 * Configures middleware, routes and error handling without starting a server,
 * so tests can use the app directly. server.js does the listening.
 */

import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import 'express-async-errors'

// Import routes
import authRoutes from './routes/authRoutes.js'
import familyRoutes from './routes/familyRoutes.js'
import articleRoutes from './routes/articleRoutes.js'
import generalArticleRoutes from './routes/generalArticleRoutes.js'
import imageRoutes, { uploadDir } from './routes/imageRoutes.js'

// Import middleware
import { errorHandler } from './middleware/errorHandler.js'
import { authenticateToken, authenticatePhoto } from './middleware/auth.js'

// Load environment variables
dotenv.config()

// Initialize Express app
const app = express()

// On the server, requests arrive through a web server on the same machine.
// Believe only that one about who the visitor is and whether they used HTTPS.
app.set('trust proxy', 'loopback')

// ============================================
// MIDDLEWARE
// ============================================

/**
 * CORS Middleware - Allow requests from frontend
 * Configured to allow credentials (cookies, auth headers)
 */
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
  optionsSuccessStatus: 200,
}))

/**
 * Body Parser Middleware - Parse incoming JSON requests
 */
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ limit: '10mb', extended: true }))

/**
 * Request Logging Middleware - Log all incoming requests
 */
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`)
  next()
})

/**
 * Static Files - Serve uploaded images to logged-in users
 * Browsers may keep a copy, but must check that access is still allowed
 */
app.use('/images', authenticatePhoto, express.static(uploadDir, {
  setHeaders: (res) => res.setHeader('Cache-Control', 'private, no-cache'),
}))

// ============================================
// HEALTH CHECK ENDPOINT
// ============================================

/**
 * GET /health
 * Simple health check endpoint to verify server is running
 */
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
  })
})

// ============================================
// API ROUTES
// ============================================

/**
 * API Routes - Mounted at /api path for better organization
 * The encyclopedia is for the family only: everything except logging in needs
 * an account, so any new route belongs below the authenticateToken line
 */
app.use('/api/auth', authRoutes)
app.use('/api', authenticateToken)
app.use('/api/family-members', familyRoutes)
app.use('/api/articles', articleRoutes)
app.use('/api/general-articles', generalArticleRoutes)
app.use('/api/images', imageRoutes)

// ============================================
// 404 HANDLER
// ============================================

/**
 * Catch-all route for undefined endpoints
 */
app.use((req, res) => {
  res.status(404).json({
    error: 'Endpoint not found',
    path: req.path,
    method: req.method,
  })
})

// ============================================
// ERROR HANDLING MIDDLEWARE
// ============================================

/**
 * Global error handler - Must be last middleware
 */
app.use(errorHandler)

export default app
