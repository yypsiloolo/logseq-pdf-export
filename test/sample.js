/* Baut aus test/fixtures/probe3.json (echte Logseq-Daten) ein PDF – ohne Logseq. */
const fs = require("fs");
const path = require("path");
const pdfmake = require("pdfmake");
const model = require("../src/model.js");
const render = require("../src/render.js");

const fx = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/probe3.json"), "utf8"));
const flat = fx.blocks.value;
const byParent = {};
flat.forEach((b) => { (byParent[b.parent.id] = byParent[b.parent.id] || []).push(b); });
const attach = (b) => ({ ...b, children: (byParent[b.id] || []).sort((x, y) => (x.order < y.order ? -1 : 1)).map(attach) });
const tree = (byParent[fx.page.id] || []).sort((x, y) => (x.order < y.order ? -1 : 1)).map(attach);
const props = { ...fx.blockProperties.value };
// synthetische Knoten für Query, Embeds, Zitat, Priorität
tree.push({ uuid: "q1", content: "", children: [] });
props.q1 = { ":block/tags": ["Query"], ":logseq.property/query": '(task "Doing")' };
tree.push({ uuid: "e1", content: "", link: { id: 195 }, children: [] }); // Seite in sich selbst -> zirkulär
tree.push({ uuid: "e2", content: "", link: { id: 999 }, children: [] }); // anderer Block
tree.push({ uuid: "z1", content: "Ein Zitat\nüber zwei Zeilen", ":logseq.property.node/display-type": "quote", children: [] });
props.z1 = { ":block/tags": ["Quote"] };
tree.push({ uuid: "p1", content: "Dringend **fett** und *kursiv*, ~~weg~~, `code`, [[Seite]]", children: [] });
props.p1 = { ":logseq.property/priority": "Urgent" };
tree.push({ uuid: "c1", content: "const a = 1;\nconsole.log(a);", ":logseq.property.node/display-type": "code", children: [] });
tree.push({ uuid: "h1", content: "Mit <ins>unterstrichen</ins>, <b>fett</b>, <mark>markiert</mark> und `Inline-Code`.", children: [] });
["Erster Punkt", "Zweiter Punkt", "Dritter Punkt"].forEach((t, i) => {
  tree.push({ uuid: "o" + i, content: t, children: [] });
  props["o" + i] = { ":logseq.property/order-list-type": "number" };
});
tree.push({ uuid: "o9", content: "Normaler Punkt danach", children: [] });
const ctx = {
  getProps: async (u) => props[u] || {},
  propName: async () => "test eigenschaft",
  resolveText: async (t) => t,
  runQuery: async (text) => ({ text, columns: ["Name", "Tags", "Status", "Erstellt am", "Aktualisiert am"],
    rows: [["testinarbeit", "#Task", "Doing", "2026-12-04 20:56", "2026-12-04 20:56"], ["testinarbeit2", "#Task", "Doing", "2026-12-04 21:02", "2026-12-04 21:02"]] }),
  loadEmbed: async (id, state) => {
    if (id === 195) return { title: "Test Page 1", cycle: true };
    return { title: "Anderer Block", blocks: await model.buildBlocks([{ uuid: "x", content: "Eingebetteter Inhalt", children: [{ uuid: "y", content: "Kind davon", children: [] }] }], ctx, state) };
  },
};

(async () => {
  const blocks = await model.buildBlocks(tree, ctx);
  const refs = [{ title: "Andere Seite", blocks: await model.buildBlocks([{ uuid: "r1", content: "Verweis auf [[Test Page 1]] hier", children: [] }], ctx) }];
  const doc = render.buildDoc({ title: fx.page.title, tags: [], props: [], blocks, refs }, { pageSize: "A4", orientation: process.env.LAND ? "landscape" : "portrait", marginMm: 15, fontSize: 11, pageNumbers: true, pageNumberText: "Seite {page} / {pages}" });
  const dir = path.join(__dirname, "../node_modules/pdfmake/build/fonts/Roboto");
  pdfmake.addFonts({ Roboto: {
    normal: path.join(dir, "Roboto-Regular.ttf"), bold: path.join(dir, "Roboto-Medium.ttf"),
    italics: path.join(dir, "Roboto-Italic.ttf"), bolditalics: path.join(dir, "Roboto-MediumItalic.ttf") } });
  const mono = path.join(__dirname, "../vendor/fonts");
  pdfmake.addFonts({ RobotoMono: { normal: path.join(mono, "RobotoMono-Regular.ttf"), bold: path.join(mono, "RobotoMono-Bold.ttf"),
    italics: path.join(mono, "RobotoMono-Italic.ttf"), bolditalics: path.join(mono, "RobotoMono-Bold.ttf") } });
  const out = path.join(__dirname, "out/sample.pdf");
  await pdfmake.createPdf(doc).write(out);
  console.log("geschrieben:", out, fs.statSync(out).size, "Bytes");
})().catch((e) => { console.error(e); process.exit(1); });
