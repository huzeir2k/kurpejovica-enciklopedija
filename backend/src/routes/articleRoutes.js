/**
 * Article Routes
 * 
 * Read endpoints and protected write endpoints for article management.
 * Includes translation and version history endpoints with full admin CRUD.
 * app.js requires a login for all of them; the role checks are here.
 */

import express from 'express'
import * as articleController from '../controllers/articleController.js'
import { requireAdmin } from '../middleware/auth.js'
import { validate, createArticleSchema, updateArticleSchema, translationParamsSchema } from '../validators/schemas.js'

const router = express.Router()

/**
 * GET /articles
 * List all biographies with member names
 */
router.get('/', articleController.getAllArticles)

/**
 * GET /articles/languages
 * Get list of supported languages
 */
router.get('/languages', articleController.getSupportedLanguagesEndpoint)

/**
 * GET /articles/:id
 * Get article by ID with specific language
 * Query params: lang (language code, defaults to 'sr')
 */
router.get('/:id', articleController.getArticle)

/**
 * GET /articles/:id/history
 * View article version history
 * Shows all past versions of the article with editor information
 */
router.get('/:id/history', articleController.getArticleHistory)

/**
 * GET /articles/:id/translations
 * Get all translations for an article
 */
router.get('/:id/translations', articleController.getArticleTranslations)

/**
 * GET /articles/member/:memberId
 * Get all articles for a family member
 */
router.get('/member/:memberId', articleController.getArticlesByMember)

/**
 * POST /articles
 * Protected admin endpoint to create new article
 * Requires: admin role
 * Body: family_member_id, language, content, template_type (optional)
 */
router.post('/', requireAdmin, validate(createArticleSchema), articleController.createArticle)

/**
 * PUT /articles/:id
 * Protected admin endpoint to update article content
 * Requires: admin role
 * Body: content
 */
router.put('/:id', requireAdmin, validate(updateArticleSchema), articleController.updateArticle)

/**
 * DELETE /articles/:id
 * Protected admin endpoint to delete article
 * Requires: admin role
 */
router.delete('/:id', requireAdmin, articleController.deleteArticle)

/**
 * PUT /articles/:id/translations/:language
 * Protected admin endpoint to write or replace a translation
 * Requires: admin role
 * Body: content
 */
router.put(
  '/:id/translations/:language',
  requireAdmin,
  validate(translationParamsSchema, 'params'),
  validate(updateArticleSchema),
  articleController.saveTranslation
)

export default router
