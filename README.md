# PDF Export (DB) for Logseq

Export pages of a **Logseq DB graph** (Logseq 2.x database version) as clean, print-ready PDF files – without a print dialog.

> Works only with DB graphs. File-based graphs are not supported.

![A Logseq page (left) and the exported PDF (right)](docs/images/example.png)

## Features

- Export the current page with one click: the **toolbar button** (top right), **Command Palette → "PDF Export: Aktuelle Seite als PDF"**, or the page menu entry **"Als PDF exportieren"**
- Save with a **"Save as" dialog** or **automatically into a folder**; configurable file name template
- Plain, light layout with **page numbers**; A4 or Letter, portrait or landscape, margins, font size
- Renders what you see on the page:
  - nested blocks, numbered lists, headings, **bold / italic / strikethrough / highlight / underline**, inline code and code blocks (monospace)
  - tables, quotes, math blocks, links, page references and tags
  - **properties**, status (TODO/DOING/DONE …), priority
  - **images**
  - **query results** as a table (honors the view sorting)
  - **node embeds** (with protection against circular embeds)
  - optional **linked references** at the end of the page
- Everything is generated inside Logseq – no network access, no external tools

## Install

Once published: open the Logseq marketplace and search for **PDF Export (DB)**.

Manual install: download the zip from the latest GitHub release, unzip it, enable developer mode in Logseq (Settings → Advanced) and use **Plugins → Load unpacked plugin**.

## Settings

| Group | Option |
|---|---|
| Save | save mode (ask / auto), target folder, file name template (`{title}`, `{date}`, `{datetime}`), open after saving |
| Page layout | page size, orientation, margin, font size, page numbers and their text |
| Content | title, properties, tags, queries, embeds, embed depth, linked references |
| Controls | toolbar button on/off |
| Developer | show the debug command |

After updating the plugin, reload it so that new settings appear.

## Limitations

- DB graphs only; tested with Logseq 2.0.1
- Whiteboards, videos, audio and PDF annotations are not rendered
- The query table uses the default columns (name, tags, status, created, updated); sorting is applied, hidden/reordered columns are applied on a best-effort basis
- Document labels (e.g. "Abfrage", "Seite") are currently German

## Development

```
node test/sample.js    # builds test/out/sample.pdf from recorded sample data, without Logseq
```

Source layout: `src/markdown.js` (markdown → pdfmake), `src/model.js` (raw data → page model), `src/render.js` (page model → PDF definition), `src/data.js` (Logseq access), `src/main.js` (commands, settings, saving). See `docs/spike-findings.md` for notes on the DB data model.

## License

MIT, see [LICENSE](LICENSE). Bundled third-party software: see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
