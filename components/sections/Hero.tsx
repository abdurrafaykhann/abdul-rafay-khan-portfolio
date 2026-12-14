import { HeroTrack } from "@/components/hero/HeroTrack";
import { RoomHero } from "@/components/hero/RoomHero";
import { FadeIn } from "@/components/motion/FadeIn";
import { Navbar, type NavLink } from "@/components/sections/Navbar";
import { ContactButton } from "@/components/ui/ContactButton";
import { downloadUrl } from "@/lib/resume";
import { site } from "@/lib/site";

type HeroProps = {
  links: NavLink[];
  tagline: string;
  /** The uploaded CV; no button without one. */
  resumeUrl?: string | null;
};

/**
 * The hero is a small interactive 3D room: a desk, a CRT that types the
 * tagline, a neon sign and a framed photo. The real heading and tagline stay
 * in the page as text for search engines and screen readers.
 */
export function Hero({ links, tagline, resumeUrl }: HeroProps) {
  return (
    <HeroTrack>
      <section
        id="top"
        // sticky: stays pinned while the (taller) track scrolls past during the
        // zoom; with a normal-height track it behaves as before
        className="bg-ink sticky top-0 flex h-svh flex-col"
        style={{ overflowX: "clip" }}
      >
        <RoomHero tagline={tagline} />

        {/* soft shade so the nav and the buttons stay readable on the picture */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-28 bg-gradient-to-b from-black/60 to-transparent"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-32 bg-gradient-to-t from-black/60 to-transparent"
        />

        <FadeIn css as="header" delay={0} y={-20} className="relative z-20">
          <Navbar links={links} />
        </FadeIn>

        <h1 className="sr-only">Hi, i&rsquo;m {site.shortName}</h1>
        <p className="sr-only">{tagline}</p>

        <div className="relative z-20 mt-auto flex items-end justify-start px-6 pb-7 sm:pb-8 md:px-10 md:pb-10">
          <FadeIn
            css
            delay={0.5}
            y={20}
            className="flex flex-col items-start gap-3 sm:flex-row sm:items-center"
          >
            <ContactButton />
            {resumeUrl && (
              <a
                href={downloadUrl(resumeUrl)}
                className="text-mist border-mist inline-block rounded-full border-2 bg-black/60 px-6 py-3 text-xs font-medium tracking-widest whitespace-nowrap uppercase transition-colors duration-200 hover:bg-black/80 sm:px-8 sm:py-3.5 sm:text-sm md:px-10 md:py-4 md:text-base"
              >
                Download CV
              </a>
            )}
          </FadeIn>
        </div>

        {/* Scroll hint: shown only by the scroll timeline */}
        <span
          data-hero-scrollhint
          aria-hidden
          className="text-mist pointer-events-none absolute inset-x-0 bottom-3 z-20 text-center text-[0.6rem] tracking-[0.4em] uppercase opacity-0 sm:bottom-4"
        >
          Scroll
        </span>
      </section>
    </HeroTrack>
  );
}
