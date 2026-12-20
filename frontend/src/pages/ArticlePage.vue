<script setup>
/**
 * A general article, and its edit form at /articles/:id/edit (admins)
 */
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { t } from '@/i18n'
import api from '@/services/api'
import { formatDate } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'
import AlertMessage from '@/components/AlertMessage.vue'
import LoadingSpinner from '@/components/LoadingSpinner.vue'
import FormInput from '@/components/FormInput.vue'
import Button from '@/components/Button.vue'
import ImageGallery from '@/components/ImageGallery.vue'
import ContentEditor from '@/components/ContentEditor.vue'
import WikiContent from '@/components/WikiContent.vue'
import CategoryBar from '@/components/CategoryBar.vue'

const route = useRoute()
const router = useRouter()

const article = ref(null)
const images = ref([])
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const editData = ref({ title: '', category: '', content: '' })

const isEditing = computed(() => route.meta.view === 'edit')
const categories = computed(() => {
  const { category } = article.value
  return category ? [{ label: category, to: { path: '/articles', query: { category } } }] : []
})

async function loadArticle() {
  try {
    const { data } = await api.get(`/general-articles/${route.params.id}`)
    article.value = data
    editData.value = { title: data.title, category: data.category || '', content: data.content }
  } catch (err) {
    if (err.response?.status !== 404) console.error(err)
    return
  }
  try {
    const response = await api.get(`/images/article/${route.params.id}`)
    images.value = response.data.images || []
  } catch (err) {
    console.error('Failed to load article images:', err)
  }
}

async function saveArticle() {
  const { title, category, content } = editData.value
  if (!title.trim() || !content.trim()) {
    error.value = 'The article needs a title and some text'
    return
  }

  saving.value = true
  error.value = ''
  try {
    await api.put(`/general-articles/${article.value.id}`, {
      title,
      category: category.trim() || null,
      content,
    })
    router.push(`/articles/${article.value.id}`)
  } catch (err) {
    error.value = err.response?.data?.error || 'Failed to update article'
  } finally {
    saving.value = false
  }
}

async function deleteArticle() {
  if (!confirm('Are you sure you want to delete this article?')) return

  saving.value = true
  error.value = ''
  try {
    await api.delete(`/general-articles/${article.value.id}`)
    router.push('/articles')
  } catch (err) {
    error.value = err.response?.data?.error || 'Failed to delete article'
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  await loadArticle()
  loading.value = false

  // A shared link may point at a section, which only exists now
  await nextTick()
  if (route.hash) document.getElementById(decodeURIComponent(route.hash.slice(1)))?.scrollIntoView()
})
</script>

<template>
  <LoadingSpinner v-if="loading" />

  <template v-else-if="!article">
    <PageHeader :title="t('pageNotFound')" />
    <p>{{ t('articleNotFound') }} <RouterLink to="/articles">{{ t('allArticles') }}</RouterLink></p>
  </template>

  <div v-else-if="isEditing" class="article-edit">
    <PageHeader :title="`Editing ${article.title}`" />
    <FormInput
      id="title"
      label="Title"
      :value="editData.title"
      required
      @update:value="editData.title = $event"
    />
    <FormInput
      id="category"
      label="Category (optional)"
      :value="editData.category"
      @update:value="editData.category = $event"
    />
    <ContentEditor
      id="content"
      label="Article text"
      :value="editData.content"
      :images="images"
      @update:value="editData.content = $event"
    />
    <AlertMessage v-if="error" type="error" :message="error" @dismiss="error = ''" />
    <div class="form-actions">
      <Button variant="primary" :loading="saving" @click="saveArticle">Save Changes</Button>
      <Button variant="secondary" @click="router.push(`/articles/${article.id}`)">Cancel</Button>
      <Button variant="danger" :disabled="saving" @click="deleteArticle">Delete Article</Button>
    </div>
    <p><RouterLink to="/admin/articles">Photos are added under Manage articles.</RouterLink></p>
  </div>

  <div v-else class="article-page">
    <PageHeader :title="article.title" :subtitle="t('tagline')" />
    <WikiContent
      :source="article.content"
      :extra-headings="images.length ? [{ id: 'photos', text: t('photos') }] : []"
    >
      <template v-if="images.length">
        <h2 id="photos">{{ t('photos') }}</h2>
        <ImageGallery :images="images" />
      </template>
    </WikiContent>
    <CategoryBar :categories="categories" />
    <p class="last-edited">{{ t('lastEdited', { date: formatDate(article.updated_at) }) }}</p>
  </div>
</template>
