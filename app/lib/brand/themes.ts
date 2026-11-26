/**
 * Sitesmith brand themes.
 *
 * A theme is a small, serialisable design-token set (colours, fonts, shape,
 * spacing and a free-text "vibe"). It is turned into two things:
 *   1. a deterministic CSS file (`src/brand-theme.css`) of CSS variables, and
 *   2. a compact prompt block that tells the AI to build with those tokens.
 *
 * Everything here is pure so it can be unit tested and reused on the server.
 */

export interface BrandColors {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  muted: string;
}

export interface BrandFonts {
  heading: string;
  body: string;
}

export type BrandRadius = 'none' | 'sm' | 'md' | 'lg' | 'full';
export type BrandSpacing = 'compact' | 'comfortable' | 'airy';
export type BrandMode = 'light' | 'dark';

export interface BrandTheme {
  id: string;
  name: string;
  mode: BrandMode;
  colors: BrandColors;
  fonts: BrandFonts;
  radius: BrandRadius;
  spacing: BrandSpacing;

  /** Free-text art direction, e.g. "bold esports energy, neon accents, glitch hover effects". */
  vibe: string;

  /** Optional brand copy guidance, e.g. "casual, punchy, no corporate jargon". */
  voice?: string;
  builtIn?: boolean;
  updatedAt?: string;
}

export const RADIUS_VALUES: Record<BrandRadius, string> = {
  none: '0px',
  sm: '4px',
  md: '10px',
  lg: '18px',
  full: '9999px',
};

export const SPACING_VALUES: Record<BrandSpacing, { unit: string; section: string }> = {
  compact: { unit: '4px', section: '56px' },
  comfortable: { unit: '6px', section: '88px' },
  airy: { unit: '8px', section: '128px' },
};

/** Fonts offered in the editor; all are on Google Fonts so the generated site can load them. */
export const FONT_OPTIONS = [
  'Inter',
  'Poppins',
  'Space Grotesk',
  'Sora',
  'Outfit',
  'Manrope',
  'DM Sans',
  'Playfair Display',
  'Fraunces',
  'Cormorant Garamond',
  'Bebas Neue',
  'Orbitron',
  'Rajdhani',
  'JetBrains Mono',
] as const;

export const PRESET_THEMES: BrandTheme[] = [
  {
    id: 'preset-neon-arena',
    name: 'Neon Arena (gaming)',
    mode: 'dark',
    colors: {
      primary: '#7C3AED',
      secondary: '#06B6D4',
      accent: '#F43F5E',
      background: '#07060B',
      surface: '#14121C',
      text: '#F5F3FF',
      muted: '#9CA3AF',
    },
    fonts: { heading: 'Orbitron', body: 'Rajdhani' },
    radius: 'md',
    spacing: 'comfortable',
    vibe: 'High-energy esports look. Neon glows, subtle scanlines, angled section dividers, bold uppercase headings.',
    voice: 'Hype, short sentences, gamer slang is fine.',
    builtIn: true,
  },
  {
    id: 'preset-gallery',
    name: 'Gallery (art & portfolio)',
    mode: 'light',
    colors: {
      primary: '#1F1B16',
      secondary: '#8C6E54',
      accent: '#C8A96A',
      background: '#FAF7F2',
      surface: '#FFFFFF',
      text: '#1F1B16',
      muted: '#7A7168',
    },
    fonts: { heading: 'Cormorant Garamond', body: 'Manrope' },
    radius: 'none',
    spacing: 'airy',
    vibe: 'Quiet luxury gallery. Huge imagery, lots of white space, thin rules, slow fade-in on scroll.',
    voice: 'Calm, confident, a little poetic.',
    builtIn: true,
  },
  {
    id: 'preset-saas-clean',
    name: 'Clean SaaS',
    mode: 'light',
    colors: {
      primary: '#2563EB',
      secondary: '#0EA5E9',
      accent: '#22C55E',
      background: '#FFFFFF',
      surface: '#F8FAFC',
      text: '#0F172A',
      muted: '#64748B',
    },
    fonts: { heading: 'Sora', body: 'Inter' },
    radius: 'lg',
    spacing: 'comfortable',
    vibe: 'Modern B2B SaaS. Gradient hero, product screenshot mockups, logo strip, feature grid, pricing table.',
    voice: 'Clear and benefit-led, no fluff.',
    builtIn: true,
  },
  {
    id: 'preset-agency-bold',
    name: 'Bold Agency',
    mode: 'dark',
    colors: {
      primary: '#FACC15',
      secondary: '#FB923C',
      accent: '#A3E635',
      background: '#0A0A0A',
      surface: '#171717',
      text: '#FAFAFA',
      muted: '#A3A3A3',
    },
    fonts: { heading: 'Bebas Neue', body: 'DM Sans' },
    radius: 'sm',
    spacing: 'comfortable',
    vibe: 'Loud creative agency. Giant type, marquee tickers, case-study cards with hover reveals, cursor follower.',
    voice: 'Direct, cheeky, confident.',
    builtIn: true,
  },
];

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

export function isValidHex(value: string): boolean {
  return HEX.test(value.trim());
}

