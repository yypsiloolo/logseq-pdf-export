/* Entwickler-Hilfe: schreibt rohe Seitendaten + DOM-Ausschnitte nach page-dump.json (Plugin-Storage). */
(function () {
  function ids(v, out) {
    if (Array.isArray(v)) v.forEach(function (x) { ids(x, out); });
    else if (v && typeof v === "object") {
      var k = Object.keys(v);
      if (k.length === 1 && k[0] === "id" && typeof v.id === "number") out[v.id] = 1;
      else k.forEach(function (x) { ids(v[x], out); });
    }
  }
  async function pull(id) {
    try {
      var r = await logseq.DB.datascriptQuery("[:find (pull ?id [*]) :in $ ?id]", id);
      return r && r[0] ? (Array.isArray(r[0]) ? r[0][0] : r[0]) : null;
    } catch (e) { return { error: String(e) }; }
  }
  async function dump() {
    var out = { time: new Date().toISOString() };
    try {
      var page = await logseq.Editor.getCurrentPage();
      out.page = page && { id: page.id, uuid: page.uuid, title: page.title };
      var res = await logseq.DB.datascriptQuery("[:find (pull ?b [*]) :in $ ?pid :where [?b :block/page ?pid]]", page.id);
      var blocks = (res || []).map(function (x) { return Array.isArray(x) ? x[0] : x; });
      // nur Blöcke, die nach Query/Embed/Referenz aussehen oder Property-Referenzen haben
      var COMMON = { content: 1, title: 1, "full-title": 1, "created-at": 1, "updated-at": 1, id: 1, uuid: 1, order: 1, page: 1, parent: 1 };
      var interesting = blocks.filter(function (b) {
        return Object.keys(b).some(function (k) { return !COMMON[k]; });
      });
      out.interestingBlocks = interesting;
      var want = {};
      ids(interesting, want);
      out.entities = {};
      var n = 0;
      for (var id of Object.keys(want)) { if (n++ > 60) break; out.entities[id] = await pull(Number(id)); }
      // Query-Blöcke testweise ausführen
      out.queryTests = [];
      for (var qb of interesting) {
        var qref = qb[":logseq.property/query"];
        if (!qref) continue;
        var qe = out.entities[qref.id];
        var qtext = qe && (qe.content || qe.title);
        var t = { block: qb.uuid, text: qtext };
        try {
          var qr = await logseq.DB.q(qtext);
          t.q = { count: qr && qr.length, sample: JSON.parse(JSON.stringify(qr || [])).slice(0, 3) };
        } catch (e) { t.qError = String(e); }
        out.queryTests.push(t);
      }
      try {
        var lr = await logseq.Editor.getPageLinkedReferences(page.uuid);
        out.linkedRefs = { isArray: Array.isArray(lr), type: typeof lr, keys: lr && typeof lr === "object" ? Object.keys(lr).slice(0, 10) : null,
          sample: JSON.parse(JSON.stringify(lr === undefined ? null : lr)) };
        if (JSON.stringify(out.linkedRefs.sample).length > 4000) out.linkedRefs.sample = JSON.stringify(out.linkedRefs.sample).slice(0, 4000);
      } catch (e) { out.linkedRefs = { error: String(e) }; }
      try {
        var tree = (await logseq.Editor.getPageBlocksTree(page.uuid)) || [];
        var flat = [];
        (function walk(a) { a.forEach(function (x) { flat.push(x); walk(x.children || []); }); })(tree);
        var qn = flat.filter(function (x) { return x[":logseq.property/query"]; })[0];
        if (qn) {
          var qp = await logseq.Editor.getBlockProperties(qn.uuid);
          out.queryNode = { nodeKeys: Object.keys(qn), propKeys: Object.keys(qp || {}), sorting: qn[":logseq.property.table/sorting"], propsSorting: qp && qp[":logseq.property.table/sorting"] };
        }
      } catch (e) { out.queryNode = { error: String(e) }; }
      var doc = window.parent.document;
      var main = doc.querySelector("#main-content-container") || doc.body;
      var nodes = Array.from(main.querySelectorAll("[class*='query'], [class*='embed'], [data-embed]")).slice(0, 8);
      out.dom = nodes.map(function (el) {
        return { cls: el.className, text: (el.innerText || "").slice(0, 600) };
      });
      // Struktur der Query-Ergebnisse
      var res = main.querySelector(".custom-query-results");
      if (res) {
        var strip = function (h) { return h.replace(/<svg[\s\S]*?<\/svg>/g, "<svg/>").replace(/ style="[^"]*"/g, "").replace(/\s+/g, " "); };
        var roles = {}, tags = {};
        res.querySelectorAll("*").forEach(function (e) {
          var r = e.getAttribute("role"); if (r) roles[r] = (roles[r] || 0) + 1;
          tags[e.tagName] = (tags[e.tagName] || 0) + 1;
        });
        out.queryStructure = { roles: roles, tags: tags };
        var headRow = res.querySelector("[role='row'], tr, .ui__table-header, .table-header, thead");
        out.queryStructure.firstRowHtml = headRow ? strip(headRow.outerHTML).slice(0, 2500) : null;
        var rows = res.querySelectorAll("[role='row'], tr");
        out.queryStructure.rowCount = rows.length;
        out.queryStructure.secondRowHtml = rows[1] ? strip(rows[1].outerHTML).slice(0, 2500) : null;
        out.queryStructure.queryBlockHtml = (function () {
          var blk = res.closest(".ls-block");
          return blk ? { blockid: blk.getAttribute("blockid"), id: blk.id } : null;
        })();
      }
    } catch (e) { out.error = String((e && e.stack) || e); }
    await logseq.FileStorage.setItem("page-dump.json", JSON.stringify(out, null, 2));
    logseq.UI.showMsg("Dump geschrieben (page-dump.json)", "success", { timeout: 5000 });
  }
  window.PdfExportDebug = { dump: dump };
})();
