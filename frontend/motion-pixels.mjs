import { chromium } from "playwright";
import { preview } from "vite";
import { PNG } from "playwright-core/lib/utilsBundle";
import { cpus } from "node:os";
import { writeFile } from "node:fs/promises";

const [variant, output, repetitions = "12"] = process.argv.slice(2);
const server = await preview({
  build: { outDir: process.env.MOTION_DIST || "dist" },
  preview: { host: "127.0.0.1", port: 46815, strictPort: true },
});
let browser;
const results = [];
function cpuTimes() {
  const times = cpus().map((c) => c.times);
  return {
    idle: times.reduce((n, t) => n + t.idle, 0),
    total: times.reduce(
      (n, t) => n + Object.values(t).reduce((a, b) => a + b, 0),
      0,
    ),
  };
}
function different(a, b, roi) {
  let count = 0;
  for (
    let y = Math.max(0, Math.floor(roi.y));
    y < Math.min(a.height, roi.y + roi.height);
    y += 2
  ) {
    for (
      let x = Math.max(0, Math.floor(roi.x));
      x < Math.min(a.width, roi.x + roi.width);
      x += 2
    ) {
      const k = (a.width * y + x) * 4;
      if (
        Math.max(
          ...[0, 1, 2].map((c) => Math.abs(a.data[k + c] - b.data[k + c])),
        ) >= 5 &&
        ++count >= 3
      )
        return true;
    }
  }
  return false;
}
try {
  browser = await chromium.launch({executablePath: process.env.MOTION_BROWSER});
  const page = await browser.newPage({
    viewport: { width: 1024, height: 800 },
  });
  let injectFailure = false;
  await page.route("**/api/preferences/presets/last-used/**", (route) => {
    if (injectFailure && route.request().method() === "GET")
      return route.fulfill({
        status: 503,
        json: { error: "Preferences unavailable" },
      });
    return route.fulfill({ body: "null", contentType: "application/json" });
  });
  await page.goto("http://127.0.0.1:46815/seeki/");
  await page.locator(".action-dock").waitFor();
  await page.addStyleTag({
    content: "* {caret-color: transparent !important}",
  });
  await page.evaluate(() => document.fonts.ready);
  const cdp = await page.context().newCDPSession(page);
  let frames = [];
  cdp.on("Page.screencastFrame", (f) => {
    frames.push({ t: f.metadata.timestamp * 1000, bytes: f.data });
    void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId });
  });
  await cdp.send("Page.startScreencast", { format: "png" });
  await page.evaluate(() => {
    window.clickEntries = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        if (e.name === "click")
          clickEntries.push({
            t: e.startTime,
            duration: e.duration,
            queue: e.processingStart - e.startTime,
            handler: e.processingEnd - e.processingStart,
          });
    }).observe({ type: "event", durationThreshold: 16 });
  });
  async function sample(name, target, region, event = "pointerdown", key) {
    const roi = await region.boundingBox();
    if (!roi) throw Error("Missing region " + name);
    if (!key) await target.hover();
    await page.waitForTimeout(260);
    const base = PNG.sync.read(await page.screenshot());
    frames = [];
    await page.evaluate((event) => {
      window.measureStart = null;
      window.measureProxy = null;
      window.clickEntries = [];
      document.addEventListener(
        event,
        (e) => {
          window.measureStart = e.timeStamp;
          requestAnimationFrame(() =>
            setTimeout(
              () => (window.measureProxy = performance.now() - e.timeStamp),
              0,
            ),
          );
        },
        { capture: true, once: true },
      );
    }, event);
    const cpu = cpuTimes();
    if (variant.includes("phase")) {
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
    }
    if (typeof key === "function") await key();
    else if (key) await page.keyboard.press(key);
    else await target.click();
    await page.waitForTimeout(480);
    const end = cpuTimes();
    const meta = await page.evaluate(() => ({
      t: performance.timeOrigin + window.measureStart,
      proxy: window.measureProxy,
      click: window.clickEntries.at(-1),
    }));
    const captured = frames
      .filter((f) => f.t >= meta.t)
      .map((f) => ({
        ms: f.t - meta.t,
        img: PNG.sync.read(Buffer.from(f.bytes, "base64")),
      }));
    const final = PNG.sync.read(await page.screenshot());
    const first = captured.find((f) => different(base, f.img, roi));
    let settled = null;
    for (const f of captured) {
      if (different(final, f.img, roi)) settled = null;
      else if (settled === null) settled = f.ms;
    }
    if (!first) settled = null;
    results.push({
      name,
      first: first?.ms ?? null,
      settled,
      proxy: meta.proxy,
      click: meta.click?.duration ?? null,
      queue: meta.click?.queue ?? null,
      handler: meta.click?.handler ?? null,
      cpu: 100 * (1 - (end.idle - cpu.idle) / (end.total - cpu.total)),
    });
  }
  const dock = page.locator(".action-dock"),
    search = dock.locator("[data-action=search]"),
    filter = dock.locator("[data-action=filters]");
  const grid = page.locator(".grid-area"),
    hdr = page.getByRole("columnheader").first(),
    orders = page.locator("button.table-item").filter({ hasText: "Orders" });
  async function focusTrial() {
    await page.waitForFunction(
      () => !document.querySelector("[data-action=search]")?.disabled,
    );
    await search.focus();
    await sample("keyboard focus", search, dock, "keydown", "ArrowRight");
    if (!(await filter.evaluate((el) => el === document.activeElement)))
      throw Error("ArrowRight did not focus Filters");
  }
  if (variant.includes("focus")) {
    for (let i = 0; i < Number(repetitions); i++) await focusTrial();
  } else if (variant.includes("notice")) {
    await page.route("**/api/preferences/presets", (r) =>
      r.fulfill({ json: {} }),
    );
    await page.getByTestId("sidebar-mode-settings").click();
    const section = page.locator(".settings-nav");
    for (let i = 0; i < Number(repetitions); i++) {
      await section.getByRole("button", { name: "Data", exact: true }).click();
      const clear = page.getByRole("button", { name: "Clear all data" });
      await sample(
        "transient confirmation",
        clear,
        page.locator(".card").filter({ has: clear }),
      );
      await page.getByText("Cleared", { exact: true }).waitFor();
      await section
        .getByRole("button", { name: "Appearance", exact: true })
        .click();
    }
  } else {
    for (let i = 0; i < Number(repetitions); i++) {
      await focusTrial();
      await sample("dock open", search, grid);
      await sample("dock close", search, grid);
      await sample("filter toggle", filter, grid);
      const filterInput = page.locator('input[aria-label^="Filter"]').first();
      await sample("apply filter", filterInput, grid, "input", () =>
        filterInput.fill("1"),
      );
      await filterInput.fill("");
      await page.waitForTimeout(400);
      await filter.click();
      await sample("table selection", orders, page.locator(".data-panels"));
      await sample(
        "cell selection",
        page.locator(".sk-grid-cell").nth(4),
        grid,
      );
      await sample("sort", hdr, grid);
      const fk = page.locator(".sk-grid-cell__fk-link").first();
      await sample("linked record drawer", fk, grid);
      await page.getByRole("button", { name: "Close preview" }).click();
      injectFailure = true;
      await sample(
        "status banner",
        page.locator("button.table-item").filter({ hasText: "Users" }).first(),
        page.locator("body"),
      );
      injectFailure = false;
      await page.getByRole("button", { name: "Dismiss" }).click();
      await orders.click();
      await page
        .locator("button.table-item")
        .filter({ hasText: "Users" })
        .first()
        .click();
    }
  }
  await cdp.send("Page.stopScreencast");
  await writeFile(output, JSON.stringify({ variant, results }, null, 2) + "\n");
} finally {
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
