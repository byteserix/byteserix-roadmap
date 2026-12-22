export interface SemverParts {
  major: number;
  minor: number;
  patch: number;
  prerelease?: string;
  build?: string;
  raw: string;
}

export type SemverBumpKind = "major" | "minor" | "patch" | "prerelease";

const SEMVER_EXACT_RE =
  /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

const SEMVER_TOKEN_RE =
  /\bv?((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?)\b/;

export function parseSemver(input: string): SemverParts | null {
  const trimmed = input.trim();
  const match = SEMVER_EXACT_RE.exec(trimmed);
  if (!match) return null;
  const parts: SemverParts = {
    major: Number.parseInt(match[1], 10),
    minor: Number.parseInt(match[2], 10),
    patch: Number.parseInt(match[3], 10),
    raw: trimmed,
  };
  if (match[4]) parts.prerelease = match[4];
  if (match[5]) parts.build = match[5];
  return parts;
}

export function isValidSemver(input: string): boolean {
  return parseSemver(input) !== null;
}

export function formatSemver(parts: SemverParts, withPrefix = false): string {
  const core = `${parts.major}.${parts.minor}.${parts.patch}`;
  const pre = parts.prerelease ? `-${parts.prerelease}` : "";
  const build = parts.build ? `+${parts.build}` : "";
  return `${withPrefix ? "v" : ""}${core}${pre}${build}`;
}

export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa && !pb) return a.localeCompare(b);
  if (!pa) return -1;
  if (!pb) return 1;

  if (pa.major !== pb.major) return pa.major < pb.major ? -1 : 1;
  if (pa.minor !== pb.minor) return pa.minor < pb.minor ? -1 : 1;
  if (pa.patch !== pb.patch) return pa.patch < pb.patch ? -1 : 1;

  if (!pa.prerelease && !pb.prerelease) return 0;
  if (!pa.prerelease) return 1;
  if (!pb.prerelease) return -1;

  const idsA = pa.prerelease.split(".");
  const idsB = pb.prerelease.split(".");
  const len = Math.max(idsA.length, idsB.length);
  for (let i = 0; i < len; i += 1) {
    const idA = idsA[i];
    const idB = idsB[i];
    if (idA === undefined) return -1;
    if (idB === undefined) return 1;
    if (idA === idB) continue;
    const numA = /^\d+$/.test(idA);
    const numB = /^\d+$/.test(idB);
    if (numA && numB) {
      return Number.parseInt(idA, 10) < Number.parseInt(idB, 10) ? -1 : 1;
    }
    if (numA !== numB) return numA ? -1 : 1;
    return idA < idB ? -1 : 1;
  }
  return 0;
}

export function bumpSemver(
  current: string,
  kind: SemverBumpKind,
  preTag = "alpha",
): string {
  const parsed = parseSemver(current) ?? {
    major: 0,
    minor: 1,
    patch: 0,
    raw: "0.1.0",
  };
  const withV = current.trim().startsWith("v");

  let next: SemverParts;
  switch (kind) {
    case "major":
      next = {
        major: parsed.major + 1,
        minor: 0,
        patch: 0,
        raw: "",
      };
      break;
    case "minor":
      next = {
        major: parsed.major,
        minor: parsed.minor + 1,
        patch: 0,
        raw: "",
      };
      break;
    case "patch":
      next = parsed.prerelease
        ? {
            major: parsed.major,
            minor: parsed.minor,
            patch: parsed.patch,
            raw: "",
          }
        : {
            major: parsed.major,
            minor: parsed.minor,
            patch: parsed.patch + 1,
            raw: "",
          };
      break;
    case "prerelease": {
      if (parsed.prerelease) {
        const segs = parsed.prerelease.split(".");
        const last = segs[segs.length - 1];
        if (/^\d+$/.test(last)) {
          segs[segs.length - 1] = String(Number.parseInt(last, 10) + 1);
        } else {
          segs.push("1");
        }
        next = {
          major: parsed.major,
          minor: parsed.minor,
          patch: parsed.patch,
          prerelease: segs.join("."),
          raw: "",
        };
      } else {
        next = {
          major: parsed.major,
          minor: parsed.minor,
          patch: parsed.patch + 1,
          prerelease: `${preTag}.1`,
          raw: "",
        };
      }
      break;
    }
  }

  return formatSemver(next, withV);
}

export function extractSemverFromText(text: string): string | undefined {
  const match = SEMVER_TOKEN_RE.exec(text);
  if (!match) return undefined;
  return match[1];
}

export function inferBumpFromCommits(
  subjects: ReadonlyArray<string>,
): SemverBumpKind {
  let hasFeat = false;
  for (const subject of subjects) {
    const trimmed = subject.trim();
    if (/^[a-z]+(?:\([^)]*\))?!:/.test(trimmed) || /BREAKING CHANGE/i.test(trimmed)) {
      return "major";
    }
    if (/^feat(?:\([^)]*\))?:/.test(trimmed)) {
      hasFeat = true;
    }
  }
  return hasFeat ? "minor" : "patch";
}
