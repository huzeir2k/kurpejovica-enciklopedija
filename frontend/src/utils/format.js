/** Format a date as "19 December 2026" */
export function formatDate(value) {
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}

/** Format a date and time as "14:05, 19 December 2026" */
export function formatDateTime(value) {
  const time = new Date(value).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  return `${time}, ${formatDate(value)}`
}

/**
 * Format the years of a person's life
 * A missing death year may mean "not recorded", so it never says "living"
 */
export function lifeYears({ birth_year: born, death_year: died }) {
  if (born && died) return `${born}–${died}`
  if (born) return `born ${born}`
  if (died) return `died ${died}`
  return ''
}
