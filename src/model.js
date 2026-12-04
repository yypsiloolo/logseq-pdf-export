/* Rohdaten (Block-Baum + Properties) -> neutrales Seitenmodell. Ohne Logseq-Abhängigkeit; die
 * Logseq-spezifischen Zugriffe kommen als ctx-Funktionen herein (siehe data.js / test/). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PdfExportModel = factory();
})(typeof self !== "undefined" ? self : this, function () {
  var SHOWN_SYSTEM = {
    ":logseq.property/priority": "Priorität",
    ":logseq.property/deadline": "Deadline",
    ":logseq.property/scheduled": "Scheduled",
  };
  var SKIP_EXACT = {
    ":block/tags": 1, ":logseq.property/status": 1, ":logseq.property/heading": 1,
    ":logseq.property/created-from-property": 1,
  };

  function humanize(ident) {
    var n = String(ident).replace(/^:/, "").split("/").pop();
    n = n.replace(/-[A-Za-z0-9_]{8}$/, "").replace(/[-_]+/g, " ");
    return n;
  }

  function formatValue(v) {
    if (v === null || v === undefined) return "";
    if (Array.isArray(v)) return v.map(formatValue).filter(Boolean).join(", ");
    if (typeof v === "boolean") return v ? "Ja" : "Nein";
    if (typeof v === "object") return String(v.title || v.value || v.name || v.content || "");
    return String(v);
  }

  /** Properties-Objekt -> Zeilen [[Name, Wert], ...] ohne Systemkram */
  async function propertyRows(props, ctx) {
    var rows = [];
    for (var key of Object.keys(props || {})) {
      if (SKIP_EXACT[key]) continue;
      if (key.indexOf(":logseq.property.asset/") === 0) continue;
      var name;
      if (SHOWN_SYSTEM[key]) name = SHOWN_SYSTEM[key];
      else if (key.indexOf(":user.property/") === 0) name = (ctx.propName && (await ctx.propName(key))) || humanize(key);
      else continue; // übrige Systemproperties nicht anzeigen
      var val = formatValue(props[key]);
      if (val) rows.push([name, val]);
    }
    return rows;
  }

  function toHeading(v) {
    if (typeof v === "number" && v >= 1 && v <= 6) return v;
    var n = parseInt(v, 10);
    return n >= 1 && n <= 6 ? n : 0;
  }

  var DISPLAY_TAGS = { Quote: 1, Code: 1, Math: 1 };

  /** ctx: { getProps, propName, resolveText, loadEmbed(linkId, state), runQuery(text) }
   *  state: { stack: [uuid...] } schützt vor zirkulären Embeds */
  async function buildBlocks(nodes, ctx, state) {
    state = state || { stack: [] };
    var out = [];
    for (var n of nodes || []) {
      if (n[":logseq.property/created-from-property"]) continue; // Property-Wert-Block, wird als Zeile gezeigt
      var props = (await ctx.getProps(n.uuid)) || {};
      var tags = props[":block/tags"] || [];
      var b = {
        uuid: n.uuid,
        text: ctx.resolveText ? await ctx.resolveText(n.content || n.title || "") : n.content || "",
        status: props[":logseq.property/status"] ? formatValue(props[":logseq.property/status"]) : "",
        heading: toHeading(props[":logseq.property/heading"] || n[":logseq.property/heading"]),
        tags: (Array.isArray(tags) ? tags : [tags]).map(formatValue).filter(Boolean),
        props: await propertyRows(props, ctx),
        children: await buildBlocks(n.children, ctx, state),
      };
      var ordKey = Object.keys(props).concat(Object.keys(n)).filter(function (k) { return /order-list-type/.test(k); })[0];
      if (ordKey) b.ordered = true;
      var display = n[":logseq.property.node/display-type"] || props[":logseq.property.node/display-type"];
      if (display) {
        display = formatValue(display);
        if (display === "quote") b.text = b.text.split("\n").map(function (l) { return "> " + l; }).join("\n");
        else if (display === "code") b.text = "```\n" + b.text + "\n```";
        else if (display === "math") b.text = "$$\n" + b.text + "\n$$";
        b.tags = b.tags.filter(function (t) { return !DISPLAY_TAGS[t]; });
      }
      var queryRaw = props[":logseq.property/query"];
      if (queryRaw && ctx.runQuery) {
        b.tags = b.tags.filter(function (t) { return t !== "Query"; });
        var pick = function (re) {
          var k = Object.keys(n).concat(Object.keys(props)).filter(function (x) { return re.test(x); })[0];
          return k === undefined ? undefined : (n[k] !== undefined ? n[k] : props[k]);
        };
        var view = { sorting: pick(/table\/sorting/), hidden: pick(/table\/hidden-columns/), order: pick(/table\/ordered-columns/) };
        try { b.query = await ctx.runQuery(formatValue(queryRaw), view); } catch (e) { b.query = { text: formatValue(queryRaw), error: String(e) }; }
      }
      var link = n.link || n[":block/link"];
      if (link && link.id !== undefined && ctx.loadEmbed) {
        try { b.embed = await ctx.loadEmbed(link.id, state); } catch (e) { b.embed = { title: "?", error: String(e) }; }
      }
      var assetType = n[":logseq.property.asset/type"] || props[":logseq.property.asset/type"];
      if (assetType) {
        b.asset = {
          uuid: n.uuid, ext: formatValue(assetType).toLowerCase(),
          width: n[":logseq.property.asset/width"], height: n[":logseq.property.asset/height"],
        };
      }
      out.push(b);
    }
    return out;
  }

  return { buildBlocks: buildBlocks, DISPLAY_TAGS: DISPLAY_TAGS, propertyRows: propertyRows, formatValue: formatValue, humanize: humanize };
});
