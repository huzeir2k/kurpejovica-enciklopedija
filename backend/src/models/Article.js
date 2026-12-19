/**
 * Article Model
 * 
 * Database operations for article and translation management.
 */

import { query } from '../database/db.js'

/**
 * Create an article
 * @param {Object} articleData - Article data
 * @returns {Promise<Object>} Created article
 */
export const createArticle = async (articleData) => {
  const { family_member_id, language, content, created_by } = articleData

  const result = await query(
    `INSERT INTO articles (family_member_id, language, content, created_by)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [family_member_id, language, content, created_by]
  )

  return result.rows[0]
}

/**
 * Get all biographies with the member each belongs to
 * @returns {Promise<Array>} Articles with member_name
 */
export const getAllArticles = async () => {
  const result = await query(
    `SELECT a.*, fm.name AS member_name
     FROM articles a
     JOIN family_members fm ON a.family_member_id = fm.id
     ORDER BY fm.name ASC`
  )

  return result.rows
}

/**
 * Get all articles for a family member
 * @param {number} familyMemberId - Family member ID
 * @returns {Promise<Array>} Articles
 */
export const getArticlesByMember = async (familyMemberId) => {
  const result = await query(
    `SELECT * FROM articles WHERE family_member_id = $1`,
    [familyMemberId]
  )

  return result.rows
}

/**
 * Get a member's article in a language
 *
 * Returns the translation when one exists, otherwise the original text.
 * `language` is the language actually served and `is_fallback` is true when
 * that is not the one requested.
 * @param {number} familyMemberId - Family member ID
 * @param {string} language - Requested language code
 * @returns {Promise<Object>} Article with member info, or null
 */
export const getArticleByMemberAndLanguage = async (familyMemberId, language = 'sr') => {
  const result = await query(
    `SELECT
       a.id, a.family_member_id, a.created_by, a.created_at,
       a.language AS original_language,
       COALESCE(t.language, a.language) AS language,
       CASE WHEN t.id IS NULL THEN a.content ELSE t.content END AS content,
       COALESCE(t.updated_at, a.updated_at) AS updated_at,
       (t.id IS NULL AND a.language <> $2) AS is_fallback,
       fm.name, fm.birth_year, fm.death_year
     FROM articles a
     JOIN family_members fm ON a.family_member_id = fm.id
     LEFT JOIN article_translations t
       ON t.article_id = a.id AND t.language = $2 AND a.language <> $2
     WHERE a.family_member_id = $1`,
    [familyMemberId, language]
  )

  return result.rows[0] || null
}

/**
 * Update article
 * @param {number} id - Article ID
 * @param {string} content - New content
 * @param {number} userId - User ID making the update
 * @returns {Promise<Object>} Updated article
 */
export const updateArticle = async (id, content, userId) => {
  const result = await query(
    `UPDATE articles
     SET content = $1, updated_by = $2, updated_at = CURRENT_TIMESTAMP
     WHERE id = $3
     RETURNING *`,
    [content, userId, id]
  )

  return result.rows[0]
}

/**
 * Get article history/versions
 * @param {number} articleId - Article ID
 * @returns {Promise<Array>} Article versions with edit history
 */
export const getArticleHistory = async (articleId) => {
  const result = await query(
    `SELECT 
       a.id, a.language, a.content, a.created_by, u.name as created_by_name,
       a.created_at, a.updated_at
     FROM articles a
     LEFT JOIN users u ON a.created_by = u.id
     WHERE a.id = $1
     ORDER BY a.updated_at DESC`,
    [articleId]
  )

  return result.rows
}

/**
 * Create or replace the translation of an article in one language
 * @param {number} articleId - Article ID
 * @param {string} language - Language code
 * @param {string} content - Translated content
 * @param {number} userId - User ID
 * @returns {Promise<Object>} Saved translation
 */
export const saveArticleTranslation = async (articleId, language, content, userId) => {
  const result = await query(
    `INSERT INTO article_translations (article_id, language, content, is_auto_translated, created_by)
     VALUES ($1, $2, $3, false, $4)
     ON CONFLICT (article_id, language) DO UPDATE
       SET content = EXCLUDED.content,
           is_auto_translated = false,
           updated_at = CURRENT_TIMESTAMP
     RETURNING *`,
    [articleId, language, content, userId]
  )

  return result.rows[0]
}

/**
 * Get all translations for an article
 * @param {number} articleId - Article ID
 * @returns {Promise<Array>} All translations
 */
export const getArticleTranslations = async (articleId) => {
  const result = await query(
    `SELECT * FROM article_translations
     WHERE article_id = $1
     ORDER BY language ASC`,
    [articleId]
  )

  return result.rows
}

/**
 * Get article by ID
 * @param {number} id - Article ID
 * @returns {Promise<Object>} Article object
 */
export const getArticleById = async (id) => {
  const result = await query(
    `SELECT * FROM articles WHERE id = $1`,
    [id]
  )

  return result.rows[0] || null
}

/**
 * Delete article
 * @param {number} id - Article ID
 * @returns {Promise<boolean>} Success status
 */
export const deleteArticle = async (id) => {
  const result = await query(
    `DELETE FROM articles WHERE id = $1 RETURNING id`,
    [id]
  )

  return result.rows.length > 0
}
