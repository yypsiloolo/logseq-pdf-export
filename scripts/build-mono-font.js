/* Erzeugt vendor/vfs_mono.js (Roboto Mono, Apache-2.0) aus den TTFs in vendor/fonts. */
const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "../vendor/fonts");
const vfs = {};
["Regular", "Bold", "Italic"].forEach((n) => { vfs["RobotoMono-" + n + ".ttf"] = fs.readFileSync(path.join(dir, "RobotoMono-" + n + ".ttf")).toString("base64"); });
const js = "(function(){var p=typeof window==='object'?window.pdfMake:null;if(!p)return;p.addVirtualFileSystem(" + JSON.stringify(vfs) +
  ");p.addFonts({RobotoMono:{normal:'RobotoMono-Regular.ttf',bold:'RobotoMono-Bold.ttf',italics:'RobotoMono-Italic.ttf',bolditalics:'RobotoMono-Bold.ttf'}});})();\n";
fs.writeFileSync(path.join(__dirname, "../vendor/vfs_mono.js"), js);
console.log("vendor/vfs_mono.js", js.length, "Bytes");
