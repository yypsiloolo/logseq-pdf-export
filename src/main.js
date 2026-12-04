/* Einstieg: Befehle, Einstellungen, Speichern. */
(function () {
  var SCHEMA = [
    { key: "saveMode", type: "enum", enumChoices: ["ask", "auto"], enumPicker: "radio", default: "ask",
      title: "Speichern", description: "ask = „Speichern unter“-Dialog, auto = ohne Rückfrage in den Ordner unten." },
    { key: "folder", type: "string", default: "", title: "Zielordner (für automatisches Speichern)",
      description: "Absoluter Pfad, z. B. C:\\Users\\name\\Documents\\Logseq-PDFs" },
    { key: "filenameTemplate", type: "string", default: "{title}_{datetime}", title: "Dateiname",
      description: "Platzhalter: {title}, {date}, {datetime}. Die Endung .pdf wird ergänzt." },
    { key: "linkedRefs", type: "boolean", default: false, title: "Verlinkte Referenzen anhängen",
      description: "Hängt am Ende der Seite die Blöcke an, die auf diese Seite verweisen." },
    { key: "pageSize", type: "enum", enumChoices: ["A4", "Letter"], enumPicker: "radio", default: "A4", title: "Seitenformat" },
  ];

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
      await window.parent.apis.writeFileBytes(path, bytes);
      return path;
    }
    if (settings.saveMode === "auto") logseq.UI.showMsg("Kein Zielordner gesetzt, frage stattdessen nach dem Speicherort.", "warning");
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
      if (!pageRef) {
        var cur = await logseq.Editor.getCurrentPage();
        if (!cur || !cur.uuid) { logseq.UI.showMsg("Keine Seite geöffnet.", "warning"); return; }
        pageRef = cur.uuid;
      }
      logseq.UI.showMsg("PDF wird erstellt …", "info", { timeout: 2500 });
      var model = await window.PdfExportData.loadPage(pageRef, { linkedRefs: !!settings.linkedRefs });
      report.title = model.title; report.log = model.log;
      var doc = window.PdfExportRender.buildDoc(model, { pageSize: settings.pageSize || "A4" });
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

  function main() {
    logseq.useSettingsSchema(SCHEMA);
    logseq.App.registerCommandPalette({ key: "pdf-export-page", label: "PDF Export: Aktuelle Seite als PDF" }, function () { return exportPage(null); });
    logseq.App.registerCommandPalette({ key: "pdf-export-debug", label: "PDF Export: Debug-Dump (Entwickler)" }, function () { return window.PdfExportDebug.dump(); });
    logseq.App.registerPageMenuItem("Als PDF exportieren", function (e) { return exportPage((e && (e.page || e.uuid)) || null); });
  }

  logseq.ready(main).catch(console.error);
})();
