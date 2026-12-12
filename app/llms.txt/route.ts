import { getContent } from "@/lib/data/content";
import { llmsText } from "@/lib/llms";

/**
 * /llms.txt: a plain-text summary of who this is and what was built, for AI
 * assistants and crawlers. Built from the same published content as the site.
 */
export async function GET() {
  const { content } = await getContent();
  return new Response(llmsText(content), {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
