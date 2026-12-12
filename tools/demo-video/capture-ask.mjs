// Captures the AskFabric scene: Ctrl K on PM Flow, the question typed word by word, the Ask
// row, AskFabric with the question filled in, the answer streaming, and the finished answer with
// its numbered sources. Writes public/cap-ask/ and its own manifest, so capture.mjs (which
// wipes public/cap) never asks again.
//
// Asking costs one of the capture account's daily AskFabric questions and keeps the thread
// (decision D2). The thread's address is saved to public/cap-ask/thread.txt. A later run opens
// that thread and retakes the finished stills without asking again. Pass --ask-again to ask
// afresh, for example after the question changes.
import { chromium } from "playwright";
import fs from "node:fs";

const OUT = "public/cap-ask";
const ORIGIN = "https://biz-group.bizfabric.ai";
const QUESTION = "What slows down project handovers in PM Flow?";
const THREAD = `${OUT}/thread.txt`;
const askAgain = process.argv.includes("--ask-again");
const fresh = askAgain || !fs.existsSync(THREAD);

fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (f.endsWith(".jpg") && (fresh || !/^ask_stream_|^ask-cmdk|^ask-composer/.test(f))) fs.rmSync(`${OUT}/${f}`);

const ctx = await chromium.launchPersistentContext("./profile", {
  channel: "chrome",
  headless: true,
  viewport: { width: 1920, height: 1080 },
  deviceScaleFactor: 2,
});
const MASK_PAIRS = JSON.parse(fs.readFileSync("mask-names.json", "utf8"));
await ctx.addInitScript({ content: `window.__MASK_PAIRS = ${JSON.stringify(MASK_PAIRS)};` });
await ctx.addInitScript({ path: "./mask.js" });
await ctx.addInitScript({
  content: `document.addEventListener("DOMContentLoaded",()=>{const s=document.createElement("style");s.textContent="*{caret-color:transparent!important}::-webkit-scrollbar{width:0!important;height:0!important}";document.head.appendChild(s)})`,
});
const page = ctx.pages()[0] ?? (await ctx.newPage());
const old = fs.existsSync(`${OUT}/manifest.json`) ? JSON.parse(fs.readFileSync(`${OUT}/manifest.json`, "utf8")) : null;
const manifest = fresh || !old ? { states: {}, sequences: {} } : { ...old, states: { ...old.states } };

const rect = (r) => r && { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w ?? r.width), h: Math.round(r.h ?? r.height) };
const box = async (locator) => rect(await locator.first().boundingBox({ timeout: 5000 }).catch(() => null));
const LEAKS = [...new Set(MASK_PAIRS.flatMap(([real]) => real.match(/[A-Za-z]{3,}/g) ?? []))];
const scrub = async (name) => {
  const text = await page.evaluate((pairs) => {
    for (const el of document.querySelectorAll("input, textarea")) for (const [real, fake] of pairs) el.value = el.value.split(real).join(fake);
    return document.body.innerText + "\n" + [...document.querySelectorAll("input, textarea")].map((e) => e.value).join("\n");
  }, MASK_PAIRS);
  const leaked = LEAKS.filter((n) => new RegExp(`\\b${n}`).test(text));
  if (leaked.length) throw new Error(`name leak in ${name}: ${leaked}`);
};
const snap = async (name) => {
  await scrub(name);
  await page.screenshot({ path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 92 });
};
const shot = async (name, targets = {}) => {
  await page.waitForTimeout(500);
  await snap(name);
  const boxes = {};
  for (const [k, t] of Object.entries(targets)) {
    boxes[k] = typeof t === "function" ? await t() : await box(t);
    if (!boxes[k]) console.warn(`no box for ${name}.${k}`);
  }
  manifest.states[name] = boxes;
  console.log("still", name, JSON.stringify(boxes));
};
const settle = () => page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
const tab = (name) => page.getByRole("tab", { name: new RegExp(`^${name}`) });
const sourcesLabel = page.getByText(/^Sources · \d+$/).last();
const chip = (n) => page.locator(`[aria-label^="Source ${n}:"]`).first();

