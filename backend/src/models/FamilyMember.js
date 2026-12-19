/**
 * Family Member Model
 * 
 * Database operations for family member management and relationships.
 */

import { query } from '../database/db.js'
import { inverseRelationship } from '../utils/relationships.js'

/**
 * Create a new family member
 * @param {Object} memberData - Family member data
 * @returns {Promise<Object>} Created member
 */
export const createFamilyMember = async (memberData) => {
  const { name, birth_year, death_year, birth_place, occupation, short_bio } = memberData

  const result = await query(
    `INSERT INTO family_members (name, birth_year, death_year, birth_place, occupation, short_bio)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [name, birth_year, death_year, birth_place, occupation, short_bio]
  )

  return result.rows[0]
}

/**
 * Get family member by ID
 * @param {number} id - Member ID
 * @returns {Promise<Object>} Family member with relationships
 */
export const getFamilyMemberById = async (id) => {
  const result = await query(
    `SELECT * FROM family_members WHERE id = $1`,
    [id]
  )

  if (!result.rows[0]) {
    return null
  }

  const member = result.rows[0]

  member.relationships = await getRelationshipsFor(id)
  return member
}

/**
 * Get everyone related to a member, described from that member's side
 *
 * A stored row reads "member_id is <relationship_type> of related_member_id".
 * The returned relationship_type always says what the other person is to the
 * given member, so rows stored in the opposite direction are inverted.
 * @param {number} memberId - Member ID
 * @returns {Promise<Array>} Related members with relationship_type
 */
const getRelationshipsFor = async (memberId) => {
  const result = await query(
    `SELECT
       fm.id, fm.name, fm.birth_year, fm.death_year,
       fr.id AS relationship_id, fr.relationship_type,
       (fr.member_id = $1) AS stored_from_member
     FROM family_relationships fr
     JOIN family_members fm
       ON fm.id = CASE WHEN fr.member_id = $1 THEN fr.related_member_id ELSE fr.member_id END
     WHERE fr.member_id = $1 OR fr.related_member_id = $1
     ORDER BY fm.name ASC, fr.id ASC`,
    [memberId]
  )

  // Older data may hold the same fact in both directions; keep one of each
  const seen = new Set()
  return result.rows
    .map(({ stored_from_member, ...row }) => ({
      ...row,
      relationship_type: stored_from_member
        ? inverseRelationship(row.relationship_type)
        : row.relationship_type,
    }))
    .filter((row) => {
      const key = `${row.id}:${inverseRelationship(row.relationship_type)}`
      return !seen.has(key) && seen.add(key)
    })
}

/**
 * Get all family members
 * @param {Object} filters - Filter options
 * @returns {Promise<Array>} List of family members
 */
export const getAllFamilyMembers = async (filters = {}) => {
  let sql = `SELECT * FROM family_members`
  const params = []
  let paramCount = 0

  // Add filters if provided
  const whereClauses = []
  if (filters.name) {
    whereClauses.push(`name ILIKE $${++paramCount}`)
    params.push(`%${filters.name}%`)
  }
  if (filters.birth_year) {
    whereClauses.push(`birth_year = $${++paramCount}`)
    params.push(filters.birth_year)
  }

  if (whereClauses.length > 0) {
    sql += ` WHERE ${whereClauses.join(' AND ')}`
  }

  sql += ` ORDER BY name ASC`

  const result = await query(sql, params)
  return result.rows
}

/**
 * Search family members by name or bio
 * @param {string} searchTerm - Search term
 * @returns {Promise<Array>} Matching family members
 */
export const searchFamilyMembers = async (searchTerm) => {
  const result = await query(
    `SELECT * FROM family_members 
     WHERE name ILIKE $1 OR short_bio ILIKE $1
     ORDER BY name ASC`,
    [`%${searchTerm}%`]
  )
  return result.rows
}

/**
 * Update family member
 * @param {number} id - Member ID
 * @param {Object} updates - Fields to update
 * @returns {Promise<Object>} Updated member
 */
export const updateFamilyMember = async (id, updates) => {
  const updateFields = []
  const values = []
  let paramCount = 1

  Object.entries(updates).forEach(([key, value]) => {
    updateFields.push(`${key} = $${paramCount++}`)
    values.push(value)
  })

  values.push(id)

  const result = await query(
    `UPDATE family_members
     SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP
     WHERE id = $${paramCount}
     RETURNING *`,
    values
  )

  return result.rows[0]
}

/**
 * Get family tree for a member (parents, spouse, children, siblings)
 * @param {number} memberId - Member ID
 * @returns {Promise<Object>} Family tree structure
 */
export const getFamilyTree = async (memberId) => {
  const relationships = await getRelationshipsFor(memberId)

  const tree = {
    parents: [],
    spouse: null,
    children: [],
    siblings: [],
    relatives: [],
  }

  relationships.forEach(member => {
    switch (member.relationship_type) {
      case 'parent':
        tree.parents.push(member)
        break
      case 'spouse':
        tree.spouse = member
        break
      case 'child':
        tree.children.push(member)
        break
      case 'sibling':
        tree.siblings.push(member)
        break
      default:
        tree.relatives.push(member)
    }
  })

  return tree
}

/**
 * Check whether a relationship is already recorded, in either direction
 * @param {number} memberId - Member ID
 * @param {number} relatedMemberId - Related member ID
 * @param {string} relationshipType - What member is to related member
 * @returns {Promise<boolean>} True if the same fact is already stored
 */
export const relationshipExists = async (memberId, relatedMemberId, relationshipType) => {
  const existing = await getRelationshipsFor(relatedMemberId)
  return existing.some(
    (row) =>
      row.id === Number(memberId) &&
      inverseRelationship(row.relationship_type) === inverseRelationship(relationshipType)
  )
}

/**
 * Create a family relationship
 * @param {number} memberId - Member ID
 * @param {number} relatedMemberId - Related member ID
 * @param {string} relationshipType - Type of relationship
 * @returns {Promise<Object>} Created relationship
 */
export const createFamilyRelationship = async (memberId, relatedMemberId, relationshipType) => {
  const result = await query(
    `INSERT INTO family_relationships (member_id, related_member_id, relationship_type)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [memberId, relatedMemberId, relationshipType]
  )
  return result.rows[0]
}

