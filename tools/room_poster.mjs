// Photograph the room's opening shot for the hero's still picture (first
// paint and fallback). Needs the dev server running.
//
//   node tools/room_poster.mjs            -> tools/.poster/*.png
//   tools/.venv/Scripts/python tools/room_poster_convert.py  -> public/room/*.webp
import { chromium } from "@playwright/test";
import fs from "node:fs";

const BASE = process.env.ROOM_URL ?? "http://localhost:3000";
const out = new URL("./.poster/", import.meta.url);
fs.mkdirSync(out, { recursive: true });

const shots = [
  { name: "poster-desktop", viewport: { width: 1600, height: 900 }, dpr: 1 },
  { name: "poster-mobile", viewport: { width: 390, height: 760 }, dpr: 3 },
];

const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
for (const s of shots) {
  const ctx = await browser.newContext({ viewport: s.viewport, deviceScaleFactor: s.dpr });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/dev/room?poster=1`, { waitUntil: "load" });
  await page.waitForSelector("canvas", { timeout: 60_000 });
  // models load, then the CRT finishes typing its line
  await page.waitForTimeout(14_000);
  await page.screenshot({ path: new URL(`${s.name}.png`, out).pathname.replace(/^\/([A-Za-z]:)/, "$1") });
  console.log("saved", s.name);
  await ctx.close();
}
await browser.close();
