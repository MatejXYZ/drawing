import { test, expect } from "@playwright/test";

test("clear can be undone until a new stroke starts", async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", (route) => route.abort());
  await page.goto("/index.html?page=index");
  const canvas = page.locator("canvas");
  const clear = page.getByRole("button", { name: "Clear canvas", exact: true });
  const undo = page.getByRole("button", { name: "Undo clear", exact: true });
  const blank = await canvas.evaluate((canvas) => canvas.toDataURL());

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

  await undo.click();
  expect(await canvas.evaluate((canvas) => canvas.toDataURL())).toBe(drawing);
  await expect(undo).toBeHidden();

  await clear.click();
  await expect(undo).toBeVisible();
  await drawStroke(200, 160);
  await expect(undo).toBeHidden();
  const newDrawing = await canvas.evaluate((canvas) => canvas.toDataURL());
  expect(newDrawing).not.toBe(blank);
  expect(newDrawing).not.toBe(drawing);
});
