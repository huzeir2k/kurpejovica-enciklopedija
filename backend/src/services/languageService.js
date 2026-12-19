/**
 * Language Service
 *
 * The languages the encyclopedia can be written in.
 * Translations are written by hand; no external service is used.
 */

/**
 * Get list of supported languages
 * @returns {Array} Array of language objects
 */
export const getSupportedLanguages = () => {
  return [
    { code: 'sr', name: 'Serbo-Croatian', nativeName: 'Srpski/Hrvatski' },
    { code: 'en', name: 'English', nativeName: 'English' },
    { code: 'fr', name: 'French', nativeName: 'Français' },
    { code: 'de', name: 'German', nativeName: 'Deutsch' },
    { code: 'sv', name: 'Swedish', nativeName: 'Svenska' },
    { code: 'it', name: 'Italian', nativeName: 'Italiano' },
    { code: 'es', name: 'Spanish', nativeName: 'Español' },
    { code: 'sq', name: 'Albanian', nativeName: 'Shqip' },
    { code: 'tr', name: 'Turkish', nativeName: 'Türkçe' },
  ]
}
