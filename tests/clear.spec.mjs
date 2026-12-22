import { test, expect } from "@playwright/test";

test("clear can be undone until a new stroke starts", async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", (route) => route.abort());
  await page.goto("/index.html?page=index");
  const canvas = page.locator("canvas");
  const clear = page.getByRole("button", { name: "Clear canvas", exact: true });
  const undo = page.getByRole("button", { name: "Undo", exact: true });
  const blank = await canvas.evaluate((canvas) => canvas.toDataURL());
  const toolbarBounds = () => page.locator("#color, .size, #brush, #eraser, #clear, canvas")
    .evaluateAll(elements => elements.map(element => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y, width, height };
    }));
  const initialBounds = await toolbarBounds();

  const drawStroke = async (x, y) => {
    const bounds = await canvas.boundingBox();
    await page.mouse.move(bounds.x + x, bounds.y + y);
    await page.mouse.down();
    await page.mouse.move(bounds.x + x + 40, bounds.y + y + 20, { steps: 4 });
    await page.mouse.up();
    await page.evaluate(() => new Promise(requestAnimationFrame));
  };

  await drawStroke(80, 80);
  const drawing = await canvas.evaluate((canvas) => canvas.toDataURL());
  expect(drawing).not.toBe(blank);

  await clear.click();
  expect(await canvas.evaluate((canvas) => canvas.toDataURL())).toBe(blank);
  await expect(undo).toBeVisible();
  expect(await toolbarBounds()).toEqual(initialBounds);

  await undo.click();
  expect(await canvas.evaluate((canvas) => canvas.toDataURL())).toBe(drawing);
  await expect(undo).toBeHidden();
  expect(await toolbarBounds()).toEqual(initialBounds);

  await clear.click();
  await expect(undo).toBeVisible();
  await drawStroke(200, 160);
  await expect(undo).toBeHidden();
  const newDrawing = await canvas.evaluate((canvas) => canvas.toDataURL());
  expect(newDrawing).not.toBe(blank);
  expect(newDrawing).not.toBe(drawing);
});

test("mobile undo replaces clear without moving the toolbar", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.route("https://fonts.googleapis.com/**", (route) => route.abort());
  await page.goto("/index.html?page=index");
  const clear = page.getByRole("button", { name: "Clear canvas", exact: true });
  const undo = page.getByRole("button", { name: "Undo", exact: true });
  const bounds = await clear.boundingBox();

  await clear.focus();
  await page.keyboard.press("Space");
  await expect(clear).toBeHidden();
  await expect(undo).toBeFocused();
  await undo.evaluate(button => Promise.all(button.getAnimations().map(animation => animation.finished)));
  const undoBounds = await undo.boundingBox();
  expect(undoBounds).toMatchObject({ x: bounds.x, y: bounds.y, height: bounds.height });
  expect(undoBounds.width).toBeGreaterThan(bounds.width);
  expect(undoBounds.x + undoBounds.width).toBeLessThanOrEqual(320);

  await page.keyboard.press("Enter");
  await expect(undo).toBeHidden();
  await expect(clear).toBeFocused();
  expect(await clear.boundingBox()).toEqual(bounds);

  await clear.click();
  await expect(undo).toBeVisible();
  const canvas = await page.locator("canvas").boundingBox();
  await page.mouse.move(canvas.x + 20, canvas.y + 20);
  await page.mouse.down();
  await page.mouse.move(canvas.x + 40, canvas.y + 40);
  await page.mouse.up();
  await expect(undo).toBeHidden();
  await expect(clear).toBeVisible();
  expect(await clear.boundingBox()).toEqual(bounds);
});
