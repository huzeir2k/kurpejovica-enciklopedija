<script setup>
/**
 * A family member's page: infobox, biography, photos, relatives and categories
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { t } from '@/i18n'
import { familyService } from '@/services/familyService'
import { articleService } from '@/services/articleService'
import api from '@/services/api'
import { useAuthStore } from '@/stores/auth'
import { useLanguageStore } from '@/stores/language'
import { formatDate, lifeYears } from '@/utils/format'
import { imageUrl } from '@/utils/imageUrl'
import { relationshipLabel } from '@/utils/relationshipLabel'
import PageHeader from '@/components/PageHeader.vue'
import LoadingSpinner from '@/components/LoadingSpinner.vue'
import ImageGallery from '@/components/ImageGallery.vue'
import WikiContent from '@/components/WikiContent.vue'
import CategoryBar from '@/components/CategoryBar.vue'

const route = useRoute()
const authStore = useAuthStore()
const languageStore = useLanguageStore()

const member = ref(null)
const article = ref(null)
const images = ref([])
const loading = ref(true)

const portrait = computed(() => images.value[0])
const years = computed(() => lifeYears(member.value))

/** Close family goes in the infobox, everyone else under "See also" */
const family = computed(() => {
  const related = (type) => member.value.relationships.filter((r) => r.relationship_type === type)
  return [
    { label: t('parents'), people: related('parent') },
    { label: t('spouse'), people: related('spouse') },
    { label: t('children'), people: related('child') },
    { label: t('siblings'), people: related('sibling') },
  ].filter(({ people }) => people.length)
})
const otherRelatives = computed(() =>
  member.value.relationships.filter(
    (r) => !['parent', 'spouse', 'child', 'sibling'].includes(r.relationship_type)
  )
)

const born = computed(() => [member.value.birth_year, member.value.birth_place].filter(Boolean).join(', '))
const hasInfobox = computed(() =>
  portrait.value || born.value || member.value.death_year || member.value.occupation || family.value.length
)

const extraHeadings = computed(() => [
  ...(images.value.length > 1 ? [{ id: 'photos', text: t('photos') }] : []),
  ...(otherRelatives.value.length ? [{ id: 'see-also', text: t('seeAlso') }] : []),
])

const categories = computed(() => {
  const { birth_year, death_year, birth_place, occupation } = member.value
  return [
    birth_year && { label: t('births', { value: birth_year }), to: { path: '/people', query: { born: birth_year } } },
    death_year && { label: t('deaths', { value: death_year }), to: { path: '/people', query: { died: death_year } } },
    birth_place && { label: t('peopleFrom', { value: birth_place }), to: { path: '/people', query: { from: birth_place } } },
    occupation && { label: occupation, to: { path: '/people', query: { occupation } } },
  ].filter(Boolean)
})

const lastEdited = computed(() =>
  [member.value.updated_at, article.value?.updated_at].filter(Boolean).sort().at(-1)
)

/** The summary usually starts with the name, which the opening line already shows */
const summary = computed(() => {
  const { name, short_bio, occupation } = member.value
  if (!short_bio) return occupation || ''
  return short_bio.startsWith(name) ? short_bio.slice(name.length).trim() : short_bio
})
const summaryFollowsName = computed(() => member.value.short_bio?.startsWith(member.value.name))

/**
 * Load the biography in the reader's language
 */
async function fetchArticle() {
  try {
    article.value = await articleService.getArticle(route.params.id, languageStore.currentLanguage)
  } catch (error) {
    if (error.response?.status !== 404) console.error('Error loading biography:', error)
    article.value = null
  }
}

async function fetchImages() {
  try {
    const response = await api.get(`/images/member/${route.params.id}`)
    images.value = response.data.images || []
  } catch (error) {
    console.error('Failed to load images:', error)
  }
}

onMounted(async () => {
  try {
    const loaded = await familyService.getFamilyMember(route.params.id)
    await Promise.all([fetchArticle(), fetchImages()])
    member.value = loaded
  } catch (error) {
    if (error.response?.status !== 404) console.error('Error loading family member:', error)
  } finally {
    loading.value = false
  }

  // A shared link may point at a section, which only exists now
  await nextTick()
  if (route.hash) document.getElementById(decodeURIComponent(route.hash.slice(1)))?.scrollIntoView()
})

watch(() => languageStore.currentLanguage, fetchArticle)
</script>

<template>
  <LoadingSpinner v-if="loading" />

  <div v-else-if="member" class="family-member-page">
    <PageHeader :title="member.name" :subtitle="t('tagline')" />

    <p v-if="article?.is_fallback" class="hatnote fallback-note">
      {{ t('notTranslated', {
        wanted: languageStore.getLanguageName(languageStore.currentLanguage),
        shown: languageStore.getLanguageName(article.language),
      }) }}
    </p>

    <aside v-if="hasInfobox" class="infobox">
      <div class="infobox-title">{{ member.name }}</div>
      <div v-if="portrait" class="infobox-portrait">
        <img :src="imageUrl(portrait)" :alt="portrait.alt_text || member.name" />
        <div v-if="portrait.caption" class="image-caption">{{ portrait.caption }}</div>
      </div>
      <table>
        <tbody>
          <tr v-if="born"><th scope="row">{{ t('born') }}</th><td>{{ born }}</td></tr>
          <tr v-if="member.death_year"><th scope="row">{{ t('died') }}</th><td>{{ member.death_year }}</td></tr>
          <tr v-if="member.occupation"><th scope="row">{{ t('occupation') }}</th><td>{{ member.occupation }}</td></tr>
          <tr v-for="{ label, people } in family" :key="label">
            <th scope="row">{{ label }}</th>
            <td>
              <div v-for="person in people" :key="person.relationship_id">
                <RouterLink :to="`/member/${person.id}`">{{ person.name }}</RouterLink>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </aside>

    <WikiContent :source="article?.content" :language="article?.language" :extra-headings="extraHeadings">
      <template #lead="{ opening }">
        <!-- Skipped when the biography has an opening line of its own -->
        <p v-if="!opening.startsWith(member.name)" class="lead">
          <strong>{{ member.name }}</strong>{{ years && ` (${years})` }}<template v-if="summary">{{ summaryFollowsName ? ' ' : ' – ' }}{{ summary }}</template>
        </p>
        <p v-if="!article" class="empty-state">
          {{ t('noBiography') }}
          <RouterLink v-if="authStore.isAdmin" :to="{ path: '/admin/biographies', query: { member: member.id } }">
            {{ t('writeOne') }}
          </RouterLink>
        </p>
      </template>

      <template v-if="images.length > 1">
        <h2 id="photos">{{ t('photos') }}</h2>
        <ImageGallery :images="images" />
      </template>

      <template v-if="otherRelatives.length">
        <h2 id="see-also">{{ t('seeAlso') }}</h2>
        <ul class="see-also-list">
          <li v-for="person in otherRelatives" :key="person.relationship_id">
            <RouterLink :to="`/member/${person.id}`">{{ person.name }}</RouterLink>
            ({{ relationshipLabel(person.relationship_type) }})
          </li>
        </ul>
      </template>
    </WikiContent>

    <CategoryBar :categories="categories" />
    <p class="last-edited">{{ t('lastEdited', { date: formatDate(lastEdited) }) }}</p>
  </div>

  <template v-else>
    <PageHeader :title="t('pageNotFound')" />
    <p>{{ t('personNotFound') }} <RouterLink to="/people">{{ t('allPeople') }}</RouterLink></p>
  </template>
</template>
