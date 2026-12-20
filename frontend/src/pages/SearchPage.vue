<script setup>
/**
 * Search people and articles; the search text is in the address (?q=)
 */
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { familyService } from '@/services/familyService'
import generalArticleService from '@/services/generalArticleService'
import { lifeYears } from '@/utils/format'
import { excerpt } from '@/utils/wikiContent'
import PageHeader from '@/components/PageHeader.vue'
import AlertMessage from '@/components/AlertMessage.vue'
import Button from '@/components/Button.vue'
import LoadingSpinner from '@/components/LoadingSpinner.vue'

const route = useRoute()
const router = useRouter()

const query = ref('')
const results = ref([])
const loading = ref(false)
const searched = ref('')
const error = ref('')

async function search(text) {
  error.value = ''
  if (text.trim().length < 2) {
    error.value = 'Please type at least two letters.'
    return
  }

  loading.value = true
  try {
    const [{ members }, { articles }] = await Promise.all([
      familyService.searchFamilyMembers(text),
      generalArticleService.getArticles(),
    ])
    // A newer search has started while this one was loading
    if (text !== route.query.q) return

    const wanted = text.toLowerCase()
    results.value = [
      ...members.map((member) => ({
        to: `/member/${member.id}`,
        title: member.name,
        note: lifeYears(member),
        text: member.short_bio || member.occupation || '',
      })),
      ...articles
        .filter(({ title, content }) =>
          title.toLowerCase().includes(wanted) || content.replace(/<[^>]*>/g, ' ').toLowerCase().includes(wanted)
        )
        .map((article) => ({
          to: `/articles/${article.id}`,
          title: article.title,
          note: article.category,
          text: excerpt(article.content),
        })),
    ]
    searched.value = text
  } catch (err) {
    console.error('Search error:', err)
    error.value = 'The search failed. Please try again.'
  } finally {
    loading.value = false
  }
}

watch(
  () => route.query.q,
  (text) => {
    query.value = text || ''
    results.value = []
    searched.value = ''
    error.value = ''
    if (text) search(text)
  },
  { immediate: true }
)

function submit() {
  const q = query.value.trim()
  router.push({ path: '/search', query: q ? { q } : {} })
}
</script>

<template>
  <div class="search-page">
    <PageHeader title="Search" />
    <form class="search-form" @submit.prevent="submit">
      <input id="search" v-model="query" type="search" aria-label="Search text" placeholder="Name or keywords" />
      <Button type="submit" variant="primary">Search</Button>
    </form>

    <LoadingSpinner v-if="loading" message="Searching..." />
    <AlertMessage v-else-if="error" type="error" :message="error" @dismiss="error = ''" />
    <template v-else-if="searched">
      <p class="results-count">
        Found {{ results.length }} result{{ results.length === 1 ? '' : 's' }} for “{{ searched }}”
      </p>
      <ul class="search-results">
        <li v-for="result in results" :key="result.to">
          <RouterLink :to="result.to">{{ result.title }}</RouterLink>
          <span v-if="result.note" class="years">{{ ' ' }}({{ result.note }})</span>
          <p>{{ result.text }}</p>
        </li>
      </ul>
    </template>
  </div>
</template>
