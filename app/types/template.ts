export interface Template {
  name: string;
  label: string;
  description: string;
  githubRepo: string;
  tags?: string[];
  icon?: string;

  /** Inline files for bundled templates (no GitHub fetch). */
  files?: { name: string; path: string; content: string }[];
}
