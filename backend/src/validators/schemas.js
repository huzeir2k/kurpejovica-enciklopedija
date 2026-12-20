/**
 * Validation Schemas
 * 
 * Joi schemas for request validation across the API.
 * Ensures data integrity at the API boundary.
 */

import Joi from 'joi'
import { RELATIONSHIP_TYPES } from '../utils/relationships.js'
import { getSupportedLanguages } from '../services/languageService.js'

const languageCode = Joi.string().valid(...getSupportedLanguages().map(l => l.code))
const newPassword = Joi.string().min(8)
const userRole = Joi.string().valid('viewer', 'editor', 'admin')

// ============================================
// AUTH VALIDATION SCHEMAS
// ============================================

export const loginSchema = Joi.object({
  email: Joi.string().email({ tlds: { allow: false } }).required(),
  password: Joi.string().min(6).required(),
})

export const registerSchema = Joi.object({
  email: Joi.string().email({ tlds: { allow: false } }).required(),
  password: newPassword.required(),
  name: Joi.string().min(2).required(),
  role: userRole.default('viewer'),
})

export const updateRoleSchema = Joi.object({
  role: userRole.required(),
})

export const changePasswordSchema = Joi.object({
  current_password: Joi.string().required(),
  new_password: newPassword.required(),
})

export const resetPasswordSchema = Joi.object({
  password: newPassword.required(),
})

// ============================================
// FAMILY MEMBER VALIDATION SCHEMAS
// ============================================

export const createFamilyMemberSchema = Joi.object({
  name: Joi.string().min(2).required(),
  birth_year: Joi.number().integer().min(1800).max(new Date().getFullYear()).allow(null),
  death_year: Joi.number().integer().min(1800).allow(null),
  birth_place: Joi.string().max(255).allow(null, ''),
  occupation: Joi.string().max(255).allow(null, ''),
  short_bio: Joi.string().max(1000).allow(null, ''),
})

export const updateFamilyMemberSchema = Joi.object({
  name: Joi.string().min(2),
  birth_year: Joi.number().integer().min(1800).max(new Date().getFullYear()).allow(null),
  death_year: Joi.number().integer().min(1800).allow(null),
  birth_place: Joi.string().max(255).allow(null, ''),
  occupation: Joi.string().max(255).allow(null, ''),
  short_bio: Joi.string().max(1000).allow(null, ''),
}).min(1)

export const createRelationshipSchema = Joi.object({
  related_member_id: Joi.number().integer().required(),
  relationship_type: Joi.string().valid(...RELATIONSHIP_TYPES).required(),
})

// ============================================
// ARTICLE VALIDATION SCHEMAS
// ============================================

export const createArticleSchema = Joi.object({
  family_member_id: Joi.number().integer().required(),
  language: languageCode.default('sr'),
  content: Joi.string().allow(''), // Falls back to the chosen template when empty
  template_type: Joi.string(),
})

export const updateArticleSchema = Joi.object({
  content: Joi.string().required(),
})

export const translationParamsSchema = Joi.object({
  id: Joi.number().integer().required(),
  language: languageCode.required(),
})

// ============================================
// VALIDATION MIDDLEWARE FACTORY
// ============================================

/**
 * Creates validation middleware for a given schema
 * @param {Joi.Schema} schema - Joi validation schema
 * @param {string} source - Where to validate ('body', 'query', 'params')
 * @returns {Function} Express middleware
 */
export const validate = (schema, source = 'body') => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[source], {
      abortEarly: false,
      stripUnknown: true,
    })

    if (error) {
      error.isJoi = true
      return next(error)
    }

    // Replace request data with validated data
    req[source] = value
    next()
  }
}
