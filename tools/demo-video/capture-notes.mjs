// Captures the feature crops for the in-app release notes, in light and dark, from the live
// Biz Group workspace with people's names masked (mask.js) and contributor quotes swapped for
// stand-ins (quote-standins.json). Writes PNGs to out/release-notes/{light,dark}/; run
// notes-webp.mjs next to turn them into the WebP files the page imports.
//
// Read-only: it opens menus, dialogs and pop-ups and closes them with Escape; it never submits,
// saves or sends. The Show me around walkthrough is left by navigating away, since closing it
// records an outcome for members who are being onboarded. The theme and flow-layout choices it needs live in localStorage, which is
// put back as it was at the end.
//
//   node capture-notes.mjs                 every shot, both themes
//   node capture-notes.mjs search recs     only these shots
//   node capture-notes.mjs --theme=dark    one theme
import { chromium } from "playwright";
import fs from "node:fs";

const ORIGIN = "https://biz-group.bizfabric.ai";
const OUT = "out/release-notes";
const W = 1440;
const H = 900;
const args = process.argv.slice(2);
const only = args.filter((a) => !a.startsWith("--"));
const themeArg = args.find((a) => a.startsWith("--theme="))?.split("=")[1];
const THEMES = themeArg ? [themeArg] : ["light", "dark"];
const ASK_THREAD = fs.readFileSync("public/cap-ask/thread.txt", "utf8").trim();
// The AskFabric thread whose answer ends in a chart (asked 13 Nov; reused, never re-asked). Its
// address is kept beside the tour's thread in the gitignored public/cap-ask/.
const CHART_THREAD = fs.readFileSync("public/cap-ask/chart-thread.txt", "utf8").trim();

const ctx = await chromium.launchPersistentContext("./profile", {
  channel: "chrome",
  headless: true,
  viewport: { width: W, height: H },
  deviceScaleFactor: 2,
});
// [real, stand-in] name pairs; gitignored so real names never land in the repo.
const MASK_PAIRS = JSON.parse(fs.readFileSync("mask-names.json", "utf8"));
const QUOTE_STANDINS = JSON.parse(fs.readFileSync("quote-standins.json", "utf8"));
await ctx.addInitScript({ content: `window.__MASK_PAIRS = ${JSON.stringify(MASK_PAIRS)};` });
await ctx.addInitScript({ path: "./mask.js" });
await ctx.addInitScript({
  content: `document.addEventListener("DOMContentLoaded",()=>{const s=document.createElement("style");s.textContent="*{caret-color:transparent!important}::-webkit-scrollbar{width:0!important;height:0!important}";document.head.appendChild(s)})`,
});
const page = ctx.pages()[0] ?? (await ctx.newPage());

// Keep the profile's localStorage as it was, whatever this run sets.
await page.goto(`${ORIGIN}/`, { waitUntil: "domcontentloaded" });
const savedStorage = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
const restoreStorage = () =>
  page.evaluate((saved) => {
    localStorage.clear();
    for (const [k, v] of JSON.parse(saved)) localStorage.setItem(k, v);
  }, savedStorage);

// --- Helpers ------------------------------------------------------------------------
const settle = () => page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
const rectOf = async (locator) => {
  const b = await locator.first().boundingBox({ timeout: 8000 });
  if (!b) throw new Error(`no box for ${locator}`);
  return b;
};
// The smallest rectangle around every locator, plus padding, kept inside the viewport.
const around = async (locators, { pad = 20, padX, padY, padB, minW = 0 } = {}) => {
  const boxes = [];
  for (const l of [locators].flat()) boxes.push(await rectOf(l));
  let x0 = Math.min(...boxes.map((b) => b.x)) - (padX ?? pad);
  let y0 = Math.min(...boxes.map((b) => b.y)) - (padY ?? pad);
  let x1 = Math.max(...boxes.map((b) => b.x + b.width)) + (padX ?? pad);
  let y1 = Math.max(...boxes.map((b) => b.y + b.height)) + (padB ?? padY ?? pad);
  if (x1 - x0 < minW) {
    const grow = (minW - (x1 - x0)) / 2;
    x0 -= grow;
    x1 += grow;
  }
  x0 = Math.max(0, x0);
  y0 = Math.max(0, y0);
  x1 = Math.min(W, x1);
  y1 = Math.min(H, y1);
  return { x: Math.round(x0), y: Math.round(y0), width: Math.round(x1 - x0), height: Math.round(y1 - y0) };
};
const treeItem = (name) => page.locator('[role="treeitem"]', { hasText: new RegExp(`^\\s*${name}`) });
const tab = (name) => page.getByRole("tab", { name: new RegExp(`^${name}`) });
const rest = () => page.mouse.move(W - 4, H - 4);
// The workbench mounts desktop and mobile layouts; only the visible copy counts.
const vis = (l) => l.filter({ visible: true });

