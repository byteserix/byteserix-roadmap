import type { SVGProps } from "react";

export interface ByteSerixMarkProps extends Omit<SVGProps<SVGSVGElement>, "width" | "height"> {
  size?: number;
  title?: string;
}

/**
 * Geometric stepped byte-matrix monogram rendered on a 24x24 pixel grid.
 * Uses currentColor for structural cells and var(--accent) for the active bit.
 */
export function ByteSerixMark({
  size = 24,
  title = "ByteSerix",
  className,
  ...props
}: ByteSerixMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={title}
      className={className}
      {...props}
    >
      {/* Row 0 */}
      <rect x="2" y="2" width="4.5" height="4.5" rx="0.75" fill="currentColor" />
      <rect x="7.5" y="2" width="4.5" height="4.5" rx="0.75" fill="currentColor" />
      <rect x="13" y="2" width="4.5" height="4.5" rx="0.75" fill="currentColor" />
      {/* Row 1 */}
      <rect x="2" y="7.5" width="4.5" height="4.5" rx="0.75" fill="currentColor" />
      <rect x="13" y="7.5" width="4.5" height="4.5" rx="0.75" fill="var(--accent)" />
      <rect x="18.5" y="7.5" width="3.5" height="4.5" rx="0.75" fill="currentColor" opacity="0.35" />
      {/* Row 2 */}
      <rect x="2" y="13" width="4.5" height="4.5" rx="0.75" fill="currentColor" />
      <rect x="7.5" y="13" width="4.5" height="4.5" rx="0.75" fill="currentColor" />
      <rect x="13" y="13" width="4.5" height="4.5" rx="0.75" fill="currentColor" />
      <rect x="18.5" y="13" width="3.5" height="4.5" rx="0.75" fill="var(--accent)" />
      {/* Row 3 */}
      <rect x="2" y="18.5" width="4.5" height="3.5" rx="0.75" fill="currentColor" />
      <rect x="7.5" y="18.5" width="4.5" height="3.5" rx="0.75" fill="currentColor" />
      <rect x="13" y="18.5" width="4.5" height="3.5" rx="0.75" fill="currentColor" />
      <rect x="18.5" y="18.5" width="3.5" height="3.5" rx="0.75" fill="currentColor" />
    </svg>
  );
}
