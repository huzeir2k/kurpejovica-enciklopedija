<script setup>
/**
 * An article's text with its contents box and references
 *
 * Slots: lead (above the text), default (after the text, before the references)
 */
import { computed, ref } from 'vue'
import { t } from '@/i18n'
import { renderWiki } from '@/utils/wikiContent'

const props = defineProps({
  source: {
    type: String,
    default: '',
  },
  /** Sections the page adds in the default slot: [{ id, text }] */
  extraHeadings: {
    type: Array,
    default: () => [],
  },
  /** Set when one page shows several articles, to keep link targets apart */
  idPrefix: {
    type: String,
    default: '',
  },
  language: {
    type: String,
    default: undefined,
  },
})

const showContents = ref(true)
const page = computed(() => renderWiki(props.source, props.idPrefix))
const referencesId = computed(() => `${props.idPrefix}references`)

/** Headings numbered as 1, 1.1, 1.2, 2 … */
const contents = computed(() => {
  const headings = [
    ...page.value.headings,
    ...props.extraHeadings.map((heading) => ({ ...heading, level: 2 })),
    ...(page.value.notes.length ? [{ id: referencesId.value, text: t('references'), level: 2 }] : []),
  ]
  const counters = [0, 0, 0]
  return headings.map((heading) => {
    const depth = heading.level - 2
    counters[depth]++
    counters.fill(0, depth + 1)
    return { ...heading, number: counters.slice(0, depth + 1).join('.') }
  })
})

/** Label repeated uses of a source a, b, c … */
const letter = (index) => String.fromCharCode(97 + (index % 26))
</script>

<template>
  <div class="wiki-content">
    <slot name="lead" :opening="page.opening" />
    <div :lang="language" v-html="page.before"></div>

    <nav v-if="contents.length > 2" class="toc" :aria-label="t('contents')">
      <div class="toc-title">
        <strong>{{ t('contents') }}</strong>
        [<button type="button" class="link-button" @click="showContents = !showContents">{{ t(showContents ? 'hide' : 'show') }}</button>]
      </div>
      <ul v-if="showContents">
        <li v-for="heading in contents" :key="heading.id" :class="`level-${heading.level}`">
          <a :href="`#${heading.id}`"><span class="toc-number">{{ heading.number }}</span>{{ heading.text }}</a>
        </li>
      </ul>
    </nav>

    <div :lang="language" v-html="page.after"></div>
    <slot />

    <template v-if="page.notes.length">
      <h2 :id="referencesId">{{ t('references') }}</h2>
      <ol class="references">
        <li v-for="note in page.notes" :id="note.id" :key="note.id">
          <a v-if="note.links.length === 1" :href="`#${note.links[0].id}`" :aria-label="t('backToText')">↑</a>
          <template v-else>
            ↑ <template v-for="(link, i) in note.links" :key="link.id"><sup><a :href="`#${link.id}`" :aria-label="`${t('backToText')} (${i + 1})`">{{ letter(i) }}</a></sup>{{ ' ' }}</template>
          </template>
          {{ ' ' }}
          <span v-if="note.html" :lang="language" v-html="note.html"></span>
          <span v-else class="reference-error">{{ t('noSource') }}</span>
        </li>
      </ol>
    </template>
  </div>
</template>
