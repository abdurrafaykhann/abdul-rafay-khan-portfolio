import type { Metadata, Viewport } from "next";
import { Kanit } from "next/font/google";
import { MotionReady } from "@/components/motion/MotionReady";
import { MOTION_INIT_SCRIPT } from "@/lib/motion/prefs";
import { site } from "@/lib/site";
import { siteUrl } from "@/lib/site-url";
import "./globals.css";

const kanit = Kanit({
  variable: "--font-kanit",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: site.title,
  description: site.description,
  openGraph: {
    type: "website",
    siteName: site.name,
    title: site.title,
    description: site.description,
  },
  twitter: { card: "summary_large_image" },
  // proves ownership to Google Search Console and Bing Webmaster Tools
  // (must stay, or they un-verify)
  verification: {
    // one token per property: the Cloudflare address, then the old Vercel one
    google: [
      "KYXiLmuSZhcAuCKkmrPQG79Cr6JBT3che1Xjh1d7h3I",
      "zuJGaVnxFVrIihvBVdajQ8scLWOKeRyjfzUy6gmTAIc",
    ],
    other: { "msvalidate.01": "67C074A053505F8332C237F02C43948B" },
  },
};

export const viewport: Viewport = {
  themeColor: "#0C0C0C",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // suppressHydrationWarning: the head script adds motion classes before hydration.
    <html
      lang="en"
      className={`${kanit.variable} antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: MOTION_INIT_SCRIPT }} />
      </head>
      <body>
        <MotionReady />
        {children}
      </body>
    </html>
  );
}
