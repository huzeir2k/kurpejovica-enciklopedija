<script setup>
/**
 * Everyone in the encyclopedia, or the people in one category
 * Categories come from the address: ?born=1950, ?died=2020, ?from=Rožaje, ?occupation=Teacher
 */
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { t } from '@/i18n'
import { familyService } from '@/services/familyService'
import { lifeYears } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'
import AlertMessage from '@/components/AlertMessage.vue'
import LoadingSpinner from '@/components/LoadingSpinner.vue'
import LetterColumns from '@/components/LetterColumns.vue'

const CATEGORIES = {
  born: { field: 'birth_year', title: (value) => t('births', { value }) },
  died: { field: 'death_year', title: (value) => t('deaths', { value }) },
  from: { field: 'birth_place', title: (value) => t('peopleFrom', { value }) },
  occupation: { field: 'occupation', title: (value) => value },
}

const route = useRoute()
const members = ref([])
const loading = ref(true)
const error = ref('')

const category = computed(() => {
  const key = Object.keys(CATEGORIES).find((name) => route.query[name])
  return key && { ...CATEGORIES[key], value: route.query[key] }
})
const title = computed(() => (category.value
    ? t('categoryTitle', { name: category.value.title(category.value.value) })
    : t('people')))

const items = computed(() =>
  members.value
    .filter((member) => !category.value || String(member[category.value.field]) === category.value.value)
    .map((member) => ({
      id: member.id,
      label: member.name,
      to: `/member/${member.id}`,
      note: lifeYears(member),
    }))
)

onMounted(async () => {
  try {
    const response = await familyService.getAllFamilyMembers()
    members.value = response.members || []
  } catch (err) {
    console.error('Error loading people:', err)
    error.value = 'peopleError'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="people-page">
    <PageHeader :title="title" />
    <p v-if="category"><RouterLink to="/people">← {{ t('allPeople') }}</RouterLink></p>

    <LoadingSpinner v-if="loading" />
    <AlertMessage v-else-if="error" type="error" :message="t(error)" :dismissible="false" />
    <p v-else-if="!items.length" class="empty-state">{{ t('noPeople') }}</p>
    <template v-else>
      <p>{{ t('inList', { count: t('peopleCount', { n: items.length }) }) }}</p>
      <LetterColumns :items="items" />
    </template>
  </div>
</template>
