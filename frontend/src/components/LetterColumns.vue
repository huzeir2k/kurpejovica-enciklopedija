<script setup>
/**
 * Alphabetical list in columns, as on a wiki's category pages
 */
import { computed } from 'vue'

const props = defineProps({
  /** [{ id, label, to, note }] */
  items: {
    type: Array,
    required: true,
  },
})

const groups = computed(() => {
  const collator = new Intl.Collator('hr')
  const byLetter = new Map()
  for (const item of [...props.items].sort((a, b) => collator.compare(a.label, b.label))) {
    const letter = item.label.trim().charAt(0).toUpperCase()
    byLetter.set(letter, [...(byLetter.get(letter) || []), item])
  }
  return [...byLetter]
})
</script>

<template>
  <div class="letter-columns">
    <div v-for="[letter, group] in groups" :key="letter" class="letter-group">
      <h3>{{ letter }}</h3>
      <ul>
        <li v-for="item in group" :key="item.id">
          <RouterLink :to="item.to">{{ item.label }}</RouterLink>
          <span v-if="item.note" class="years">{{ ' ' }}({{ item.note }})</span>
        </li>
      </ul>
    </div>
  </div>
</template>
