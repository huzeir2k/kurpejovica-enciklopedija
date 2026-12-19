/**
 * Article Routes
 * 
 * Public read endpoints and protected write endpoints for article management.
 * Includes translation and version history endpoints with full admin CRUD.
 */

import express from 'express'
import * as articleController from '../controllers/articleController.js'
import { authenticateToken, requireAdmin } from '../middleware/auth.js'
import { validate, createArticleSchema, updateArticleSchema, translationParamsSchema } from '../validators/schemas.js'

const router = express.Router()

/**
 * GET /articles
 * Public endpoint to list all biographies with member names
 */
router.get('/', articleController.getAllArticles)

/**
 * GET /articles/languages
 * Public endpoint to get list of supported languages
 */
router.get('/languages', articleController.getSupportedLanguagesEndpoint)

/**
 * GET /articles/:id
 * Public endpoint to get article by ID with specific language
 * Query params: lang (language code, defaults to 'sr')
 */
router.get('/:id', articleController.getArticle)

/**
 * GET /articles/:id/history
 * Public endpoint to view article version history
 * Shows all past versions of the article with editor information
 */
router.get('/:id/history', articleController.getArticleHistory)

/**
 * GET /articles/:id/translations
 * Public endpoint to get all translations for an article
 */
router.get('/:id/translations', articleController.getArticleTranslations)

/**
 * GET /articles/member/:memberId
 * Public endpoint to get all articles for a family member
 */
router.get('/member/:memberId', articleController.getArticlesByMember)

/**
 * POST /articles
 * Protected admin endpoint to create new article
 * Requires: authenticateToken, admin role
 * Body: family_member_id, language, content, template_type (optional)
 */
router.post('/', authenticateToken, requireAdmin, validate(createArticleSchema), articleController.createArticle)

/**
 * PUT /articles/:id
 * Protected admin endpoint to update article content
 * Requires: authenticateToken, admin role
 * Body: content
 */
router.put('/:id', authenticateToken, requireAdmin, validate(updateArticleSchema), articleController.updateArticle)

/**
 * DELETE /articles/:id
 * Protected admin endpoint to delete article
 * Requires: authenticateToken, admin role
 */
router.delete('/:id', authenticateToken, requireAdmin, articleController.deleteArticle)

/**
 * PUT /articles/:id/translations/:language
 * Protected admin endpoint to write or replace a translation
 * Requires: authenticateToken, admin role
 * Body: content
 */
router.put(
  '/:id/translations/:language',
  authenticateToken,
  requireAdmin,
  validate(translationParamsSchema, 'params'),
  validate(updateArticleSchema),
  articleController.saveTranslation
)

export default router
