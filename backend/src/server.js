/**
 * Kurpejovica Enciklopedija Backend Server
 * 
 * Main entry point for the Express.js REST API server.
 * Starts the app defined in app.js and handles shutdown.
 * 
 * Environment variables required:
 * - PORT: Server port (default: 3000)
 * - HOST: Address to listen on (default: all; use 127.0.0.1 behind a web server)
 * - DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD: Database configuration
 * - JWT_SECRET: Secret key for JWT token signing
 * - UPLOAD_DIR: Where images are stored (default: uploads/images)
 * - CORS_ORIGIN: Allowed CORS origin (default: http://localhost:5173)
 */

import app from './app.js'

const PORT = process.env.PORT || 3000

// ============================================
// SERVER STARTUP
// ============================================

/**
 * Start the Express server
 */
const server = app.listen(PORT, process.env.HOST, () => {
  console.log(`
╔════════════════════════════════════════════════════════════╗
║                                                            ║
║   Kurpejovica Enciklopedija Backend Server                ║
║                                                            ║
║   Server running on port: ${PORT}                               ║
║   Environment: ${process.env.NODE_ENV || 'development'}${' '.repeat(35 - (process.env.NODE_ENV || 'development').length)}║
║   Frontend: ${process.env.CORS_ORIGIN || 'http://localhost:5173'}                 ║
║                                                            ║
║   API Endpoints:                                           ║
║   - /api/auth        - Authentication                     ║
║   - /api/family-members - Family management              ║
║   - /api/articles    - Article management                ║
║   - /api/general-articles - General articles             ║
║                                                            ║
╚════════════════════════════════════════════════════════════╝
  `)
})

// ============================================
// GRACEFUL SHUTDOWN
// ============================================

/**
 * Handle graceful shutdown on SIGTERM or SIGINT
 */
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully...')
  server.close(() => {
    console.log('Server closed')
    process.exit(0)
  })
})

process.on('SIGINT', () => {
  console.log('SIGINT received. Shutting down gracefully...')
  server.close(() => {
    console.log('Server closed')
    process.exit(0)
  })
})
