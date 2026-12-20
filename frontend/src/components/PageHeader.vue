<script setup>
/**
 * Page title, also used as the browser tab's title
 */
import { watchEffect } from 'vue'

const props = defineProps({
  title: {
    type: String,
    required: true,
  },
  subtitle: {
    type: String,
    default: '',
  },
})

watchEffect(() => {
  document.title = `${props.title} – Kurpejovica Enciklopedija`
})
</script>

<template>
  <h1>{{ title }}</h1>
  <p v-if="subtitle" class="tagline">{{ subtitle }}</p>
</template>
