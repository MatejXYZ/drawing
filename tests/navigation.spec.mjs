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

test("delayed gallery loads cannot update hidden views or duplicate drawings", async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", (route) => route.abort());
  await page.route("**/js/database.js", async (route) => {
    const response = await route.fetch();
    const source = await response.text();
    // delay delivery after the real database read completes
    expect(source).toContain("onload(id, url);");
    await route.fulfill({
      response,
      body: "window.pendingGalleryImages = [];\n" + source.replace(
        "onload(id, url);",
        "window.pendingGalleryImages.push(() => onload(id, url));",
      ),
    });
  });

  await page.goto("/index.html?page=index");
  await page.getByRole("button", { name: "Save to gallery", exact: true }).click();
  await expect(page).toHaveURL(/page=gallery&image=\d+/);
  await expect.poll(() => page.evaluate(() => window.pendingGalleryImages.length)).toBe(1);

  const editor = page.getByRole("link", { name: "Editor", exact: true });
  const gallery = page.getByRole("link", { name: "Gallery", exact: true });
  const detail = page.getByRole("dialog", { name: "Drawing detail" });
  const drawings = page.locator("gallery-item");

  await editor.click();
  await page.evaluate(() => window.pendingGalleryImages.shift()());
  await expect(page.locator("#gallery")).toBeHidden();
  await expect(drawings).toHaveCount(0);
  await expect(detail).toBeHidden();

  // start an older load requesting details and a newer load of the plain gallery
  await page.goBack();
  await expect.poll(() => page.evaluate(() => window.pendingGalleryImages.length)).toBe(1);
  await editor.click();
  await gallery.click();
  await expect.poll(() => page.evaluate(() => window.pendingGalleryImages.length)).toBe(2);

  // deliver the current result first and the outdated one last
  await page.evaluate(() => {
    window.pendingGalleryImages.pop()();
    window.pendingGalleryImages.shift()();
  });
  await expect(page.locator("#gallery")).toBeVisible();
  await expect(drawings).toHaveCount(1);
  await expect(detail).toBeHidden();
});
