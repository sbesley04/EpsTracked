import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk, Source_Serif_4 } from "next/font/google";
import Link from "next/link";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import TopNav from "@/components/TopNav";

const schibsted = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-schibsted" });
const sourceSerif = Source_Serif_4({ subsets: ["latin"], variable: "--font-source-serif" });

export const metadata: Metadata = {
  title: "EpsTracked: events extracted from the Epstein email release",
  description:
    "Search the events, people and flagged passages extracted from the Epstein emails released by the House Oversight Committee.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#e4eaee",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${schibsted.variable} ${sourceSerif.variable}`}>
      <body className="font-sans antialiased min-h-screen flex flex-col">
        <TopNav />
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 md:px-10 pt-8 md:pt-12 pb-20">
          {children}
        </main>
        <footer className="bg-tint">
          <p className="max-w-[1360px] mx-auto px-4 md:px-10 py-6 text-[0.9375rem] text-soft">
            Flags and scores are made by a language model and describe text, not people. Read{" "}
            <Link href="/methodology" className="link">
              how they are made and how often they are wrong
            </Link>
            .
          </p>
        </footer>
        <Analytics />
      </body>
    </html>
  );
}
