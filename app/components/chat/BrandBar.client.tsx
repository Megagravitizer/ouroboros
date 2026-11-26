import { useStore } from '@nanostores/react';
import { LayoutTemplate, Palette, Settings2, X } from 'lucide-react';
import {
  activeThemeIdStore,
  allCustomTemplatesStore,
  allThemesStore,
  selectedTemplateStore,
  setActiveTheme,
} from '~/lib/stores/brand';
import { classNames } from '~/utils/classNames';

const chipClass =
  'inline-flex appearance-none items-center gap-1.5 rounded-full border bg-transparent px-3 py-1 text-xs transition-colors hover:border-purple-500 hover:text-purple-500';

/** Home-screen bar: pick the brand theme and site template the AI should build with. */
export function BrandBar() {
  const themes = useStore(allThemesStore);
  const activeId = useStore(activeThemeIdStore);
  const templates = useStore(allCustomTemplatesStore);
  const selected = useStore(selectedTemplateStore);
  const activeTheme = themes.find((theme) => theme.id === activeId);

  const openSettings = () => document.dispatchEvent(new CustomEvent('open-brand-settings'));

  return (
    <div className="mx-auto flex w-full max-w-chat flex-col gap-3 px-2">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Palette className="h-4 w-4 text-bolt-elements-textSecondary" />
        <label className="sr-only" htmlFor="sitesmith-theme">
          Brand theme
        </label>
        <select
          id="sitesmith-theme"
          value={activeId ?? ''}
          onChange={(event) => setActiveTheme(event.target.value || null)}
          className="rounded-full border border-bolt-elements-borderColor bg-bolt-elements-background-depth-1 px-3 py-1 text-xs text-bolt-elements-textPrimary outline-none focus:border-purple-500"
        >
          <option value="">No brand theme</option>
          {themes.map((theme) => (
            <option key={theme.id} value={theme.id}>
              {theme.name}
            </option>
          ))}
        </select>
        {activeTheme && (
          <span className="flex gap-0.5" aria-hidden>
            {(['primary', 'secondary', 'accent'] as const).map((key) => (
              <span key={key} className="h-3 w-3 rounded-full" style={{ background: activeTheme.colors[key] }} />
            ))}
          </span>
        )}
        <button
          type="button"
          onClick={openSettings}
          className={classNames(chipClass, 'border-bolt-elements-borderColor text-bolt-elements-textSecondary')}
        >
          <Settings2 className="h-3.5 w-3.5" /> Theme & template maker
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <LayoutTemplate className="h-4 w-4 text-bolt-elements-textSecondary" />
        {templates.map((template) => {
          const isSelected = selected === template.name;

          return (
            <button
              key={template.name}
              type="button"
              title={template.description}
              onClick={() => selectedTemplateStore.set(isSelected ? null : template.name)}
              className={classNames(
                chipClass,
                isSelected
                  ? 'border-purple-500 !bg-purple-500/10 text-purple-500'
                  : 'border-bolt-elements-borderColor text-bolt-elements-textPrimary',
              )}
            >
              {template.label}
              {isSelected && <X className="h-3 w-3" />}
            </button>
          );
        })}
      </div>
      {selected && (
        <p className="text-center text-xs text-bolt-elements-textSecondary">
          Your next prompt will build on this template. Just describe the site.
        </p>
      )}
    </div>
  );
}
