/* Einstieg: Befehle, Einstellungen, Speichern. */
(function () {
  var SCHEMA = [
    { key: "hSave", type: "heading", title: "Speichern", description: "" },
    { key: "saveMode", type: "enum", enumChoices: ["ask", "auto"], enumPicker: "radio", default: "ask",
      title: "Speichern", description: "ask = „Speichern unter“-Dialog, auto = ohne Rückfrage in den Ordner unten." },
    { key: "folder", type: "string", default: "", title: "Zielordner (für automatisches Speichern)",
      description: "Absoluter Pfad, z. B. C:\Users\name\Documents\Logseq-PDFs" },
    { key: "filenameTemplate", type: "string", default: "{title}_{datetime}", title: "Dateiname",
      description: "Platzhalter: {title}, {date}, {datetime}. Die Endung .pdf wird ergänzt." },
    { key: "openAfterSave", type: "boolean", default: false, title: "Nach dem Speichern öffnen",
      description: "Öffnet das PDF im Standardprogramm. Nur beim automatischen Speichern." },

    { key: "hLayout", type: "heading", title: "Seitenlayout", description: "" },
    { key: "pageSize", type: "enum", enumChoices: ["A4", "Letter"], enumPicker: "radio", default: "A4", title: "Seitenformat" },
    { key: "orientation", type: "enum", enumChoices: ["portrait", "landscape"], enumPicker: "radio", default: "portrait",
      title: "Ausrichtung", description: "portrait = Hochformat, landscape = Querformat." },
    { key: "marginMm", type: "number", default: 18, title: "Seitenrand (mm)", description: "Zwischen 5 und 40." },
    { key: "fontSize", type: "number", default: 11, title: "Schriftgröße Text (pt)", description: "Zwischen 8 und 16." },
    { key: "pageNumbers", type: "boolean", default: true, title: "Seitenzahlen anzeigen" },
    { key: "pageNumberText", type: "string", default: "Seite {page} / {pages}", title: "Text der Seitenzahl",
      description: "Platzhalter: {page}, {pages}." },

    { key: "hContent", type: "heading", title: "Inhalt", description: "" },
    { key: "showTitle", type: "boolean", default: true, title: "Seitentitel anzeigen" },
    { key: "showProps", type: "boolean", default: true, title: "Properties anzeigen" },
    { key: "showTags", type: "boolean", default: true, title: "Tags anzeigen" },
    { key: "queries", type: "boolean", default: true, title: "Query-Ergebnisse darstellen" },
    { key: "embeds", type: "boolean", default: true, title: "Embeds darstellen" },
    { key: "embedDepth", type: "number", default: 3, title: "Maximale Embed-Tiefe", description: "Zwischen 1 und 6." },
    { key: "linkedRefs", type: "boolean", default: false, title: "Verlinkte Referenzen anhängen",
      description: "Hängt am Ende der Seite die Blöcke an, die auf diese Seite verweisen." },

    { key: "hUi", type: "heading", title: "Bedienung", description: "" },
    { key: "toolbarButton", type: "boolean", default: true, title: "Button in der Werkzeugleiste",
      description: "Zeigt oben rechts einen PDF-Button, der die aktuelle Seite exportiert (wirkt nach Neuladen des Plugins)." },

    { key: "hDev", type: "heading", title: "Entwickler", description: "" },
    { key: "devMode", type: "boolean", default: false, title: "Entwicklerbefehle anzeigen",
      description: "Zeigt „Debug-Dump“ in der Command Palette (wirkt nach Neuladen des Plugins)." },
  ];


  function num(v, def, min, max) {
    var n = Number(v);
    if (!isFinite(n) || v === "" || v === null || v === undefined) return def;
    return Math.min(max, Math.max(min, n));
  }
  function pad(n) { return String(n).padStart(2, "0"); }
  function filenameFor(title, tpl) {
    var d = new Date();
    var date = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
    var dt = date + "_" + pad(d.getHours()) + "-" + pad(d.getMinutes()) + "-" + pad(d.getSeconds());
    var name = String(tpl || "{title}").replace(/\{title\}/g, title).replace(/\{datetime\}/g, dt).replace(/\{date\}/g, date);
    name = name.replace(/[\\/:*?"<>|]/g, "-").trim() || "Logseq-Export";
    return name + ".pdf";
  }

  async function save(bytes, filename, settings) {
    if (settings.saveMode === "auto" && settings.folder && settings.folder.trim()) {
      var dir = settings.folder.trim().replace(/\\/g, "/").replace(/\/+$/, "");
      var path = dir + "/" + filename;
      var written = false;
      try {
        await window.parent.apis.writeFileBytes(path, bytes);
        written = true;
      } catch (e) {
        logseq.UI.showMsg("Automatisches Speichern nicht möglich, bitte Speicherort wählen.", "warning", { timeout: 6000 });
      }
      if (written) {
        if (settings.openAfterSave) {
          try { await window.parent.apis.openPath(path); } catch (e) { logseq.UI.showMsg("PDF gespeichert, konnte aber nicht geöffnet werden.", "warning"); }
        }
        return path;
      }
    }
    if (settings.saveMode === "auto" && !(settings.folder && settings.folder.trim())) logseq.UI.showMsg("Kein Zielordner gesetzt, frage stattdessen nach dem Speicherort.", "warning");
    var handle = await window.showSaveFilePicker({ suggestedName: filename, types: [{ description: "PDF", accept: { "application/pdf": [".pdf"] } }] });
    var w = await handle.createWritable();
    await w.write(bytes);
    await w.close();
    return handle.name;
  }

  async function exportPage(pageRef) {
    var settings = logseq.settings || {};
    var report = { time: new Date().toISOString() };
    try {
      var graph = await logseq.App.getCurrentGraph();
      if (graph && graph.url && !/^logseq_db_/.test(graph.url)) {
        logseq.UI.showMsg("Dieses Plugin funktioniert nur mit Logseq-DB-Graphen. Der aktuelle Graph ist kein DB-Graph.", "warning", { timeout: 8000 });
        return;
      }
      if (!pageRef) {
        var cur = await logseq.Editor.getCurrentPage();
        if (!cur || !cur.uuid) { logseq.UI.showMsg("Keine Seite geöffnet.", "warning"); return; }
        pageRef = cur.uuid;
      }
      logseq.UI.showMsg("PDF wird erstellt …", "info", { timeout: 2500 });
      var model = await window.PdfExportData.loadPage(pageRef, { linkedRefs: !!settings.linkedRefs, queries: settings.queries !== false, embeds: settings.embeds !== false, embedDepth: num(settings.embedDepth, 3, 1, 6) });
      report.title = model.title; report.log = model.log;
      var doc = window.PdfExportRender.buildDoc(model, {
        pageSize: settings.pageSize || "A4", orientation: settings.orientation || "portrait",
        marginMm: num(settings.marginMm, 18, 5, 40), fontSize: num(settings.fontSize, 11, 8, 16),
        pageNumbers: settings.pageNumbers !== false, pageNumberText: settings.pageNumberText || "Seite {page} / {pages}",
        showTitle: settings.showTitle !== false, showProps: settings.showProps !== false, showTags: settings.showTags !== false,
      });
      var bytes = await window.pdfMake.createPdf(doc).getBuffer();
      var where;
      try {
        where = await save(bytes, filenameFor(model.title, settings.filenameTemplate), settings);
      } catch (e) {
        if (e && e.name === "AbortError") { logseq.UI.showMsg("Abgebrochen.", "info"); return; }
        throw e;
      }
      report.saved = where;
      logseq.UI.showMsg("PDF gespeichert: " + where, "success", { timeout: 6000 });
    } catch (e) {
      report.error = String((e && e.stack) || e);
      logseq.UI.showMsg("PDF-Export fehlgeschlagen: " + ((e && e.message) || e), "error", { timeout: 10000 });
    } finally {
      try { await logseq.FileStorage.setItem("last-export.json", JSON.stringify(report, null, 2)); } catch (e) {}
    }
  }

  async function main() {
    logseq.useSettingsSchema(SCHEMA);
    try {
      var info = await logseq.App.getInfo();
      if (info && info.supportDb === false) logseq.UI.showMsg("PDF Export (DB): Diese Logseq-Version unterstützt keine DB-Graphen.", "warning", { timeout: 8000 });
    } catch (e) {}
    logseq.App.registerCommandPalette({ key: "pdf-export-page", label: "PDF Export: Aktuelle Seite als PDF" }, function () { return exportPage(null); });
    if ((logseq.settings || {}).devMode) {
      logseq.App.registerCommandPalette({ key: "pdf-export-debug", label: "PDF Export: Debug-Dump (Entwickler)" }, function () { return window.PdfExportDebug.dump(); });
    }
    if ((logseq.settings || {}).toolbarButton !== false) {
      logseq.provideModel({ exportCurrentPage: function () { return exportPage(null); } });
      logseq.App.registerUIItem("toolbar", {
        key: "pdf-export-toolbar",
        template: '<a class="button" data-on-click="exportCurrentPage" title="Aktuelle Seite als PDF exportieren" style="display:flex;align-items:center;justify-content:center">' +
          '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z"/>' +
          '<path d="M9 13h6"/><path d="M9 17h4"/></svg></a>',
      });
    }
    logseq.App.registerPageMenuItem("Als PDF exportieren", function (e) { return exportPage((e && (e.page || e.uuid)) || null); });
  }

  logseq.ready(main).catch(console.error);
})();
