/**
 * Family Member Routes
 * 
 * Read endpoints and protected write endpoints for family member management.
 * app.js requires a login for all of them; the role checks are here.
 */

import express from 'express'
import * as familyController from '../controllers/familyController.js'
import { requireEditor } from '../middleware/auth.js'
import { validate } from '../validators/schemas.js'
import { createFamilyMemberSchema, updateFamilyMemberSchema, createRelationshipSchema } from '../validators/schemas.js'

const router = express.Router()

/**
 * GET /family-members
 * Get all family members with optional filters
 * Query params: name, birth_year
 */
router.get('/', familyController.getAllFamilyMembers)

/**
 * GET /family-members/search
 * Search family members by name or biography
 * Query params: q (search term)
 */
router.get('/search', familyController.searchFamilyMembers)

/**
 * GET /family-members/:id
 * Get specific family member details
 */
router.get('/:id', familyController.getFamilyMember)

/**
 * GET /family-members/:id/tree
 * Get family tree for a member
 * Returns: parents, spouse, children, siblings, and relatives
 */
router.get('/:id/tree', familyController.getFamilyTree)

/**
 * GET /family-members/:id/history
 * Get the edit history of a member's page
 */
router.get('/:id/history', familyController.getFamilyMemberHistory)

/**
 * POST /family-members
 * Protected endpoint to create new family member
 * Requires: editor+ role
 */
router.post('/', requireEditor, validate(createFamilyMemberSchema), familyController.createFamilyMember)

/**
 * PUT /family-members/:id
 * Protected endpoint to update family member
 * Requires: editor+ role
 */
router.put('/:id', requireEditor, validate(updateFamilyMemberSchema), familyController.updateFamilyMember)

/**
 * POST /family-members/:id/relationships
 * Protected endpoint to create family relationship
 * Requires: editor+ role
 * Body: related_member_id, relationship_type
 * Meaning: member :id is <relationship_type> of related_member_id
 */
router.post('/:id/relationships', requireEditor, validate(createRelationshipSchema), familyController.createFamilyRelationship)

/**
 * DELETE /family-members/:id/relationships/:relationshipId
 * Protected endpoint to delete a relationship, from either person's side
 * Requires: editor+ role
 */
router.delete('/:id/relationships/:relationshipId', requireEditor, familyController.deleteFamilyRelationship)

/**
 * DELETE /family-members/:id
 * Protected endpoint to delete family member
 * Requires: editor+ role
 */
router.delete('/:id', requireEditor, familyController.deleteFamilyMember)

export default router
