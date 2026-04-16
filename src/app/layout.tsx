import type { Metadata } from "next";
import { Geist } from "next/font/google";
import Link from "next/link";
import { Search } from "lucide-react";
import { getConfig } from "@/lib/config";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const config = getConfig();

export const metadata: Metadata = {
  title: `${config.site.name} — Q&A`,
  description: config.site.description,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang={config.site.locale} className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans">
        <header className="sticky top-0 z-50 border-b border-border/50 bg-card/90 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
            <Link
              href="/"
              className="text-lg font-bold text-foreground transition-opacity hover:opacity-80"
            >
              {config.site.name}
            </Link>
            <Link
              href="/search"
              className="flex items-center gap-2 rounded-full border border-border/50 bg-background/80 px-4 py-2 text-sm text-muted-foreground transition-all hover:border-primary/40 hover:shadow-sm"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Search...</span>
            </Link>
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="border-t border-border/40 bg-card/50 py-8">
          <div className="mx-auto max-w-6xl px-6 text-center">
            <p className="text-sm font-semibold text-muted-foreground/60">
              {config.site.name}
            </p>
            <p className="mt-2 text-xs text-muted-foreground/40">
              &copy; {new Date().getFullYear()} &mdash; Powered by{" "}
              <a
                href="https://github.com/davinob/wa2site"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-primary"
              >
                wa2site
              </a>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
