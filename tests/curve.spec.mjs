import { test, expect } from "@playwright/test";

const arc = (steps) => Array.from({ length: steps + 1 }, (_, i) => {
  const angle = Math.PI + Math.PI * i / steps;
  return { x: 500 + 250 * Math.cos(angle), y: 600 + 250 * Math.sin(angle) };
});

// Use a real pointerdown so pointer capture works; control movement samples and
// frame boundaries ourselves, independently of mouse speed or machine load.
const drawPath = async (page, points, { batchSize, coalesced = false }) => {
  await page.getByRole("button", { name: "Clear canvas", exact: true }).click();
  const canvas = page.locator("canvas");
  const bounds = await canvas.boundingBox();
  await page.mouse.move(
    bounds.x + points[0].x * bounds.width / 1000,
    bounds.y + points[0].y * bounds.height / 1000,
  );
  await page.mouse.down();
  await canvas.evaluate(async (canvas, { points, batchSize, coalesced }) => {
    const rect = canvas.getBoundingClientRect();
    const eventAt = (type, point) => new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      pointerType: "mouse",
      buttons: type === "pointerup" ? 0 : 1,
      clientX: rect.left + point.x * rect.width / canvas.width,
      clientY: rect.top + point.y * rect.height / canvas.height,
    });
    for (let i = 1; i < points.length; i += batchSize) {
      const batch = points.slice(i, i + batchSize);
      if (coalesced) {
        const samples = batch.map((point) => eventAt("pointermove", point));
        const event = eventAt("pointermove", batch.at(-1));
        Object.defineProperty(event, "getCoalescedEvents", {
          value: () => samples,
        });
        canvas.dispatchEvent(event);
      } else {
        for (const point of batch) {
          const event = eventAt("pointermove", point);
          // Also exercise the fallback for an empty coalesced sample list.
          Object.defineProperty(event, "getCoalescedEvents", { value: () => [] });
          canvas.dispatchEvent(event);
        }
      }
      // The app's already scheduled callback runs before this callback.
      await new Promise(requestAnimationFrame);
    }
    canvas.dispatchEvent(eventAt("pointerup", points.at(-1)));
  }, { points, batchSize, coalesced });
  await page.mouse.up();
};

// Reference points are spaced about 1px apart. Ignore faint antialiasing and
// allow 2px for rasterization and the slight corner-cutting of dense samples.
const checkCurve = async (page, reference) => {
  const result = await page.locator("canvas").evaluate((canvas, reference) => {
    const { width, height } = canvas;
    const data = canvas.getContext("2d").getImageData(0, 0, width, height).data;
    const ink = [];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4] < 200) ink.push({ x: x + 0.5, y: y + 0.5 });
      }
    }
    const nearby = (point, candidates) => candidates.some(
      (other) => (point.x - other.x) ** 2 + (point.y - other.y) ** 2 <= 4,
    );
    return {
      missing: reference.filter((point) => !nearby(point, ink)).length,
      stray: ink.filter((point) => !nearby(point, reference)).length,
    };
  }, reference);
  expect.soft(result.missing, "reference points without ink within 2px").toBe(0);
  expect.soft(result.stray, "ink outside the 2px curve perimeter").toBe(0);
};

test.beforeEach(async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", (route) => route.abort());
  await page.goto("/index.html?page=index");
  // Wait for draft restoration before sending pointer input.
  await page.evaluate(async () => {
    const { loadDraft } = await import("/js/database.js");
    await loadDraft();
    await new Promise(requestAnimationFrame);
  });
  await page.locator("#size2").fill("1");
});

test("curve leaves no old straight tails when samples span multiple frames", async ({ page }) => {
  await drawPath(page, [
    { x: 250, y: 600 }, { x: 500, y: 350 }, { x: 750, y: 600 },
  ], { batchSize: 1 });

  // Expected geometry: a quadratic from (250,600), controlled by (500,350),
  // to (625,475), then a straight finish to (750,600).
  const reference = Array.from({ length: 601 }, (_, i) => {
    const t = i / 600;
    return {
      x: (1 - t) ** 2 * 250 + 2 * (1 - t) * t * 500 + t ** 2 * 625,
      y: (1 - t) ** 2 * 600 + 2 * (1 - t) * t * 350 + t ** 2 * 475,
    };
  });
  for (let i = 1; i <= 180; i++) {
    reference.push({ x: 625 + 125 * i / 180, y: 475 + 125 * i / 180 });
  }
  await checkCurve(page, reference);
});

test("coalesced samples follow the pointer's semicircular path", async ({ page }) => {
  await drawPath(page, arc(100), { batchSize: 25, coalesced: true });
  await checkCurve(page, arc(800));
});
