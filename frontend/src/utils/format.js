import { locale, t } from '@/i18n'

/** Format a date as "19 December 2026" */
export function formatDate(value) {
  const date = new Date(value)
  // Some browsers lack some languages (Chrome has no Albanian) and would use English month names
  if (!Intl.DateTimeFormat.supportedLocalesOf(locale()).length) {
    return [date.getDate(), date.getMonth() + 1, date.getFullYear()].join('.')
  }
  return date.toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })
}

/** Format a date and time as "14:05, 19 December 2026" */
export function formatDateTime(value) {
  const time = new Date(value).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })
  return `${time}, ${formatDate(value)}`
}

/**
 * Format the years of a person's life
 * A missing death year may mean "not recorded", so it never says "living"
 */
export function lifeYears({ birth_year: born, death_year: died }) {
  if (born && died) return `${born}–${died}`
  if (born) return t('yearsBorn', { year: born })
  if (died) return t('yearsDied', { year: died })
  return ''
}
