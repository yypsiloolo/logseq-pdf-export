/* Seitenmodell -> pdfmake-Dokumentdefinition. Reine Funktion. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./markdown.js"));
  else root.PdfExportRender = factory(root.PdfExportMarkdown);
})(typeof self !== "undefined" ? self : this, function (md) {
  var STATUS_LABEL = { todo: "TODO", doing: "DOING", done: "DONE", now: "NOW", later: "LATER", waiting: "WAITING", canceled: "CANCELED", cancelled: "CANCELED", backlog: "BACKLOG", "in review": "IN REVIEW" };
  var STATUS_COLOR = { done: "#2e7d32", canceled: "#9e9e9e", cancelled: "#9e9e9e", doing: "#e65100", now: "#e65100" };

  function blockHasContent(b) {
    return (b.text && b.text.trim()) || b.status || b.tags.length || b.props.length || b.asset || b.query || b.embed || b.children.some(blockHasContent);
  }

  function badge(status) {
    var key = status.toLowerCase();
    return { text: (STATUS_LABEL[key] || status.toUpperCase()) + " ", bold: true, fontSize: 8.5, color: STATUS_COLOR[key] || "#555555" };
  }

  function blockNode(b, opts, depth) {
    var stack = [];
    var nodes = b.asset && b.asset.dataUrl ? [] : md.blockContent(b.text, { heading: b.heading });
    var tags = b.tags.filter(function (t) { return !(b.asset && t === "Asset") && !(b.status && t === "Task"); });
    var done = /^(done|canceled|cancelled)$/i.test(b.status || "");
    if (b.status) {
      if (nodes.length && Array.isArray(nodes[0].text)) nodes[0].text.unshift(badge(b.status));
      else nodes.unshift({ text: [badge(b.status)] });
    }
    if (done) nodes.forEach(function (n) { if (Array.isArray(n.text)) n.text.forEach(function (r) { if (r.color === undefined) r.color = "#777777"; }); });
    stack = stack.concat(nodes);

    if (b.asset) {
      if (b.asset.dataUrl) {
        var maxW = (opts.contentWidth || 480) - 18 * (depth + 1);
        var w = b.asset.width ? Math.min(b.asset.width, maxW) : maxW;
        var img = { image: b.asset.dataUrl, width: w, margin: [0, 3, 0, 3] };
        if (b.asset.height && b.asset.width && b.asset.height * (w / b.asset.width) > 650) img = { image: b.asset.dataUrl, fit: [w, 650], margin: [0, 3, 0, 3] };
        stack.push(img);
      } else {
        stack.push({ text: "[Bild konnte nicht geladen werden: " + (b.text || b.asset.uuid) + "]", italics: true, color: "#b00020", fontSize: 9 });
      }
    }
    if (b.query) stack.push(queryNode(b.query));
    if (b.embed) stack.push(embedNode(b.embed, opts, depth));
    if (b.props.length && opts.showProps !== false) {
      stack.push({
        margin: [0, 1, 0, 1],
        stack: b.props.map(function (r) {
          return { text: [{ text: r[0] + ": ", bold: true, color: "#555555" }, { text: md.inline(r[1]) }], fontSize: 9.5 };
        }),
      });
    }
    if (tags.length && opts.showTags !== false) {
      stack.push({ text: tags.map(function (t) { return { text: "#" + t + "  ", color: "#1a5fb4" }; }), fontSize: 9, margin: [0, 1, 0, 1] });
    }
    var kids = blockList(b.children, opts, depth + 1);
    if (kids) stack.push(kids);
    return stack.length === 1 ? stack[0] : { stack: stack };
  }

  var TABLE_LAYOUT = {
    hLineWidth: function () { return 0.5; }, vLineWidth: function () { return 0; },
    hLineColor: function () { return "#d0d0d0"; },
    fillColor: function (ri) { return ri === 0 ? "#f2f2f2" : null; },
  };

  function queryNode(q) {
    var head = { text: [{ text: "Abfrage ", bold: true, color: "#555555" }, { text: q.text || "", color: "#777777" }, { text: q.error ? "" : "  (" + (q.rows ? q.rows.length : 0) + ")", color: "#777777" }], fontSize: 9, margin: [0, 2, 0, 2] };
    if (q.error) return { stack: [head, { text: "Abfrage konnte nicht ausgeführt werden: " + q.error, color: "#b00020", fontSize: 9 }] };
    if (!q.rows || !q.rows.length) return { stack: [head, { text: "Keine Ergebnisse.", italics: true, color: "#777777", fontSize: 9 }] };
    var cols = q.columns;
    var body = [cols.map(function (c) { return { text: c, bold: true, fontSize: 9, color: "#555555", margin: [2, 2, 2, 2] }; })];
    q.rows.forEach(function (r) {
      body.push(r.map(function (c) { return { text: md.inline(c || ""), fontSize: 9.5, margin: [2, 2, 2, 2] }; }));
    });
    var widths = cols.map(function (_, i) { return i === 0 ? "*" : "auto"; });
    return { stack: [head, { table: { headerRows: 1, widths: widths, body: body }, layout: TABLE_LAYOUT }], margin: [0, 2, 0, 4] };
  }

  function embedNode(e, opts, depth) {
    var title = { text: [{ text: "Eingebettet: ", color: "#777777" }, { text: e.title || "", bold: true }], fontSize: 9.5, margin: [0, 0, 0, 2] };
    var inner;
    if (e.error) inner = { text: "Embed konnte nicht geladen werden: " + e.error, color: "#b00020", fontSize: 9 };
    else if (e.cycle) inner = { text: "Nicht erneut dargestellt (zirkulärer oder zu tief verschachtelter Embed).", italics: true, color: "#777777", fontSize: 9 };
    else inner = blockList(e.blocks || [], opts, depth + 1) || { text: "(leer)", italics: true, color: "#777777", fontSize: 9 };
    return {
      table: { widths: ["*"], body: [[{ stack: [title, inner], margin: [8, 3, 3, 3] }]] },
      layout: { hLineWidth: function () { return 0; }, vLineWidth: function (i) { return i === 0 ? 2.5 : 0; }, vLineColor: function () { return "#9bb7d4"; } },
      margin: [0, 3, 0, 3],
    };
  }

  function blockList(blocks, opts, depth) {
    var visible = blocks.filter(blockHasContent);
    if (!visible.length) return null;
    var groups = [];
    visible.forEach(function (b) {
      var last = groups[groups.length - 1];
      if (last && last.ordered === !!b.ordered) last.items.push(b);
      else groups.push({ ordered: !!b.ordered, items: [b] });
    });
    var lists = groups.map(function (g) {
      var items = g.items.map(function (b) { return blockNode(b, opts, depth); });
      return g.ordered ? { ol: items, margin: [0, 1, 0, 1] } : { ul: items, margin: [0, 1, 0, 1], markerColor: "#666666" };
    });
    return lists.length === 1 ? lists[0] : { stack: lists };
  }

  /** model: { title, tags[], props[[n,v]], blocks[] } ; opts: { pageSize } */
  function buildDoc(model, opts) {
    opts = opts || {};
    var pageSize = opts.pageSize || "A4";
    var content = opts.showTitle === false ? [] : [{ text: model.title || "", fontSize: 24, bold: true, margin: [0, 0, 0, 6] }];
    var pageTags = opts.showTags === false ? [] : (model.tags || []).filter(function (t) { return t !== "Page"; });
    if (pageTags.length) content.push({ text: pageTags.map(function (t) { return { text: "#" + t + "  ", color: "#1a5fb4" }; }), fontSize: 10, margin: [0, 0, 0, 4] });
    if (opts.showProps !== false && model.props && model.props.length) {
      content.push({
        margin: [0, 0, 0, 8],
        stack: model.props.map(function (r) { return { text: [{ text: r[0] + ": ", bold: true, color: "#555555" }, { text: md.inline(r[1]) }], fontSize: 10 }; }),
      });
    }
    var landscape = opts.orientation === "landscape";
    var pageW = (pageSize === "Letter" ? 612 : 595.28), pageH = (pageSize === "Letter" ? 792 : 841.89);
    if (landscape) { var t = pageW; pageW = pageH; pageH = t; }
    var mm = typeof opts.marginMm === "number" ? opts.marginMm : 18;
    var m = Math.round(mm * 2.835);
    var ropts = { contentWidth: pageW - 2 * m, showProps: opts.showProps, showTags: opts.showTags };
    var list = blockList(model.blocks || [], ropts, 0);
    if (list) content.push(list);
    if (model.refs && model.refs.length) {
      content.push({ text: "Verlinkte Referenzen", fontSize: 14, bold: true, margin: [0, 18, 0, 4], pageBreak: undefined });
      model.refs.forEach(function (g) {
        content.push({ text: g.title, bold: true, color: "#1a5fb4", margin: [0, 6, 0, 2] });
        var l = blockList(g.blocks, ropts, 0);
        if (l) content.push(l);
      });
    }
    return {
      pageSize: pageSize,
      pageOrientation: landscape ? "landscape" : "portrait",
      pageMargins: [m, m, m, m + 8],
      info: { title: model.title || "Logseq Export", creator: "Logseq PDF Export" },
      content: content,
      defaultStyle: { fontSize: opts.fontSize || 11, lineHeight: 1.15 },
      footer: opts.pageNumbers === false ? undefined : function (cur, total) {
        var txt = String(opts.pageNumberText || "Seite {page} / {pages}").replace(/\{page\}/g, cur).replace(/\{pages\}/g, total);
        return { text: txt, alignment: "center", fontSize: 9, color: "#888888", margin: [0, 14, 0, 0] };
      },
    };
  }

  return { buildDoc: buildDoc };
});