/** Strips anything that could break out of a CSS string or a prompt block. */
function sanitizeText(value: string | undefined, max = 400): string {
  return (value ?? '')
    .replace(/[<>`{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function sanitizeFont(value: string): string {
  const cleaned = value.replace(/[^a-zA-Z0-9 \-]/g, '').trim();
  return cleaned || 'Inter';
}

/** Returns a copy of the theme with every field clamped to safe values. */
export function normalizeTheme(theme: BrandTheme): BrandTheme {
  const colors = Object.fromEntries(
    Object.entries(theme.colors).map(([key, value]) => [key, isValidHex(value) ? value.trim() : '#000000']),
  ) as unknown as BrandColors;

  return {
    ...theme,
    name: sanitizeText(theme.name, 60) || 'Untitled theme',
    colors,
    fonts: { heading: sanitizeFont(theme.fonts.heading), body: sanitizeFont(theme.fonts.body) },
    radius: theme.radius in RADIUS_VALUES ? theme.radius : 'md',
    spacing: theme.spacing in SPACING_VALUES ? theme.spacing : 'comfortable',
    mode: theme.mode === 'dark' ? 'dark' : 'light',
    vibe: sanitizeText(theme.vibe),
    voice: sanitizeText(theme.voice, 200) || undefined,
  };
}

function googleFontsUrl(fonts: BrandFonts): string {
  const families = Array.from(new Set([fonts.heading, fonts.body]))
    .map((font) => `family=${font.replace(/ /g, '+')}:wght@400;500;600;700`)
    .join('&');

  return `https://fonts.googleapis.com/css2?${families}&display=swap`;
}

/** Deterministic CSS-variables file for the generated site. */
export function themeToCss(input: BrandTheme): string {
  const theme = normalizeTheme(input);
  const { colors, fonts } = theme;
  const spacing = SPACING_VALUES[theme.spacing];

  return `/* Brand theme: ${theme.name}. Generated by Sitesmith. Edit tokens here, not in components. */
@import url('${googleFontsUrl(fonts)}');

:root {
  color-scheme: ${theme.mode};
  --brand-primary: ${colors.primary};
  --brand-secondary: ${colors.secondary};
  --brand-accent: ${colors.accent};
  --brand-bg: ${colors.background};
  --brand-surface: ${colors.surface};
  --brand-text: ${colors.text};
  --brand-muted: ${colors.muted};
  --brand-font-heading: '${fonts.heading}', system-ui, sans-serif;
  --brand-font-body: '${fonts.body}', system-ui, sans-serif;
  --brand-radius: ${RADIUS_VALUES[theme.radius]};
  --brand-space: ${spacing.unit};
  --brand-section-gap: ${spacing.section};
}

html, body {
  background: var(--brand-bg);
  color: var(--brand-text);
  font-family: var(--brand-font-body);
}

h1, h2, h3, h4, h5, h6 {
  font-family: var(--brand-font-heading);
}
`;
}

/** Tailwind `theme.extend` snippet so Tailwind projects can use `bg-brand-primary` etc. */
export function themeToTailwindExtend(): string {
  return `colors: {
  brand: {
    primary: 'var(--brand-primary)', secondary: 'var(--brand-secondary)', accent: 'var(--brand-accent)',
    bg: 'var(--brand-bg)', surface: 'var(--brand-surface)', text: 'var(--brand-text)', muted: 'var(--brand-muted)',
  },
},
fontFamily: { heading: 'var(--brand-font-heading)', body: 'var(--brand-font-body)' },
borderRadius: { brand: 'var(--brand-radius)' },`;
}

export const BRAND_THEME_FILE = 'src/brand-theme.css';

/** Markers around the injected block so the chat UI can hide it from the user's bubble. */
export const THEME_BLOCK_START = '<!--sitesmith-theme-->';
export const THEME_BLOCK_END = '<!--/sitesmith-theme-->';
export const THEME_BLOCK_REGEX = /<!--sitesmith-theme-->[\s\S]*?<!--\/sitesmith-theme-->/g;

export function wrapThemeBlock(block: string): string {
  return `${THEME_BLOCK_START}${block}${THEME_BLOCK_END}`;
}

/**
 * Prompt block appended to the user's message when a theme is active.
 * `full` includes the CSS file contents (first message, or after the theme changed);
 * otherwise a short reminder keeps token usage low on follow-up edits.
 */
export function buildThemePrompt(input: BrandTheme, options: { full: boolean }): string {
  const theme = normalizeTheme(input);

  if (!options.full) {
    return `\n\n[Brand theme "${theme.name}" is active. Keep using the CSS variables in ${BRAND_THEME_FILE}; do not hardcode colours or fonts.]`;
  }

  const c = theme.colors;

  return `

---
BRAND THEME (apply to everything you build; the user set this in their theme maker)
Name: ${theme.name}
Mode: ${theme.mode}
Colours: primary ${c.primary}, secondary ${c.secondary}, accent ${c.accent}, background ${c.background}, surface ${c.surface}, text ${c.text}, muted ${c.muted}
Fonts: headings "${theme.fonts.heading}", body "${theme.fonts.body}"
Corner radius: ${theme.radius} (${RADIUS_VALUES[theme.radius]}). Spacing: ${theme.spacing}.
Art direction: ${theme.vibe || 'Clean and modern.'}${theme.voice ? `\nCopy voice: ${theme.voice}` : ''}

Rules:
1. Create (or overwrite) ${BRAND_THEME_FILE} with EXACTLY the CSS below and import it once at the app entry point.
2. Style every component with these CSS variables (var(--brand-primary) etc.). Never hardcode other colours or fonts.
3. If the project uses Tailwind, add this to theme.extend in the Tailwind config:
${themeToTailwindExtend()}

\`\`\`css
${themeToCss(theme)}\`\`\`
---`;
}

export function createThemeId(): string {
  return `theme-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function blankTheme(): BrandTheme {
  return { ...structuredClone(PRESET_THEMES[2]), id: createThemeId(), name: 'My brand', builtIn: false };
}
