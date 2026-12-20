/**
 * Image Routes
 * 
 * Handle file uploads and image management for family members and articles.
 * Supports image metadata (captions, alt text, display sizing).
 * Each family member or article can have up to Image.MAX_IMAGES photos.
 */

import express from 'express'
import { authenticateToken, requireEditor } from '../middleware/auth.js'
import multer from 'multer'
import fs from 'fs'
import * as Image from '../models/Image.js'

const router = express.Router()

// Configure multer for image uploads
export const uploadDir = process.env.UPLOAD_DIR || 'uploads/images'
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true })
}

// Accepted image types and the extension each is stored under. The extension never
// comes from the uploaded filename, so nobody can get e.g. an .html file served.
const IMAGE_EXTENSIONS = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir)
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9)
    cb(null, uniqueSuffix + IMAGE_EXTENSIONS[file.mimetype])
  }
})

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
  fileFilter: (req, file, cb) => {
    if (Object.hasOwn(IMAGE_EXTENSIONS, file.mimetype)) {
      cb(null, true)
    } else {
      const error = new Error('Only JPEG, PNG, WebP and GIF images are allowed')
      error.status = 400
      cb(error)
    }
  }
})

/**
 * Upload image for a family member or article
 * POST /images/upload
 * 
 * Body:
 * - file: Image file (multipart form data)
 * - family_member_id: (optional) Family member ID
 * - article_id: (optional) General article ID
 * - caption: (optional) Image caption text
 * - alt_text: (optional) Alt text for accessibility
 * - description: (optional) Detailed description
 * - display_width: (optional) CSS width (default: 100%)
 * 
 * Note: Either family_member_id or article_id required
 * Responds 409 when that member or article already has the maximum number of photos
 */
router.post('/upload', authenticateToken, requireEditor, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' })
    }

    const { 
      family_member_id, 
      article_id,
      caption, 
      alt_text, 
      description, 
      display_width 
    } = req.body

    // Require at least one parent (family member or article)
    if (!family_member_id && !article_id) {
      fs.unlinkSync(req.file.path)
      return res.status(400).json({ error: 'Either family_member_id or article_id is required' })
    }

    const ownerIds = [family_member_id, article_id].filter(Boolean).map(Number)
    if (!ownerIds.every(id => Number.isInteger(id) && id > 0)) {
      fs.unlinkSync(req.file.path)
      return res.status(400).json({ error: 'family_member_id and article_id must be valid IDs' })
    }

    const imageData = {
      family_member_id: family_member_id ? Number(family_member_id) : null,
      article_id: article_id ? Number(article_id) : null,
      filename: req.file.filename,
      file_path: req.file.path,
      file_size: req.file.size,
      mime_type: req.file.mimetype,
      uploaded_by: req.user.id,
      caption: caption || null,
      alt_text: alt_text || null,
      description: description || null,
      display_width: display_width || '100%',
    }

    const image = await Image.createImage(imageData)

    res.status(201).json({
      message: 'Image uploaded successfully',
      image: {
        ...image,
        url: `/images/${image.filename}`,
      },
    })
  } catch (error) {
    // Clean up uploaded file on error
    if (req.file) {
      fs.unlinkSync(req.file.path)
    }
    next(error)
  }
})

/**
 * Get images for a family member
 * GET /images/member/:memberId
 * 
 * Returns all images for a family member
 */
router.get('/member/:memberId', async (req, res, next) => {
  try {
    const { memberId } = req.params

    const images = await Image.getImagesByMember(parseInt(memberId))

    res.json({
      family_member_id: parseInt(memberId),
      count: images.length,
      images: images.map(img => ({
        ...img,
        url: `/images/${img.filename}`,
      })),
    })
  } catch (error) {
    next(error)
  }
})

/**
 * Get images for an article
 * GET /images/article/:articleId
 * 
 * Returns all images for an article
 */
router.get('/article/:articleId', async (req, res, next) => {
  try {
    const { articleId } = req.params

    const images = await Image.getImagesByArticle(parseInt(articleId))

    res.json({
      article_id: parseInt(articleId),
      count: images.length,
      images: images.map(img => ({
        ...img,
        url: `/images/${img.filename}`,
      })),
    })
  } catch (error) {
    next(error)
  }
})

/**
 * Get primary image for a family member
 * GET /images/member/:memberId/primary
 */
router.get('/member/:memberId/primary', async (req, res, next) => {
  try {
    const { memberId } = req.params

    const image = await Image.getPrimaryImage(parseInt(memberId))

    if (!image) {
      return res.status(404).json({ error: 'No primary image found' })
    }

    res.json({
      ...image,
      url: `/images/${image.filename}`,
    })
  } catch (error) {
    next(error)
  }
})

/**
 * Update image metadata
 * PUT /images/:imageId
 * 
 * Body:
 * - caption: Image caption text
 * - alt_text: Alt text for accessibility
 * - description: Detailed description
 * - display_width: CSS width (e.g., "50%", "300px")
 * - is_primary: Whether this is primary image
 * - family_member_id: (required if setting as primary)
 */
router.put('/:imageId', authenticateToken, requireEditor, async (req, res, next) => {
  try {
    const { imageId } = req.params
    const { caption, alt_text, description, display_width, is_primary, family_member_id } = req.body

    const image = await Image.getImageById(parseInt(imageId))
    if (!image) {
      return res.status(404).json({ error: 'Image not found' })
    }

    // If setting as primary, need family_member_id
    if (is_primary && family_member_id) {
      if (image.family_member_id !== Number(family_member_id)) {
        return res.status(400).json({ error: 'This photo does not belong to that family member' })
      }
      const updated = await Image.setPrimaryImage(family_member_id, parseInt(imageId))
      return res.json({
        message: 'Image set as primary',
        image: {
          ...updated,
          url: `/images/${updated.filename}`,
        },
      })
    }

    // Update image metadata
    const updated = await Image.updateImage(parseInt(imageId), { 
      caption, 
      alt_text, 
      description, 
      display_width,
    })

    res.json({
      ...updated,
      url: `/images/${updated.filename}`,
    })
  } catch (error) {
    next(error)
  }
})

/**
 * Delete image
 * DELETE /images/:imageId
 */
router.delete('/:imageId', authenticateToken, requireEditor, async (req, res, next) => {
  try {
    const { imageId } = req.params

    const image = await Image.getImageById(parseInt(imageId))
    if (!image) {
      return res.status(404).json({ error: 'Image not found' })
    }

    // Delete file from disk
    if (fs.existsSync(image.file_path)) {
      fs.unlinkSync(image.file_path)
    }

    // Delete from database
    await Image.deleteImage(parseInt(imageId))

    res.json({ message: 'Image deleted successfully' })
  } catch (error) {
    next(error)
  }
})

export default router
