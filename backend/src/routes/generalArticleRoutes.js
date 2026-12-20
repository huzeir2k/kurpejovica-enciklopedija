/**
 * General Article Routes
 * 
 * Read endpoints and protected admin write endpoints for standalone articles.
 * app.js requires a login for all of them; the role checks are here.
 */

import express from 'express'
import * as generalArticleController from '../controllers/generalArticleController.js'
import { requireAdmin } from '../middleware/auth.js'

const router = express.Router()

/**
 * GET /general-articles
 * Get all articles with optional filtering
 * Query params: category, sortBy, order
 */
router.get('/', generalArticleController.getAllArticles)

/**
 * GET /general-articles/categories
 * Get all unique categories
 */
router.get('/categories', generalArticleController.getCategories)

/**
 * GET /general-articles/:id
 * Get single article by ID
 */
router.get('/:id', generalArticleController.getArticle)

/**
 * GET /general-articles/:id/history
 * Get an article's edit history
 */
router.get('/:id/history', generalArticleController.getArticleHistory)

/**
 * POST /general-articles
 * Protected admin endpoint to create new article
 * Body: title, category (optional), content
 */
router.post('/', requireAdmin, generalArticleController.createArticle)

/**
 * PUT /general-articles/:id
 * Protected admin endpoint to update article
 * Body: title (optional), category (optional), content (optional)
 */
router.put('/:id', requireAdmin, generalArticleController.updateArticle)

/**
 * DELETE /general-articles/:id
 * Protected admin endpoint to delete article
 */
router.delete('/:id', requireAdmin, generalArticleController.deleteArticle)

export default router
