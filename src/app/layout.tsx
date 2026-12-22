import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { ThemeProvider, THEME_INIT_SCRIPT } from "@/components/providers/ThemeProvider";
import { Topbar } from "@/components/layout/Topbar";
import { SuiteFooter } from "@/components/layout/SuiteFooter";
import "./globals.css";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5F4F0" },
    { media: "(prefers-color-scheme: dark)", color: "#0E0F11" },
  ],
};

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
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
    "Local-first CLI and browser studio that compiles Obsidian Markdown roadmaps and changelogs into standalone HTML, roadpress/v1 JSON, RSS 2.0, Atom 1.0, and GitHub Release notes.",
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
          <SuiteFooter
            appId="roadmap"
            moduleLabel="Roadpress v2.0"
            repoUrl="https://github.com/byteserix/byteserix-roadmap"
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
