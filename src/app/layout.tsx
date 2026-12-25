import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SITE_DESCRIPTION } from "@/lib/site";
import { SiteFooter } from "@/ui/SiteFooter";
import { SiteHeader } from "@/ui/SiteHeader";
import "./globals.css";

// Blueprint §6: Geist for text and numbers (tabular figures in tables), Geist Mono
// for tickers, XBRL concepts and accession numbers. Both are self-hosted by
// next/font at build time, so pages never fetch fonts.
const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
});
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "PeerSet", template: "%s · PeerSet" },
  description: SITE_DESCRIPTION,
  openGraph: {
    title: "PeerSet",
    description: SITE_DESCRIPTION,
    siteName: "PeerSet",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geist.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <a href="#content" className="skip-link">
          Skip to content
        </a>
        <SiteHeader />
        <div
          id="content"
          tabIndex={-1}
          className="flex flex-1 flex-col focus:outline-none"
        >
          {children}
        </div>
        <SiteFooter />
      </body>
    </html>
  );
}
