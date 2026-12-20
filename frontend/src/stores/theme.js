/**
 * Theme Store
 *
 * index.html sets the starting theme: the visitor's last choice, or else their
 * system setting.
 */

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export const useThemeStore = defineStore('theme', () => {
  const theme = ref(document.documentElement.dataset.theme)
  const isDark = computed(() => theme.value === 'dark')

  function toggle() {
    theme.value = isDark.value ? 'light' : 'dark'
    document.documentElement.dataset.theme = theme.value
    localStorage.setItem('theme', theme.value)
  }

  return { isDark, toggle }
})
