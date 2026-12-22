"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Github, Moon, Sun } from "lucide-react";
import { ByteSerixMark } from "@/components/brand/ByteSerixMark";
import { useTheme } from "@/components/providers/ThemeProvider";
import { MonoBadge } from "@/components/ui/Primitives";

const NAV_LINKS = [
  { href: "/", label: "Showcase" },
  { href: "/studio", label: "Studio" },
  { href: "/cli", label: "CLI & API" },
] as const;

export function Topbar() {
  const pathname = usePathname();
  const { theme, mounted, toggleTheme } = useTheme();

  const isActive = (href: string): boolean =>
    href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-4 sm:gap-6">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <ByteSerixMark size={20} className="text-ink" />
            <span className="font-display text-sm font-semibold tracking-[0.12em] text-ink">
              BYTESERIX
            </span>
            <MonoBadge tone="accent" className="hidden sm:inline-flex">
              ROADPRESS
            </MonoBadge>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={[
                    "rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                    active
                      ? "border-border-strong bg-surface-subtle text-ink"
                      : "border-transparent text-ink-secondary hover:bg-surface-subtle hover:text-ink",
                  ].join(" ")}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <span className="hidden items-center gap-1.5 rounded border border-border bg-surface-subtle px-2 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.05em] text-ink-muted tabular-nums xl:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-ok" aria-hidden="true" />
            LOCAL · 0 KB SENT
          </span>

          <a
            href="https://byteserix-hub.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="ByteSerix Hub (opens in new tab)"
            className="hidden h-8 items-center gap-1 rounded-md border border-transparent px-2 text-xs font-medium text-ink-secondary transition-colors hover:border-border hover:bg-surface-subtle hover:text-ink sm:inline-flex focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span className="hidden md:inline">Hub</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>

          <a
            href="https://github.com/byteserix/byteserix-roadmap"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub repository (opens in new tab)"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface text-ink-secondary transition-colors hover:border-border-strong hover:bg-surface-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Github className="h-3.5 w-3.5" aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              mounted
                ? theme === "dark"
                  ? "Switch to light theme"
                  : "Switch to dark theme"
                : "Toggle color theme"
            }
            title={
              mounted
                ? theme === "dark"
                  ? "Drafting Paper (Light)"
                  : "Carbon Bench (Dark)"
                : "Toggle color theme"
            }
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-ink-secondary transition-colors hover:border-border-strong hover:bg-surface-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {mounted && theme === "dark" ? (
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <nav
        aria-label="Mobile navigation"
        className="flex flex-wrap items-center gap-1 border-t border-border bg-bg px-3 py-1.5 md:hidden"
      >
        {NAV_LINKS.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={[
                "rounded-md border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors",
                active
                  ? "border-border-strong bg-surface text-ink"
                  : "border-transparent text-ink-secondary hover:text-ink",
              ].join(" ")}
            >
              {item.label}
            </Link>
          );
        })}
        <a
          href="https://byteserix-hub.vercel.app"
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto inline-flex items-center gap-1 px-2 py-1 text-[11px] text-ink-secondary hover:text-ink sm:hidden"
        >
          <span>Hub</span>
          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
        </a>
      </nav>
    </header>
  );
}
