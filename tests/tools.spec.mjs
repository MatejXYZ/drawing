import { test, expect } from "@playwright/test";

test("both tools can be reached with tab and activated with enter or space", async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", (route) => route.abort());
  await page.goto("/index.html?page=index");
  const brush = page.getByRole("button", { name: "Brush", exact: true });
  const eraser = page.getByRole("button", { name: "Eraser", exact: true });

  await expect(page.locator("#size2")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(brush).toBeFocused();
  await expect(brush).toHaveAttribute("aria-pressed", "true");
  await expect(brush).toHaveCSS("outline-style", "solid");

  await page.keyboard.press("Tab");
  await expect(eraser).toBeFocused();
  await expect(eraser).toHaveAttribute("aria-pressed", "false");
  await expect(eraser).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(eraser).toHaveAttribute("aria-pressed", "true");
  await expect(eraser).toHaveClass("active");
  await expect(brush).toHaveAttribute("aria-pressed", "false");
  await expect(brush).not.toHaveClass("active");

  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Clear canvas", exact: true })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(eraser).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(brush).toBeFocused();
  await page.keyboard.press("Space");
  await expect(brush).toHaveAttribute("aria-pressed", "true");
  await expect(brush).toHaveClass("active");
  await expect(eraser).toHaveAttribute("aria-pressed", "false");
  await expect(eraser).not.toHaveClass("active");

  await page.keyboard.press("Space");
  await expect(brush).toHaveAttribute("aria-pressed", "true");
  await expect(eraser).toHaveAttribute("aria-pressed", "false");
});
