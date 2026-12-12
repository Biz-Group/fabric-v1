// Prints both cuts' scene timing and writes their captions and poster times to out/
// (see src/cut/gen-captions.ts). Safe to run any time: it writes nothing outside out/.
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
