# JoshMango

A scroll-driven portfolio built with HTML, CSS, TypeScript, Vite and Three.js. The site uses local fonts, a portrait sampled into ASCII, a hand-traced SVG signature and optional Web Audio.

## Run locally

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

Run `npm run build` to type-check and build the production bundle. Use `npm run preview` to serve that build.

## Navigation

Use the wheel, swipe vertically, press the arrow keys or use the side navigation. Select a cube to enter its section. Escape closes the panel. The menu offers direct links, including `#projects`. Reduced motion uses still frames, and a canvas fallback covers browsers without WebGL 2.

## Editing

- `src/content.ts` holds the public section text, project descriptions and links.
- `index.html` holds the intro, monogram reference and signature paths.
- `src/world.ts` renders the tunnel, lighting and particles.
- `src/main.ts` handles navigation and camera movement.
- `src/effects.ts` handles the portrait, text effects and audio.
- `src/style.css` controls typography, the interface and responsive layout.

Keep personal drafts in the ignored `portfolio-input/` directory. Publish only the information intended for visitors.
