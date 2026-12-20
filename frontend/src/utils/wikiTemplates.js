/** Building blocks offered by the article editors */
export const WIKI_TEMPLATES = {
  basic: '<section class="wiki-section">\n  <h2>Biography</h2>\n  <p>Write article content here...</p>\n</section>',
  infobox: '<div class="wiki-infobox">\n  <div class="infobox-title">Information</div>\n  <table class="infobox-table">\n    <tr><td class="label">Name:</td><td>Value</td></tr>\n  </table>\n</div>',
  section: '<section class="wiki-section">\n  <h2>Section Title</h2>\n  <p>Content here...</p>\n</section>',
  table: '<table class="wiki-table">\n  <tr><th>Header 1</th><th>Header 2</th></tr>\n  <tr><td>Data 1</td><td>Data 2</td></tr>\n</table>',
}
