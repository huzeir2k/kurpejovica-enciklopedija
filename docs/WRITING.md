# Writing guide

For admins, who write the biographies and articles.

## Where to start

- **Biography:** open the person, choose the **Edit** tab, then **Edit the biography and its translations**.
- **Article:** choose **Manage articles** in the sidebar, then **+ New Article**.

You can write plain text, with an empty line between paragraphs, or HTML. The preview below the text
box shows the result, and the buttons above it insert sections, tables, photos and references.

Don't write these by hand, because the page adds them:

- the box with the person's portrait, dates and relatives
- the contents list
- the categories and the "last edited" line

## Headings

```html
<h2>Early life</h2>
<h3>School</h3>
```

## References

Write the source right after the sentence it supports. The numbers and the list are automatic.

```html
He ran the school for forty years.<ref>Interview with Senad, 2019</ref>
```

To cite a source more than once, give it a name:

```html
Born in 1921.<ref name="register">Birth register, p. 14</ref>
He had three sisters.<ref name="register" />
```

## Photos

Upload photos first: a person's on their **Edit** tab, an article's under **Manage articles**.
Then place one in the text with **Insert photo**. Every photo also
appears in the page's photo section; a person's only photo appears just as the portrait.

**Use as portrait**, on the person's **Edit** tab, picks the main photo. Until you choose one,
the newest photo is used.

## Extra info box

**Insert Infobox** adds a second box for facts the page doesn't already show:

```html
<div class="wiki-infobox">
  <div class="infobox-title">Military service</div>
  <table class="infobox-table">
    <tr><td class="label">Years:</td><td>1941–1945</td></tr>
  </table>
</div>
```

## Translations

Open the biography, pick a language under **Translations**, and save your text. Until a translation
exists, readers see the original with a note. Only biographies can be translated, not articles.

## Page history

**View history** shows who changed what and when, with the older text. Only logged-in people can see
it, because old versions may contain details that were later removed. Photo changes aren't recorded.
