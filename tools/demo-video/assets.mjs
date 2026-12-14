// Prepare the same inputs for Studio and the CLI. Only restore on a fresh checkout.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { buildIndex } from "./vo-index.mjs";

if (!fs.existsSync("public/cap/manifest.json") && fs.existsSync("out/fabric-inputs.tar.xz")) {
  execFileSync("python", ["inputs.py", "restore"], { stdio: "inherit" });
}
for (const file of ["cap/manifest.json", "cap-ask/manifest.json", "sfx/click.wav", "sfx/whoosh.wav", "sfx/key1.wav", "sfx/key2.wav", "sfx/key3.wav"]) {
  if (!fs.existsSync("public/" + file)) {
    throw new Error(`Missing public/${file}. See README.md and run npm run inputs:restore with the private bundle.`);
  }
}
fs.copyFileSync("../../public/pwa/fabric-icon-512.png", "public/fabric-icon-512.png");
buildIndex();
