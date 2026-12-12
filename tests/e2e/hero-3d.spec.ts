import { expect, test, type Page } from "@playwright/test";

/** The hero is a 3D room: a still first, the live room after idle, a scroll zoom. */

const room = (page: Page) => page.locator("[data-hero-room]");
const state = (page: Page) => room(page).getAttribute("data-hero-room");

test.describe("hero 3D room", () => {
  test("the live room fades in, then the still picture is removed", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.goto("/");
    await expect.poll(() => state(page), { timeout: 60_000 }).toBe("live");
    await expect(room(page).locator("canvas")).toBeAttached();
    // a full-size image under the canvas only costs compositing: it is dropped
    await expect(room(page).locator("img")).toHaveCount(0, { timeout: 5000 });
  });

  test("plain mode keeps the still picture, no 3D", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("plain-mode", "1"));
    await page.goto("/");
    await page.waitForTimeout(3000);
    expect(await state(page)).toBe("still");
    await expect(room(page).locator("canvas")).toHaveCount(0);
    await expect(room(page).locator("img")).toHaveCSS("opacity", "1");
  });

  test("reduced motion keeps the still picture, no 3D", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.waitForTimeout(3000);
    expect(await state(page)).toBe("still");
    await expect(room(page).locator("canvas")).toHaveCount(0);
  });

  test("the room's texts and assets exist (no broken requests)", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const failed: string[] = [];
    page.on("response", (r) => {
      if (r.url().includes("/room/") && r.status() >= 400)
        failed.push(`${r.status()} ${r.url()}`);
    });
    await page.goto("/");
    await expect.poll(() => state(page), { timeout: 60_000 }).toBe("live");
    expect(failed).toEqual([]);
  });
});

/** The pinned, scroll-driven zoom: the whole room -> the desk. */
test.describe("scroll zoom", () => {
  const settle = async (page: Page) => {
    await page.goto("/");
    await expect.poll(() => state(page), { timeout: 60_000 }).toBe("live");
  };
  const track = (page: Page) =>
    page.evaluate(() => {
      const t = document.querySelector<HTMLElement>("[data-hero-track]")!;
      return { mode: t.dataset.heroTrack, height: t.offsetHeight };
    });
  const heroTop = (page: Page) =>
    page
      .locator("#top")
      .evaluate((el) => Math.round(el.getBoundingClientRect().top));

  test("pins the hero for the scroll and releases it afterwards", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await settle(page);
    const t = await track(page);
    expect(t.mode).toBe("desktop");
    expect(t.height).toBeGreaterThan(900 * 3); // pinned for extra scroll
    const travel = t.height - 900;

    // halfway: still pinned to the top
    await page.evaluate((y) => window.scrollTo(0, y), travel * 0.5);
    await page.waitForTimeout(1200);
    expect(await heroTop(page)).toBe(0);

    // the end: still pinned
    await page.evaluate((y) => window.scrollTo(0, y), travel);
    await page.waitForTimeout(1200);
    expect(await heroTop(page)).toBe(0);

    // scrolling back up returns to the start
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(1200);
    expect(await heroTop(page)).toBe(0);

    // and past the track the page carries on normally
    await page.evaluate((y) => window.scrollTo(0, y), t.height + 300);
    await page.waitForTimeout(500);
    expect(await heroTop(page)).toBeLessThan(0);
  });

  test("phones get a shorter sequence", async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await settle(page);
    const t = await track(page);
    expect(t.mode).toBe("mobile");
    expect(t.height).toBeLessThan(844 * 3);
    expect(t.height).toBeGreaterThan(844 * 2);
  });

  test("plain mode and reduced motion: an ordinary hero, no pinning", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.waitForTimeout(3000);
    const t = await track(page);
    expect(t.mode).toBe("static");
    expect(t.height).toBe(900);
  });
});
