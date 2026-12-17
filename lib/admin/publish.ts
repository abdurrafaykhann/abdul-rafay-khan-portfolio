import "server-only";

/**
 * How a saved change reaches the public pages.
 *
 * On Cloudflare the running site must not rebuild its own pages: with Cache
 * Components an on-demand refresh can hang there and leave the home page
 * returning 500 (opennextjs/opennextjs-cloudflare#1318). Saving starts a fresh
 * build instead, through a Workers Builds deploy hook (the DEPLOY_HOOK_URL
 * secret), and the change appears when that build is deployed.
 */
export const rebuildsOnSave = () => process.env.DEPLOY_TARGET === "cloudflare";

/** True when saving cannot publish because the deploy hook is not set up. */
export const publishingUnavailable = () =>
  rebuildsOnSave() && !process.env.DEPLOY_HOOK_URL;

/** Starts a build of the live site. Never throws: the save already happened. */
export async function startRebuild(): Promise<void> {
  const hook = process.env.DEPLOY_HOOK_URL;
  if (!hook) {
    console.error("[publish] DEPLOY_HOOK_URL is not set; no build started");
    return;
  }
  try {
    const response = await fetch(hook, {
      method: "POST",
      signal: AbortSignal.timeout(10_000),
    });
    // the address is a secret: log the status only
    if (!response.ok) console.error("[publish] build hook:", response.status);
  } catch {
    console.error("[publish] build hook could not be reached");
  }
}
