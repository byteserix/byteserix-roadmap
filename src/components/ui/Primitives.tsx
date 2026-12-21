"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Info,
} from "lucide-react";

export type BadgeTone = "neutral" | "accent" | "ok" | "warn" | "err" | "info";
export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ControlSize = "sm" | "md";

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export interface PaneProps {
  children: ReactNode;
  className?: string;
}

export function Pane({ children, className }: PaneProps) {
  return (
    <section
      className={cx(
        "rounded-lg border border-border bg-surface",
        className,
      )}
    >
      {children}
    </section>
  );
}

export interface PaneHeaderProps {
  title: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function PaneHeader({ title, meta, actions, className }: PaneHeaderProps) {
  return (
    <div
      className={cx(
        "flex flex-wrap items-center justify-between gap-2 rounded-t-[7px] border-b border-border bg-surface-subtle px-4 py-2.5",
        className,
      )}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2.5">
        <div className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-ink">
          {title}
        </div>
        {meta ? (
          <div className="font-mono text-[11px] text-ink-muted tabular-nums">
            {meta}
          </div>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-1.5">{actions}</div> : null}
    </div>
  );
}

const BUTTON_VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary:
    "border-accent bg-accent text-white hover:border-accent-hover hover:bg-accent-hover",
  secondary:
    "border-border bg-surface text-ink hover:border-border-strong hover:bg-surface-subtle",
  ghost:
    "border-transparent bg-transparent text-ink-secondary hover:bg-surface-subtle hover:text-ink",
  danger:
    "border-err/40 bg-transparent text-err hover:bg-err/10",
};

const BUTTON_SIZE_STYLES: Record<ControlSize, string> = {
  sm: "h-7 px-2.5 text-xs",
  md: "h-9 px-3.5 text-sm",
};

export interface ActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ControlSize;
}

export function ActionButton({
  variant = "secondary",
  size = "sm",
  type = "button",
  className,
  children,
  ...rest
}: ActionButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md border font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-45",
        BUTTON_VARIANT_STYLES[variant],
        BUTTON_SIZE_STYLES[size],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export interface CopyButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  size?: ControlSize;
  variant?: ButtonVariant;
  disabled?: boolean;
  className?: string;
}

export function CopyButton({
  text,
  label = "Copy",
  copiedLabel = "Copied",
  size = "sm",
  variant = "secondary",
  disabled = false,
  className,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = useCallback(async () => {
    if (!text) return;
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }

    if (!ok) {
      try {
        const el = document.createElement("textarea");
        el.value = text;
        el.setAttribute("readonly", "true");
        el.style.position = "fixed";
        el.style.opacity = "0";
        document.body.appendChild(el);
        el.select();
        ok = document.execCommand("copy");
        document.body.removeChild(el);
      } catch {
        ok = false;
      }
    }

    if (ok) {
      setCopied(true);
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, 1600);
    }
  }, [text]);

  return (
    <ActionButton
      variant={variant}
      size={size}
      disabled={disabled || !text}
      onClick={() => void handleCopy()}
      aria-live="polite"
      className={cx(copied && "border-ok/40 text-ok", className)}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{copied ? copiedLabel : label}</span>
    </ActionButton>
  );
}

export interface DownloadButtonProps {
  content: string;
  filename: string;
  mimeType?: string;
  label?: string;
  size?: ControlSize;
  variant?: ButtonVariant;
  disabled?: boolean;
  className?: string;
}

