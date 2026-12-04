# Spike-Ergebnisse (Logseq 2.0.1, DB-Graph, @logseq/libs 0.3.6)

## Machbar
- DOM der Hauptansicht ist aus dem Plugin lesbar, aber ein HTML-Klon + Druck ist unbrauchbar (fehlende Styles, Icons, UI-Elemente). Verworfen.
- PDF-Erzeugung im Plugin mit pdfmake (Bytes im Speicher), inkl. Seitenzahl-Footer.
- Speichern ohne Druckdialog: `window.parent.apis.writeFileBytes(path, bytes)` (Auto-Speichern) und `window.showSaveFilePicker` (Speichern unter) funktionieren.

## Datenmodell (DB-Graph)
- Seitenbaum: `logseq.Editor.getCurrentPageBlocksTree()`; alle Blöcke roh: `logseq.DB.datascriptQuery("[:find (pull ?b [*]) :in $ ?pid :where [?b :block/page ?pid]]", pageId)`.
- `content`/`title` = Markdown-Text des Blocks. Properties, Status und Tags stehen NICHT im Text.
- `logseq.Editor.getBlockProperties(uuid)` liefert lesbare Werte: `:logseq.property/status: "Todo"`, `:block/tags: ["Task"]`, `:user.property/<name>: "wert"`.
- Property-Werte, die Blöcke sind, hängen als Kind-Block (`:logseq.property/created-from-property`) im Baum und müssen beim Rendern ausgeblendet und als Property-Zeile gezeigt werden.
- Bild = Asset-Block (`:logseq.property.asset/type` z.B. png, Datei `<graph>/assets/<uuid>.<type>`); im DOM `assets:///C/logseq__colon/.../assets/<uuid>.png`. Laden der Bytes noch zu testen.
- Tabellen = Markdown-Pipe-Tabellen im Blocktext (selbst parsen).

## Noch ungeklärt
- Seitenlinks `[[..]]`, Block-Referenzen, Embeds, Queries, Code, Inline-Formatierung: im Testgraph noch nicht vorhanden.
- Auflösung referenzierter Entities per Pull (Probe lieferte leere Ergebnisse); Alternative: getBlockProperties/getPage/getBlock.
- Asset-Bytes für Bilder lesen (fetch auf assets://?).
