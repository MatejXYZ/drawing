import { test, expect } from "@playwright/test";

test("unsaved drawing survives view changes and browser history", async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", (route) => route.abort());
  await page.goto("/index.html?page=index");
  const canvas = page.locator("canvas");
  const blank = await canvas.evaluate((canvas) => canvas.toDataURL());
  const bounds = await canvas.boundingBox();

  await page.mouse.move(bounds.x + 80, bounds.y + 80);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 120, bounds.y + 100, { steps: 4 });
  await page.mouse.up();
  await page.evaluate(() => new Promise(requestAnimationFrame));
  const drawing = await canvas.evaluate((canvas) => canvas.toDataURL());
  expect(drawing).not.toBe(blank);

  await page.getByRole("link", { name: "Gallery", exact: true }).click();
  await expect(page.locator("#gallery")).toBeVisible();

  await page.goBack();
  await expect(canvas).toBeVisible();
  expect(await canvas.evaluate((canvas) => canvas.toDataURL())).toBe(drawing);

  await page.goForward();
  await expect(page.locator("#gallery")).toBeVisible();

  await page.getByRole("link", { name: "Editor", exact: true }).click();
  await expect(canvas).toBeVisible();
  expect(await canvas.evaluate((canvas) => canvas.toDataURL())).toBe(drawing);

  await page.getByRole("link", { name: "Editor", exact: true }).click();
  expect(await canvas.evaluate((canvas) => canvas.toDataURL())).toBe(drawing);
});
