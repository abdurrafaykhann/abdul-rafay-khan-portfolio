/**
 * The Cloudflare entry point: the built Next.js app, plus the daily cron that
 * keeps the free database awake (Vercel does this from vercel.json).
 */
import app from "./.open-next/worker.js";
import { isMissing, projectSlug } from "./cloudflare/missing-project.js";

export { DOQueueHandler, DOShardedTagCache } from "./.open-next/worker.js";

const worker = {
  async fetch(request, env, ctx) {
    const slug = projectSlug(request);
    if (slug && (await isMissing(slug, env))) {
      // an address no route matches: the site's own 404 page and status
      const notFound = new URL("/__not-found", request.url);
      return app.fetch(new Request(notFound, request), env, ctx);
    }
    return app.fetch(request, env, ctx);
  },
  async scheduled(_event, env, ctx) {
    const request = new Request("https://self/api/keepalive", {
      headers: { authorization: `Bearer ${env.CRON_SECRET}` },
    });
    ctx.waitUntil(
      env.WORKER_SELF_REFERENCE.fetch(request).then((response) => {
        if (!response.ok) console.error("[keepalive]", response.status);
      }),
    );
  },
};

export default worker;
