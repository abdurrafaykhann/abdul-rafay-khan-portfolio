import { createHash } from "node:crypto";
import { z } from "zod";

export const ContactSchema = z.object({
  name: z.string().trim().min(1, "Please enter your name").max(100),
  email: z.email("Please enter a valid email").max(254),
  message: z
    .string()
    .trim()
    .min(5, "Please write a few words")
    .max(4000, "That message is too long"),
  /** honeypot: real visitors never see or fill this */
  website: z.string().max(200).optional().default(""),
});

export type ContactInput = z.input<typeof ContactSchema>;

/**
 * A stable, anonymous id for rate limiting: a salted hash of IP + browser.
 * The IP itself is never stored.
 */
export function visitorHash(
  ip: string | null,
  userAgent: string | null,
  salt = process.env.VISITOR_SALT ?? process.env.CRON_SECRET ?? "portfolio",
): string {
  return createHash("sha256")
    .update(`${salt}|${ip ?? "?"}|${userAgent ?? "?"}`)
    .digest("hex")
    .slice(0, 32);
}

/**
 * The visitor's address, from the header the host itself sets. On Cloudflare
 * that is cf-connecting-ip (x-forwarded-for keeps whatever the visitor sent, so
 * it could be faked to get round the rate limits); on Vercel it is the first
 * address of x-forwarded-for.
 */
export function clientIp(headers: Pick<Headers, "get">): string | null {
  const value =
    process.env.DEPLOY_TARGET === "cloudflare"
      ? headers.get("cf-connecting-ip")
      : headers.get("x-forwarded-for")?.split(",")[0];
  return value?.trim() || null;
}
