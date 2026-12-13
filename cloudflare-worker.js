/**
 * The Cloudflare entry point: the built Next.js app, plus the daily cron that
 * keeps the free database awake (Vercel does this from vercel.json).
 */
import app from "./.open-next/worker.js";

export { DOQueueHandler, DOShardedTagCache } from "./.open-next/worker.js";

const worker = {
  fetch: app.fetch,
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
