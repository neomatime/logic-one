/** Default dark-mode page background (matches `.dark { --color-white }` in globals.css). */
export const DEFAULT_DARK_BACKGROUND = "#0e1620";
/** Secondary text colour in dark mode; it must stay readable on the chosen background. */
const DARK_MODE_SECONDARY_TEXT = "#9ba7b4";
export const MIN_DARK_CONTRAST = 4.5;

export const isHex = (v: string | null | undefined): v is string => !!v && /^#[0-9a-f]{6}$/i.test(v);

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

/** Why a dark-mode background can't be used, or null when it can. */
export function darkBackgroundProblem(hex: string | null | undefined): string | null {
  if (!hex) return null;
  if (!isHex(hex)) return "Enter a colour as a hex code, e.g. #0e1620.";
  if (contrast(hex, DARK_MODE_SECONDARY_TEXT) < MIN_DARK_CONTRAST) return "This colour is too light for dark mode: text would be hard to read. Choose a darker shade.";
  return null;
}

/** Dark-mode surface tokens derived from one background colour. */
export function darkSurfaceTokens(hex: string): Record<string, string> {
  const lift = (pct: number) => `color-mix(in srgb, ${hex} ${100 - pct}%, #ffffff)`;
  return {
    "--color-white": hex,
    "--color-cloud": hex,
    "--color-offwhite": lift(4),
    "--color-line-soft": lift(7),
    "--color-neutral-bg": lift(7),
    "--color-line": lift(13),
  };
}
