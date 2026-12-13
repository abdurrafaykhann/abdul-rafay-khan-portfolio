/**
 * Next.js answers 404 for an unknown /work/<slug> on Vercel, but on Cloudflare
 * it answers 200 (its page cache does not support this yet). So the Worker asks
 * the database whether such a project is published, and if not, serves the
 * site's "not found" page with the right status.
 *
 * Whenever in doubt (no database settings, a database error, an admin draft
 * preview) the request goes through untouched: a page is never hidden by a
 * failure.
 */
const PROJECT_PATH = /^\/work\/([^/]+)\/?$/;
const REMEMBER_MS = 5 * 60 * 1000;
/** slug → until when it is known to exist (per Worker instance) */
const known = new Map();

export function projectSlug(request) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  // in-app navigations carry this header; they are not what search engines see
  if (request.headers.get("rsc")) return null;
  // draft preview shows unpublished projects
  if (request.headers.get("cookie")?.includes("__prerender_bypass")) {
    return null;
  }
  return new URL(request.url).pathname.match(PROJECT_PATH)?.[1] ?? null;
}

export async function isMissing(slug, env, fetcher = fetch, now = Date.now()) {
  const base = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!base || !key) return false;
  // published slugs are lowercase letters, numbers and dashes, nothing else
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return true;
  if ((known.get(slug) ?? 0) > now) return false;
  try {
    const response = await fetcher(
      `${base}/rest/v1/projects?select=slug&slug=eq.${slug}&published=eq.true&limit=1`,
      { headers: { apikey: key } },
    );
    if (!response.ok) return false;
    const rows = await response.json();
    if (!Array.isArray(rows)) return false;
    if (rows.length === 0) return true;
    known.set(slug, now + REMEMBER_MS);
    return false;
  } catch {
    return false;
  }
}
