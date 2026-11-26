import { describe, expect, it } from 'vitest';
import { EXAMPLE_TEMPLATES, buildTemplateBlueprint, isCustomTemplateName } from './customTemplates';
import {
  BRAND_THEME_FILE,
  PRESET_THEMES,
  THEME_BLOCK_REGEX,
  buildThemePrompt,
  normalizeTheme,
  themeToCss,
  wrapThemeBlock,
} from './themes';
import { THREE_TEMPLATE_FILES } from './threeTemplate';
import { STARTER_TEMPLATES, THREE_TEMPLATE_NAME } from '~/utils/constants';
import { getTemplates, selectStarterTemplate } from '~/utils/selectStarterTemplate';

const theme = PRESET_THEMES[0];

describe('brand themes', () => {
  it('generates CSS variables for every token', () => {
    const css = themeToCss(theme);

    expect(css).toContain(`--brand-primary: ${theme.colors.primary}`);
    expect(css).toContain(`--brand-font-heading: '${theme.fonts.heading}'`);
    expect(css).toContain('fonts.googleapis.com');
  });

  it('sanitises unsafe input', () => {
    const dirty = normalizeTheme({
      ...theme,
      name: '<script>x</script>',
      colors: { ...theme.colors, primary: 'red; } body { display:none' },
      fonts: { heading: "Inter'); @import url(evil", body: '' },
      vibe: 'ok `rm -rf` {}',
    });

    expect(dirty.name).not.toMatch(/[<>]/);
    expect(dirty.colors.primary).toBe('#000000');
    expect(dirty.fonts.heading).not.toMatch(/['();@]/);
    expect(dirty.fonts.body).toBe('Inter');
    expect(dirty.vibe).not.toMatch(/[`{}]/);
  });

  it('sends the full block once and a short reminder after', () => {
    const full = buildThemePrompt(theme, { full: true });
    const short = buildThemePrompt(theme, { full: false });

    expect(full).toContain(BRAND_THEME_FILE);
    expect(full).toContain(themeToCss(theme).trim());
    expect(short.length).toBeLessThan(250);
  });

  it('wraps the block so the chat bubble can hide it', () => {
    const message = `make me a site${wrapThemeBlock(buildThemePrompt(theme, { full: true }))}`;
    expect(message.replace(THEME_BLOCK_REGEX, '')).toBe('make me a site');
  });
});

describe('custom templates', () => {
  it('recognises custom template names', () => {
    expect(isCustomTemplateName('custom:abc')).toBe(true);
    expect(isCustomTemplateName('Vite React')).toBe(false);
  });

  it('lists sections in order in the blueprint', () => {
    const blueprint = buildTemplateBlueprint(EXAMPLE_TEMPLATES[0]);
    expect(blueprint.indexOf('Navbar')).toBeLessThan(blueprint.indexOf('Hero'));
    expect(blueprint).toContain('Pricing');
  });

  it('every example points at a real base starter', () => {
    for (const template of EXAMPLE_TEMPLATES) {
      expect(STARTER_TEMPLATES.some((starter) => starter.name === template.base)).toBe(true);
    }
  });
});

describe('3D starter', () => {
  it('is picked for 3D prompts', async () => {
    const result = await selectStarterTemplate({ message: 'Build a 3D landing page for my game' });
    expect(result.template).toBe(THREE_TEMPLATE_NAME);
  });

  it('loads inline without hitting GitHub', async () => {
    const result = await getTemplates(THREE_TEMPLATE_NAME, '3D');
    expect(result?.files.map((file) => file.path)).toContain('src/components/HeroScene.tsx');
    expect(result?.userMessage).toContain('React Three Fiber');
  });

  it('has a valid package.json with R3F deps', () => {
    const pkg = JSON.parse(THREE_TEMPLATE_FILES.find((file) => file.path === 'package.json')!.content);
    expect(pkg.dependencies['@react-three/fiber']).toBeTruthy();
    expect(pkg.scripts.build).toContain('vite build');
  });

  it('loads a custom template on top of its base', async () => {
    const result = await getTemplates(EXAMPLE_TEMPLATES[1].name, 'Game');
    expect(result?.assistantMessage).toContain(THREE_TEMPLATE_NAME);
    expect(result?.userMessage).toContain('3D Hero');
  });
});
