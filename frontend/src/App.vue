<script setup>
/**
 * Page frame: sidebar, personal links, page tabs, search box and footer
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { t } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { useLanguageStore } from '@/stores/language'
import { useThemeStore } from '@/stores/theme'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const languageStore = useLanguageStore()
const themeStore = useThemeStore()

const menuOpen = ref(false)
const searchText = ref('')

/** Tabs for reading, editing and history; only people and articles have them */
const views = computed(() => {
  const { kind, view } = route.meta
  if (!kind) return []
  const base = `/${kind === 'member' ? 'member' : 'articles'}/${route.params.id}`
  const mayEdit = kind === 'member' ? authStore.canEdit : authStore.isAdmin
  return [
    { label: t('read'), to: base, active: view === 'read', show: true },
    { label: t('edit'), to: `${base}/edit`, active: view === 'edit', show: mayEdit },
    { label: t('viewHistory'), to: `${base}/history`, active: view === 'history', show: authStore.isAuthenticated },
  ].filter((tab) => tab.show)
})

const pageLink = computed(() => (views.value.length ? views.value[0].to : route.fullPath))

function search() {
  const q = searchText.value.trim()
  router.push({ path: '/search', query: q ? { q } : {} })
  searchText.value = ''
}

async function logout() {
  await authStore.logout()
  if (route.meta.requiresAuth) router.push('/')
}

watch(() => route.fullPath, () => {
  menuOpen.value = false
})

/**
 * Restore the signed-in user and pick a language
 */
onMounted(async () => {
  await Promise.all([
    authStore.fetchCurrentUser(),
    languageStore.initializeLanguage(),
  ])
})
</script>

<template>
  <div class="app">
    <a class="skip-link" href="#main-content">{{ t('skipToContent') }}</a>

    <div class="sidebar">
      <RouterLink to="/" class="logo">
        <img src="/logo.svg" alt="" />
        <span>Kurpejovica <small>Enciklopedija</small></span>
      </RouterLink>
      <button type="button" class="menu-toggle" :aria-expanded="menuOpen" @click="menuOpen = !menuOpen">
        {{ t('menu') }}
      </button>

      <nav :class="{ open: menuOpen }" :aria-label="t('navigation')">
        <h2>{{ t('navigation') }}</h2>
        <ul>
          <li><RouterLink to="/">{{ t('mainPage') }}</RouterLink></li>
          <li><RouterLink to="/people">{{ t('people') }}</RouterLink></li>
          <li><RouterLink to="/articles">{{ t('articles') }}</RouterLink></li>
          <li><RouterLink to="/random">{{ t('randomPage') }}</RouterLink></li>
        </ul>

        <template v-if="authStore.canEdit">
          <h2>{{ t('tools') }}</h2>
          <ul>
            <li><RouterLink to="/family">{{ t('familyManagement') }}</RouterLink></li>
            <template v-if="authStore.isAdmin">
              <li><RouterLink to="/admin/biographies">{{ t('biographies') }}</RouterLink></li>
              <li><RouterLink to="/admin/articles">{{ t('manageArticles') }}</RouterLink></li>
              <li><RouterLink to="/admin">{{ t('users') }}</RouterLink></li>
            </template>
          </ul>
        </template>

        <h2>{{ t('languages') }}</h2>
        <ul class="languages">
          <li v-for="lang in languageStore.getAvailableLanguages()" :key="lang.code">
            <button
              type="button"
              :lang="lang.code"
              :class="['link-button', { current: lang.code === languageStore.currentLanguage }]"
              :aria-pressed="lang.code === languageStore.currentLanguage"
              @click="languageStore.setLanguage(lang.code)"
            >{{ lang.nativeName }}</button>
          </li>
        </ul>
      </nav>
    </div>

    <header class="site-header">
      <div class="personal-links">
        <button type="button" class="link-button theme-toggle" @click="themeStore.toggle()">
          {{ t(themeStore.isDark ? 'lightMode' : 'darkMode') }}
        </button>
        <template v-if="authStore.isAuthenticated">
          <span class="user-name">{{ authStore.user.name }}</span>
          <button type="button" class="link-button" @click="logout">{{ t('logOut') }}</button>
        </template>
        <RouterLink v-else to="/login">{{ t('logIn') }}</RouterLink>
      </div>

      <div class="header-bar">
        <ul class="page-tabs">
          <li class="active">
            <RouterLink :to="pageLink">{{ t(route.meta.tab) }}</RouterLink>
          </li>
        </ul>
        <ul class="page-tabs page-views">
          <li v-for="tab in views" :key="tab.label" :class="{ active: tab.active }">
            <RouterLink :to="tab.to">{{ tab.label }}</RouterLink>
          </li>
        </ul>
        <form class="site-search" role="search" @submit.prevent="search">
          <input v-model="searchText" type="search" :aria-label="t('search')" :placeholder="t('searchSite')" />
          <button type="submit">{{ t('search') }}</button>
        </form>
      </div>
    </header>

    <main id="main-content" class="content" tabindex="-1">
      <!-- Keyed by path so moving between members reloads the page component -->
      <RouterView :key="$route.path" />
    </main>

    <footer class="footer">
      {{ t('footer') }}
    </footer>
  </div>
</template>
