<script setup>
/**
 * Edit history of a person's page or a general article
 */
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { t } from '@/i18n'
import api from '@/services/api'
import { useLanguageStore } from '@/stores/language'
import { formatDateTime } from '@/utils/format'
import { changedLines } from '@/utils/lineDiff'
import { relationshipLabel } from '@/utils/relationshipLabel'
import PageHeader from '@/components/PageHeader.vue'
import AlertMessage from '@/components/AlertMessage.vue'
import LoadingSpinner from '@/components/LoadingSpinner.vue'

const route = useRoute()
const languageStore = useLanguageStore()

const title = ref('')
const history = ref([])
const loading = ref(true)
const error = ref('')

/** Say in words what an entry did */
function describe({ subject, action, language, relative, changes }) {
  if (action === 'updated' && ['details', 'article'].includes(subject)) {
    const fields = changes.map(({ field }) => t(`field.${field}`)).join(', ')
    return t('did.fields', { fields })
  }
  const name = relative &&
    `${relative.name || t('deletedPerson')} (${relationshipLabel(relative.relationship_type)})`
  return t(`did.${subject}.${action}`, {
    name,
    language: languageStore.getLanguageName(language),
  })
}

onMounted(async () => {
  const pages = route.meta.kind === 'member' ? 'family-members' : 'general-articles'
  try {
    const { data } = await api.get(`/${pages}/${route.params.id}/history`)
    title.value = data.title
    history.value = data.history
  } catch (err) {
    error.value = err.response?.status === 404 ? 'historyMissing' : 'historyError'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="history-page">
    <PageHeader :title="title ? t('historyTitle', { title }) : t('pageHistory')" />
    <LoadingSpinner v-if="loading" />
    <AlertMessage v-else-if="error" type="error" :message="t(error)" :dismissible="false" />
    <p v-else-if="!history.length" class="empty-state">{{ t('noHistory') }}</p>

    <template v-else>
      <p>{{ t('historyNote') }}</p>
      <ul class="history-list">
        <li v-for="entry in history" :key="entry.id">
          {{ formatDateTime(entry.created_at) }} –
          <strong>{{ entry.user_name || t('unknownEditor') }}</strong>:
          {{ describe(entry) }}

          <details v-if="entry.changes.length">
            <summary>{{ t('showChanges') }}</summary>
            <div v-for="{ field, before, after } in entry.changes" :key="field" class="change">
              <h3>{{ t(`field.${field}`) }}</h3>
              <p
                v-for="(line, i) in changedLines(String(before ?? ''), String(after ?? ''))"
                :key="i"
                :class="['diff-line', `diff-${line.type}`]"
              >{{ line.text }}</p>
              <details v-if="field === 'content' && entry.action === 'updated'">
                <summary>{{ t('oldText') }}</summary>
                <pre class="old-text">{{ before }}</pre>
              </details>
            </div>
          </details>
        </li>
      </ul>
    </template>
  </div>
</template>