if (fresh) {
  // PM Flow's Recommendations, where the tour has just been.
  await page.goto(`${ORIGIN}/`, { waitUntil: "domcontentloaded" });
  await page.getByText("Process Tree").waitFor({ timeout: 60000 });
  await settle();
  await page.keyboard.press("Control+k");
  await page.waitForTimeout(600);
  await page.keyboard.type("PM Flow");
  await page.waitForTimeout(1200);
  await page.getByRole("dialog").getByRole("option").filter({ hasText: "PM Flow" }).filter({ hasNotText: /Ask Fabric/ }).first().click();
  await tab("Recommendations").waitFor({ timeout: 20000 });
  await tab("Recommendations").click();
  await settle();
  await page.waitForTimeout(3000);
  await page.mouse.move(1900, 1070);

  // The palette, then the question one word at a time.
  await page.keyboard.press("Control+k");
  await page.waitForTimeout(600);
  await shot("ask-cmdk-0", { palette: page.getByRole("dialog") });
  const words = QUESTION.split(" ");
  for (let i = 1; i <= words.length; i++) {
    await page.keyboard.type((i > 1 ? " " : "") + words[i - 1]);
    await page.waitForTimeout(i === words.length ? 900 : 250);
    await snap(`ask-cmdk-${i}`);
  }
  manifest.typed = words.length;
  await shot("ask-cmdk", { askRow: page.getByRole("dialog").getByRole("option").filter({ hasText: /Ask Fabric/ }) });

  // The row opens AskFabric with the question filled in; nothing is sent yet.
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/ask/, { timeout: 20000 });
  await page.getByRole("textbox", { name: "Ask AskFabric" }).waitFor({ timeout: 20000 });
  await settle();
  await page.waitForTimeout(1500);
  const send = page.getByRole("button", { name: "Send" });
  await shot("ask-composer", { composer: page.getByRole("textbox", { name: "Ask AskFabric" }), send });

  // Send it, and film the answer arriving until its sources show.
  const s = await box(send);
  await page.mouse.move(s.x + s.w / 2, s.y + s.h / 2);
  await page.waitForTimeout(300);
  await snap("ask-composer-hover");
  manifest.states["ask-composer-hover"] = {};
  await send.click();
  const frames = [];
  const times = [];
  const t0 = Date.now();
  await page.mouse.move(1900, 1070);
  for (let i = 0; ; i++) {
    const f = `${OUT}/ask_stream_${String(i).padStart(4, "0")}.jpg`;
    await scrub("ask_stream");
    await page.screenshot({ path: f, type: "jpeg", quality: 88 });
    frames.push(f.replace("public/", ""));
    times.push((Date.now() - t0) / 1000);
    if (await sourcesLabel.isVisible().catch(() => false)) break;
    if (Date.now() - t0 > 180000) throw new Error("no answer after 3 minutes");
    await page.waitForTimeout(450);
  }
  manifest.sequences.ask_stream = frames;
  manifest.streamTimes = times;
  console.log("seq ask_stream", frames.length, `${times.at(-1).toFixed(1)} s`);
  await page.waitForTimeout(2500);
  fs.writeFileSync(THREAD, page.url());
} else {
  await page.goto(fs.readFileSync(THREAD, "utf8").trim(), { waitUntil: "domcontentloaded" });
  await sourcesLabel.waitFor({ timeout: 60000 });
  await settle();
  await page.waitForTimeout(2500);
}

// The finished answer as it settles (scrolled to its end), then from the top of the answer.
await page.mouse.move(1900, 1070);
await shot("ask-answer", {
  question: page.getByText(QUESTION, { exact: true }).last(),
  chip1: chip(1),
  chip2: chip(2),
  sources: async () => rect(await sourcesLabel.evaluate((el) => el.parentElement.getBoundingClientRect().toJSON()).catch(() => null)),
});
await page.getByText(QUESTION, { exact: true }).last().evaluate((el) => el.scrollIntoView({ block: "start" }));
await page.waitForTimeout(600);
await shot("ask-answer-top", {
  question: page.getByText(QUESTION, { exact: true }).last(),
  chip1: chip(1),
  chip2: chip(2),
});

fs.writeFileSync(`${OUT}/manifest.json`, JSON.stringify(manifest, null, 1));
await ctx.close();
console.log("done");
