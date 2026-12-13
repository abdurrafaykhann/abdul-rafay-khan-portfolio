import { describe, expect, it, vi } from "vitest";
import { isMissing, projectSlug } from "../../cloudflare/missing-project.js";

const env = {
  NEXT_PUBLIC_SUPABASE_URL: "https://db.example",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
};
const rows = (list: unknown[]) =>
  vi.fn(async () => new Response(JSON.stringify(list)));
const get = (path: string, headers: Record<string, string> = {}) =>
  new Request(`https://site.example${path}`, { headers });

describe("Cloudflare: missing project pages", () => {
  it("only looks at document requests for a project page", () => {
    expect(projectSlug(get("/work/safeguard"))).toBe("safeguard");
    expect(projectSlug(get("/work/safeguard/opengraph-image"))).toBeNull();
    expect(projectSlug(get("/"))).toBeNull();
    expect(projectSlug(get("/work/x", { rsc: "1" }))).toBeNull();
    expect(
      projectSlug(get("/work/x", { cookie: "__prerender_bypass=1" })),
    ).toBeNull();
  });

  it("is missing only when the database says there is no such project", async () => {
    expect(await isMissing("nope", env, rows([]))).toBe(true);
    expect(await isMissing("real", env, rows([{ slug: "real" }]))).toBe(false);
    expect(await isMissing("Bad.Slug", env, rows([]))).toBe(true);
  });

  it("remembers a published project instead of asking again", async () => {
    const fetcher = rows([{ slug: "kept" }]);
    await isMissing("kept", env, fetcher);
    await isMissing("kept", env, fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("never hides a page when it cannot be sure", async () => {
    const broken = vi.fn(async () => new Response("no", { status: 500 }));
    const offline = vi.fn(async () => {
      throw new Error("offline");
    });
    expect(await isMissing("a", env, broken)).toBe(false);
    expect(await isMissing("b", env, offline)).toBe(false);
    expect(await isMissing("c", {}, rows([]))).toBe(false);
  });
});
