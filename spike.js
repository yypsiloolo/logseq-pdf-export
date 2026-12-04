/* Spike: klärt, was ein Plugin in der Logseq-DB-Desktop-App kann.
 * Befehle (Command Palette, Strg+Shift+P):
 *   "PDF Spike: Probe"      -> sammelt Fakten, speichert sie als probe.json im Plugin-Storage
 *   "PDF Spike: Print DOM"  -> klont die sichtbare Seite in ein Druck-iframe und druckt
 */

async function attempt(fn) {
  try {
    const v = await fn();
    return { ok: true, value: v };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) };
  }
}

function keysOf(o, limit = 60) {
  try { return Object.keys(o).slice(0, limit); } catch (e) { return String(e); }
}

async function probe() {
  const r = {};
  r.time = new Date().toISOString();

  // 1. App / Version
  r.appInfo = await attempt(() => logseq.App.getInfo());
  r.currentGraph = await attempt(() => logseq.App.getCurrentGraph());

  // 2. Daten-API: aktuelle Seite + Blockbaum
  r.currentPage = await attempt(() => logseq.Editor.getCurrentPage());
  r.blockTree = await attempt(async () => {
    const t = await logseq.Editor.getCurrentPageBlocksTree();
    return JSON.parse(JSON.stringify(t || [])).slice(0, 5);
  });

  // 3. DOM-Zugriff (Sandbox-Frage)
  r.dom = await attempt(() => {
    const p = window.parent;
    const doc = p.document;
    const main = doc.querySelector("#main-content-container") || doc.querySelector("#main-container");
    return {
      sameOrigin: true,
      mainFound: !!main,
      mainHtmlLength: main ? main.innerHTML.length : 0,
      pageTitleEl: !!doc.querySelector(".page-title, .ls-page-title, h1"),
      blockCount: doc.querySelectorAll(".ls-block").length,
    };
  });

  // 4. Electron / Dateisystem
  r.electron = await attempt(() => {
    const p = window.parent;
    return {
      userAgent: navigator.userAgent,
      parentRequire: typeof p.require,
      parentProcess: typeof p.process,
      parentApis: typeof p.apis,
      apisKeys: p.apis ? keysOf(p.apis) : null,
      parentLogseqDesktop: typeof p.logseq,
    };
  });

  // 5. Speichern
  r.saving = await attempt(() => ({
    showSaveFilePicker: typeof window.showSaveFilePicker,
    showDirectoryPicker: typeof window.showDirectoryPicker,
    parentShowSaveFilePicker: typeof window.parent.showSaveFilePicker,
    fileStorage: typeof logseq.FileStorage,
    assets: typeof logseq.Assets,
    utils: typeof logseq.Utils,
    parentPrint: typeof window.parent.print,
  }));

  // 6. Ergebnis ablegen (so kann ich es von der Platte lesen)
  const json = JSON.stringify(r, null, 2);
  r.stored = await attempt(async () => {
    await logseq.FileStorage.setItem("probe.json", json);
    return "probe.json gespeichert";
  });
  console.log("[pdf-spike] probe", r);
  logseq.UI.showMsg(
    "Probe fertig. DOM: " + (r.dom.ok ? "JA" : "NEIN") + " | Storage: " + (r.stored.ok ? "ok" : "fehlt"),
    r.dom.ok ? "success" : "warning",
    { timeout: 8000 }
  );
}

async function printDom() {
  const res = await attempt(() => {
    const pdoc = window.parent.document;
    const main = pdoc.querySelector("#main-content-container") || pdoc.querySelector("#main-container");
    if (!main) throw new Error("Hauptinhalt nicht gefunden");
    const frame = pdoc.createElement("iframe");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
    pdoc.body.appendChild(frame);
    const d = frame.contentDocument;
    // Styles der Elternseite mitnehmen, damit es aussieht wie in Logseq
    const styles = Array.from(pdoc.querySelectorAll("link[rel=stylesheet], style"))
      .map((n) => n.outerHTML).join("\n");
    d.open();
    d.write("<!doctype html><html><head><meta charset='utf-8'>" + styles +
      "<style>@page{size:A4;margin:16mm} body{background:#fff!important;overflow:visible!important}</style></head><body>" +
      main.innerHTML + "</body></html>");
    d.close();
    setTimeout(() => { frame.contentWindow.focus(); frame.contentWindow.print(); }, 800);
    return "Druckdialog sollte erscheinen";
  });
  logseq.UI.showMsg(res.ok ? res.value : "Fehler: " + res.error, res.ok ? "success" : "error", { timeout: 8000 });
  console.log("[pdf-spike] print", res);
}

function main() {
  logseq.App.registerCommandPalette({ key: "pdf-spike-probe", label: "PDF Spike: Probe" }, probe);
  logseq.App.registerCommandPalette({ key: "pdf-spike-print", label: "PDF Spike: Print DOM" }, printDom);
  console.log("[pdf-spike] geladen");
}

logseq.ready(main).catch(console.error);
