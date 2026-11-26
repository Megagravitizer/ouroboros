/**
 * Bundled "Three.js 3D" starter: Vite + React + TypeScript + React Three Fiber + drei.
 * Shipped inline (no GitHub fetch) so 3D sites start instantly and offline.
 */

export interface InlineTemplateFile {
  name: string;
  path: string;
  content: string;
}

const file = (path: string, content: string): InlineTemplateFile => ({
  name: path.split('/').pop() ?? path,
  path,
  content,
});

export const THREE_TEMPLATE_FILES: InlineTemplateFile[] = [
  file(
    'package.json',
    JSON.stringify(
      {
        name: 'sitesmith-3d-site',
        private: true,
        version: '0.1.0',
        type: 'module',
        scripts: { dev: 'vite', build: 'tsc -b && vite build', preview: 'vite preview' },
        dependencies: {
          '@react-three/drei': '^10.7.9',
          '@react-three/fiber': '^9.8.2',
          react: '~19.3.1',
          'react-dom': '~19.3.1',
          three: '^0.187.0',
        },
        devDependencies: {
          '@types/react': '^19.3.3',
          '@types/react-dom': '^19.3.0',
          '@types/three': '^0.187.0',
          '@vitejs/plugin-react': '^6.3.0',
          typescript: '~5.9.3',
          vite: '^8.4.0',
        },
      },
      null,
      2,
    ) + '\n',
  ),
  file(
    'index.html',
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>3D Site</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`,
  ),
  file(
    'vite.config.ts',
    `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
});
`,
  ),
  file(
    'tsconfig.json',
    JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2022',
          lib: ['ES2022', 'DOM', 'DOM.Iterable'],
          module: 'ESNext',
          moduleResolution: 'bundler',
          jsx: 'react-jsx',
          strict: true,
          skipLibCheck: true,
          noEmit: true,
          isolatedModules: true,
        },
        include: ['src'],
      },
      null,
      2,
    ) + '\n',
  ),
  file(
    'vercel.json',
    JSON.stringify({ buildCommand: 'npm run build', outputDirectory: 'dist', framework: 'vite' }, null, 2) + '\n',
  ),
  file(
    'src/main.tsx',
    `import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './brand-theme.css';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
`,
  ),
  file(
    'src/brand-theme.css',
    `:root {
  --brand-primary: #7c3aed;
  --brand-secondary: #06b6d4;
  --brand-accent: #f43f5e;
  --brand-bg: #07060b;
  --brand-surface: #14121c;
  --brand-text: #f5f3ff;
  --brand-muted: #9ca3af;
  --brand-font-heading: system-ui, sans-serif;
  --brand-font-body: system-ui, sans-serif;
  --brand-radius: 10px;
  --brand-space: 6px;
  --brand-section-gap: 88px;
}
`,
  ),
  file(
    'src/index.css',
    `* { box-sizing: border-box; }
html, body, #root { margin: 0; min-height: 100%; }
body { background: var(--brand-bg); color: var(--brand-text); font-family: var(--brand-font-body); }
h1, h2, h3 { font-family: var(--brand-font-heading); margin: 0; }

.hero { position: relative; height: 100vh; overflow: hidden; }
.hero__canvas { position: absolute; inset: 0; z-index: 0; }
.hero__content {
  position: relative; z-index: 1; height: 100%; display: flex; flex-direction: column;
  justify-content: center; padding: 0 8vw; pointer-events: none; max-width: 900px;
}
.hero__content h1 { font-size: clamp(2.5rem, 7vw, 6rem); line-height: 0.95; }
.hero__content p { color: var(--brand-muted); font-size: 1.25rem; max-width: 34ch; }
.btn {
  pointer-events: auto; align-self: flex-start; margin-top: 1.5rem; padding: 0.9rem 1.6rem;
  border-radius: var(--brand-radius); background: var(--brand-primary); color: var(--brand-bg);
  font-weight: 700; text-decoration: none;
}
.section { padding: var(--brand-section-gap) 8vw; }
.cards { display: grid; gap: 1.25rem; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); margin-top: 2rem; }
.card { background: var(--brand-surface); border-radius: var(--brand-radius); padding: 1.5rem; }
.card h3 { color: var(--brand-secondary); margin-bottom: 0.5rem; }
`,
  ),
  file(
    'src/components/HeroScene.tsx',
    `import { Canvas, useFrame } from '@react-three/fiber';
