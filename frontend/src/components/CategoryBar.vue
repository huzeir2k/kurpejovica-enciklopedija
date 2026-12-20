<script setup>
import { t } from '@/i18n'

/**
 * Links to the categories a page belongs to: [{ label, to }]
 */
defineProps({
  categories: {
    type: Array,
    required: true,
  },
})
</script>

<template>
  <div v-if="categories.length" class="categories">
    <strong>{{ t(categories.length === 1 ? 'category' : 'categories') }}:</strong>{{ ' ' }}
    <RouterLink v-for="category in categories" :key="category.label" :to="category.to">{{ category.label }}</RouterLink>
  </div>
</template>
