/**
 * Interface text in the visitor's language
 *
 * Each language file holds the same keys; a missing one falls back to English.
 * Text with a count has one form per plural category, e.g. { one, few, other }.
 */

import { ref, watchEffect } from 'vue'
import en from './en'
import sr from './sr'
import fr from './fr'
import de from './de'
import sv from './sv'
import it from './it'
import es from './es'
import sq from './sq'
import tr from './tr'

const MESSAGES = { en, sr, fr, de, sv, it, es, sq, tr }

// For dates and plurals. Serbo-Croatian is written in Latin script here.
const LOCALES = { en: 'en-GB', sr: 'sr-Latn' }

/** Current language code; shared with the language store */
export const language = ref(localStorage.getItem('language') || 'sr')

/** Locale name for Intl and toLocale… functions */
export const locale = () => LOCALES[language.value] || language.value

/**
 * Get interface text in the current language
 * @param {string} key - Name in the language files
 * @param {Object} params - Values for {placeholders}; `n` also picks the plural form
 * @returns {string} Text, or '' for an empty key
 */
export function t(key, params = {}) {
  if (!key) return ''
  let text = MESSAGES[language.value]?.[key] ?? en[key] ?? key
  if (typeof text === 'object') {
    text = text[new Intl.PluralRules(locale()).select(params.n)] ?? text.other
  }
  return text.replace(/\{(\w+)\}/g, (match, name) => params[name] ?? match)
}

// Tells browsers and screen readers which language the page is in
watchEffect(() => {
  document.documentElement.lang = language.value
})
