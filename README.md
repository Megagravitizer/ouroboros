<p align="center">
  <img src="public/ouroboros.svg" alt="Ouroboros" width="140" />
</p>

<h1 align="center">OUROBOROS</h1>
<p align="center"><b>AI website and video studio.</b> Prompt it, theme it, edit it, ship it.</p>

---

## What it does

- **AI website builder**: describe a site and watch it get built in a live, in-browser dev environment. Keep editing by chatting, or click elements in the preview.
- **Brand theme maker**: save your own colours, fonts, spacing and art direction. The AI builds every site from them as CSS variables.
- **Site template maker**: drag sections into order, add layout rules, set a default theme.
- **3D sites**: a bundled React Three Fiber starter, picked automatically for 3D prompts.
- **Video Studio**: generate, animate, edit and extend clips with Higgsfield (Seedance) and Google's Flow models (Gemini Omni Flash), with a clip timeline.
- **Attach anything**: HTML, code, PDFs, video, fonts. Text files are read by the AI, everything else is saved into the project.
- **One-click deploy** to Vercel, Netlify or GitHub Pages.
- Runs on **NVIDIA NIM** models (Kimi, MiniMax, Qwen Coder, DeepSeek...), auto-picking the best coding model.

## Run it

**Windows**: double-click `start-sitesmith.bat`.

**macOS**: run `bash start-ouroboros.command` once in Terminal, then double-click it from Finder.

Both scripts install what's missing (Node.js, pnpm), install dependencies, open VS Code and start the app at http://localhost:5173.

Then add your keys in the app:
- **NVIDIA API key** (free): https://build.nvidia.com/settings/api-keys
- **Video Studio** (optional): Higgsfield key from https://console.higgsfield.ai and a Gemini key from https://aistudio.google.com/apikey

More detail in [SITESMITH.md](SITESMITH.md).

## Develop

```bash
pnpm install
pnpm run dev        # http://localhost:5173
pnpm run typecheck
pnpm test
```

## Credits

Ouroboros is built on [bolt.diy](https://github.com/stackblitz-labs/bolt.diy) (MIT). See [LICENSE](LICENSE).
