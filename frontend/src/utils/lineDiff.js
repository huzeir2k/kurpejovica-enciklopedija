/**
 * Compare two texts line by line
 * @param {string} before - Older text
 * @param {string} after - Newer text
 * @returns {Array} Lines: { type: 'same' | 'removed' | 'added', text }
 */
export function lineDiff(before, after) {
  const a = before ? before.split('\n') : []
  const b = after ? after.split('\n') : []

  // longest[i][j]: most lines a[i…] and b[j…] have in common, in order
  const longest = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      longest[i][j] = a[i] === b[j]
        ? longest[i + 1][j + 1] + 1
        : Math.max(longest[i + 1][j], longest[i][j + 1])
    }
  }

  const lines = []
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      lines.push({ type: 'same', text: a[i] })
      i++
      j++
    } else if (j === b.length || (i < a.length && longest[i + 1][j] >= longest[i][j + 1])) {
      lines.push({ type: 'removed', text: a[i++] })
    } else {
      lines.push({ type: 'added', text: b[j++] })
    }
  }
  return lines
}

/** Keep the changed lines and one line either side of them */
export function changedLines(before, after) {
  const lines = lineDiff(before, after)
  return lines.filter((_, i) =>
    [i - 1, i, i + 1].some((near) => lines[near] && lines[near].type !== 'same')
  )
}