async function openPmFlow(tabName) {
  await page.goto(`${ORIGIN}/`, { waitUntil: "domcontentloaded" });
  await page.getByText("Process Tree").waitFor({ timeout: 60000 });
  await settle();
  await page.keyboard.press("Control+k");
  await page.waitForTimeout(500);
  await page.keyboard.type("PM Flow");
  await page.waitForTimeout(1200);
  await page.getByRole("dialog").getByRole("option").filter({ hasText: "PM Flow" }).filter({ hasNotText: /Ask Fabric/ }).first().click();
  await tab("Overview").waitFor({ timeout: 20000 });
  if (tabName) {
    await tab(tabName).click();
    await settle();
  }
  await page.waitForTimeout(2500);
  await rest();
}

// Hides what follows a section, so the next heading can't creep into the crop's padding.
const hideAfter = (locator) =>
  locator.evaluate((el) => {
    for (let n = el.nextElementSibling; n; n = n.nextElementSibling) n.style.visibility = "hidden";
  });

async function openThread(url) {
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.getByText(/^Sources · \d+$/).last().waitFor({ timeout: 60000 });
  await settle();
  await page.waitForTimeout(2000);
  await rest();
}

// Recommendation quotes become the stand-ins; any other quote inside the crop stops the run.
async function standInQuotes(name, clip) {
  const left = await page.evaluate(([pairs, c]) => {
    const left = [];
    for (const q of document.querySelectorAll("blockquote")) {
      const hit = pairs.find(([real, fake]) => q.textContent.includes(real) || q.textContent === fake);
      if (hit) {
        q.textContent = hit[1];
        continue;
      }
      const r = q.getBoundingClientRect();
      const shown = r.width > 0 && r.right > c.x && r.left < c.x + c.width && r.bottom > c.y && r.top < c.y + c.height;
      if (shown) left.push(q.textContent.slice(0, 60));
    }
    return left;
  }, [QUOTE_STANDINS, clip]);
  if (left.length) throw new Error(`unswapped quote in ${name}: ${left.join(" | ")}`);
}

// Every real word in the mask list (names, not initials) must be absent from each capture.
const LEAKS = [...new Set(MASK_PAIRS.flatMap(([real]) => real.match(/[A-Za-z]{3,}/g) ?? []))];
async function scrub(name, clip) {
  await standInQuotes(name, clip);
  const text = await page.evaluate((pairs) => {
    for (const el of document.querySelectorAll("input, textarea")) {
      for (const [real, fake] of pairs) el.value = el.value.split(real).join(fake);
    }
    return document.body.innerText + "\n" + [...document.querySelectorAll("input, textarea")].map((e) => e.value).join("\n");
  }, MASK_PAIRS);
  const leaked = LEAKS.filter((n) => new RegExp(`\\b${n}`).test(text));
  if (leaked.length) throw new Error(`name leak in ${name}: ${leaked}`);
}

