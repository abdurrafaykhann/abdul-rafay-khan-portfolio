import { expect, test, type Page } from "@playwright/test";

const WIDTHS = [320, 375, 640, 768, 1024, 1920];

test.describe("hero", () => {
  for (const width of WIDTHS) {
    test(`nothing overflows the screen at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      await page.evaluate(() => document.fonts.ready);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      // the room picture fills the hero edge to edge
      const room = await page.locator("[data-hero-room]").first().boundingBox();
      expect(room!.width).toBeGreaterThanOrEqual(width - 1);
    });
  }

  test("shows nav, tagline and contact button after the entrance animation", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveClass(/motion/);
    // every FadeIn finishes and leaves its content fully visible
    await expect(page.locator('#top [data-fade="pending"]')).toHaveCount(0);
    // the heading and tagline stay in the page as text (the room draws them)
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Hi, i’m Rafay",
    );

    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(
      nav.getByRole("link", { name: "Rafay", exact: true }),
    ).toBeVisible();
    await expect(page.locator("#top p.sr-only")).toHaveText(
      "AI Engineer specializing in Machine Learning, Deep Learning, Computer Vision & full-stack developer",
    );
    await expect(
      page.locator("#top").getByRole("link", { name: "Contact Me" }),
    ).toBeVisible();
  });

  test("reduced motion: content is visible immediately, no animation", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator("html")).not.toHaveClass(/motion/);
    await expect(page.locator("header").first()).toHaveCSS("opacity", "1");
    await expect(page.locator("h1")).toBeAttached();
  });

  test("plain mode toggle turns motion off and is remembered", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForFunction(() => window.__motionReady === true);
    const toggle = page.getByRole("button", { name: /plain mode/i });
    await expect(toggle).toHaveAttribute("aria-pressed", "false");

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("html")).toHaveClass(/plain/);
    await expect(page.locator("html")).not.toHaveClass(/motion/);

    await page.reload();
    await expect(page.locator("html")).toHaveClass(/plain/);
    await expect(page.locator("html")).not.toHaveClass(/motion/);
    await expect(
      page.getByRole("button", { name: /plain mode/i }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("h1")).toBeAttached();
  });

  test("toggle is reachable by keyboard", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.waitForFunction(() => window.__motionReady === true);
    const toggle = page.getByRole("button", { name: /plain mode/i });
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
  });
});
