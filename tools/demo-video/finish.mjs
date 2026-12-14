// Promote the exact pair reviewed locally. Check all six files before writing any of them.
import { createHash } from "node:crypto";
import fs from "node:fs";

const review = "out/review";
const dest = "../../public/demo";
const files = JSON.parse(fs.readFileSync(`${review}/files.json`, "utf8"));
const copies = [];
for (const cut of ["tour", "film"]) {
  for (const suffix of [".mp4", ".jpg", ".en.vtt"]) {
    const name = `fabric-${cut}${suffix}`;
    const source = `${review}/${name}`;
    const hash = createHash("sha256").update(fs.readFileSync(source)).digest("hex");
    if (hash !== files[name]) throw new Error(`Changed preview ${name}. Run npm run review before promoting.`);
    copies.push([source, `${dest}/${name.replace(".jpg", "-poster.jpg")}`]);
  }
}
fs.mkdirSync(dest, { recursive: true });
for (const [source, target] of copies) {
  fs.copyFileSync(source, target);
  console.log(target);
}
