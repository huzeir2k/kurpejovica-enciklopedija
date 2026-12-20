/**
 * Turns stored article text into the parts of a wiki page.
 *
 * Articles are HTML (or plain text) written by admins. On top of that, sources
 * are written where they are cited, as in MediaWiki:
 *   Text.<ref>Interview with Hamza, 2019</ref>
 *   Text.<ref name="hamza">Interview</ref> … More text.<ref name="hamza" />
 */

import { imageUrl } from '@/utils/imageUrl'

const BLOCK_START =
  /^(<!--|<\/?(address|article|aside|blockquote|dd|div|dl|dt|figcaption|figure|h[1-6]|hr|li|ol|p|section|table|tbody|td|tfoot|th|thead|tr|ul)\b)/i

/**
 * Wrap loose text in paragraphs; text that is already marked up is kept
 */
function addParagraphs(source) {
  if (/<pre\b/i.test(source)) return source
  return source
    .replace(/\r\n/g, '\n')
    .replace(/<h[1-6]\b[\s\S]*?<\/h[1-6]>/gi, '\n\n$&\n\n')
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => (BLOCK_START.test(block) ? block : `<p>${block.replace(/\n/g, '<br>')}</p>`))
    .join('\n')
}

function parse(source) {
  // HTML has no self-closing tags, so <ref name="x" /> would swallow what follows
  const closed = source.replace(/<ref\b([^>]*?)\/>/gi, '<ref$1></ref>')
  return new DOMParser().parseFromString(addParagraphs(closed), 'text/html').body
}

/** Make a heading's text usable as a link target */
function slug(text) {
  return text.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')
}

/**
 * Number the citations and collect their sources
 * @returns {Array} Notes: { number, id, html, links: [{ id, label }] }
 */
function collectReferences(body, idPrefix) {
  const notes = []
  const byName = new Map()

  body.querySelectorAll('ref').forEach((ref) => {
    const name = ref.getAttribute('name')
    let note = byName.get(name)
    if (!note) {
      const number = notes.length + 1
      note = { number, id: `${idPrefix}note-${number}`, html: '', links: [] }
      notes.push(note)
      if (name) byName.set(name, note)
    }
    note.html ||= ref.innerHTML.trim()

    const id = `${idPrefix}cite-${note.number}-${note.links.length + 1}`
    note.links.push({ id })

    const mark = body.ownerDocument.createElement('sup')
    mark.className = 'reference'
    mark.id = id
    mark.innerHTML = `<a href="#${note.id}">[${note.number}]</a>`
    ref.replaceWith(mark)
  })

  return notes
}

/**
 * Prepare an article for display
 * @param {string} source - Stored article text
 * @param {string} idPrefix - Keeps link targets apart when a page shows two articles
 * @returns {Object} before/after (HTML around the contents box), headings, notes, opening
 */
export function renderWiki(source, idPrefix = '') {
  const body = parse(source || '')

  body.querySelectorAll('section.wiki-section').forEach((el) => el.replaceWith(...el.childNodes))
  body.querySelectorAll('p').forEach((el) => {
    if (!el.textContent.trim() && !el.children.length) el.remove()
  })
  // The page title is the only h1
  body.querySelectorAll('h1').forEach((el) => {
    const heading = body.ownerDocument.createElement('h2')
    heading.append(...el.childNodes)
    el.replaceWith(heading)
  })
  // Uploaded photos are served by the API, which may be on another address
  body.querySelectorAll('img[src^="/"]').forEach((el) => {
    el.src = imageUrl({ url: el.getAttribute('src') })
  })

  const notes = collectReferences(body, idPrefix)

  const used = new Map()
  const headings = [...body.querySelectorAll('h2, h3, h4')].map((el) => {
    const text = [...el.childNodes]
      .filter((node) => !node.classList?.contains('reference'))
      .map((node) => node.textContent)
      .join('')
      .trim()
    const base = `${idPrefix}section-${slug(text)}`
    const count = (used.get(base) || 0) + 1
    used.set(base, count)
    el.id = count === 1 ? base : `${base}-${count}`
    return { id: el.id, text, level: Number(el.tagName[1]) }
  })

  const nodes = [...body.childNodes]
  const firstHeading = nodes.findIndex((node) => /^H[2-4]$/.test(node.nodeName))
  const split = firstHeading === -1 ? (headings.length ? 0 : nodes.length) : firstHeading
  const toHtml = (part) => {
    const box = body.ownerDocument.createElement('div')
    box.append(...part)
    return box.innerHTML
  }

  return {
    opening: body.querySelector('p')?.textContent.trim() || '',
    before: toHtml(nodes.slice(0, split)),
    after: toHtml(nodes.slice(split)),
    headings,
    notes,
  }
}

/**
 * Get the first words of an article as plain text
 * @param {string} source - Stored article text
 * @param {number} length - Longest result
 */
export function excerpt(source, length = 200) {
  const body = parse(source || '')
  body.querySelectorAll('ref, .wiki-infobox, .wiki-image, table, h1, h2, h3, h4').forEach((el) => el.remove())
  body.querySelectorAll('br').forEach((el) => el.replaceWith(' '))
  const text = body.textContent.replace(/\s+/g, ' ').trim()
  return text.length <= length ? text : `${text.slice(0, length).replace(/\s+\S*$/, '')}…`
}
