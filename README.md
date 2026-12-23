# JoshMango

A scroll-driven portfolio built with HTML, CSS, TypeScript, Vite and Three.js. The site uses local fonts, a portrait sampled into ASCII, a hand-traced SVG signature and optional Web Audio.

## Open the portfolio

Open [the live site](https://joshmango-portfolio.vercel.app/) or double-click the project’s `index.html`. This launcher opens the local build when present and the live site on a fresh checkout. After building, `dist/index.html` is a portable copy with the 3D engine, CSS, fonts and artwork embedded. It can be opened directly without a server or an internet connection.

## Develop locally

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

Run `npm run build` to type-check and rebuild the portable page after editing. Use `npm run preview` to serve that build or `npm run check:offline` to test the launcher and a standalone copy with networking disabled in Chrome.

## Navigation

The greeting fades in from black and holds for three seconds. Click or press Escape to skip it. Use the wheel, swipe vertically, press the arrow keys or use the side navigation. Select a cube to enter its section. Drag the ring or use the left and right keys to rotate. Hover, focus or tap a topic to see its description and links. Escape returns to the flight. Sections support direct links such as `#projects`. Reduced motion uses still frames, and a canvas fallback covers browsers without WebGL 2.

## Editing

- `src/content.ts` holds the public section text, project descriptions and links.
- `src/index.html` holds the intro and the pen paths that reveal the custom lettering.
- `scripts/signature.mjs` defines the four letterforms of Josh Signature. Run `npm run font` after editing the outlines to regenerate the OpenType file.
- `src/world.ts` renders the tunnel, lighting and particles.
- `src/orbit.ts` positions the smaller topic cubes and handles dragging and hover previews.
- `src/main.ts` handles navigation and camera movement.
- `src/portrait.ts` draws the three-second ASCII vortex, contour particles and five idle poses. The initial portrait uses `src/assets/outline.webp` and four more gestures share `src/assets/poses.webp`. The original PNGs are kept beside them.
- `src/effects.ts` handles the text effects and audio.
- `src/style.css` controls typography, the interface and responsive layout.

Keep personal drafts in the ignored `portfolio-input/` directory. Publish only the information intended for visitors.
