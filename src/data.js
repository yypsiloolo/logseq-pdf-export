/* Logseq-Zugriff: liest eine Seite und baut das Seitenmodell. Nur im Plugin lauffähig. */
(function (root) {
  var UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
  var log = [];
  function note(kind, detail) { log.push({ kind: kind, detail: detail }); }

  async function titleOf(uuid) {
    try {
      var p = await logseq.Editor.getPage(uuid);
      if (p && (p.title || p.originalName || p.name)) return p.title || p.originalName || p.name;
    } catch (e) {}
    try {
      var b = await logseq.Editor.getBlock(uuid);
      if (b && (b.content || b.title)) return b.content || b.title;
    } catch (e) {}
    return null;
  }

  async function resolveText(text) {
    if (!text) return text;
    var out = text;
    var m;
    // Embeds und Queries (Ergebnisse folgen später)
    out = out.replace(new RegExp("\\{\\{embed\\s+\\(\\(" + "(" + UUID + ")" + "\\)\\)\\s*\\}\\}", "g"), "[[Embed: $1]]");
    out = out.replace(new RegExp("\\{\\{embed\\s+\\[\\[(" + UUID + ")\\]\\]\\s*\\}\\}", "g"), "[[Embed: $1]]");
    out = out.replace(/\{\{query\s+([^}]*)\}\}/g, function (_, q) { note("query-placeholder", q); return "Query: " + q.trim(); });
    var re = new RegExp("(\\[\\[|\\(\\()(" + UUID + ")(\\]\\]|\\)\\))", "g");
    var seen = {};
    while ((m = re.exec(out))) seen[m[2]] = 1;
    for (var u of Object.keys(seen)) {
      var t = await titleOf(u);
      out = out.split("[[" + u + "]]").join("[[" + (t || u) + "]]").split("((" + u + "))").join(t || u);
      out = out.split("[[Embed: " + u + "]]").join("[[Embed: " + (t || u) + "]]");
    }
    return out;
  }

  var nameCache = {};
  async function propName(ident) {
    if (nameCache[ident]) return nameCache[ident];
    if (!/^:[A-Za-z0-9._\/-]+$/.test(ident)) return null;
    try {
      var res = await logseq.DB.datascriptQuery("[:find ?t :where [?p :db/ident " + ident + "] [?p :block/title ?t]]");
      var t = res && res[0] && (Array.isArray(res[0]) ? res[0][0] : res[0]);
      if (t) return (nameCache[ident] = t);
    } catch (e) { note("propname-error", String(e)); }
    return null;
  }

  async function blobToDataUrl(blob) {
    return await new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = reject;
      fr.readAsDataURL(blob);
    });
  }

  async function toPngDataUrl(dataUrl) {
    return await new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var c = document.createElement("canvas");
        c.width = img.naturalWidth || 800; c.height = img.naturalHeight || 600;
        c.getContext("2d").drawImage(img, 0, 0);
        resolve(c.toDataURL("image/png"));
      };
      img.onerror = reject;
      img.src = dataUrl;
    });
  }

  async function loadAsset(asset, graphPath) {
    var file = "assets/" + asset.uuid + "." + asset.ext;
    var base = String(graphPath).replace(/\\/g, "/");
    var candidates = [];
    var conv = "assets:///" + base.replace(/^([A-Za-z]):\//, "$1/logseq__colon/") + "/" + file;
    candidates.push(conv, encodeURI(conv));
    try {
      var doc = window.parent.document;
      Array.from(doc.querySelectorAll("img")).forEach(function (i) {
        var s = i.getAttribute("src") || "";
        if (s.indexOf(asset.uuid) !== -1) candidates.push(s);
      });
    } catch (e) {}
    for (var url of candidates) {
      try {
        var resp = await fetch(url);
        if (!resp.ok) { note("asset-http", url + " -> " + resp.status); continue; }
        var blob = await resp.blob();
        var du = await blobToDataUrl(blob);
        if (!/^data:image\/(png|jpeg)/.test(du)) du = await toPngDataUrl(du);
        note("asset-ok", url);
        return du;
      } catch (e) { note("asset-fail", url + " -> " + e); }
    }
    return null;
  }

  var cfg = { embedDepth: 3 };
  var assetCache = {};
  async function walkAssets(blocks, graphPath) {
    for (var b of blocks) {
      if (b.asset) {
        if (!(b.asset.uuid in assetCache)) assetCache[b.asset.uuid] = await loadAsset(b.asset, graphPath);
        b.asset.dataUrl = assetCache[b.asset.uuid];
      }
      await walkAssets(b.children, graphPath);
      if (b.embed && b.embed.blocks) await walkAssets(b.embed.blocks, graphPath);
    }
  }

  async function pullEntity(id) {
    var r = await logseq.DB.datascriptQuery("[:find (pull ?id [*]) :in $ ?id]", id);
    return r && r[0] ? (Array.isArray(r[0]) ? r[0][0] : r[0]) : null;
  }

  function fmtDate(ms) {
    if (!ms) return "";
    var d = new Date(ms);
    function p2(n) { return String(n).padStart(2, "0"); }
    return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()) + " " + p2(d.getHours()) + ":" + p2(d.getMinutes());
  }

  async function runQuery(text) {
    var M = root.PdfExportModel;
    var res = (await logseq.DB.q(text)) || [];
    var rows = [];
    for (var r of res.slice(0, 300)) {
      var item = r && r.uuid ? r : null;
      if (!item) continue;
      var props = (await logseq.Editor.getBlockProperties(item.uuid)) || {};
      var full = (await logseq.Editor.getBlock(item.uuid)) || item;
      var tags = props[":block/tags"] || [];
      rows.push([
        item.title || item.content || item.name || "",
        (Array.isArray(tags) ? tags : [tags]).map(M.formatValue).filter(Boolean).map(function (t) { return "#" + t; }).join(" "),
        props[":logseq.property/status"] ? M.formatValue(props[":logseq.property/status"]) : "",
        fmtDate(full.createdAt),
        fmtDate(full.updatedAt),
      ]);
    }
    return { text: text, columns: ["Name", "Tags", "Status", "Erstellt am", "Aktualisiert am"], rows: rows };
  }

  async function loadEmbed(linkId, state, ctx) {
    var M = root.PdfExportModel;
    var e = await pullEntity(linkId);
    if (!e) return { title: "?", error: "Ziel nicht gefunden" };
    var title = e.title || e.content || e.name || "";
    var isPage = !!e.name;
    var seen = state.stack.filter(function (x) { return x === e.uuid; }).length;
    if (seen >= 2 || state.stack.length > cfg.embedDepth) { note("embed-cycle", title); return { title: title, cycle: true }; }
    var next = { stack: state.stack.concat(e.uuid) };
    var tree = isPage ? (await logseq.Editor.getPageBlocksTree(e.uuid)) || [] : [await logseq.Editor.getBlock(e.uuid, { includeChildren: true })];
    return { title: title, isPage: isPage, blocks: await M.buildBlocks(tree.filter(Boolean), ctx, next) };
  }

  async function loadRefs(page, ctx, state) {
    var M = root.PdfExportModel;
    var groups = (await logseq.Editor.getPageLinkedReferences(page.uuid)) || [];
    var out = [];
    for (var g of groups) {
      var pg = g[0] || {};
      var blocks = (g[1] || []).map(function (b) { return { uuid: b.uuid, content: b.content || b.title || "", children: [] }; });
      out.push({ title: pg.title || pg.originalName || pg.name || "?", blocks: await M.buildBlocks(blocks, ctx, state) });
    }
    return out;
  }

  /** pageRef: Seitenname oder UUID. opts.linkedRefs: Verlinkte Referenzen anhängen. */
  async function loadPage(pageRef, opts) {
    opts = opts || {};
    cfg.embedDepth = opts.embedDepth || 3;
    log = [];
    assetCache = {};
    var M = root.PdfExportModel;
    var page = await logseq.Editor.getPage(pageRef);
    if (!page) throw new Error("Seite nicht gefunden: " + pageRef);
    var tree = (await logseq.Editor.getPageBlocksTree(page.uuid)) || [];
    var ctx = {
      getProps: function (u) { return logseq.Editor.getBlockProperties(u); },
      propName: propName,
      resolveText: resolveText,
      runQuery: runQuery,
      loadEmbed: function (id, st) { return loadEmbed(id, st, ctx); },
    };
    if (opts.queries === false) delete ctx.runQuery;
    if (opts.embeds === false) delete ctx.loadEmbed;
    var blocks = await M.buildBlocks(tree, ctx, { stack: [page.uuid] });

    var pageProps = {};
    try { pageProps = (await logseq.Editor.getPageProperties(page.uuid)) || {}; } catch (e) { note("pageprops-error", String(e)); }
    var tags = [];
    var rawTags = pageProps[":block/tags"] || [];
    (Array.isArray(rawTags) ? rawTags : [rawTags]).forEach(function (t) { var v = M.formatValue(t); if (v) tags.push(v); });
    var rows = await M.propertyRows(pageProps, ctx);

    var refs = [];
    if (opts.linkedRefs) {
      try { refs = await loadRefs(page, ctx, { stack: [page.uuid] }); } catch (e) { note("refs-error", String(e)); }
    }
    var graph = await logseq.App.getCurrentGraph();
    await walkAssets(blocks, graph && graph.path);
    for (var rg of refs) await walkAssets(rg.blocks, graph && graph.path);
    return { refs: refs, title: page.title || page.originalName || page.name, tags: tags, props: rows, blocks: blocks, log: log };
  }

  root.PdfExportData = { loadPage: loadPage };
})(typeof self !== "undefined" ? self : this);
