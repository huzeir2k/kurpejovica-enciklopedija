/**
 * Vue Router Configuration
 *
 * Route meta:
 * - tab: name of the page's first tab, as a key in the language files
 * - kind ('member' | 'article') and view ('read' | 'edit' | 'history'):
 *   pages with Read / Edit / View history tabs
 * - requiresEdit, requiresAdmin: who may open the page
 *
 * The encyclopedia is for the family only: every page except /login needs an account.
 */

import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { familyService } from '@/services/familyService'
import generalArticleService from '@/services/generalArticleService'

/**
 * The page to open after logging in: the one asked for, if it is on this site
 */
export function afterLogin({ query: { redirect } }) {
  return typeof redirect === 'string' && /^\/(?!\/)/.test(redirect) ? redirect : '/'
}

/**
 * Pick any person or article, other than the page being left
 */
async function randomPage(to, from) {
  try {
    const [{ members }, { articles }] = await Promise.all([
      familyService.getAllFamilyMembers(),
      generalArticleService.getArticles(),
    ])
    const paths = [
      ...members.map(({ id }) => `/member/${id}`),
      ...articles.map(({ id }) => `/articles/${id}`),
    ].filter((path) => path !== from.path)
    return paths[Math.floor(Math.random() * paths.length)] || '/'
  } catch (error) {
    console.error('Error choosing a random page:', error)
    return '/'
  }
}

const routes = [
  {
    path: '/',
    name: 'Home',
    component: () => import('@/pages/HomePage.vue'),
    meta: { tab: 'mainPage' },
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/pages/LoginPage.vue'),
    meta: { tab: 'specialPage' },
  },
  {
    path: '/password',
    name: 'ChangePassword',
    component: () => import('@/pages/ChangePasswordPage.vue'),
    meta: { tab: 'specialPage' },
  },
  {
    path: '/people',
    name: 'People',
    component: () => import('@/pages/PeoplePage.vue'),
    meta: { tab: 'category' },
  },
  {
    path: '/random',
    name: 'Random',
    beforeEnter: randomPage,
    component: () => import('@/pages/HomePage.vue'),
  },
  {
    path: '/member/:id',
    name: 'FamilyMember',
    component: () => import('@/pages/FamilyMemberPage.vue'),
    meta: { tab: 'person', kind: 'member', view: 'read' },
  },
  {
    path: '/member/:id/edit',
    name: 'EditMember',
    component: () => import('@/pages/EditMemberPage.vue'),
    meta: { tab: 'person', kind: 'member', view: 'edit', requiresEdit: true },
  },
  {
    path: '/member/:id/history',
    name: 'MemberHistory',
    component: () => import('@/pages/HistoryPage.vue'),
    meta: { tab: 'person', kind: 'member', view: 'history' },
  },
  {
    path: '/family',
    name: 'FamilyManagement',
    component: () => import('@/pages/FamilyManagementPage.vue'),
    meta: { tab: 'specialPage', requiresEdit: true },
  },
  {
    path: '/search',
    name: 'Search',
    component: () => import('@/pages/SearchPage.vue'),
    meta: { tab: 'specialPage' },
  },
  {
    path: '/admin',
    name: 'Admin',
    component: () => import('@/pages/AdminPage.vue'),
    meta: { tab: 'specialPage', requiresAdmin: true },
  },
  {
    path: '/articles',
    name: 'ArticlesList',
    component: () => import('@/pages/ArticlesListPage.vue'),
    meta: { tab: 'category' },
  },
  {
    path: '/articles/:id',
    name: 'Article',
    component: () => import('@/pages/ArticlePage.vue'),
    meta: { tab: 'article', kind: 'article', view: 'read' },
  },
  {
    path: '/articles/:id/edit',
    name: 'EditArticle',
    component: () => import('@/pages/ArticlePage.vue'),
    meta: { tab: 'article', kind: 'article', view: 'edit', requiresAdmin: true },
  },
  {
    path: '/articles/:id/history',
    name: 'ArticleHistory',
    component: () => import('@/pages/HistoryPage.vue'),
    meta: { tab: 'article', kind: 'article', view: 'history' },
  },
  {
    path: '/admin/articles',
    name: 'AdminArticles',
    component: () => import('@/pages/AdminArticlePage.vue'),
    meta: { tab: 'specialPage', requiresAdmin: true },
  },
  {
    path: '/admin/biographies',
    name: 'AdminBiographies',
    component: () => import('@/pages/ArticleEditorPage.vue'),
    meta: { tab: 'specialPage', requiresAdmin: true },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    const target = to.hash && document.getElementById(decodeURIComponent(to.hash.slice(1)))
    return target ? { el: target } : { top: 0 }
  },
})

/**
 * Send visitors to the login page, and back to where they were going afterwards
 */
router.beforeEach(async (to) => {
  const authStore = useAuthStore()

  // On a fresh load the user has not been restored from the saved token yet
  await authStore.fetchCurrentUser()

  if (to.name === 'Login') {
    return authStore.isAuthenticated ? afterLogin(to) : true
  }
  if (!authStore.isAuthenticated) {
    return { name: 'Login', query: to.fullPath === '/' ? {} : { redirect: to.fullPath } }
  }
  if (to.meta.requiresAdmin && !authStore.isAdmin) return '/'
  if (to.meta.requiresEdit && !authStore.canEdit) return '/'
})

export default router
