import { atom, computed } from 'nanostores';
import { EXAMPLE_TEMPLATES, createCustomTemplateName, type CustomTemplate } from '~/lib/brand/customTemplates';
import { PRESET_THEMES, createThemeId, normalizeTheme, type BrandTheme } from '~/lib/brand/themes';

const THEMES_KEY = 'sitesmith_brand_themes';
const ACTIVE_KEY = 'sitesmith_active_theme';
const TEMPLATES_KEY = 'sitesmith_custom_templates';

function canUseStorage() {
  return typeof window !== 'undefined' && typeof localStorage !== 'undefined';
}

function readJson<T>(key: string, fallback: T): T {
  if (!canUseStorage()) {
    return fallback;
  }

  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  if (!canUseStorage()) {
    return;
  }

  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked; the in-memory store still works for this session.
  }
}

/** Themes the user created or edited (presets are merged in at read time). */
export const userThemesStore = atom<BrandTheme[]>(readJson<BrandTheme[]>(THEMES_KEY, []));
export const activeThemeIdStore = atom<string | null>(readJson<string | null>(ACTIVE_KEY, null));
export const userTemplatesStore = atom<CustomTemplate[]>(readJson<CustomTemplate[]>(TEMPLATES_KEY, []));

export const allThemesStore = computed(userThemesStore, (userThemes) => {
  const overridden = new Set(userThemes.map((theme) => theme.id));
  return [...userThemes, ...PRESET_THEMES.filter((preset) => !overridden.has(preset.id))];
});

export const activeThemeStore = computed([allThemesStore, activeThemeIdStore], (themes, activeId) => {
  return activeId ? (themes.find((theme) => theme.id === activeId) ?? null) : null;
});

export const allCustomTemplatesStore = computed(userTemplatesStore, (userTemplates) => {
  const overridden = new Set(userTemplates.map((template) => template.name));
  return [...userTemplates, ...EXAMPLE_TEMPLATES.filter((example) => !overridden.has(example.name))];
});

/** Template picked on the home screen for the next new project (session only). */
export const selectedTemplateStore = atom<string | null>(null);

export function setActiveTheme(id: string | null) {
  activeThemeIdStore.set(id);
  writeJson(ACTIVE_KEY, id);
}

/** Saves a theme. Editing a preset saves a user copy under the same id, which then overrides it. */
export function saveTheme(theme: BrandTheme): BrandTheme {
  const normalized = { ...normalizeTheme(theme), builtIn: false, updatedAt: new Date().toISOString() };
  const others = userThemesStore.get().filter((item) => item.id !== normalized.id);
  const next = [normalized, ...others];
  userThemesStore.set(next);
  writeJson(THEMES_KEY, next);

  return normalized;
}

export function duplicateTheme(theme: BrandTheme): BrandTheme {
  return saveTheme({ ...structuredClone(theme), id: createThemeId(), name: `${theme.name} copy` });
}

export function deleteTheme(id: string) {
  const next = userThemesStore.get().filter((item) => item.id !== id);
  userThemesStore.set(next);
  writeJson(THEMES_KEY, next);

  if (activeThemeIdStore.get() === id && !PRESET_THEMES.some((preset) => preset.id === id)) {
    setActiveTheme(null);
  }
}

export function saveCustomTemplate(template: CustomTemplate): CustomTemplate {
  const saved = {
    ...template,
    name: template.name || createCustomTemplateName(),
    updatedAt: new Date().toISOString(),
  };

  const next = [saved, ...userTemplatesStore.get().filter((item) => item.name !== saved.name)];
  userTemplatesStore.set(next);
  writeJson(TEMPLATES_KEY, next);

  return saved;
}

export function deleteCustomTemplate(name: string) {
  const next = userTemplatesStore.get().filter((item) => item.name !== name);
  userTemplatesStore.set(next);
  writeJson(TEMPLATES_KEY, next);
}

export function findCustomTemplate(name: string): CustomTemplate | undefined {
  return allCustomTemplatesStore.get().find((template) => template.name === name);
}

/** Stable signature so the full theme block is only re-sent when the theme actually changes. */
export function themeSignature(theme: BrandTheme | null): string {
  return theme ? JSON.stringify(normalizeTheme({ ...theme, updatedAt: undefined, builtIn: undefined })) : '';
}
