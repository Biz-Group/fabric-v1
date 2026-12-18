// Turns the release-notes captures (out/release-notes/{light,dark}/*.png, from
// capture-notes.mjs) into the WebP files the release notes page imports, at
// src/features/release-notes/images/<slug>-<theme>.webp. Run after checking the PNGs by eye.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

// sharp is a dependency of the app, not of this tool.
const require = createRequire(path.resolve("../../package.json"));
const sharp = require("sharp");

const IN = "out/release-notes";
const OUT = "../../src/features/release-notes/images";
fs.mkdirSync(OUT, { recursive: true });

let total = 0;
for (const theme of ["light", "dark"]) {
  for (const file of fs.readdirSync(`${IN}/${theme}`).filter((f) => /^[a-z-]+\.png$/.test(f))) {
    const slug = file.replace(/\.png$/, "");
    const out = `${OUT}/${slug}-${theme}.webp`;
    const info = await sharp(`${IN}/${theme}/${file}`).webp({ quality: 88, effort: 6 }).toFile(out);
    total += info.size;
    console.log(`${slug}-${theme}.webp ${info.width}x${info.height} ${Math.round(info.size / 1024)} KB`);
  }
}
console.log(`total ${Math.round(total / 1024)} KB`);
