import { test, expect } from "@playwright/test";

test("deleted drawings stay removed after reload", async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", (route) => route.abort());
  await page.goto("/index.html?page=index");
  const canvas = page.locator("canvas");
  const bounds = await canvas.boundingBox();

  await page.mouse.move(bounds.x + 80, bounds.y + 80);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 120, bounds.y + 100, { steps: 4 });
  await page.mouse.up();
  await page.evaluate(() => new Promise(requestAnimationFrame));
  await page.getByRole("button", { name: "Save to gallery", exact: true }).click();

  const detail = page.getByRole("dialog", { name: "Drawing detail" });
  const drawings = page.locator("gallery-item");
  await expect(detail).toBeVisible();
  await expect(drawings).toHaveCount(1);
  await detail.getByRole("button", { name: "Delete drawing", exact: true }).click();
  await expect(detail).toBeHidden();
  await expect(drawings).toHaveCount(0);

  await page.reload();
  const savedCount = await page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open("db", 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const count = db.transaction("s", "readonly").objectStore("s").count();
      count.onsuccess = () => {
        db.close();
        resolve(count.result);
      };
      count.onerror = () => {
        db.close();
        reject(count.error);
      };
    };
  }));
  expect(savedCount).toBe(0);
  await expect(page.locator("#gallery")).toBeVisible();
  await expect(drawings).toHaveCount(0);
  await expect(page.getByText("No saved drawings yet.", { exact: true })).toBeVisible();
});
