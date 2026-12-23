import { test, expect } from "@playwright/test";

test("a draft survives reload and moves to history only when saved", async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", (route) => route.abort());
  await page.goto("/index.html?page=index");
  const canvas = page.locator("canvas");
  const blank = await canvas.evaluate((canvas) => canvas.toDataURL());
  const bounds = await canvas.boundingBox();

  const drawStroke = async () => {
    await page.mouse.move(bounds.x + 80, bounds.y + 80);
    await page.mouse.down();
    await page.mouse.move(bounds.x + 120, bounds.y + 100, { steps: 4 });
    await page.mouse.up();
  };
  const waitForDraft = (expected) => page.waitForFunction(async (expected) => {
    const { loadDraft } = await import("/js/database.js");
    const blob = await loadDraft();
    if (!blob) return false;
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result === expected);
      reader.readAsDataURL(blob);
    });
  }, expected);

  await drawStroke();
  let drawing = await canvas.evaluate((canvas) => canvas.toDataURL());
  expect(drawing).not.toBe(blank);

  const storedRecords = () => page.evaluate(() => new Promise((resolve, reject) => {
    const req = indexedDB.open("db", 1);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction("s", "readonly");
      const draft = tx.objectStore("s").get("wip");
      const keys = tx.objectStore("s").getAllKeys();
      tx.oncomplete = () => {
        db.close();
        resolve({
          hasDraft: Boolean(draft.result?.size),
          savedCount: keys.result.filter((key) => key !== "wip").length,
        });
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  }));

  await expect.poll(storedRecords).toEqual({ hasDraft: true, savedCount: 0 });
  await page.reload();
  await expect.poll(() => canvas.evaluate((canvas) => canvas.toDataURL())).toBe(drawing);

  await page.getByRole("button", { name: "Clear canvas", exact: true }).click();
  await waitForDraft(blank);
  await page.reload();
  await expect.poll(() => canvas.evaluate((canvas) => canvas.toDataURL())).toBe(blank);

  await drawStroke();
  drawing = await canvas.evaluate((canvas) => canvas.toDataURL());
  await waitForDraft(drawing);
  await page.getByRole("button", { name: "Clear canvas", exact: true }).click();
  await waitForDraft(blank);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await waitForDraft(drawing);
  await page.reload();
  await expect.poll(() => canvas.evaluate((canvas) => canvas.toDataURL())).toBe(drawing);

  await page.getByRole("link", { name: "Gallery", exact: true }).click();
  await expect(page.locator("gallery-item")).toHaveCount(0);
  await expect(page.getByText("No saved drawings yet.", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Editor", exact: true }).click();
  await page.getByRole("button", { name: "Save to gallery", exact: true }).click();
  const detail = page.getByRole("dialog", { name: "Drawing detail" });
  await expect(detail).toBeVisible();
  const savedDrawing = await detail.locator("img").evaluate(async (image) => {
    await image.decode();
    const copy = document.createElement("canvas");
    copy.width = image.naturalWidth;
    copy.height = image.naturalHeight;
    copy.getContext("2d").drawImage(image, 0, 0);
    return copy.toDataURL();
  });
  expect(savedDrawing).toBe(drawing);
  expect(await storedRecords()).toEqual({ hasDraft: false, savedCount: 1 });

  await page.reload();
  await expect(detail).toBeVisible();
  await expect(page.locator("gallery-item")).toHaveCount(1);
  await detail.getByRole("button", { name: "Close detail", exact: true }).click();
  await page.getByRole("link", { name: "Editor", exact: true }).click();
  expect(await canvas.evaluate((canvas) => canvas.toDataURL())).toBe(blank);
  expect(await storedRecords()).toEqual({ hasDraft: false, savedCount: 1 });
});
