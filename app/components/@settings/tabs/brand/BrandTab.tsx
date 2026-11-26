import { useStore } from '@nanostores/react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  GripVertical,
  LayoutTemplate,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { toast } from 'react-toastify';
import { SECTION_LIBRARY, createCustomTemplateName, type CustomTemplate } from '~/lib/brand/customTemplates';
import {
  FONT_OPTIONS,
  RADIUS_VALUES,
  SPACING_VALUES,
  blankTheme,
  isValidHex,
  themeToCss,
  type BrandColors,
  type BrandRadius,
  type BrandSpacing,
  type BrandTheme,
} from '~/lib/brand/themes';
import {
  activeThemeIdStore,
  allCustomTemplatesStore,
  allThemesStore,
  deleteCustomTemplate,
  deleteTheme,
  duplicateTheme,
  saveCustomTemplate,
  saveTheme,
  selectedTemplateStore,
  setActiveTheme,
  userTemplatesStore,
} from '~/lib/stores/brand';
import { classNames } from '~/utils/classNames';
import { STARTER_TEMPLATES } from '~/utils/constants';

const buttonClass =
  'inline-flex appearance-none items-center justify-center gap-2 rounded-lg border border-bolt-elements-borderColor bg-transparent px-3 py-2 text-sm font-medium text-bolt-elements-textPrimary transition-colors hover:bg-bolt-elements-background-depth-3 disabled:cursor-not-allowed disabled:opacity-50';
const primaryButtonClass =
  'inline-flex appearance-none items-center justify-center gap-2 rounded-lg border border-purple-500 bg-purple-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-50';
const inputClass =
  'w-full rounded-lg border border-bolt-elements-borderColor bg-bolt-elements-background-depth-1 px-3 py-2 text-sm text-bolt-elements-textPrimary outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20';

const labelClass = 'text-xs font-medium uppercase tracking-wide text-bolt-elements-textSecondary';

const COLOR_FIELDS: { key: keyof BrandColors; label: string }[] = [
  { key: 'primary', label: 'Primary' },
  { key: 'secondary', label: 'Secondary' },
  { key: 'accent', label: 'Accent' },
  { key: 'background', label: 'Background' },
  { key: 'surface', label: 'Surface' },
  { key: 'text', label: 'Text' },
  { key: 'muted', label: 'Muted' },
];

type View = 'themes' | 'templates';

export default function BrandTab() {
  const [view, setView] = useState<View>('themes');

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-2">
        {(
          [
            ['themes', 'Brand themes', Palette],
            ['templates', 'Site templates', LayoutTemplate],
          ] as const
        ).map(([id, label, icon]) => {
          const Icon = icon;

          return (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={classNames(buttonClass, view === id && 'border-purple-500 bg-purple-500/10 text-purple-500')}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          );
        })}
      </div>
      {view === 'themes' ? <ThemesView /> : <TemplatesView />}
    </div>
  );
}

/* ------------------------------------------------------------------ Themes */

