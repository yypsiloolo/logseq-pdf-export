/* Seitenmodell -> pdfmake-Dokumentdefinition. Reine Funktion. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./markdown.js"));
  else root.PdfExportRender = factory(root.PdfExportMarkdown);
})(typeof self !== "undefined" ? self : this, function (md) {
  var STATUS_LABEL = { todo: "TODO", doing: "DOING", done: "DONE", now: "NOW", later: "LATER", waiting: "WAITING", canceled: "CANCELED", cancelled: "CANCELED", backlog: "BACKLOG", "in review": "IN REVIEW" };
  var STATUS_COLOR = { done: "#2e7d32", canceled: "#9e9e9e", cancelled: "#9e9e9e", doing: "#e65100", now: "#e65100" };

  function blockHasContent(b) {
    return (b.text && b.text.trim()) || b.status || b.tags.length || b.props.length || b.asset || b.children.some(blockHasContent);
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
    if (b.props.length) {
      stack.push({
        margin: [0, 1, 0, 1],
        stack: b.props.map(function (r) {
          return { text: [{ text: r[0] + ": ", bold: true, color: "#555555" }, { text: md.inline(r[1]) }], fontSize: 9.5 };
        }),
      });
    }
    if (tags.length) {
      stack.push({ text: tags.map(function (t) { return { text: "#" + t + "  ", color: "#1a5fb4" }; }), fontSize: 9, margin: [0, 1, 0, 1] });
    }
    var kids = blockList(b.children, opts, depth + 1);
    if (kids) stack.push(kids);
    return stack.length === 1 ? stack[0] : { stack: stack };
  }

  function blockList(blocks, opts, depth) {
    var items = blocks.filter(blockHasContent).map(function (b) { return blockNode(b, opts, depth); });
    if (!items.length) return null;
    return { ul: items, margin: [0, 1, 0, 1], markerColor: "#666666" };
  }

  /** model: { title, tags[], props[[n,v]], blocks[] } ; opts: { pageSize } */
  function buildDoc(model, opts) {
    opts = opts || {};
    var pageSize = opts.pageSize || "A4";
    var content = [{ text: model.title || "", fontSize: 24, bold: true, margin: [0, 0, 0, 6] }];
    var pageTags = (model.tags || []).filter(function (t) { return t !== "Page"; });
    if (pageTags.length) content.push({ text: pageTags.map(function (t) { return { text: "#" + t + "  ", color: "#1a5fb4" }; }), fontSize: 10, margin: [0, 0, 0, 4] });
    if (model.props && model.props.length) {
      content.push({
        margin: [0, 0, 0, 8],
        stack: model.props.map(function (r) { return { text: [{ text: r[0] + ": ", bold: true, color: "#555555" }, { text: md.inline(r[1]) }], fontSize: 10 }; }),
      });
    }
    var list = blockList(model.blocks || [], { contentWidth: pageSize === "Letter" ? 490 : 495 }, 0);
    if (list) content.push(list);
    return {
      pageSize: pageSize,
      pageMargins: [50, 50, 50, 55],
      info: { title: model.title || "Logseq Export", creator: "Logseq PDF Export" },
      content: content,
      defaultStyle: { fontSize: 11, lineHeight: 1.15 },
      footer: function (cur, total) {
        return { text: "Seite " + cur + " / " + total, alignment: "center", fontSize: 9, color: "#888888", margin: [0, 20, 0, 0] };
      },
    };
  }

  return { buildDoc: buildDoc };
});
