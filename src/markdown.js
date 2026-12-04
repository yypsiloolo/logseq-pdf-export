/* Markdown (Logseq-Dialekt) -> pdfmake-Knoten. Reine Funktionen, ohne Logseq-Abhängigkeit. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PdfExportMarkdown = factory();
})(typeof self !== "undefined" ? self : this, function () {
  var LINK = "#1a5fb4";
  var INLINE_RE = new RegExp(
    [
      "(?<code>`+)(?<codetext>[^`]+?)\\k<code>",
      "!\\[(?<imgalt>[^\\]]*)\\]\\((?<imgurl>[^)]+)\\)",
      "\\[(?<linktext>[^\\]]+)\\]\\((?<linkurl>[^)]+)\\)",
      "#\\[\\[(?<tagbr>[^\\]]+)\\]\\]",
      "\\[\\[(?<pageref>[^\\]]+)\\]\\]",
      "(?<=^|\\s)#(?<tag>[^\\s#.,;:!?()\\[\\]]+)",
      "\\*\\*(?<bold>.+?)\\*\\*",
      "__(?<bold2>.+?)__",
      "~~(?<strike>.+?)~~",
      "==(?<mark>.+?)==",
      "\\^\\^(?<mark2>.+?)\\^\\^",
      "\\*(?<ital>[^*\\s](?:[^*]*[^*\\s])?)\\*",
      "(?<![\\w])_(?<ital2>[^_\\s](?:[^_]*[^_\\s])?)_(?![\\w])",
      "<(?:ins|u)>(?<hunder>.+?)<\\/(?:ins|u)>",
      "<(?:b|strong)>(?<hbold>.+?)<\\/(?:b|strong)>",
      "<(?:i|em)>(?<hital>.+?)<\\/(?:i|em)>",
      "<(?:del|s|strike)>(?<hstrike>.+?)<\\/(?:del|s|strike)>",
      "<mark>(?<hmark>.+?)<\\/mark>",
      "<br\\s*\\/?>(?<hbr>)",
      "(?<url>https?:\\/\\/[^\\s<>)\\]]+)",
    ].join("|"),
    "g"
  );

  /** Inline-Markdown -> Array pdfmake-Textläufe */
  function inline(text, base) {
    base = base || {};
    var out = [];
    var last = 0;
    var m;
    var re = new RegExp(INLINE_RE.source, "g"); // eigene Instanz, wegen Rekursion
    function plain(s) { if (s) out.push(Object.assign({ text: s }, base)); }
    while ((m = re.exec(text))) {
      plain(text.slice(last, m.index));
      last = m.index + m[0].length;
      var g = m.groups;
      if (g.codetext !== undefined) {
        out.push(Object.assign({}, base, { text: g.codetext, font: "RobotoMono", fontSize: (base.fontSize || 11) * 0.9, background: "#eeeeee", color: "#a31515" }));
      } else if (g.imgurl !== undefined) {
        out.push(Object.assign({}, base, { text: "[Bild: " + (g.imgalt || g.imgurl) + "]", italics: true, color: "#777777" }));
      } else if (g.linkurl !== undefined) {
        out = out.concat(inline(g.linktext, Object.assign({}, base, { color: LINK, decoration: "underline", link: g.linkurl })));
      } else if (g.tagbr !== undefined) {
        out.push(Object.assign({}, base, { text: "#" + g.tagbr, color: LINK }));
      } else if (g.pageref !== undefined) {
        out.push(Object.assign({}, base, { text: g.pageref, color: LINK }));
      } else if (g.tag !== undefined) {
        out.push(Object.assign({}, base, { text: "#" + g.tag, color: LINK }));
      } else if (g.hunder !== undefined) {
        out = out.concat(inline(g.hunder, Object.assign({}, base, { decoration: "underline" })));
      } else if (g.hbold !== undefined) {
        out = out.concat(inline(g.hbold, Object.assign({}, base, { bold: true })));
      } else if (g.hital !== undefined) {
        out = out.concat(inline(g.hital, Object.assign({}, base, { italics: true })));
      } else if (g.hstrike !== undefined) {
        out = out.concat(inline(g.hstrike, Object.assign({}, base, { decoration: "lineThrough" })));
      } else if (g.hmark !== undefined) {
        out = out.concat(inline(g.hmark, Object.assign({}, base, { background: "#fff3a0" })));
      } else if (g.hbr !== undefined) {
        out.push(Object.assign({}, base, { text: "\n" }));
      } else if (g.url !== undefined) {
        out.push(Object.assign({}, base, { text: g.url, color: LINK, decoration: "underline", link: g.url }));
      } else if (g.bold !== undefined || g.bold2 !== undefined) {
        out = out.concat(inline(g.bold !== undefined ? g.bold : g.bold2, Object.assign({}, base, { bold: true })));
      } else if (g.ital !== undefined || g.ital2 !== undefined) {
        out = out.concat(inline(g.ital !== undefined ? g.ital : g.ital2, Object.assign({}, base, { italics: true })));
      } else if (g.strike !== undefined) {
        out = out.concat(inline(g.strike, Object.assign({}, base, { decoration: "lineThrough" })));
      } else {
        out = out.concat(inline(g.mark !== undefined ? g.mark : g.mark2, Object.assign({}, base, { background: "#fff3a0" })));
      }
    }
    plain(text.slice(last));
    return out;
  }

  function isTableLine(l) { return /^\s*\|.*\|\s*$/.test(l); }
  function isSepRow(cells) { return cells.every(function (c) { return /^\s*:?-{2,}:?\s*$/.test(c); }); }
  function splitRow(l) {
    var s = l.trim().replace(/^\|/, "").replace(/\|$/, "");
    return s.split("|").map(function (c) { return c.trim(); });
  }

  function tableNode(lines) {
    var rows = lines.map(splitRow);
    var header = false;
    if (rows.length > 1 && isSepRow(rows[1])) { header = true; rows.splice(1, 1); }
    var cols = Math.max.apply(null, rows.map(function (r) { return r.length; }));
    var body = rows.map(function (r, ri) {
      var cells = [];
      for (var i = 0; i < cols; i++) {
        var base = header && ri === 0 ? { bold: true } : {};
        cells.push({ text: inline(r[i] || "", base), margin: [2, 2, 2, 2] });
      }
      return cells;
    });
    return {
      table: { headerRows: header ? 1 : 0, widths: new Array(cols).fill("*"), body: body },
      layout: {
        hLineWidth: function () { return 0.5; }, vLineWidth: function () { return 0.5; },
        hLineColor: function () { return "#bbbbbb"; }, vLineColor: function () { return "#bbbbbb"; },
        fillColor: function (ri) { return header && ri === 0 ? "#f2f2f2" : null; },
      },
      margin: [0, 3, 0, 3],
    };
  }

  function codeNode(lines) {
    return {
      table: { widths: ["*"], body: [[{ text: lines.join("\n") || " ", font: "RobotoMono", fontSize: 8.5, margin: [4, 3, 4, 3], preserveLeadingSpaces: true }]] },
      layout: { hLineWidth: function () { return 0; }, vLineWidth: function () { return 0; }, fillColor: function () { return "#f4f4f4"; } },
      margin: [0, 3, 0, 3],
    };
  }

  var HEADING_SIZE = { 1: 20, 2: 17, 3: 14.5, 4: 13, 5: 12, 6: 11 };

  /** Mehrzeiliger Blocktext -> Array pdfmake-Knoten. opts.heading: 1..6 aus Property */
  function blockContent(text, opts) {
    opts = opts || {};
    var lines = String(text || "").split(/\r?\n/);
    var nodes = [];
    var para = [];
    function flushPara() {
      if (!para.length) return;
      var joined = para.join("\n");
      var size = opts.heading && !nodes.length ? HEADING_SIZE[opts.heading] : null;
      nodes.push({ text: inline(joined, size ? { bold: true, fontSize: size } : {}) });
      para = [];
    }
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      if (/^\s*```/.test(l)) {
        flushPara();
        var code = [];
        i++;
        while (i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i++]);
        nodes.push(codeNode(code));
      } else if (/^\s*\$\$/.test(l)) {
        flushPara();
        var math = [l.replace(/^\s*\$\$/, "")];
        if (!/\$\$\s*$/.test(l) || l.trim() === "$$") {
          i++;
          while (i < lines.length && !/\$\$\s*$/.test(lines[i])) math.push(lines[i++]);
          if (i < lines.length) math.push(lines[i].replace(/\$\$\s*$/, ""));
        } else { math[0] = math[0].replace(/\$\$\s*$/, ""); }
        nodes.push(codeNode(math));
      } else if (isTableLine(l)) {
        flushPara();
        var tl = [];
        while (i < lines.length && isTableLine(lines[i])) tl.push(lines[i++]);
        i--;
        nodes.push(tableNode(tl));
      } else if (/^\s*>\s?/.test(l)) {
        flushPara();
        var q = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) q.push(lines[i++].replace(/^\s*>\s?/, ""));
        i--;
        nodes.push({
          table: { widths: ["*"], body: [[{ text: inline(q.join("\n"), { italics: true, color: "#555555" }), margin: [8, 2, 2, 2] }]] },
          layout: { hLineWidth: function () { return 0; }, vLineWidth: function (i2) { return i2 === 0 ? 2.5 : 0; }, vLineColor: function () { return "#bbbbbb"; } },
          margin: [0, 3, 0, 3],
        });
      } else {
        var h = /^(#{1,6})\s+(.*)$/.exec(l);
        if (h && !nodes.length && !para.length) {
          nodes.push({ text: inline(h[2], { bold: true, fontSize: HEADING_SIZE[h[1].length] }) });
        } else if (l.trim() === "" && para.length) {
          flushPara();
        } else if (l.trim() !== "") {
          para.push(l);
        }
      }
    }
    flushPara();
    return nodes;
  }

  return { inline: inline, blockContent: blockContent, tableNode: tableNode };
});