// --- Shots: each sets up the screen and returns the area to keep ---------------------
// slug: the file name; the release-notes data names the same slug on its entry.
// Full screen gives the flow the whole window. Then drag the canvas so the named step (or the
// first) sits `at` px from the top left, and keep a `width` x `height` area from there.
async function flowCrop({ step, anchor, zoomOut = 0, at = { x: 60, y: 60 }, top = 0, width = 900, height = 560 } = {}) {
  await vis(page.getByRole("button", { name: "Enter fullscreen" })).first().click();
  await page.waitForTimeout(1500);
  for (let i = 0; i < zoomOut; i++) {
    await vis(page.getByRole("button", { name: "Zoom out" })).first().click();
    await page.waitForTimeout(400);
  }
  const node = anchor ? anchor() : step ? page.locator(".react-flow__node", { hasText: step }) : page.locator(".react-flow__node");
  const n = await rectOf(vis(node).first());
  const pane = await rectOf(vis(page.locator(".react-flow__pane")).first());
  const sx = pane.x + pane.width * 0.5;
  const sy = pane.y + pane.height * 0.5;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move(sx - (n.x - pane.x - at.x), sy - (n.y - pane.y - at.y), { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(800);
  await rest();
  console.log("  zoom:", await vis(page.getByLabel(/^Current zoom/)).first().getAttribute("aria-label").catch(() => "?"));
  return { x: Math.round(pane.x), y: Math.round(pane.y + top), width, height };
}

const SHOTS = {
  // December: What contributors said
  "rec-quotes": async () => {
    await openPmFlow("Recommendations");
    const section = vis(page.locator("section", { has: page.getByText(/^what contributors said$/i) })).first();
    await section.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(500);
    await hideAfter(section);
    return around(section, { pad: 16 });
  },
  // December: People, systems and AI (a recommendation with all three parts)
  "rec-parts": async () => {
    await openPmFlow("Recommendations");
    const rows = page.locator("button", { hasText: /Value (High|Medium|Low|unknown)/i });
    await vis(rows.filter({ has: page.getByText("AI", { exact: true }) })).first().click();
    await page.waitForTimeout(1500);
    const section = vis(page.locator("section", { has: page.getByText(/^what to change$/i) })).first();
    await section.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(500);
    await hideAfter(section);
    return around(section, { pad: 16 });
  },
  // November: AskFabric (beta)
  askfabric: async () => {
    await openThread(ASK_THREAD);
    const q = page.getByText("What slows down project handovers in PM Flow?", { exact: true }).last();
    // The question near the top, with room above it.
    await q.evaluate((el) => {
      el.scrollIntoView({ block: "start" });
      let n = el.parentElement;
      while (n && !(n.scrollHeight > n.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(n).overflowY))) n = n.parentElement;
      if (n) n.scrollTop -= 48;
    });
    await page.waitForTimeout(600);
    const b = await rectOf(q);
    // From the question to the end of the third point, below the app header.
    const header = await page.evaluate(() => document.querySelector("header")?.getBoundingClientRect().bottom ?? 64);
    const fourth = await rectOf(vis(page.locator("ol > li")).nth(3));
    const y = Math.max(header + 1, b.y - 24);
    return { x: 600, y: Math.round(y), width: W - 600 - 40, height: Math.round(Math.min(H - y, fourth.y - 6 - y)) };
  },
  // November: Sources you can check
  "ask-source": async () => {
    await openThread(ASK_THREAD);
    const chip = page.locator('[aria-label^="Source 1:"]').first();
    await chip.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(400);
    await chip.hover();
    const card = page.locator('[data-slot="hover-card-content"]').first();
    await card.waitFor({ timeout: 5000 });
    await page.waitForTimeout(600);
    const c = await rectOf(card);
    const ch = await rectOf(chip);
    return { x: Math.round(c.x - 24), y: Math.round(c.y - 24), width: 680, height: Math.round(ch.y + ch.height + 70 - (c.y - 24)) };
  },
  // November: Cards, charts and flow steps in answers
  "ask-chart": async () => {
    await openThread(CHART_THREAD);
    const chart = page.locator('section[aria-label^="Chart:"]').first();
    await chart.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(800);
    return around(chart, { pad: 16 });
  },
  // November: Ask about this
  "ask-about": async () => {
    await openPmFlow();
    await vis(page.getByRole("link", { name: "Ask about this" })).first().click();
    await page.waitForURL(/\/ask/, { timeout: 20000 });
    await settle();
    await page.waitForTimeout(2500);
    await rest();
    const heading = vis(page.getByText("Ask about PM Flow")).first();
    const suggestions = vis(page.getByText("Walk me through PM Flow, step by step.")).first();
    const composer = await rectOf(page.getByRole("textbox", { name: "Ask AskFabric" }));
    const h = await rectOf(heading);
    // The empty state: what it draws on and the suggested questions.
    const last = await page.evaluate(() => {
      const cards = [...document.querySelectorAll("button")].filter((b) => /^(how it works|bottlenecks|systems|handoffs|decisions|recommendations)/i.test(b.innerText.trim()) && b.getBoundingClientRect().width > 0);
      return Math.max(...cards.map((b) => b.getBoundingClientRect().bottom));
    });
    await rectOf(suggestions);
    return { x: Math.round(composer.x - 24), y: Math.round(h.y - 110), width: Math.round(composer.width + 48), height: Math.round(last + 32 - (h.y - 110)) };
  },
  // October: Recommendations
  recs: async () => {
    await openPmFlow("Recommendations");
    const rows = page.locator("button", { hasText: /Value (High|Medium|Low|unknown)/i });
    const n = Math.min(4, await rows.count());
    return around([vis(page.getByText(/recommendations? and \d+ next step|recommendations?, highest value/i)).first(), rows.nth(n - 1)], { pad: 16, padY: 28, padB: 0 });
  },
  // October: Workspace Home
  home: async () => {
    await page.goto(`${ORIGIN}/`, { waitUntil: "domcontentloaded" });
    await page.getByText("Process Tree").waitFor({ timeout: 60000 });
    await settle();
    await page.waitForTimeout(2500);
    await rest();
    const h = await rectOf(vis(page.getByRole("heading", { name: /^Welcome/ })).first());
    const x = Math.round(h.x - 32);
    return { x, y: Math.round(h.y - 32), width: Math.min(W - x - 16, 900), height: 580 };
  },
  // October: Guided first steps (the Show me around walkthrough; saves nothing)
  "first-steps": async () => {
    await page.goto(`${ORIGIN}/`, { waitUntil: "domcontentloaded" });
    await page.getByText("Process Tree").waitFor({ timeout: 60000 });
    await settle();
    await page.getByRole("button", { name: /^Help/ }).click();
    await page.getByRole("menuitem", { name: "Show me around" }).click();
    await page.waitForTimeout(2000);
    await rest();
    const bubble = page.getByRole("dialog").last();
    return around([bubble, vis(page.getByText("Process Tree", { exact: true })).first()], { pad: 24 });
  },
  // September: Direct capture actions
  "capture-actions": async () => {
    await openPmFlow();
    const title = vis(page.getByRole("heading", { name: "PM Flow", exact: true })).first();
    const share = vis(page.getByRole("button", { name: /^More actions for/ })).first();
    // The menu beside Start AI interview holds Record a voice note and Upload files.
    await vis(page.getByRole("button", { name: "Other ways to contribute" })).first().click();
    const menu = vis(page.getByRole("menu")).last();
    await menu.waitFor({ timeout: 5000 });
    await page.waitForTimeout(500);
    const t = await rectOf(title);
    const sh = await rectOf(share);
    const m = await rectOf(menu);
    const header = await page.evaluate(() => document.querySelector("header")?.getBoundingClientRect().bottom ?? 64);
    const x = t.x - 28;
    const y = Math.max(header + 1, t.y - 64);
    return { x: Math.round(x), y: Math.round(y), width: Math.round(sh.x + sh.width + 28 - x), height: Math.round(m.y + m.height + 28 - y) };
  },
  // August: Evidence-backed overviews
  overview: async () => {
    await openPmFlow("Overview");
    const facts = page.getByText("Process trigger", { exact: true }).first();
    await facts.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(600);
    const main = await rectOf(page.locator('[role="tabpanel"]').first());
    const f = await rectOf(facts);
    return { x: Math.round(main.x), y: Math.max(64, Math.round(f.y - 150)), width: Math.round(Math.min(main.width, 820)), height: 460 };
  },
  // August: More flexible process flows (owner lanes and the details panel)
  "flow-lanes": async () => {
    await openPmFlow("Process Flow");
    await page.waitForTimeout(2000);
    const lanesOn = await vis(page.getByRole("button", { name: "Turn off owner lanes" })).count();
    if (!lanesOn) await vis(page.getByRole("button", { name: /^Turn on owner lanes/ })).first().click();
    await page.waitForTimeout(1500);
    // The first lane's top left corner, so the lane names are in the picture.
    return flowCrop({ anchor: () => page.locator(".react-flow__viewport-portal > div"), zoomOut: 2, at: { x: 24, y: 24 }, width: 1080, height: 440 });
  },
  // August: Light, dark, and system themes
  "theme-menu": async () => {
    await page.goto(`${ORIGIN}/`, { waitUntil: "domcontentloaded" });
    await page.getByText("Process Tree").waitFor({ timeout: 60000 });
    await settle();
    // Only the header and the menu: the page behind would show at the crop's edges.
    await page.evaluate(() => document.querySelectorAll("main").forEach((m) => (m.style.visibility = "hidden")));
    const button = page.getByRole("button", { name: /^Appearance:/ });
    await button.click();
    await page.waitForTimeout(700);
    const menu = page.getByRole("menu").last();
    return around([button, menu], { pad: 24, minW: 560 });
  },
  // July: Record on someone's behalf
  "on-behalf": async () => {
    await openPmFlow();
    await vis(page.getByRole("button", { name: "Start AI interview" })).first().click();
    await page.getByText("Who is being recorded?").first().waitFor({ timeout: 15000 });
    await page.waitForTimeout(800);
    // Choosing Someone else only changes the form; nothing is created until it is submitted.
    await vis(page.getByRole("radio", { name: "Someone else" }).or(page.getByRole("button", { name: "Someone else" }))).first().click();
    await page.waitForTimeout(1000);
    const dialog = await page.evaluate(() =>
      [...document.querySelectorAll('[data-slot="dialog-content"]')]
        .map((e) => e.getBoundingClientRect().toJSON())
        .find((r) => r.width > 0 && r.height > 0),
    );
    return { x: Math.round(dialog.x - 24), y: Math.round(dialog.y - 24), width: Math.round(dialog.width + 48), height: Math.round(dialog.height + 48) };
  },
  // June: Search and shareable views
  search: async () => {
    await page.goto(`${ORIGIN}/`, { waitUntil: "domcontentloaded" });
    await page.getByText("Process Tree").waitFor({ timeout: 60000 });
    await settle();
    await page.keyboard.press("Control+k");
    await page.waitForTimeout(500);
    await page.keyboard.type("Learning");
    await page.waitForTimeout(1200);
    return around(page.getByRole("dialog"), { pad: 24 });
  },
  // May: Workspace accent themes (the admin colour picker; nothing is approved or saved)
  accent: async () => {
    // A narrower window, so the Branding cards fit the crop whole.
    await page.setViewportSize({ width: 1100, height: H });
    await page.goto(`${ORIGIN}/admin/appearance`, { waitUntil: "domcontentloaded" });
    await settle();
    await page.waitForTimeout(2500);
    await rest();
    const main = await rectOf(page.locator("main").first());
    return { x: Math.round(main.x), y: Math.round(main.y), width: Math.round(main.width), height: 470 };
  },
  // April: Interactive process-flow maps
  "flow-map": async () => {
    await openPmFlow("Process Flow");
    await page.waitForTimeout(2000);
    await vis(page.getByRole("button", { name: "Process view" })).first().click();
    await page.waitForTimeout(1500);
    return flowCrop({ step: "Identify Documentation Gaps", at: { x: 40, y: 120 }, top: 40, width: 710, height: 290 });
  },
};

// --- Run ------------------------------------------------------------------------------
const names = only.length ? only : Object.keys(SHOTS);
for (const n of names) if (!SHOTS[n]) throw new Error(`unknown shot ${n}`);
const failed = [];
try {
  for (const theme of THEMES) {
    fs.mkdirSync(`${OUT}/${theme}`, { recursive: true });
    await page.evaluate((t) => localStorage.setItem("fabric:color-theme", t), theme);
    for (const name of names) {
      try {
        const clip = await SHOTS[name]();
        await scrub(name, clip);
        await page.screenshot({ path: `${OUT}/${theme}/${name}.png`, clip });
        if (args.includes("--full")) await page.screenshot({ path: `${OUT}/${theme}/${name}.full.png` });
        console.log(theme, name, `${clip.width}x${clip.height}`);
      } catch (err) {
        failed.push(`${theme}/${name}`);
        console.error(theme, name, "FAILED:", err.message.split("\n")[0]);
        await page.screenshot({ path: `${OUT}/${theme}/${name}.debug.png` }).catch(() => {});
      }
      await page.setViewportSize({ width: W, height: H });
      if (name === "first-steps") {
        // Closing the walkthrough reports an outcome to the server; leaving the page doesn't.
        await page.goto("about:blank");
      } else {
        await page.keyboard.press("Escape").catch(() => {});
        await page.keyboard.press("Escape").catch(() => {});
      }
    }
  }
} finally {
  await page.goto(`${ORIGIN}/`, { waitUntil: "domcontentloaded" }).catch(() => {});
  await restoreStorage();
  await ctx.close();
}
if (failed.length) {
  console.error("failed:", failed.join(", "));
  process.exit(1);
}
console.log("done");
