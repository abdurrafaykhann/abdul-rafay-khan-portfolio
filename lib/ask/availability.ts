/**
 * Ask My AI needs the database service key, an embedding key (Gemini) and at
 * least one chat key. Without them the section and button are not shown.
 *
 * ASK_ENABLED=1 says the keys exist where the site will run, for builds that do
 * not have them (Cloudflare builds the pages before the secrets are in reach).
 */
export function askEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.ASK_ENABLED === "1") return true;
  return !!(
    env.SUPABASE_SERVICE_ROLE_KEY &&
    env.GEMINI_API_KEY &&
    (env.GROQ_API_KEY || env.GEMINI_API_KEY)
  );
}