import { Float, MeshDistortMaterial, OrbitControls, Sparkles } from '@react-three/drei';
import { useRef } from 'react';
import type { Mesh } from 'three';

function readVar(name: string, fallback: string) {
  if (typeof window === 'undefined') return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

function Blob() {
  const mesh = useRef<Mesh>(null);

  useFrame((state) => {
    if (!mesh.current) return;
    mesh.current.rotation.y = state.clock.elapsedTime * 0.25;
    // Subtle parallax toward the pointer.
    mesh.current.position.x += (1.8 + state.pointer.x * 0.6 - mesh.current.position.x) * 0.05;
    mesh.current.position.y += (state.pointer.y * 0.4 - mesh.current.position.y) * 0.05;
  });

  return (
    <Float speed={2} rotationIntensity={0.6} floatIntensity={1.2}>
      <mesh ref={mesh} position={[1.6, 0, 0]}>
        <icosahedronGeometry args={[1.4, 64]} />
        <MeshDistortMaterial color={readVar('--brand-primary', '#7c3aed')} distort={0.4} speed={2} roughness={0.25} metalness={0.2} />
      </mesh>
    </Float>
  );
}

export default function HeroScene() {
  return (
    <Canvas camera={{ position: [0, 0, 5], fov: 45 }} dpr={[1, 2]}>
      <ambientLight intensity={0.4} />
      <directionalLight position={[3, 3, 5]} intensity={1.4} />
      <pointLight position={[-4, -2, 3]} intensity={30} color={readVar('--brand-accent', '#f43f5e')} />
      <Blob />
      <Sparkles count={80} scale={8} size={2} color={readVar('--brand-secondary', '#06b6d4')} />
      <OrbitControls enableZoom={false} enablePan={false} />
    </Canvas>
  );
}
`,
  ),
  file(
    'src/App.tsx',
    `import { lazy, Suspense } from 'react';

// The 3D scene is lazy-loaded so text content paints first.
const HeroScene = lazy(() => import('./components/HeroScene'));

export default function App() {
  return (
    <main>
      <section className="hero">
        <div className="hero__canvas">
          <Suspense fallback={null}>
            <HeroScene />
          </Suspense>
        </div>
        <div className="hero__content">
          <h1>Build worlds, not pages.</h1>
          <p>An interactive 3D starter. Drag the object, move your cursor, then ask the AI to make it yours.</p>
          <a className="btn" href="#features">Explore</a>
        </div>
      </section>

      <section id="features" className="section">
        <h2>Why 3D?</h2>
        <div className="cards">
          <div className="card"><h3>Memorable</h3><p>Interactive heroes keep visitors on the page longer.</p></div>
          <div className="card"><h3>On brand</h3><p>Colours come from brand-theme.css, so the scene matches your theme.</p></div>
          <div className="card"><h3>Fast</h3><p>The scene is code-split and the DPR is capped for mobile.</p></div>
        </div>
      </section>
    </main>
  );
}
`,
  ),
  file(
    '.bolt/prompt',
    `This is a Vite + React + TypeScript project with React Three Fiber (@react-three/fiber) and drei (@react-three/drei) for 3D.
- Put 3D scenes in src/components/*Scene.tsx and lazy-load them with React.lazy + Suspense.
- Use drei helpers (Float, Text3D, useGLTF, ScrollControls, MeshDistortMaterial, Sparkles) instead of raw three.js where possible.
- For scroll-driven 3D use drei ScrollControls + useScroll.
- Read brand colours from the CSS variables in src/brand-theme.css (see readVar in HeroScene.tsx).
- Avoid drei Environment presets (they download HDRs from a CDN at runtime); use lights or Lightformers instead.
- Keep performance in mind: cap dpr at [1, 2], avoid huge geometry, dispose of heavy assets.
- Do not remove vercel.json; it is used for one-click deploys.
`,
  ),
];
