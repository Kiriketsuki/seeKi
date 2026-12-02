import { spawn } from "node:child_process";
import { chromium } from "playwright";
import { preview } from "vite";
import { mkdir, writeFile } from "node:fs/promises";
const variant = process.argv[2];
const workspace = variant.includes("workspace");
const dir = "../docs/research/motion";
await mkdir(dir, { recursive: true });
const server = await preview({
  build: { outDir: process.env.MOTION_DIST || "dist" },
  preview: { host: "127.0.0.1", port: 46815, strictPort: true },
});
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.MOTION_BROWSER,
  });
  const context = await browser.newContext({
    viewport: { width: 1024, height: 800 },
  });
  const page = await context.newPage();
  await page.route("**/api/**", (r) => r.fulfill({ json: { mode: "setup" } }));
  if (workspace) {
    await page.route("**/api/preferences/presets/last-used/**", (route) =>
      route.fulfill({ contentType: "application/json", body: "null" }),
    );
  }
  await page.goto("http://127.0.0.1:46815/seeki/");
  await page
    .locator(workspace ? ".action-dock" : ".mode-tab")
    .first()
    .waitFor();
  await page.evaluate(() => document.fonts.ready);
  if (variant.includes("reduced")) {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const button = page.locator(".mode-tab").last();
    await button.hover();
    await button.click();
    const active = await page.evaluate(
      () =>
        document
          .getAnimations()
          .filter(
            (a) =>
              a.playState === "running" &&
              Number(a.effect?.getComputedTiming().activeDuration) > 1,
          ).length,
    );
    if (active) throw Error("Unexpected running animations: " + active);
    console.log("Reduced motion verified on setup mode change.");
    await context.close();
  } else {
    const client = await context.newCDPSession(page);
    const encoder = spawn("ffmpeg", [
      "-loglevel",
      "error",
      "-y",
      "-f",
      "image2pipe",
      "-framerate",
      "15",
      "-use_wallclock_as_timestamps",
      "1",
      "-i",
      "-",
      "-c:v",
      "libvpx-vp9",
      "-deadline",
      "realtime",
      "-cpu-used",
      "8",
      "-threads",
      "1",
      dir + "/" + variant + ".webm",
    ]);
    const encoded = new Promise((resolve, reject) => {
      encoder.on("error", reject);
      encoder.on("exit", (code) =>
        code ? reject(Error("encoder " + code)) : resolve(),
      );
    });
    client.on("Page.screencastFrame", async (f) => {
      encoder.stdin.write(Buffer.from(f.data, "base64"));
      await client.send("Page.screencastFrameAck", { sessionId: f.sessionId });
    });
    await client.send("Page.startScreencast", { format: "jpeg", quality: 80 });
    await page.evaluate(() => {
      window.samples = { frames: [], events: [], cls: 0 };
      let previous;
      function frame(t) {
        if (previous) samples.frames.push(t - previous);
        previous = t;
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
      new PerformanceObserver((list) => {
        for (const e of list.getEntries())
          if (!e.hadRecentInput) samples.cls += e.value;
      }).observe({ type: "layout-shift" });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries())
          if (e.name === "click") samples.events.push(e.duration);
      }).observe({ type: "event", durationThreshold: 16 });
    });
    const focusSamples = [];
    async function measure(name, action) {
      await page.evaluate((name) => {
        window.phase = name;
        window.phaseStart = samples.frames.length;
      }, name);
      await action();
      await page.waitForTimeout(220);
      if (name === "keyboard focus") {
        focusSamples.push(await page.evaluate(() => window.lastFocus));
      }
      await page.evaluate(() => {
        const frames = samples.frames.slice(window.phaseStart);
        const row = (samples.phases[window.phase] ||= {
          frames: 0,
          ms: 0,
          latency: [],
        });
        row.frames += frames.length;
        row.ms += frames.reduce((a, b) => a + b, 0);
      });
    }
    await page.evaluate(() => {
      samples.phases = {};
      for (const type of [
        "pointerover",
        "pointerdown",
        "focusin",
        "click",
        "input",
        "wheel",
        "dragstart",
      ]) {
        document.addEventListener(
          type,
          (event) => {
            const phase = window.phase;
            if (!phase) return;
            const start = event.timeStamp;
            requestAnimationFrame(() => {
              const frameAt = performance.now();
              setTimeout(() => {
                const row = (samples.phases[phase] ||= {
                  frames: 0,
                  ms: 0,
                  latency: [],
                });
                const total = performance.now() - start;
                row.latency.push(total);
                if (type === "focusin" && phase === "keyboard focus") {
                  window.lastFocus = { total, waitForFrame: frameAt - start };
                }
              }, 0);
            });
          },
          { capture: true, passive: true },
        );
      }
    });
    if (workspace) {
      const search = page.locator(".action-dock [data-action=search]");
      const filter = page.getByTestId("table-search-input");
      for (let i = 0; i < Number(process.env.MOTION_REPEATS || 3); i++) {
        await measure("icon hover", () => search.hover());
        await measure("keyboard focus", async () => {
          await search.focus();
          await page.keyboard.press("Tab");
        });
        await measure("press", async () => {
          await search.hover();
          await page.mouse.down();
        });
        await measure("open", () => page.mouse.up());
        await measure("close", () => search.click());
        await measure("list remove", () => filter.fill("unlikely table"));
        await measure("list insert", () => filter.fill(""));
        await measure("scroll", async () => {
          await page.locator(".grid-area").hover();
          await page.mouse.wheel(0, 380);
        });
        const headers = page.locator(".data-panel__header");
        await measure("drag", () => headers.first().dragTo(headers.last()));
        await measure("table change", () =>
          page
            .locator("button.table-item")
            .nth(i % 2)
            .click(),
        );
        await measure("settings", () =>
          page.locator("button", { hasText: "Settings" }).first().click(),
        );
        await measure("data", () =>
          page.locator('[data-testid="sidebar-mode-data"]').first().click(),
        );
      }
    } else {
      let success = false;
      await page.route("**/api/setup/test-connection", async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 250));
        await route.fulfill({
          json: {
            success,
            tables: [],
            error: success ? null : "Connection refused",
          },
        });
      });
      for (let i = 0; i < 3; i++) {
        await measure("show fields", () =>
          page.locator(".mode-tab").last().click(),
        );
        await measure("show URL", () =>
          page.locator(".mode-tab").first().click(),
        );
        await page.locator("#conn-url").fill("postgresql://localhost/example");
        for (success of [false, true]) {
          await measure(
            success ? "loading to success" : "loading to error",
            async () => {
              await page.locator(".btn-test").click();
              await page.locator(success ? ".test-ok" : ".test-err").waitFor();
            },
          );
        }
      }
    }
    console.log(
      JSON.stringify(
        await page.evaluate(() =>
          Object.fromEntries(
            Object.entries(samples.phases).map(([name, row]) => [
              name,
              {
                fps: Math.round((1000 * row.frames) / row.ms),
                feedbackMs: Math.round(
                  row.latency.sort((a, b) => a - b)[
                    Math.floor(row.latency.length / 2)
                  ] ?? 0,
                ),
              },
            ]),
          ),
        ),
      ),
    );
    console.log(
      variant,
      await page.evaluate(() => ({
        fps: Math.round(
          (1000 * samples.frames.length) /
            samples.frames.reduce((a, b) => a + b, 0),
        ),
        clickMs: samples.events,
        cls: samples.cls,
      })),
    );
    if (process.env.MOTION_RESULTS) {
      const summary = await page.evaluate(() => ({
        click: samples.events,
        cls: samples.cls,
      }));
      await writeFile(
        process.env.MOTION_RESULTS,
        JSON.stringify({ focusSamples, ...summary }),
      );
    }
    await client.send("Page.stopScreencast");
    encoder.stdin.end();
    await encoded;
    await context.close();
  }
} finally {
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
