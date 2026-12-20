<script setup>
import { t } from '@/i18n'

defineProps({
  message: {
    type: String,
    default: '',
  },
  size: {
    type: String,
    default: 'medium',
    validator: (value) => ['small', 'medium', 'large'].includes(value),
  },
})
</script>

<template>
  <div :class="['loading-container', `size-${size}`]">
    <p>{{ message || t('loading') }}</p>
  </div>
</template>

<style scoped>
.loading-container {
  padding: 1rem 0;
  color: var(--text-muted);
}
</style>