/**
 * Delete a relationship
 *
 * Older data may state the same fact in several rows ("A parent of B" and
 * "B child of A"). All of them go, or the relationship would seem to come back.
 * @param {number} memberId - One of the two people
 * @param {number} relationshipId - Relationship ID
 * @returns {Promise<Array>} Deleted rows; empty if the member has no such relationship
 */
export const deleteFamilyRelationship = async (memberId, relationshipId) => {
  const found = await query(
    `SELECT * FROM family_relationships
     WHERE id = $1 AND (member_id = $2 OR related_member_id = $2)`,
    [relationshipId, memberId]
  )
  const target = found.rows[0]
  if (!target) {
    return []
  }

  const pair = await query(
    `SELECT * FROM family_relationships
     WHERE (member_id = $1 AND related_member_id = $2)
        OR (member_id = $2 AND related_member_id = $1)`,
    [target.member_id, target.related_member_id]
  )

  // Describe every row from the target's side so equivalent ones compare equal
  const fact = (row) => inverseRelationship(
    row.member_id === target.member_id
      ? inverseRelationship(row.relationship_type)
      : row.relationship_type
  )
  const ids = pair.rows.filter(row => fact(row) === fact(target)).map(row => row.id)

  const deleted = await query(
    `DELETE FROM family_relationships WHERE id = ANY($1) RETURNING *`,
    [ids]
  )
  return deleted.rows
}

/**
 * Delete a family member
 * @param {number} id - Member ID
 * @returns {Promise<void>}
 */
export const deleteFamilyMember = async (id) => {
  try {
    // Delete all relationships involving this member
    await query(
      `DELETE FROM family_relationships 
       WHERE member_id = $1 OR related_member_id = $1`,
      [id]
    )
  } catch (err) {
    // Table may not exist yet, continue
  }

  // Delete all articles for this member (and article translations cascade)
  await query(
    `DELETE FROM articles WHERE family_member_id = $1`,
    [id]
  )

  // Delete the family member
  await query(
    `DELETE FROM family_members WHERE id = $1`,
    [id]
  )
}
