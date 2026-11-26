# Ouroboros (formerly Sitesmith)

Sitesmith is a refactor of [bolt.diy](https://github.com/stackblitz-labs/bolt.diy) (MIT) that turns it into a themed AI website builder.

## What it adds on top of bolt.diy

| Feature | Where |
|---|---|
| **Brand theme maker**: colours, fonts, corners, spacing, art direction and copy voice, with a live preview and 4 presets | Settings → Sitesmith → Themes & Templates, or the "Theme & template maker" chip on the home screen |
| **Theme injection**: the active theme goes to the AI with every new site. It writes `src/brand-theme.css` (CSS variables) and styles everything from it. Follow-up messages get a short reminder, and the full theme is only re-sent after you change it. | `app/lib/brand/themes.ts`, `Chat.client.tsx` |
| **Site template maker**: pick a base stack, drag sections into order from a library of 17, add layout rules, set a default theme | Same tab → Site templates |
| **3D starter**: Vite + React Three Fiber + drei, bundled inline so there's no GitHub fetch. Prompts that mention 3D, three.js, WebGL or R3F pick it automatically | `app/lib/brand/threeTemplate.ts` |
| Template + theme picker on the home screen | `app/components/chat/BrandBar.client.tsx` |

Already in bolt.diy, untouched: any AI provider (Claude, OpenAI, Gemini, OpenRouter, Ollama...), live preview, click-to-select visual edits, and one-click deploys to Vercel, Netlify and GitHub Pages.

## Run it on a Mac

1. Unzip the project somewhere permanent, e.g. `~/Developer/ouroboros`.
2. First time only, open **Terminal** and run:
   ```bash
   bash ~/Developer/ouroboros/start-ouroboros.command
   ```
   It installs Homebrew (asks for your Mac password once), Node.js, git and pnpm, builds the dependencies natively for your Mac (Apple Silicon or Intel), opens VS Code and starts the app at http://localhost:5173.
3. From then on, just double-click `start-ouroboros.command` in Finder, or run `pnpm mac` from the project folder.

Optional: build a standalone Mac app (`Ouroboros.dmg`, unsigned) with `pnpm app:mac`. It lands in `dist/`; the first launch needs right-click → Open.

## Run it (Windows)

```powershell
cd C:\Users\suraj\source\sitesmith
corepack enable          # gives you pnpm
pnpm install
copy .env.example .env.local   # then add e.g. ANTHROPIC_API_KEY=...
pnpm run dev             # opens on http://localhost:5173
```

You can also paste API keys in the app: Settings → Cloud Providers.

To deploy: Settings → Connectors → Vercel (paste a Vercel token once), then use the Deploy button on any project.

## How to use it

1. Open **Theme & template maker** and build your brand theme. Hit **Save & use**.
2. Optionally pick a template chip on the home screen (or make your own).
3. Type the site you want. The AI builds it with your theme and template structure.
4. Edit by chatting, or click an element in the preview to change it.
5. Click **Deploy → Vercel**.

## Tests

`npx vitest run app/lib/brand` covers theme CSS generation, input sanitising, prompt injection and hiding, the template blueprint and loading the 3D starter.
