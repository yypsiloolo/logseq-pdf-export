# Marketplace-Einreichung (Checkliste)

Quelle: README des Repos `logseq/marketplace` (Stand der Recherche: 2026-12-04, bitte vor der Einreichung erneut lesen).

## Im Plugin-Repo
- [x] `package.json` mit `logseq.id/title/icon`, Version, Lizenz
- [x] `icon.png` (128x128), `icon.svg`
- [x] README mit Funktionsbeschreibung
- [x] Bild in der README (Pflicht laut Marketplace): `docs/images/example.png`
- [x] `LICENSE` (MIT, Rechteinhaber yypsiloolo)
- [x] `.github/workflows/publish.yml` (baut bei Tag `v*` das Zip und hängt es ans Release)
- [x] GitHub-Repo `yypsiloolo/logseq-pdf-export` angelegt und `master` gepusht (Bild-Commit noch nachpushen)
- [ ] Tag setzen, z. B. `v0.1.0`; prüfen, dass das Release das Zip als Asset hat (zusätzlich zu "Source code")

## Im Fork von `logseq/marketplace`
Datei `packages/logseq-pdf-export/manifest.json` (Vorlage, Platzhalter ersetzen):

```json
{
  "title": "PDF Export (DB)",
  "description": "Export pages of a Logseq DB graph as clean PDF files.",
  "author": "yypsiloolo",
  "repo": "yypsiloolo/logseq-pdf-export",
  "icon": "./icon.png",
  "supportsDB": true,
  "supportsDBOnly": true
}
```

- `effect` bleibt `false` (Standard) – das Plugin braucht keinen Same-Origin-Zugriff auf Logseq.
  **Achtung:** Der Export liest aktuell Seiten über die Plugin-API, nutzt aber `window.parent.apis.writeFileBytes`,
  `window.showSaveFilePicker` und `window.parent.document` (Bilder). Falls der Marketplace-Review das beanstandet oder es dort nicht funktioniert, muss das geprüft werden.
- Danach Pull Request gegen `logseq/marketplace` öffnen.

## Vor dem Release noch prüfen
- Plugin ohne Entwicklermodus aus dem Release-Zip installieren und testen
- Zip-Aufbau gegen das offizielle Plugin-Template (`logseq-plugin-template-react`/`publish.yml`) abgleichen
