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


function treeToList(blocks) {
  return {
    ul: blocks.map((b) => {
      const text = (b.content || b.title || "").split("\n")[0] || " ";
      const kids = b.children && b.children.length ? treeToList(b.children) : null;
      return kids ? { stack: [{ text }, kids] } : { text };
    }),
  };
}

async function makePdf() {
  const r = { time: new Date().toISOString() };
  r.pdfmake = typeof window.pdfMake;
  const page = await logseq.Editor.getCurrentPage();
  const tree = (await logseq.Editor.getCurrentPageBlocksTree()) || [];
  const doc = {
    pageSize: "A4",
    pageMargins: [50, 50, 50, 60],
    content: [{ text: page ? page.title : "?", style: "h1" }, treeToList(tree)],
    styles: { h1: { fontSize: 22, bold: true, margin: [0, 0, 0, 12] } },
    defaultStyle: { fontSize: 11 },
    footer: (cur, total) => ({ text: "Seite " + cur + " / " + total, alignment: "center", fontSize: 9, margin: [0, 20, 0, 0] }),
  };
  r.bytes = await attempt(async () => {
    const buf = await window.pdfMake.createPdf(doc).getBuffer();
    window.__pdfBytes = buf;
    return buf.length;
  });
  const bytes = window.__pdfBytes;
  r.writeFileBytesSource = await attempt(() => String(window.parent.apis.writeFileBytes).slice(0, 400));
  r.writeFileBytes = await attempt(async () => {
    const path = "C:/Users/carlo/.logseq/storages/logseq-pdf-export/spike-test.pdf";
    return await window.parent.apis.writeFileBytes(path, bytes);
  });
  r.savePicker = await attempt(async () => {
    const h = await window.showSaveFilePicker({ suggestedName: "spike-test.pdf", types: [{ accept: { "application/pdf": [".pdf"] } }] });
    const w = await h.createWritable();
    await w.write(bytes);
    await w.close();
    return "gespeichert";
  });
  await attempt(() => logseq.FileStorage.setItem("probe2.json", JSON.stringify(r, null, 2)));
  logseq.UI.showMsg("PDF-Test: bytes=" + (r.bytes.ok ? r.bytes.value : "FEHLER") + ", writeFileBytes=" + (r.writeFileBytes.ok ? "ok" : "fehler") + ", picker=" + (r.savePicker.ok ? "ok" : "fehler"), "success", { timeout: 10000 });
}

function collectIds(v, out) {
  if (Array.isArray(v)) v.forEach((x) => collectIds(x, out));
  else if (v && typeof v === "object") {
    const ks = Object.keys(v);
    if (ks.length === 1 && ks[0] === "id" && typeof v.id === "number") out.add(v.id);
    else ks.forEach((k) => collectIds(v[k], out));
  }
}

async function probeData() {
  const r = { time: new Date().toISOString() };
  const page = await logseq.Editor.getCurrentPage();
  r.page = page;
  const ids = new Set();

  // Alle Blöcke der Seite mit allen Attributen
  r.blocks = await attempt(async () => {
    const res = await logseq.DB.datascriptQuery(
      "[:find (pull ?b [*]) :in $ ?pid :where [?b :block/page ?pid]]", page.id);
    const flat = (res || []).map((x) => (Array.isArray(x) ? x[0] : x));
    collectIds(flat, ids);
    return flat;
  });
  // Die Seite selbst
  r.pageEntity = await attempt(async () => {
    const res = await logseq.DB.datascriptQuery("[:find (pull ?p [*]) :in $ ?pid :where [?p :db/id ?pid]]", page.id);
    const flat = (res || []).map((x) => (Array.isArray(x) ? x[0] : x));
    collectIds(flat, ids);
    return flat;
  });
  // Referenzierte Entities auflösen (Properties, Tags, Status, Seiten, Assets ...)
  r.resolved = await attempt(async () => {
    const out = {};
    for (const id of ids) {
      const res = await logseq.DB.datascriptQuery(
        "[:find (pull ?e [:db/id :db/ident :block/title :block/name :block/uuid :logseq.property/type :logseq.property.asset/type :logseq.property.asset/checksum]) :in $ ?id :where [?e :db/id ?id]]", id);
      out[id] = (res || []).map((x) => (Array.isArray(x) ? x[0] : x))[0];
    }
    return out;
  });
  r.blockProperties = await attempt(async () => {
    const tree = (await logseq.Editor.getCurrentPageBlocksTree()) || [];
    const flat = [];
    const walk = (a) => a.forEach((b) => { flat.push(b); walk(b.children || []); });
    walk(tree);
    const o = {};
    for (const b of flat.slice(0, 40)) {
      o[b.uuid] = await logseq.Editor.getBlockProperties(b.uuid);
    }
    return o;
  });

  // Was Logseq im DOM sichtbar macht (Queries, Embeds, Bilder, Referenzen)
  r.dom = await attempt(() => {
    const doc = window.parent.document;
    const main = doc.querySelector("#main-content-container") || doc.body;
    const txt = (el) => (el.innerText || "").slice(0, 300);
    return {
      images: Array.from(main.querySelectorAll("img")).slice(0, 10).map((i) => i.getAttribute("src")),
      customQueries: Array.from(main.querySelectorAll(".custom-query")).slice(0, 5).map(txt),
      embeds: Array.from(main.querySelectorAll(".embed-block, .embed-page, .block-ref-wrap")).slice(0, 5).map(txt),
      pageRefs: Array.from(main.querySelectorAll(".page-ref")).slice(0, 10).map(txt),
      blockRefs: Array.from(main.querySelectorAll(".block-ref")).slice(0, 10).map(txt),
      tables: main.querySelectorAll("table").length,
      propertyBlocks: Array.from(main.querySelectorAll(".block-properties, .ls-properties-area, .properties")).slice(0, 5).map(txt),
      pageTitle: txt(main.querySelector("h1, .page-title") || main),
    };
  });

  await attempt(() => logseq.FileStorage.setItem("probe3.json", JSON.stringify(r, null, 2)));
  logseq.UI.showMsg("Daten-Probe fertig (probe3.json)", "success", { timeout: 6000 });
}

function main() {
  logseq.App.registerCommandPalette({ key: "pdf-spike-probe", label: "PDF Spike: Probe" }, probe);
  logseq.App.registerCommandPalette({ key: "pdf-spike-print", label: "PDF Spike: Print DOM" }, printDom);
  logseq.App.registerCommandPalette({ key: "pdf-spike-make", label: "PDF Spike: Make PDF" }, makePdf);
  logseq.App.registerCommandPalette({ key: "pdf-spike-data", label: "PDF Spike: Probe Data" }, probeData);
  console.log("[pdf-spike] geladen");
}

logseq.ready(main).catch(console.error);