function ThemesView() {
  const themes = useStore(allThemesStore);
  const activeId = useStore(activeThemeIdStore);
  const [draft, setDraft] = useState<BrandTheme>(() => structuredClone(themes[0] ?? blankTheme()));

  const select = (theme: BrandTheme) => setDraft(structuredClone(theme));
  const update = (patch: Partial<BrandTheme>) => setDraft((current) => ({ ...current, ...patch }));

  const updateColor = (key: keyof BrandColors, value: string) =>
    setDraft((current) => ({ ...current, colors: { ...current.colors, [key]: value } }));

  const invalidColor = COLOR_FIELDS.find(({ key }) => !isValidHex(draft.colors[key]));

  const handleSave = (activate = false) => {
    if (invalidColor) {
      toast.error(`${invalidColor.label} colour must be a hex value like #ffffff`);
      return;
    }

    const saved = saveTheme(draft);
    setDraft(structuredClone(saved));

    if (activate) {
      setActiveTheme(saved.id);
    }

    toast.success(activate ? `"${saved.name}" saved and active` : `"${saved.name}" saved`);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
      <aside className="flex flex-col gap-2">
        <button type="button" className={primaryButtonClass} onClick={() => setDraft(blankTheme())}>
          <Plus className="h-4 w-4" /> New theme
        </button>
        <button
          type="button"
          className={classNames(buttonClass, !activeId && 'border-purple-500 text-purple-500')}
          onClick={() => setActiveTheme(null)}
        >
          No theme (AI decides)
        </button>
        {themes.map((theme) => (
          <button
            key={theme.id}
            type="button"
            onClick={() => select(theme)}
            className={classNames(
              'flex appearance-none flex-col gap-2 rounded-lg border bg-bolt-elements-background-depth-2 p-3 text-left transition-colors hover:bg-bolt-elements-background-depth-3',
              draft.id === theme.id ? 'border-purple-500' : 'border-bolt-elements-borderColor',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-medium text-bolt-elements-textPrimary">{theme.name}</span>
              {activeId === theme.id && (
                <span className="rounded-full bg-green-500/15 px-2 py-0.5 text-[10px] font-semibold text-green-500">
                  ACTIVE
                </span>
              )}
            </div>
            <div className="flex gap-1">
              {(['primary', 'secondary', 'accent', 'background', 'text'] as const).map((key) => (
                <span
                  key={key}
                  className="h-4 w-4 rounded-full border border-black/10"
                  style={{ background: theme.colors[key] }}
                />
              ))}
            </div>
          </button>
        ))}
      </aside>

      <section className="flex flex-col gap-5">
        <div className="grid gap-5 xl:grid-cols-2">
          <div className="flex flex-col gap-4">
            <Field label="Theme name">
              <input className={inputClass} value={draft.name} onChange={(e) => update({ name: e.target.value })} />
            </Field>

            <Field label="Mode">
              <div className="flex gap-2">
                {(['light', 'dark'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => update({ mode })}
                    className={classNames(
                      buttonClass,
                      'flex-1',
                      draft.mode === mode && 'border-purple-500 text-purple-500',
                    )}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </Field>

            <div className="grid grid-cols-2 gap-3">
              {COLOR_FIELDS.map(({ key, label }) => (
                <Field key={key} label={label}>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label={`${label} colour picker`}
                      value={
                        isValidHex(draft.colors[key]) && draft.colors[key].length === 7 ? draft.colors[key] : '#000000'
                      }
                      onChange={(e) => updateColor(key, e.target.value)}
                      className="h-9 w-10 shrink-0 cursor-pointer rounded border border-bolt-elements-borderColor bg-transparent"
                    />
                    <input
                      className={classNames(inputClass, !isValidHex(draft.colors[key]) && 'border-red-500')}
                      value={draft.colors[key]}
                      onChange={(e) => updateColor(key, e.target.value)}
                    />
                  </div>
                </Field>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Heading font">
                <FontSelect
                  value={draft.fonts.heading}
                  onChange={(heading) => update({ fonts: { ...draft.fonts, heading } })}
                />
              </Field>
              <Field label="Body font">
                <FontSelect value={draft.fonts.body} onChange={(body) => update({ fonts: { ...draft.fonts, body } })} />
              </Field>
              <Field label="Corners">
                <select
                  className={inputClass}
                  value={draft.radius}
                  onChange={(e) => update({ radius: e.target.value as BrandRadius })}
                >
                  {Object.keys(RADIUS_VALUES).map((radius) => (
                    <option key={radius} value={radius}>
                      {radius}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Spacing">
                <select
                  className={inputClass}
                  value={draft.spacing}
                  onChange={(e) => update({ spacing: e.target.value as BrandSpacing })}
                >
                  {Object.keys(SPACING_VALUES).map((spacing) => (
                    <option key={spacing} value={spacing}>
                      {spacing}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="Art direction / vibe">
              <textarea
                className={classNames(inputClass, 'min-h-[80px]')}
                placeholder="e.g. neon esports, glitch hover effects, angled dividers"
                value={draft.vibe}
                onChange={(e) => update({ vibe: e.target.value })}
              />
            </Field>
            <Field label="Copy voice (optional)">
              <input
                className={inputClass}
                placeholder="e.g. casual, punchy, no corporate jargon"
                value={draft.voice ?? ''}
                onChange={(e) => update({ voice: e.target.value })}
              />
            </Field>
          </div>

          <ThemePreview theme={draft} />
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" className={primaryButtonClass} onClick={() => handleSave(true)}>
            <Check className="h-4 w-4" /> Save & use
          </button>
          <button type="button" className={buttonClass} onClick={() => handleSave(false)}>
            Save
          </button>
          <button
            type="button"
            className={buttonClass}
            onClick={() => setDraft(structuredClone(duplicateTheme(draft)))}
          >
            <Copy className="h-4 w-4" /> Duplicate
          </button>
          <button
            type="button"
            className={buttonClass}
            onClick={() => {
              void navigator.clipboard?.writeText(themeToCss(draft));
              toast.success('CSS copied');
            }}
          >
            Copy CSS
          </button>
          {!draft.builtIn && themes.some((theme) => theme.id === draft.id) && (
            <button
              type="button"
              className={classNames(buttonClass, 'text-red-500')}
              onClick={() => {
                deleteTheme(draft.id);
                setDraft(structuredClone(allThemesStore.get()[0] ?? blankTheme()));
              }}
            >
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          )}
        </div>
        <p className="text-xs text-bolt-elements-textSecondary">
          The active theme is sent to the AI with every new site and change. It writes a{' '}
          <code>src/brand-theme.css</code> file of CSS variables and styles everything from it.
        </p>
      </section>
    </div>
  );
}

function FontSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const options = FONT_OPTIONS.includes(value as (typeof FONT_OPTIONS)[number])
    ? FONT_OPTIONS
    : [value, ...FONT_OPTIONS];

  return (
    <select className={inputClass} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((font) => (
        <option key={font} value={font}>
          {font}
        </option>
      ))}
    </select>
  );
}

function useGoogleFonts(fonts: string[]) {
  const key = fonts.join('|');

  useEffect(() => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?${fonts
      .map((font) => `family=${font.replace(/ /g, '+')}:wght@400;700`)
      .join('&')}&display=swap`;
    document.head.appendChild(link);

    return () => {
      link.parentNode?.removeChild(link);
    };
  }, [key]);
}

function ThemePreview({ theme }: { theme: BrandTheme }) {
  useGoogleFonts([theme.fonts.heading, theme.fonts.body]);

  const c = theme.colors;
  const radius = RADIUS_VALUES[theme.radius] ?? '10px';
  const gap = theme.spacing === 'compact' ? 12 : theme.spacing === 'airy' ? 28 : 18;
  const heading: CSSProperties = { fontFamily: `'${theme.fonts.heading}', sans-serif`, color: c.text, margin: 0 };

  return (
    <div className="flex flex-col gap-2">
      <span className={labelClass}>Live preview</span>
      <div
        className="overflow-hidden border border-bolt-elements-borderColor"
        style={{
          background: c.background,
          color: c.text,
          fontFamily: `'${theme.fonts.body}', sans-serif`,
          borderRadius: 12,
        }}
      >
        <div className="flex items-center justify-between px-5 py-3" style={{ background: c.surface }}>
          <span style={{ ...heading, fontSize: 16, fontWeight: 700, color: c.primary }}>Brand</span>
          <div className="flex gap-4 text-xs" style={{ color: c.muted }}>
            <span>Work</span>
            <span>About</span>
            <span>Contact</span>
          </div>
        </div>
        <div className="flex flex-col px-5" style={{ gap, paddingTop: gap * 2, paddingBottom: gap * 2 }}>
          <h2 style={{ ...heading, fontSize: 30, lineHeight: 1.05, fontWeight: 700 }}>
            Your headline <span style={{ color: c.primary }}>goes here</span>
          </h2>
          <p style={{ color: c.muted, fontSize: 14, margin: 0 }}>
            A short sub-headline that explains the value in one line.
          </p>
          <div className="flex gap-2">
            <span
              className="px-4 py-2 text-sm font-semibold"
              style={{ background: c.primary, color: c.background, borderRadius: radius }}
            >
              Get started
            </span>
            <span
              className="px-4 py-2 text-sm font-semibold"
              style={{ border: `1px solid ${c.secondary}`, color: c.secondary, borderRadius: radius }}
            >
              Learn more
            </span>
          </div>
          <div className="grid grid-cols-3" style={{ gap: gap / 1.5 }}>
            {['Fast', 'Bold', 'Yours'].map((title, index) => (
              <div key={title} className="p-3" style={{ background: c.surface, borderRadius: radius }}>
                <div
                  className="mb-2 h-6 w-6"
                  style={{ background: [c.primary, c.secondary, c.accent][index], borderRadius: radius }}
                />
                <div style={{ ...heading, fontSize: 13, fontWeight: 700 }}>{title}</div>
                <div style={{ color: c.muted, fontSize: 11 }}>Feature copy</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- Templates */

function emptyTemplate(): CustomTemplate {
  return {
    name: createCustomTemplateName(),
    label: 'My template',
    description: '',
    base: 'Vite React',
    sections: ['nav', 'hero', 'features', 'cta', 'footer'],
    instructions: '',
  };
}

function TemplatesView() {
  const templates = useStore(allCustomTemplatesStore);
  const themes = useStore(allThemesStore);
  const selected = useStore(selectedTemplateStore);
  const userTemplates = useStore(userTemplatesStore);
  const [draft, setDraft] = useState<CustomTemplate>(() => structuredClone(templates[0] ?? emptyTemplate()));
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const sectionLabels = useMemo(() => new Map(SECTION_LIBRARY.map((section) => [section.id, section])), []);
  const update = (patch: Partial<CustomTemplate>) => setDraft((current) => ({ ...current, ...patch }));

  const moveSection = (from: number, to: number) => {
    if (to < 0 || to >= draft.sections.length || from === to) {
      return;
    }

    const sections = [...draft.sections];
    const [item] = sections.splice(from, 1);
    sections.splice(to, 0, item);
    update({ sections });
  };

  const handleSave = () => {
    if (!draft.label.trim()) {
      toast.error('Give the template a name');
      return;
    }

    const saved = saveCustomTemplate(draft);
    setDraft(structuredClone(saved));
    toast.success(`"${saved.label}" saved`);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
      <aside className="flex flex-col gap-2">
        <button type="button" className={primaryButtonClass} onClick={() => setDraft(emptyTemplate())}>
          <Plus className="h-4 w-4" /> New template
        </button>
        {templates.map((template) => (
          <button
            key={template.name}
            type="button"
            onClick={() => setDraft(structuredClone(template))}
            className={classNames(
              'flex appearance-none flex-col gap-1 rounded-lg border bg-bolt-elements-background-depth-2 p-3 text-left transition-colors hover:bg-bolt-elements-background-depth-3',
              draft.name === template.name ? 'border-purple-500' : 'border-bolt-elements-borderColor',
            )}
          >
            <span className="flex items-center justify-between gap-2 text-sm font-medium text-bolt-elements-textPrimary">
              <span className="truncate">{template.label}</span>
              {selected === template.name && (
                <span className="rounded-full bg-purple-500/15 px-2 py-0.5 text-[10px] font-semibold text-purple-500">
                  NEXT
                </span>
              )}
            </span>
            <span className="text-xs text-bolt-elements-textSecondary">
              {template.base} · {template.sections.length} sections
            </span>
          </button>
        ))}
      </aside>

      <section className="flex flex-col gap-4">
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Template name">
            <input className={inputClass} value={draft.label} onChange={(e) => update({ label: e.target.value })} />
          </Field>
          <Field label="Base stack">
            <select className={inputClass} value={draft.base} onChange={(e) => update({ base: e.target.value })}>
              {STARTER_TEMPLATES.filter((template) => template.name !== 'Expo App' && template.name !== 'Slidev').map(
                (template) => (
                  <option key={template.name} value={template.name}>
                    {template.label}
                  </option>
                ),
              )}
            </select>
          </Field>
          <Field label="Description">
            <input
              className={inputClass}
              value={draft.description}
              placeholder="What kind of site is this for?"
              onChange={(e) => update({ description: e.target.value })}
            />
          </Field>
          <Field label="Default brand theme">
            <select
              className={inputClass}
              value={draft.themeId ?? ''}
              onChange={(e) => update({ themeId: e.target.value || undefined })}
            >
              <option value="">Keep whichever theme is active</option>
              {themes.map((theme) => (
                <option key={theme.id} value={theme.id}>
                  {theme.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <span className={labelClass}>Page sections (drag to reorder)</span>
            <ol className="flex min-h-[120px] flex-col gap-1.5 rounded-lg border border-dashed border-bolt-elements-borderColor p-2">
              {draft.sections.length === 0 && (
                <li className="p-3 text-center text-xs text-bolt-elements-textSecondary">
                  Add sections from the library
                </li>
              )}
              {draft.sections.map((id, index) => (
                <li
                  key={`${id}-${index}`}
                  draggable
                  onDragStart={() => setDragIndex(index)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={() => {
                    if (dragIndex !== null) {
                      moveSection(dragIndex, index);
                    }

                    setDragIndex(null);
                  }}
                  className={classNames(
                    'flex items-center gap-2 rounded-md border border-bolt-elements-borderColor bg-bolt-elements-background-depth-2 px-2 py-1.5 text-sm text-bolt-elements-textPrimary',
                    dragIndex === index && 'opacity-50',
                  )}
                >
                  <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-bolt-elements-textSecondary" />
                  <span className="w-5 text-xs text-bolt-elements-textSecondary">{index + 1}</span>
                  <span className="flex-1 truncate">{sectionLabels.get(id)?.label ?? id}</span>
                  <IconButton label="Move up" onClick={() => moveSection(index, index - 1)}>
                    <ArrowUp className="h-3.5 w-3.5" />
                  </IconButton>
                  <IconButton label="Move down" onClick={() => moveSection(index, index + 1)}>
                    <ArrowDown className="h-3.5 w-3.5" />
                  </IconButton>
                  <IconButton
                    label="Remove"
                    onClick={() => update({ sections: draft.sections.filter((_, itemIndex) => itemIndex !== index) })}
                  >
                    <X className="h-3.5 w-3.5" />
                  </IconButton>
                </li>
              ))}
            </ol>
          </div>
          <div className="flex flex-col gap-2">
            <span className={labelClass}>Section library (click to add)</span>
            <div className="flex flex-wrap gap-1.5">
              {SECTION_LIBRARY.map((section) => (
                <button
                  key={section.id}
                  type="button"
                  title={section.hint}
                  onClick={() => update({ sections: [...draft.sections, section.id] })}
                  className="appearance-none rounded-full border border-bolt-elements-borderColor bg-transparent px-3 py-1 text-xs text-bolt-elements-textPrimary hover:border-purple-500 hover:text-purple-500"
                >
                  + {section.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <Field label="Layout rules for the AI (optional)">
          <textarea
            className={classNames(inputClass, 'min-h-[80px]')}
            placeholder="e.g. Hero must have a video background. Pricing in INR. Max 2 CTAs per screen."
            value={draft.instructions}
            onChange={(e) => update({ instructions: e.target.value })}
          />
        </Field>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={primaryButtonClass}
            onClick={() => {
              const saved = saveCustomTemplate(draft);
              setDraft(structuredClone(saved));
              selectedTemplateStore.set(saved.name);
              toast.success(`"${saved.label}" will be used for your next site. Close settings and type your prompt.`);
            }}
          >
            <Sparkles className="h-4 w-4" /> Use for next site
          </button>
          <button type="button" className={buttonClass} onClick={handleSave}>
            Save
          </button>
          {userTemplates.some((template) => template.name === draft.name) && (
            <button
              type="button"
              className={classNames(buttonClass, 'text-red-500')}
              onClick={() => {
                deleteCustomTemplate(draft.name);

                if (selected === draft.name) {
                  selectedTemplateStore.set(null);
                }

                setDraft(structuredClone(allCustomTemplatesStore.get()[0] ?? emptyTemplate()));
              }}
            >
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ Shared */

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="appearance-none rounded bg-transparent p-1 text-bolt-elements-textSecondary hover:bg-bolt-elements-background-depth-3 hover:text-bolt-elements-textPrimary"
    >
      {children}
    </button>
  );
}
