<script setup>
/**
 * Article text box with buttons for common building blocks, and a preview
 */
import { nextTick } from 'vue'
import { WIKI_TEMPLATES } from '@/utils/wikiTemplates'
import WikiContent from '@/components/WikiContent.vue'
import Button from '@/components/Button.vue'

const props = defineProps({
  id: {
    type: String,
    required: true,
  },
  label: {
    type: String,
    required: true,
  },
  value: {
    type: String,
    default: '',
  },
  rows: {
    type: Number,
    default: 20,
  },
  /** Uploaded photos that can be placed in the text */
  images: {
    type: Array,
    default: () => [],
  },
})

const emit = defineEmits(['update:value'])

/** Insert text where the cursor is, then select `selected` within it */
async function insert(text, selected = '') {
  const box = document.getElementById(props.id)
  const at = box.selectionEnd
  emit('update:value', props.value.slice(0, at) + text + props.value.slice(at))
  await nextTick()
  const start = at + (selected ? text.indexOf(selected) : text.length)
  box.focus()
  box.setSelectionRange(start, start + selected.length)
}

function insertReference() {
  insert('<ref>Source</ref>', 'Source')
}

function insertPhoto(event) {
  const image = props.images.find(({ id }) => id === Number(event.target.value))
  event.target.value = ''
  // Built in a separate document, so the browser doesn't request the image here
  const page = document.implementation.createHTMLDocument('')
  const box = page.createElement('figure')
  box.className = 'wiki-image'
  const img = page.createElement('img')
  img.setAttribute('src', image.url)
  img.alt = image.alt_text || ''
  box.append(img)
  if (image.caption) {
    const caption = page.createElement('figcaption')
    caption.textContent = image.caption
    box.append(caption)
  }
  insert(`\n\n${box.outerHTML}\n\n`)
}
</script>

<template>
  <div class="content-editor form-group">
    <label :for="id">{{ label }}</label>
    <div class="editor-toolbar">
      <Button size="small" variant="secondary" @click="insertReference">Insert Reference</Button>
      <Button size="small" variant="secondary" @click="insert(`\n\n${WIKI_TEMPLATES.section}`)">Insert Section</Button>
      <Button size="small" variant="secondary" @click="insert(`\n\n${WIKI_TEMPLATES.infobox}`)">Insert Infobox</Button>
      <Button size="small" variant="secondary" @click="insert(`\n\n${WIKI_TEMPLATES.table}`)">Insert Table</Button>
      <select v-if="images.length" aria-label="Insert photo" @change="insertPhoto">
        <option value="">Insert photo…</option>
        <option v-for="(image, i) in images" :key="image.id" :value="image.id">
          {{ image.caption || `Photo ${i + 1}` }}
        </option>
      </select>
    </div>
    <textarea
      :id="id"
      class="form-textarea"
      :value="value"
      :rows="rows"
      placeholder="Write here, as plain text or HTML..."
      @input="emit('update:value', $event.target.value)"
    ></textarea>
    <p class="editor-help">
      Cite a source right after the sentence it supports: &lt;ref&gt;Interview with Hamza, 2019&lt;/ref&gt;
    </p>
    <div class="preview-section">
      <h3>Preview</h3>
      <div class="preview-content">
        <WikiContent :source="value" :id-prefix="`${id}-`" />
      </div>
    </div>
  </div>
</template>
