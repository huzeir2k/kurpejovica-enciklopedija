/**
 * Family Member Routes
 * 
 * Public read endpoints and protected write endpoints for family member management.
 */

import express from 'express'
import * as familyController from '../controllers/familyController.js'
import { authenticateToken, requireEditor } from '../middleware/auth.js'
import { validate } from '../validators/schemas.js'
import { createFamilyMemberSchema, updateFamilyMemberSchema, createRelationshipSchema } from '../validators/schemas.js'

const router = express.Router()

/**
 * GET /family-members
 * Public endpoint to get all family members with optional filters
 * Query params: name, birth_year
 */
router.get('/', familyController.getAllFamilyMembers)

/**
 * GET /family-members/search
 * Public endpoint to search family members by name or biography
 * Query params: q (search term)
 */
router.get('/search', familyController.searchFamilyMembers)

/**
 * GET /family-members/:id
 * Public endpoint to get specific family member details
 */
router.get('/:id', familyController.getFamilyMember)

/**
 * GET /family-members/:id/tree
 * Public endpoint to get family tree for a member
 * Returns: parents, spouse, children, siblings, and relatives
 */
router.get('/:id/tree', familyController.getFamilyTree)

/**
 * GET /family-members/:id/history
 * Protected endpoint to get the edit history of a member's page
 * Not public: old versions may hold details that were removed for privacy
 * Requires: authenticateToken
 */
router.get('/:id/history', authenticateToken, familyController.getFamilyMemberHistory)

/**
 * POST /family-members
 * Protected endpoint to create new family member
 * Requires: authenticateToken, editor+ role
 */
router.post('/', authenticateToken, requireEditor, validate(createFamilyMemberSchema), familyController.createFamilyMember)

/**
 * PUT /family-members/:id
 * Protected endpoint to update family member
 * Requires: authenticateToken, editor+ role
 */
router.put('/:id', authenticateToken, requireEditor, validate(updateFamilyMemberSchema), familyController.updateFamilyMember)

/**
 * POST /family-members/:id/relationships
 * Protected endpoint to create family relationship
 * Requires: authenticateToken, editor+ role
 * Body: related_member_id, relationship_type
 * Meaning: member :id is <relationship_type> of related_member_id
 */
router.post('/:id/relationships', authenticateToken, requireEditor, validate(createRelationshipSchema), familyController.createFamilyRelationship)

/**
 * DELETE /family-members/:id/relationships/:relationshipId
 * Protected endpoint to delete a relationship, from either person's side
 * Requires: authenticateToken, editor+ role
 */
router.delete('/:id/relationships/:relationshipId', authenticateToken, requireEditor, familyController.deleteFamilyRelationship)

/**
 * DELETE /family-members/:id
 * Protected endpoint to delete family member
 * Requires: authenticateToken, editor+ role
 */
router.delete('/:id', authenticateToken, requireEditor, familyController.deleteFamilyMember)

export default router
