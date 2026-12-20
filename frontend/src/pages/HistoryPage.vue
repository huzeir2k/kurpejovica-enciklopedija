<script setup>
/**
 * Edit history of a person's page or a general article
 */
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import api from '@/services/api'
import { useLanguageStore } from '@/stores/language'
import { formatDateTime } from '@/utils/format'
import { changedLines } from '@/utils/lineDiff'
import { relationshipLabel } from '@/utils/relationshipLabel'
import PageHeader from '@/components/PageHeader.vue'
import AlertMessage from '@/components/AlertMessage.vue'
import LoadingSpinner from '@/components/LoadingSpinner.vue'

const FIELD_NAMES = {
  name: 'Name',
  birth_year: 'Birth year',
  death_year: 'Death year',
  birth_place: 'Birth place',
  occupation: 'Occupation',
  short_bio: 'Short biography',
  title: 'Title',
  category: 'Category',
  content: 'Text',
}

const route = useRoute()
const languageStore = useLanguageStore()

const title = ref('')
const history = ref([])
const loading = ref(true)
const error = ref('')

/** Say in words what an entry did, after the editor's name */
function describe({ subject, action, language, relative, changes }) {
  const fields = changes.map(({ field }) => FIELD_NAMES[field].toLowerCase()).join(', ')
  const verb = { created: 'added', updated: 'changed', deleted: 'deleted' }[action]

  if (subject === 'details') return action === 'created' ? 'created the page' : `changed ${fields}`
  if (subject === 'article') return action === 'created' ? 'created the article' : `changed ${fields}`
  if (subject === 'translation') return `${verb} the ${languageStore.getLanguageName(language)} translation`
  if (subject === 'relationship') {
    const name = relative.name || 'someone since deleted'
    return `${action === 'created' ? 'added' : 'removed'} ${name} (${relationshipLabel(relative.relationship_type)})`
  }
  return `${verb} the biography`
}

onMounted(async () => {
  const pages = route.meta.kind === 'member' ? 'family-members' : 'general-articles'
  try {
    const { data } = await api.get(`/${pages}/${route.params.id}/history`)
    title.value = data.title
    history.value = data.history
  } catch (err) {
    error.value = err.response?.status === 404 ? 'This page does not exist.' : 'Failed to load the history.'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="history-page">
    <PageHeader :title="title ? `${title}: history` : 'Page history'" />
    <LoadingSpinner v-if="loading" />
    <AlertMessage v-else-if="error" type="error" :message="error" :dismissible="false" />
    <p v-else-if="!history.length" class="empty-state">No edits have been recorded for this page.</p>

    <template v-else>
      <p>Newest edits first. Photos are not part of the history.</p>
      <ul class="history-list">
        <li v-for="entry in history" :key="entry.id">
          {{ formatDateTime(entry.created_at) }} –
          <strong>{{ entry.user_name || 'Unknown editor' }}</strong>
          {{ describe(entry) }}

          <details v-if="entry.changes.length">
            <summary>show changes</summary>
            <div v-for="{ field, before, after } in entry.changes" :key="field" class="change">
              <h3>{{ FIELD_NAMES[field] }}</h3>
              <p
                v-for="(line, i) in changedLines(String(before ?? ''), String(after ?? ''))"
                :key="i"
                :class="['diff-line', `diff-${line.type}`]"
              >{{ line.text }}</p>
              <details v-if="field === 'content' && entry.action === 'updated'">
                <summary>whole text before this edit</summary>
                <pre class="old-text">{{ before }}</pre>
              </details>
            </div>
          </details>
        </li>
      </ul>
    </template>
  </div>
</template>
