import { API_BASE_URL } from '@/services/api'

/**
 * Build the full address of an uploaded image
 *
 * The API returns paths such as /images/photo.jpg, which live on the API's
 * origin rather than the site's.
 * @param {Object} image - Image object with a url
 * @returns {string} Absolute URL
 */
export function imageUrl(image) {
  return new URL(image.url, new URL(API_BASE_URL, window.location.origin)).href
}
