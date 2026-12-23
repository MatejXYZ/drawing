import { test, expect } from "@playwright/test";

test("short strokes stay at the correct coordinates after scrolling and resizing", async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", (route) => route.abort());
  await page.goto("/index.html?page=index");
  // keep scroll coverage when the editor fits the viewport
  await page.addStyleTag({ content: "body { padding-bottom: 240px; }" });
  const canvas = page.locator("canvas");
  const size = await canvas.evaluate((canvas) => ({
    width: canvas.width,
    height: canvas.height,
  }));
  const pixel = (x, y) => canvas.evaluate((canvas, { x, y }) => {
    return Array.from(canvas.getContext("2d").getImageData(x, y, 1, 1).data);
  }, { x, y });

  const drawStroke = async (x, y) => {
    const bounds = await canvas.boundingBox();
    const startX = bounds.x + x * bounds.width / size.width;
    const startY = bounds.y + y * bounds.height / size.height;
    const endX = bounds.x + (x + 40) * bounds.width / size.width;

    expect(await pixel(x + 20, y)).toEqual([255, 255, 255, 255]);
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(endX, startY);
    // check the two-point stroke before release adds another point
    await expect.poll(() => pixel(x + 20, y)).toEqual([0, 0, 0, 255]);
    await expect.poll(() => pixel(x + 40, y)).toEqual([0, 0, 0, 255]);
    expect(await pixel(x + 60, y)).toEqual([255, 255, 255, 255]);
    await page.mouse.up();
    await page.evaluate(() => new Promise(requestAnimationFrame));
  };

  await drawStroke(200, 200);
  const initialBounds = await canvas.boundingBox();

  await page.evaluate(() => window.scrollTo(0, 200));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  expect((await canvas.boundingBox()).y).not.toBe(initialBounds.y);
  await drawStroke(400, 400);

  const drawing = await canvas.evaluate((canvas) => canvas.toDataURL());
  await page.setViewportSize({ width: 800, height: 600 });
  expect((await canvas.boundingBox()).width).not.toBe(initialBounds.width);
  expect(await canvas.evaluate((canvas) => canvas.toDataURL())).toBe(drawing);
  await drawStroke(600, 600);
  expect(await pixel(220, 200)).toEqual([0, 0, 0, 255]);
  expect(await pixel(420, 400)).toEqual([0, 0, 0, 255]);
});

test("a cancelled stroke stops drawing and survives reload", async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", (route) => route.abort());
  await page.goto("/index.html?page=index");
  const canvas = page.locator("canvas");
  const snapshot = () => canvas.evaluate((canvas) => canvas.toDataURL());
  const blank = await snapshot();
  const bounds = await canvas.boundingBox();

  await page.mouse.move(bounds.x + 80, bounds.y + 80);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 120, bounds.y + 100);
  await canvas.dispatchEvent("pointercancel", { pointerId: 1, pointerType: "mouse" });
  const drawing = await snapshot();
  expect(drawing).not.toBe(blank);

  await page.mouse.move(bounds.x + 180, bounds.y + 140);
  await page.evaluate(() => new Promise(requestAnimationFrame));
  expect(await snapshot()).toBe(drawing);

  await page.waitForFunction(async () => {
    const { loadDraft } = await import("/js/database.js");
    return Boolean(await loadDraft());
  });
  await page.mouse.up();
  await page.reload();
  await expect.poll(snapshot).toBe(drawing);
});
