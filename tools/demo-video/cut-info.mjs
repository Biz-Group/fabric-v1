// Prints both cuts' scene timing and writes their captions and poster times to out/
// Pass --review to write to out/review/ and preserve the original comparison files.
import { execFileSync } from "node:child_process";
import { buildSync } from "esbuild";

buildSync({
  entryPoints: ["src/cut/gen-captions.ts"],
  bundle: true,
  platform: "node",
  format: "cjs",
  jsx: "automatic",
  outfile: "out/gen-captions.cjs",
  logLevel: "warning",
});
execFileSync(process.execPath, ["out/gen-captions.cjs", ...process.argv.slice(2)], { stdio: "inherit" });
