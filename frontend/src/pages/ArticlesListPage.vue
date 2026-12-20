<script setup>
/**
 * All general articles by category, or one category (?category=History)
 */
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import generalArticleService from '@/services/generalArticleService'
import PageHeader from '@/components/PageHeader.vue'
import AlertMessage from '@/components/AlertMessage.vue'
import LoadingSpinner from '@/components/LoadingSpinner.vue'
import LetterColumns from '@/components/LetterColumns.vue'

const route = useRoute()
const articles = ref([])
const loading = ref(true)
const error = ref('')

const categories = computed(() =>
  [...new Set(articles.value.map((article) => article.category).filter(Boolean))].sort()
)
const items = computed(() =>
  articles.value
    .filter((article) => !route.query.category || article.category === route.query.category)
    .map((article) => ({ id: article.id, label: article.title, to: `/articles/${article.id}` }))
)

onMounted(async () => {
  try {
    const response = await generalArticleService.getArticles()
    articles.value = response.articles || []
  } catch {
    error.value = 'Failed to load articles'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="articles-list-page">
    <PageHeader :title="route.query.category ? `Category: ${route.query.category}` : 'Articles'" />
    <p v-if="route.query.category"><RouterLink to="/articles">← All articles</RouterLink></p>

    <LoadingSpinner v-if="loading" />
    <AlertMessage v-else-if="error" type="error" :message="error" :dismissible="false" />
    <p v-else-if="!items.length" class="empty-state">There are no articles here yet.</p>
    <template v-else>
      <LetterColumns :items="items" />
      <template v-if="!route.query.category && categories.length">
        <h2>Categories</h2>
        <ul>
          <li v-for="category in categories" :key="category">
            <RouterLink :to="{ path: '/articles', query: { category } }">{{ category }}</RouterLink>
          </li>
        </ul>
      </template>
    </template>
  </div>
</template>