export function DownloadButton({
  content,
  filename,
  mimeType = "text/plain;charset=utf-8",
  label = "Download",
  size = "sm",
  variant = "secondary",
  disabled = false,
  className,
}: DownloadButtonProps) {
  const handleDownload = useCallback(() => {
    if (!content) return;
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 100);
  }, [content, filename, mimeType]);

  return (
    <ActionButton
      variant={variant}
      size={size}
      disabled={disabled || !content}
      onClick={handleDownload}
      className={className}
    >
      <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </ActionButton>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  count?: number;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  size?: ControlSize;
  ariaLabel?: string;
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = "sm",
  ariaLabel,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cx(
        "inline-flex flex-wrap items-center gap-0.5 rounded-md border border-border bg-surface-subtle p-0.5",
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={opt.disabled}
            onClick={() => onChange(opt.value)}
            className={cx(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-[5px] border font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-45",
              size === "sm" ? "h-6 px-2.5 text-xs" : "h-8 px-3 text-xs",
              active
                ? "border-border-strong bg-surface text-ink"
                : "border-transparent bg-transparent text-ink-secondary hover:text-ink",
            )}
          >
            <span>{opt.label}</span>
            {typeof opt.count === "number" ? (
              <span
                className={cx(
                  "font-mono text-[10px] tabular-nums",
                  active ? "text-accent" : "text-ink-muted",
                )}
              >
                {opt.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

const BADGE_TONE_STYLES: Record<BadgeTone, string> = {
  neutral: "border-border bg-surface-subtle text-ink-secondary",
  accent: "border-accent/35 bg-accent-soft text-accent",
  ok: "border-ok/30 bg-ok/10 text-ok",
  warn: "border-warn/30 bg-warn/10 text-warn",
  err: "border-err/30 bg-err/10 text-err",
  info: "border-info/30 bg-info/10 text-info",
};

export interface MonoBadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

export function MonoBadge({ tone = "neutral", children, className }: MonoBadgeProps) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none uppercase tracking-[0.05em] whitespace-nowrap tabular-nums",
        BADGE_TONE_STYLES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const STAT_VALUE_STYLES: Record<BadgeTone, string> = {
  neutral: "text-ink",
  accent: "text-accent",
  ok: "text-ok",
  warn: "text-warn",
  err: "text-err",
  info: "text-info",
};

export interface StatPillProps {
  label: string;
  value: string | number;
  tone?: BadgeTone;
  className?: string;
}

export function StatPill({ label, value, tone = "neutral", className }: StatPillProps) {
  return (
    <div
      className={cx(
        "inline-flex items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-1.5",
        className,
      )}
    >
      <span className="font-mono text-[10px] font-medium uppercase tracking-[0.05em] text-ink-muted whitespace-nowrap">
        {label}
      </span>
      <span
        className={cx(
          "font-mono text-xs font-semibold tabular-nums whitespace-nowrap",
          STAT_VALUE_STYLES[tone],
        )}
      >
        {value}
      </span>
    </div>
  );
}

const NOTICE_STYLES: Record<BadgeTone, string> = {
  neutral: "border-border border-l-border-strong bg-surface-subtle text-ink-secondary",
  accent: "border-accent/25 border-l-accent bg-accent-soft text-ink",
  ok: "border-ok/25 border-l-ok bg-ok/10 text-ink",
  warn: "border-warn/25 border-l-warn bg-warn/10 text-ink",
  err: "border-err/25 border-l-err bg-err/10 text-ink",
  info: "border-info/25 border-l-info bg-info/10 text-ink",
};

const NOTICE_ICON_COLORS: Record<BadgeTone, string> = {
  neutral: "text-ink-muted",
  accent: "text-accent",
  ok: "text-ok",
  warn: "text-warn",
  err: "text-err",
  info: "text-info",
};

export interface NoticeBannerProps {
  tone?: BadgeTone;
  title?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function NoticeBanner({
  tone = "neutral",
  title,
  children,
  action,
  className,
}: NoticeBannerProps) {
  const Icon =
    tone === "ok"
      ? CheckCircle2
      : tone === "warn"
        ? AlertTriangle
        : tone === "err"
          ? AlertCircle
          : Info;

  return (
    <div
      role={tone === "err" ? "alert" : "status"}
      className={cx(
        "flex flex-col gap-3 rounded-md border border-l-[3px] px-3.5 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between",
        NOTICE_STYLES[tone],
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <Icon
          className={cx("mt-0.5 h-4 w-4 shrink-0", NOTICE_ICON_COLORS[tone])}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 space-y-0.5">
          {title ? (
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-ink">
              {title}
            </div>
          ) : null}
          <div className="text-xs leading-relaxed text-ink-secondary">{children}</div>
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
