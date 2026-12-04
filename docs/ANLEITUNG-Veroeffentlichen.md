# Anleitung: Plugin veröffentlichen

Alles, was nur du tun kannst (GitHub-Konto, Push, Pull Request). Der Code im Repo ist vorbereitet.
Repo-Name in dieser Anleitung: `logseq-pdf-export`, GitHub-Konto: `yypsiloolo`.

## 1. GitHub-Repo anlegen
1. Auf github.com eingeloggt: **+ (oben rechts) → New repository**.
2. Name: `logseq-pdf-export`, **Public**.
3. **Keine** README, .gitignore oder Lizenz hinzufügen (die hat das lokale Repo schon).
4. **Create repository**. GitHub zeigt dir die Adresse `https://github.com/yypsiloolo/logseq-pdf-export.git`.

## 2. Lokales Repo hochladen (Push)
Mit TortoiseGit: Rechtsklick auf den Projektordner → **TortoiseGit → Push…** → bei „Remote" auf **Manage** → Name `origin`, URL wie oben → OK → Branch `master` pushen.

Oder in der Konsole (im Projektordner):
```powershell
git remote add origin https://github.com/yypsiloolo/logseq-pdf-export.git
git push -u origin master
```
Beim ersten Mal fragt Git nach der GitHub-Anmeldung.

## 3. Screenshot oder GIF für die README (Pflicht)
1. In Logseq eine Seite öffnen, die **keine privaten Inhalte** hat, am besten die Testseite.
2. Die Seite exportieren und das PDF öffnen.
3. Mit **Win + Shift + S** den Bereich aufnehmen: am besten Logseq-Seite und PDF nebeneinander.
4. Als `docs/images/example.png` im Projektordner speichern.
5. Sag mir Bescheid, dann trage ich das Bild in die README ein (Zeile mit dem Kommentar „add a screenshot") und committe.

## 4. Release erzeugen (baut das Zip)
```powershell
git tag v0.1.0
git push origin v0.1.0
```
Danach auf GitHub: **Actions** (Lauf „publish" muss grün sein) und **Releases**. Dort muss neben „Source code" auch `logseq-pdf-export.zip` hängen.

## 5. Zip testen
1. Zip aus dem Release herunterladen und entpacken.
2. In Logseq das bisherige Plugin deaktivieren, dann **Plugins → Load unpacked plugin** und den entpackten Ordner wählen.
3. Eine Seite exportieren, auch mit „Automatisch speichern".

## 6. In den Marketplace einreichen
1. Auf github.com/logseq/marketplace oben rechts **Fork**.
2. Im Fork: **Add file → Create new file**, Pfad `packages/logseq-pdf-export/manifest.json`, Inhalt siehe `docs/marketplace.md`.
3. **Add file → Upload files**: `icon.png` in denselben Ordner `packages/logseq-pdf-export/` hochladen.
4. Oben **Contribute → Open pull request** gegen `logseq/marketplace`.
5. Die README des Marketplace vorher nochmal lesen, falls sich Regeln geändert haben.

## Danach
Rückfragen der Logseq-Betreuer im Pull Request beantworten. Neue Versionen: Version in `package.json` erhöhen, neuen Tag (z. B. `v0.1.1`) pushen.
