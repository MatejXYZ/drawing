import { test, expect } from "@playwright/test";

test("storage failures show errors without discarding drawings", async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", (route) => route.abort());
  await page.goto("/index.html?page=index");
  const canvas = page.locator("canvas");
  const bounds = await canvas.boundingBox();
  const blank = await canvas.evaluate((canvas) => canvas.toDataURL());

  await page.mouse.move(bounds.x + 80, bounds.y + 80);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 120, bounds.y + 100, { steps: 4 });
  await page.mouse.up();
  await page.evaluate(() => new Promise(requestAnimationFrame));
  const drawing = await canvas.evaluate((canvas) => canvas.toDataURL());
  expect(drawing).not.toBe(blank);

  const abortNextTransaction = (mode) => page.evaluate((mode) => {
    const original = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (...args) {
      const tx = original.apply(this, args);
      if (args[1] === mode) {
        IDBDatabase.prototype.transaction = original;
        queueMicrotask(() => tx.abort());
      }
      return tx;
    };
  }, mode);

  const save = page.getByRole("button", { name: "Save to gallery", exact: true });
  const detail = page.getByRole("dialog", { name: "Drawing detail" });
  const toast = page.locator("#toast");

  await abortNextTransaction("readwrite");
  await save.click();
  await expect(toast).toHaveText("Couldn't save drawing. Try again.");
  await expect(toast).toBeVisible();
  await expect(canvas).toBeVisible();
  await expect(detail).toBeHidden();
  expect(await canvas.evaluate((canvas) => canvas.toDataURL())).toBe(drawing);

  await save.click();
  await expect(detail).toBeVisible();
  await expect(page.locator("gallery-item")).toHaveCount(1);
  const savedUrl = await detail.locator("img").getAttribute("src");

  await abortNextTransaction("readwrite");
  await detail.getByRole("button", { name: "Delete drawing", exact: true }).click();
  await expect(detail.locator("#toast")).toHaveText("Couldn't delete drawing. Try again.");
  await expect(detail.locator("#toast")).toBeVisible();
  await expect(detail).toBeVisible();
  await expect(page.locator("gallery-item")).toHaveCount(1);
  await expect(detail.locator("img")).toHaveAttribute("src", savedUrl);

  await detail.getByRole("button", { name: "Close detail", exact: true }).click();
  await expect(detail).toBeHidden();
  await page.getByRole("link", { name: "Editor", exact: true }).click();
  await abortNextTransaction("readonly");
  await page.getByRole("link", { name: "Gallery", exact: true }).click();
  await expect(page.locator("#gallery .gallery-empty")).toHaveText("Couldn't load drawings. Try reloading.");
  await expect(page.locator("#gallery .gallery-empty")).toBeVisible();
  await expect(toast).toHaveText("Couldn't load drawings. Try reloading.");
  await expect(toast).toBeVisible();
  await expect(page.getByText("No saved drawings yet.", { exact: true })).toBeHidden();
});
