import type { ThemeConfig, ThemePresetId } from "./types";

export interface ThemePresetDefinition {
  id: ThemePresetId;
  label: string;
  lightAccent: string;
  darkAccent: string;
  radius: "sharp" | "rounded";
  lightBg: string;
  darkBg: string;
}

export const THEME_PRESETS: Record<ThemePresetId, ThemePresetDefinition> = {
  workbench: {
    id: "workbench",
    label: "Workbench",
    lightAccent: "#E04F16",
    darkAccent: "#F25F29",
    radius: "sharp",
    lightBg: "#F5F4F0",
    darkBg: "#0E0F11",
  },
  slate: {
    id: "slate",
    label: "Slate",
    lightAccent: "#2563EB",
    darkAccent: "#60A5FA",
    radius: "rounded",
    lightBg: "#F4F6F9",
    darkBg: "#0D1117",
  },
  forest: {
    id: "forest",
    label: "Forest",
    lightAccent: "#15803D",
    darkAccent: "#4ADE80",
    radius: "rounded",
    lightBg: "#F3F6F3",
    darkBg: "#0E120F",
  },
  amber: {
    id: "amber",
    label: "Amber",
    lightAccent: "#B45309",
    darkAccent: "#F59E0B",
    radius: "sharp",
    lightBg: "#F7F4EE",
    darkBg: "#12100C",
  },
};

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function isValidHexColor(value: string | undefined): value is string {
  return typeof value === "string" && HEX_COLOR_RE.test(value.trim());
}

export function isThemePresetId(value: unknown): value is ThemePresetId {
  return (
    value === "workbench" ||
    value === "slate" ||
    value === "forest" ||
    value === "amber"
  );
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.trim().replace(/^#/, "");
  const expanded =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const r = Number.parseInt(expanded.slice(0, 2), 16);
  const g = Number.parseInt(expanded.slice(2, 4), 16);
  const b = Number.parseInt(expanded.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function resolveThemeConfig(
  input?: Partial<ThemeConfig>,
): Required<Pick<ThemeConfig, "preset" | "defaultMode" | "radius">> & {
  accent?: string;
  lightAccent: string;
  darkAccent: string;
  lightBg: string;
  darkBg: string;
} {
  const presetId: ThemePresetId = isThemePresetId(input?.preset)
    ? input.preset
    : "workbench";
  const base = THEME_PRESETS[presetId];
  const validAccent = isValidHexColor(input?.accent) ? input.accent.trim() : undefined;
  const defaultMode = input?.defaultMode === "dark" ? "dark" : "light";
  const radius =
    input?.radius === "sharp" || input?.radius === "rounded"
      ? input.radius
      : base.radius;

  return {
    preset: presetId,
    accent: validAccent,
    defaultMode,
    radius,
    lightAccent: validAccent ?? base.lightAccent,
    darkAccent: validAccent ?? base.darkAccent,
    lightBg: base.lightBg,
    darkBg: base.darkBg,
  };
}

export function renderThemeCssOverrides(input?: Partial<ThemeConfig>): string {
  const resolved = resolveThemeConfig(input);
  const cardRadius = resolved.radius === "rounded" ? "10px" : "2px";
  const btnRadius = resolved.radius === "rounded" ? "6px" : "3px";

  return `
    :root {
      --bg: ${resolved.lightBg};
      --accent: ${resolved.lightAccent};
      --accent-soft: ${hexToRgba(resolved.lightAccent, 0.1)};
      --radius-card: ${cardRadius};
      --radius-btn: ${btnRadius};
    }
    html.dark {
      --bg: ${resolved.darkBg};
      --accent: ${resolved.darkAccent};
      --accent-soft: ${hexToRgba(resolved.darkAccent, 0.14)};
    }
    .phase-card, .cl-card, .kpi-grid { border-radius: var(--radius-card); }
    .btn, .tag-pill, .status-badge, .cat-badge, .commit-pill { border-radius: var(--radius-btn); }
  `.trim();
}
