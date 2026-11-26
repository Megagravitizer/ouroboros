/**
 * User-made site templates ("template maker").
 *
 * A custom template sits on top of a base starter (Vite React, Next.js, the 3D
 * starter...) and adds a page structure (ordered sections), layout
 * instructions and optionally a default brand theme. The base starter's files
 * are imported as usual; the template's blueprint is injected into the prompt.
 */

export interface SectionDefinition {
  id: string;
  label: string;
  hint: string;
}

export const SECTION_LIBRARY: SectionDefinition[] = [
  { id: 'nav', label: 'Navbar', hint: 'sticky top navigation with logo, links and a CTA button' },
  { id: 'hero', label: 'Hero', hint: 'headline, sub-headline, primary + secondary CTA, hero visual' },
  { id: 'hero-3d', label: '3D Hero', hint: 'full-bleed interactive React Three Fiber scene behind the headline' },
  { id: 'logos', label: 'Logo strip', hint: 'row of client / partner logos' },
  { id: 'features', label: 'Features grid', hint: '3-6 feature cards with icons' },
  { id: 'showcase', label: 'Product showcase', hint: 'alternating image + text rows' },
  { id: 'gallery', label: 'Gallery', hint: 'masonry or grid gallery with lightbox' },
  { id: 'stats', label: 'Stats', hint: 'big animated numbers' },
  { id: 'timeline', label: 'Timeline / roadmap', hint: 'vertical timeline of milestones' },
  { id: 'team', label: 'Team', hint: 'team member cards with photo, role and socials' },
  { id: 'testimonials', label: 'Testimonials', hint: 'quote carousel with avatars' },
  { id: 'pricing', label: 'Pricing', hint: '3-tier pricing table with a highlighted plan' },
  { id: 'faq', label: 'FAQ', hint: 'accordion of questions' },
  { id: 'blog', label: 'Blog preview', hint: 'latest 3 posts as cards' },
  { id: 'cta', label: 'Call to action', hint: 'bold full-width CTA band' },
  { id: 'contact', label: 'Contact form', hint: 'name, email, message, with client-side validation' },
  { id: 'footer', label: 'Footer', hint: 'links, socials, newsletter signup, copyright' },
];

const SECTION_MAP = new Map(SECTION_LIBRARY.map((section) => [section.id, section]));

export interface CustomTemplate {
  /** Unique id, also used as the template `name` in URLs. Always starts with `custom:`. */
  name: string;
  label: string;
  description: string;

  /** Name of the base starter template from STARTER_TEMPLATES. */
  base: string;
  sections: string[];
  instructions: string;

  /** Brand theme to activate when starting from this template. */
  themeId?: string;
  updatedAt?: string;
}

export const CUSTOM_TEMPLATE_PREFIX = 'custom:';

export function isCustomTemplateName(name: string | null | undefined): boolean {
  return !!name && name.startsWith(CUSTOM_TEMPLATE_PREFIX);
}

export function createCustomTemplateName(): string {
  return `${CUSTOM_TEMPLATE_PREFIX}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function clean(value: string, max: number) {
  return value.replace(/[<>`]/g, '').trim().slice(0, max);
}

/** Prompt block describing the page structure a custom template asks for. */
export function buildTemplateBlueprint(template: CustomTemplate): string {
  const sections = template.sections
    .map((id) => SECTION_MAP.get(id))
    .filter((section): section is SectionDefinition => !!section)
    .map((section, index) => `${index + 1}. ${section.label}: ${section.hint}`);

  const instructions = clean(template.instructions, 2000);

  return `
SITE TEMPLATE "${clean(template.label, 80)}" (made by the user in the template maker)
${clean(template.description, 300)}

Build the page with these sections, in this order, each as its own component in src/components/sections/:
${sections.length ? sections.join('\n') : '(no fixed sections; follow the request)'}
${instructions ? `\nLayout rules from the user:\n${instructions}\n` : ''}
Use placeholder copy that fits the user's request, responsive layouts (mobile first) and semantic HTML.
---
`;
}

/** Built-in custom templates so the maker isn't empty on first run. */
export const EXAMPLE_TEMPLATES: CustomTemplate[] = [
  {
    name: `${CUSTOM_TEMPLATE_PREFIX}landing-classic`,
    label: 'Classic landing page',
    description: 'Marketing landing page for a product or service.',
    base: 'Vite React',
    sections: ['nav', 'hero', 'logos', 'features', 'testimonials', 'pricing', 'faq', 'cta', 'footer'],
    instructions: '',
  },
  {
    name: `${CUSTOM_TEMPLATE_PREFIX}game-launch-3d`,
    label: '3D game launch site',
    description: 'Launch / pre-registration site for a game, with an interactive 3D hero.',
    base: 'Three.js 3D',
    sections: ['nav', 'hero-3d', 'showcase', 'gallery', 'timeline', 'cta', 'footer'],
    instructions: 'Add a pre-register email form in the CTA. Gallery shows screenshots with a hover zoom.',
  },
  {
    name: `${CUSTOM_TEMPLATE_PREFIX}portfolio`,
    label: 'Artist portfolio',
    description: 'Portfolio for an artist or studio, gallery first.',
    base: 'Vite React',
    sections: ['nav', 'hero', 'gallery', 'showcase', 'testimonials', 'contact', 'footer'],
    instructions: 'Gallery opens each piece in a lightbox with title, medium and size.',
  },
];
