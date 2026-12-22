import { test, expect } from "@playwright/test";

test("saving opens the drawing, clears the editor, and persists after reload", async ({ page }) => {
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

  const detail = page.getByRole("dialog", { name: "Drawing detail" });
  const savedImage = () => detail.locator("img").evaluate(async (image) => {
    await image.decode();
    const copy = document.createElement("canvas");
    copy.width = image.naturalWidth;
    copy.height = image.naturalHeight;
    copy.getContext("2d").drawImage(image, 0, 0);
    return copy.toDataURL();
  });

  await page.getByRole("button", { name: "Save to gallery", exact: true }).click();
  await expect(page.locator("#gallery")).toBeVisible();
  await expect(detail).toBeVisible();
  expect(await savedImage()).toBe(drawing);

  await detail.getByRole("button", { name: "Close detail", exact: true }).click();
  await expect(detail).toBeHidden();
  await page.getByRole("link", { name: "Editor", exact: true }).click();
  await expect(canvas).toBeVisible();
  expect(await canvas.evaluate((canvas) => canvas.toDataURL())).toBe(blank);

  await page.reload();
  await page.getByRole("link", { name: "Gallery", exact: true }).click();
  const drawings = page.locator("gallery-item");
  await expect(drawings).toHaveCount(1);
  await drawings.first().click();
  await expect(detail).toBeVisible();
  expect(await savedImage()).toBe(drawing);
});
