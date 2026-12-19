/**
 * Turn a stored relationship type into readable text
 *
 * @param {string} type - e.g. 'brother_in_law' or 'nephew_or_niece'
 * @returns {string} e.g. 'brother-in-law' or 'nephew or niece'
 */
export function relationshipLabel(type) {
  return type.replace(/_in_law$/, '-in-law').replaceAll('_', ' ')
}
