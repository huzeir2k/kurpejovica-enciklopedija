import { t } from '@/i18n'

/**
 * Turn a stored relationship type into readable text in the visitor's language
 *
 * @param {string} type - e.g. 'brother_in_law' or 'nephew_or_niece'
 * @returns {string} e.g. 'brother-in-law' or 'nephew or niece'
 */
export function relationshipLabel(type) {
  return t(`rel.${type}`)
}
