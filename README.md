# Logseq PDF Export (DB version)

Plugin für die Logseq-DB-Version: Seiten als schlichtes PDF exportieren (mit Seitenzahlen, ohne Druckdialog).

## Installieren (Entwicklung)
1. Logseq (DB) -> Einstellungen -> Erweitert -> Entwicklermodus an.
2. Plugins -> "Load unpacked plugin" -> diesen Ordner wählen.

## Benutzen
- Command Palette (Strg+Shift+P): **PDF Export: Aktuelle Seite als PDF**
- oder Seiten-Kontextmenü: **Als PDF exportieren**
- Einstellungen des Plugins (nach einem Update Plugin neu laden):
  - Speichern: Speichern unter oder automatisch in Ordner, Dateiname-Vorlage, nach dem Speichern öffnen
  - Seitenlayout: Format, Hoch-/Querformat, Rand, Schriftgröße, Seitenzahlen und deren Text
  - Inhalt: Titel, Properties, Tags, Queries, Embeds (mit Tiefe), Verlinkte Referenzen

## Aufbau
- `src/markdown.js` Inline-/Block-Markdown -> pdfmake
- `src/model.js` Rohdaten -> Seitenmodell (Properties, Tags, Status)
- `src/render.js` Seitenmodell -> pdfmake-Dokument
- `src/data.js` Logseq-Zugriff (Seite lesen, Referenzen, Bilder)
- `src/main.js` Befehle, Einstellungen, Speichern
- `test/sample.js` baut ein PDF aus echten Beispieldaten ohne Logseq: `node test/sample.js`
- `docs/spike-findings.md` technische Erkenntnisse

## Noch offen
Monospace-Schrift für Code, Whiteboards, eigene Spalten/Sortierung von Query-Tabellen, nummerierte Listen, Linked References (optional).
