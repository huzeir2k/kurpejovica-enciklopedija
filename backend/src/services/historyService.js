/**
 * History Service
 *
 * Turns audit log rows into the edit history of a page.
 */

import { query } from '../database/db.js'
import { inverseRelationship } from '../utils/relationships.js'

// Fields worth showing to readers, per table. Anything else in the log
// (timestamps, internal IDs) is left out.
const FIELDS = {
  family_members: ['name', 'birth_year', 'death_year', 'birth_place', 'occupation', 'short_bio'],
  articles: ['content'],
  article_translations: ['content'],
  general_articles: ['title', 'category', 'content'],
}

const SUBJECTS = {
  family_members: 'details',
  articles: 'biography',
  article_translations: 'translation',
  general_articles: 'article',
  family_relationships: 'relationship',
}

// Both words are in the log for new records
const ACTIONS = { INSERT: 'created', CREATE: 'created', UPDATE: 'updated', DELETE: 'deleted' }

const blank = (value) => value === undefined || value === null || value === ''

/**
 * List what one logged edit changed
 * Updates may log only the fields that were sent, so absent ones are unchanged
 */
const changesIn = (row) => {
  const before = row.old_values || {}
  const after = row.new_values || {}

  return (FIELDS[row.table_name] || [])
    .filter((field) => ACTIONS[row.action] !== 'updated' || field in after)
    .map((field) => ({ field, before: before[field] ?? null, after: after[field] ?? null }))
    .filter(({ before, after }) => before !== after && !(blank(before) && blank(after)))
}

/** Shape shared by all entries */
const toEntry = (row) => ({
  id: row.id,
  subject: SUBJECTS[row.table_name],
  action: ACTIONS[row.action],
  user_name: row.user_name,
  created_at: row.created_at,
  changes: changesIn(row),
})

// Saving without changing anything is not an edit
const isEdit = (entry) => entry.action !== 'updated' || entry.changes.length > 0

/**
 * Get the edit history of a general article, newest first
 * @param {number} articleId - General article ID
 * @returns {Promise<Array>} History entries
 */
export const getGeneralArticleHistory = async (articleId) => {
  const { rows } = await query(
    `SELECT al.*, u.name AS user_name
     FROM audit_logs al
     LEFT JOIN users u ON al.user_id = u.id
     WHERE al.table_name = 'general_articles' AND al.record_id = $1
     ORDER BY al.id DESC`,
    [articleId]
  )
  return rows.map(toEntry).filter(isEdit)
}

/**
 * Get the edit history of a family member's page, newest first
 *
 * Covers their details, biography (including deleted ones), translations and
 * relationships.
 * @param {number} memberId - Family member ID
 * @returns {Promise<Array>} History entries
 */
export const getMemberHistory = async (memberId) => {
  const { rows } = await query(
    `WITH biographies AS (
       SELECT id FROM articles WHERE family_member_id = $1
       UNION
       SELECT record_id FROM audit_logs
       WHERE table_name = 'articles'
         AND COALESCE(new_values, old_values)->>'family_member_id' = $1::text
     )
     SELECT al.*, u.name AS user_name, t.language AS translation_language
     FROM audit_logs al
     LEFT JOIN users u ON al.user_id = u.id
     LEFT JOIN article_translations t
       ON al.table_name = 'article_translations' AND t.id = al.record_id
     WHERE (al.table_name = 'family_members' AND al.record_id = $1)
        OR (al.table_name = 'articles' AND al.record_id IN (SELECT id FROM biographies))
        OR (al.table_name = 'article_translations' AND t.article_id IN (SELECT id FROM biographies))
        OR (al.table_name = 'family_relationships'
            AND $1::text IN (COALESCE(al.new_values, al.old_values)->>'member_id',
                             COALESCE(al.new_values, al.old_values)->>'related_member_id'))
     ORDER BY al.id DESC`,
    [memberId]
  )

  const names = await query('SELECT id, name FROM family_members')
  const nameOf = new Map(names.rows.map((person) => [person.id, person.name]))

  return rows.map((row) => {
    const entry = toEntry(row)
    if (row.table_name === 'article_translations') {
      entry.language = row.translation_language
    }
    if (row.table_name === 'family_relationships') {
      // Describe the other person from this member's side
      const link = row.new_values || row.old_values
      const storedFromMember = link.member_id === Number(memberId)
      entry.relative = {
        name: nameOf.get(storedFromMember ? link.related_member_id : link.member_id) ?? null,
        relationship_type: storedFromMember
          ? inverseRelationship(link.relationship_type)
          : link.relationship_type,
      }
    }
    return entry
  }).filter(isEdit)
}
