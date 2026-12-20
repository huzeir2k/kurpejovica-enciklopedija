<script setup>
/**
 * Everyone in the encyclopedia, or the people in one category
 * Categories come from the address: ?born=1950, ?died=2020, ?from=Rožaje, ?occupation=Teacher
 */
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { familyService } from '@/services/familyService'
import { lifeYears } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'
import AlertMessage from '@/components/AlertMessage.vue'
import LoadingSpinner from '@/components/LoadingSpinner.vue'
import LetterColumns from '@/components/LetterColumns.vue'

const CATEGORIES = {
  born: { field: 'birth_year', title: (value) => `${value} births` },
  died: { field: 'death_year', title: (value) => `${value} deaths` },
  from: { field: 'birth_place', title: (value) => `People from ${value}` },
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
const title = computed(() => (category.value ? `Category: ${category.value.title(category.value.value)}` : 'People'))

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
    error.value = 'Failed to load the list of people'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="people-page">
    <PageHeader :title="title" />
    <p v-if="category"><RouterLink to="/people">← Everyone in the encyclopedia</RouterLink></p>

    <LoadingSpinner v-if="loading" />
    <AlertMessage v-else-if="error" type="error" :message="error" :dismissible="false" />
    <p v-else-if="!items.length" class="empty-state">There is nobody here yet.</p>
    <template v-else>
      <p>{{ items.length === 1 ? 'There is 1 person' : `There are ${items.length} people` }} in this list.</p>
      <LetterColumns :items="items" />
    </template>
  </div>
</template>
