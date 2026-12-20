<script setup>
/**
 * Main page: a welcome, then panels leading into the encyclopedia
 */
import { computed, onMounted, ref } from 'vue'
import { t } from '@/i18n'
import api from '@/services/api'
import { familyService } from '@/services/familyService'
import generalArticleService from '@/services/generalArticleService'
import { formatDate, lifeYears } from '@/utils/format'
import { imageUrl } from '@/utils/imageUrl'
import { excerpt } from '@/utils/wikiContent'
import PageHeader from '@/components/PageHeader.vue'
import AlertMessage from '@/components/AlertMessage.vue'
import LoadingSpinner from '@/components/LoadingSpinner.vue'

const members = ref([])
const articles = ref([])
const featuredPerson = ref(null)
const featuredArticle = ref(null)
const portrait = ref(null)
const loading = ref(true)
const error = ref('')

const pickRandom = (list) => list[Math.floor(Math.random() * list.length)] || null

/** Newest changes among people and articles */
const recent = computed(() =>
  [
    ...members.value.map((m) => ({ to: `/member/${m.id}`, title: m.name, date: m.updated_at })),
    ...articles.value.map((a) => ({ to: `/articles/${a.id}`, title: a.title, date: a.updated_at })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6)
)

/** Years in which people were born, with how many */
const years = computed(() => {
  const counts = new Map()
  for (const { birth_year } of members.value) {
    if (birth_year) counts.set(birth_year, (counts.get(birth_year) || 0) + 1)
  }
  return [...counts].sort(([a], [b]) => a - b)
})

onMounted(async () => {
  try {
    const [people, texts] = await Promise.all([
      familyService.getAllFamilyMembers(),
      generalArticleService.getArticles(),
    ])
    members.value = people.members || []
    articles.value = texts.articles || []
    const described = members.value.filter((m) => m.short_bio)
    featuredPerson.value = pickRandom(described.length ? described : members.value)
    featuredArticle.value = pickRandom(articles.value)
  } catch (err) {
    console.error('Error loading main page:', err)
    error.value = 'homeError'
  } finally {
    loading.value = false
  }

  if (!featuredPerson.value) return
  try {
    const response = await api.get(`/images/member/${featuredPerson.value.id}`)
    portrait.value = response.data.images[0]
  } catch (err) {
    console.error('Failed to load the portrait:', err)
  }
})
</script>

<template>
  <div class="home-page">
    <div class="welcome">
      <PageHeader :title="t('welcome')" />
      <p>
        {{ t('intro') }}:
        <RouterLink to="/people">{{ t('peopleCount', { n: members.length }) }}</RouterLink> ·
        <RouterLink to="/articles">{{ t('articleCount', { n: articles.length }) }}</RouterLink>
      </p>
    </div>

    <LoadingSpinner v-if="loading" />
    <AlertMessage v-else-if="error" type="error" :message="t(error)" :dismissible="false" />

    <div v-else class="panels">
      <section class="panel">
        <h2>{{ t('featuredPerson') }}</h2>
        <div class="panel-body">
          <template v-if="featuredPerson">
            <img
              v-if="portrait"
              class="panel-portrait"
              :src="imageUrl(portrait)"
              :alt="portrait.alt_text || featuredPerson.name"
            />
            <p>
              <strong><RouterLink :to="`/member/${featuredPerson.id}`">{{ featuredPerson.name }}</RouterLink></strong>
              <template v-if="lifeYears(featuredPerson)"> ({{ lifeYears(featuredPerson) }})</template>
            </p>
            <p>{{ excerpt(featuredPerson.short_bio || featuredPerson.occupation, 500) }}</p>
          </template>
          <p v-else class="empty-state">{{ t('noPeople') }}</p>
          <p class="panel-more"><RouterLink to="/people">{{ t('allPeople') }}</RouterLink></p>
        </div>
      </section>

      <section class="panel">
        <h2>{{ t('recentChanges') }}</h2>
        <div class="panel-body">
          <ul v-if="recent.length">
            <li v-for="page in recent" :key="page.to">
              <RouterLink :to="page.to">{{ page.title }}</RouterLink>
              <span class="years">{{ ' ' }}({{ formatDate(page.date) }})</span>
            </li>
          </ul>
          <p v-else class="empty-state">{{ t('nothingWritten') }}</p>
        </div>
      </section>

      <section class="panel">
        <h2>{{ t('fromArticles') }}</h2>
        <div class="panel-body">
          <template v-if="featuredArticle">
            <p><strong><RouterLink :to="`/articles/${featuredArticle.id}`">{{ featuredArticle.title }}</RouterLink></strong></p>
            <p>{{ excerpt(featuredArticle.content, 500) }}</p>
          </template>
          <p v-else class="empty-state">{{ t('noArticles') }}</p>
          <p class="panel-more"><RouterLink to="/articles">{{ t('allArticles') }}</RouterLink></p>
        </div>
      </section>

      <section class="panel">
        <h2>{{ t('byBirthYear') }}</h2>
        <div class="panel-body">
          <p v-if="years.length">
            <template v-for="([year, count], i) in years" :key="year">
              {{ i ? ' · ' : '' }}<RouterLink :to="{ path: '/people', query: { born: year } }">{{ year }}</RouterLink>
              <span v-if="count > 1" class="years">{{ ' ' }}({{ count }})</span>
            </template>
          </p>
          <p v-else class="empty-state">{{ t('noBirthYears') }}</p>
        </div>
      </section>
    </div>
  </div>
</template>
