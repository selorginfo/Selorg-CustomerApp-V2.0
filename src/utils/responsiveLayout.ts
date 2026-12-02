/**
 * Layout decisions from window width/height in dp.
 * Inches, pixel density, and device names are not used — only the measured window.
 */

export const BREAKPOINTS = {
  compact: 360,
  phone: 430,
  tablet: 600,
  largeTablet: 840,
  xlTablet: 1024,
  wide: 1280,
} as const;

export type LayoutSnapshot = {
  width: number;
  height: number;
  shortest: number;
  isLandscape: boolean;
  isTablet: boolean;
  isCompact: boolean;
  isNarrow: boolean;
  /** Centered column on tablets. Undefined on phones so content stays full width. */
  contentMaxWidth?: number;
  horizontalPadding: number;
  gridColumns: number;
  homeGridColumns: number;
  categoryColumns: number;
};

export function resolveLayout(width: number, height: number): LayoutSnapshot {
  const w = Number.isFinite(width) ? Math.max(0, width) : 0;
  const h = Number.isFinite(height) ? Math.max(0, height) : 0;
  const shortest = Math.min(w, h);
  const isLandscape = w > h && h > 0;
  const isTablet = shortest >= BREAKPOINTS.tablet || w >= BREAKPOINTS.tablet;
  const isCompact = w > 0 && w < BREAKPOINTS.compact;
  const isNarrow = w > 0 && w < 380;

  let contentMaxWidth: number | undefined;
  if (isTablet) {
    if (w >= BREAKPOINTS.wide) contentMaxWidth = 1100;
    else if (w >= BREAKPOINTS.xlTablet) contentMaxWidth = 960;
    else if (w >= BREAKPOINTS.largeTablet) contentMaxWidth = 800;
    else contentMaxWidth = 640;
  }

  const horizontalPadding = isTablet ? (w >= BREAKPOINTS.xlTablet ? 28 : 20) : isCompact ? 12 : 16;

  return {
    width: w,
    height: h,
    shortest,
    isLandscape,
    isTablet,
    isCompact,
    isNarrow,
    contentMaxWidth,
    horizontalPadding,
    gridColumns: productGridColumns(w),
    homeGridColumns: homeGridColumns(w),
    categoryColumns: categoryColumns(w),
  };
}

/** Listing grids. Phones stay 2-up; tablets add columns so cards do not stretch. */
export function productGridColumns(width: number): number {
  if (width >= BREAKPOINTS.wide) return 5;
  if (width >= BREAKPOINTS.xlTablet) return 4;
  if (width >= BREAKPOINTS.largeTablet) return 4;
  if (width >= BREAKPOINTS.tablet) return 3;
  return 2;
}

/** Home feed. Phones at 360dp and up stay 3-up, matching the existing phone layout. */
export function homeGridColumns(width: number): number {
  if (width > 0 && width < BREAKPOINTS.compact) return 2;
  if (width >= BREAKPOINTS.wide) return 6;
  if (width >= BREAKPOINTS.xlTablet) return 5;
  if (width >= BREAKPOINTS.largeTablet) return 4;
  if (width >= BREAKPOINTS.tablet) return 4;
  return 3;
}

export function categoryColumns(width: number): number {
  if (width >= 1200) return 8;
  if (width >= BREAKPOINTS.largeTablet) return 6;
  if (width >= BREAKPOINTS.tablet) return 5;
  return 4;
}

/** Category tiles use a pixel column gap, so phones stay at the existing 22%. */
export function categoryTileWidth(width: number): `${number}%` {
  const cols = categoryColumns(width);
  const slack = cols === 4 ? 12 : cols * 2;
  return `${Math.floor((100 - slack) / cols)}%`;
}

/**
 * Percent width for a wrapping row that uses space-between and no column gap.
 * Slack stops the last cell from wrapping onto its own row.
 */
export function spacedGridItemWidth(columns: number): `${number}%` {
  const cols = Math.max(1, columns);
  const slack = cols <= 2 ? 4 : cols * 2;
  return `${Math.floor((100 - slack) / cols)}%`;
}

/** Percent width for a wrapping row that also has a pixel `gap`. */
export function gappedGridItemWidth(columns: number): `${number}%` {
  const cols = Math.max(1, columns);
  const slack = cols <= 2 ? 6 : cols * 4;
  return `${Math.floor((100 - slack) / cols)}%`;
}

export function gridItemPixelWidth(width: number, columns: number, pad: number, gap: number): number {
  const cols = Math.max(1, columns);
  const inner = width - pad * 2 - gap * (cols - 1);
  if (inner <= 0) return 0;
  return Math.floor(inner / cols);
}

export function mapBandHeight(windowHeight: number, fraction = 0.38, cap = 420): number {
  if (!(windowHeight > 0)) return 220;
  return Math.min(cap, Math.max(160, Math.round(windowHeight * fraction)));
}

export function otpCellMetrics(
  windowWidth: number,
  length: number,
  gap = 9,
  horizontalInset = 48,
): { width: number; height: number } {
  const len = Math.max(1, length);
  const available = Math.max(0, windowWidth - horizontalInset);
  const raw = Math.floor((available - gap * (len - 1)) / len);
  const cellWidth = Math.max(36, Math.min(56, raw || 36));
  return { width: cellWidth, height: Math.round(cellWidth * 1.15) };
}

/** Floating / custom tab bars should not stretch across a 12–13" tablet. */
export function tabBarMaxWidth(windowWidth: number): number | undefined {
  if (windowWidth >= BREAKPOINTS.xlTablet) return 720;
  if (windowWidth >= BREAKPOINTS.tablet) return 640;
  return undefined;
}

export function tabBarSideInset(windowWidth: number, max = 720): number {
  if (windowWidth < BREAKPOINTS.tablet) return 0;
  return Math.max(12, Math.round((windowWidth - Math.min(windowWidth, max)) / 2));
}
