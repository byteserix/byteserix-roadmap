import type { Metadata } from "next";
import Link from "next/link";
import { IBM_Plex_Sans, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { ThemeProvider, THEME_INIT_SCRIPT } from "@/components/providers/ThemeProvider";
import { Topbar } from "@/components/layout/Topbar";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-ibm-plex-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "ByteSerix Roadmap — Obsidian to Public Changelog",
    template: "%s · ByteSerix",
  },
  description:
    "Local-first CLI and browser studio that compiles Obsidian Markdown roadmaps and changelogs into standalone HTML, roadpress/v1 JSON, RSS 2.0, and GitHub Release notes.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${spaceGrotesk.variable} ${ibmPlexSans.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col bg-bg font-sans text-ink antialiased">
        <ThemeProvider>
          <Topbar />
          <main className="flex-1">{children}</main>
          <footer className="border-t border-border bg-surface">
            <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-5 text-xs text-ink-secondary sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] uppercase tracking-[0.05em]">
                <span className="font-semibold text-ink">BYTESERIX</span>
                <span className="text-border-strong">/</span>
                <span className="tabular-nums text-ink-muted">ROADPRESS v1.0</span>
                <span className="text-border-strong">/</span>
                <span className="tabular-nums text-ink-muted">LOCAL · 0 KB SENT</span>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <Link href="/" className="transition-colors hover:text-ink">
                  Showcase
                </Link>
                <Link href="/studio" className="transition-colors hover:text-ink">
                  Studio
                </Link>
                <Link href="/cli" className="transition-colors hover:text-ink">
                  CLI
                </Link>
                <a
                  href="https://byteserix-hub.vercel.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-ink"
                >
                  Hub
                </a>
                <a
                  href="https://github.com/byteserix/byteserix-roadmap"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-ink"
                >
                  GitHub
                </a>
              </div>
            </div>
          </footer>
        </ThemeProvider>
      </body>
    </html>
  );
}
