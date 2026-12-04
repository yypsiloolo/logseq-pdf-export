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
const props = fx.blockProperties.value;
const ctx = {
  getProps: async (u) => props[u] || {},
  propName: async () => "test eigenschaft",
  resolveText: async (t) => t,
};

(async () => {
  const blocks = await model.buildBlocks(tree, ctx);
  const doc = render.buildDoc({ title: fx.page.title, tags: [], props: [], blocks }, { pageSize: "A4" });
  const dir = path.join(__dirname, "../node_modules/pdfmake/build/fonts/Roboto");
  pdfmake.addFonts({ Roboto: {
    normal: path.join(dir, "Roboto-Regular.ttf"), bold: path.join(dir, "Roboto-Medium.ttf"),
    italics: path.join(dir, "Roboto-Italic.ttf"), bolditalics: path.join(dir, "Roboto-MediumItalic.ttf") } });
  const out = path.join(__dirname, "out/sample.pdf");
  await pdfmake.createPdf(doc).write(out);
  console.log("geschrieben:", out, fs.statSync(out).size, "Bytes");
})().catch((e) => { console.error(e); process.exit(1); });
