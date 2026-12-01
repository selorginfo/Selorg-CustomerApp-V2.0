import {
  categoryTileWidth,
  gridItemPixelWidth,
  homeGridColumns,
  mapBandHeight,
  otpCellMetrics,
  productGridColumns,
  resolveLayout,
  spacedGridItemWidth,
  tabBarMaxWidth,
} from '../src/utils/responsiveLayout';

/** Representative dp sizes. These are window measurements, not device certifications. */
const WINDOWS = [
  { label: '4.0in class', width: 320, height: 568 },
  { label: '4.7in class', width: 375, height: 667 },
  { label: '5.5in class', width: 414, height: 736 },
  { label: '6.1in class', width: 390, height: 844 },
  { label: '6.5in class', width: 412, height: 915 },
  { label: '6.7in class', width: 430, height: 932 },
  { label: '7in portrait', width: 600, height: 960 },
  { label: '8in portrait', width: 800, height: 1280 },
  { label: '10.5in portrait', width: 834, height: 1194 },
  { label: '11in portrait', width: 834, height: 1210 },
  { label: '12.9in portrait', width: 1024, height: 1366 },
  { label: '13in landscape', width: 1366, height: 1024 },
  { label: 'phone landscape', width: 844, height: 390 },
  { label: '7in landscape', width: 960, height: 600 },
];

describe('customer responsive layout', () => {
  it.each(WINDOWS)('$label keeps the home grid inside the window', ({ width }) => {
    const cols = homeGridColumns(width);
    const item = gridItemPixelWidth(width, cols, 16, 8);
    const used = item * cols + 16 * 2 + 8 * (cols - 1);
    expect(item).toBeGreaterThan(0);
    expect(used).toBeLessThanOrEqual(width);
  });

  it.each(WINDOWS)('$label listing percent does not exceed a row', ({ width }) => {
    const cols = productGridColumns(width);
    const pct = Number.parseFloat(spacedGridItemWidth(cols));
    expect(pct * cols).toBeLessThanOrEqual(100);
    expect(pct).toBeGreaterThan(0);
  });

  it('keeps the existing phone home density at 3 columns from 360dp', () => {
    expect(homeGridColumns(360)).toBe(3);
    expect(homeGridColumns(390)).toBe(3);
    expect(homeGridColumns(430)).toBe(3);
  });

  it('uses 2 home columns on a 4-inch-class width so cards stay tappable', () => {
    expect(homeGridColumns(320)).toBe(2);
  });

  it('adds listing columns on tablets instead of stretching 2-up cards', () => {
    expect(productGridColumns(390)).toBe(2);
    expect(productGridColumns(600)).toBe(3);
    expect(productGridColumns(1024)).toBe(4);
    expect(productGridColumns(1366)).toBe(5);
  });

  it('keeps category tiles at the existing 22% on phones', () => {
    expect(categoryTileWidth(390)).toBe('22%');
    expect(categoryTileWidth(320)).toBe('22%');
  });

  it('centers a readable column only once the window reaches tablet width', () => {
    expect(resolveLayout(390, 844).contentMaxWidth).toBeUndefined();
    expect(resolveLayout(390, 844).isTablet).toBe(false);
    const seven = resolveLayout(600, 960);
    expect(seven.isTablet).toBe(true);
    expect(seven.contentMaxWidth).toBe(640);
    expect(Math.min(seven.width, seven.contentMaxWidth ?? seven.width)).toBeLessThanOrEqual(seven.width);
    const thirteen = resolveLayout(1366, 1024);
    expect(thirteen.contentMaxWidth).toBeLessThan(1366);
    expect(thirteen.contentMaxWidth).toBeGreaterThan(seven.contentMaxWidth!);
  });

  it('fits OTP cells inside a 320dp window for 4 and 6 digits', () => {
    for (const length of [4, 6]) {
      const cell = otpCellMetrics(320, length);
      const row = cell.width * length + 9 * (length - 1);
      expect(row).toBeLessThanOrEqual(320 - 48);
      expect(cell.width).toBeGreaterThanOrEqual(36);
      expect(cell.height).toBeGreaterThanOrEqual(40);
    }
  });

  it('caps the floating tab bar on tablets and leaves phones full width', () => {
    expect(tabBarMaxWidth(390)).toBeUndefined();
    expect(tabBarMaxWidth(600)).toBe(640);
    expect(tabBarMaxWidth(1366)).toBe(720);
  });

  it('shrinks the tracking map on short landscape windows and caps it on tall tablets', () => {
    expect(mapBandHeight(390)).toBeLessThan(390);
    expect(mapBandHeight(1366)).toBeLessThanOrEqual(420);
    expect(mapBandHeight(0)).toBeGreaterThan(0);
  });

  it('rotates without treating a portrait phone as a tablet', () => {
    const portrait = resolveLayout(390, 844);
    const landscape = resolveLayout(844, 390);
    expect(portrait.isLandscape).toBe(false);
    expect(landscape.isLandscape).toBe(true);
    expect(landscape.isTablet).toBe(true);
    expect(landscape.contentMaxWidth).toBeLessThan(844);
  });
});
