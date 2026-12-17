# portfolio-vlat

An immersive, scroll-driven 3D portfolio: one continuous story about a small white
low-poly bear with black headphones.

## Stack

- Next.js 16 (App Router, Turbopack)
- React + TypeScript
- Three.js + React Three Fiber
- GSAP + ScrollTrigger
- GLSL shaders
- SCSS (modular partials in `styles/`)

## Architecture

```
app/                      route + layout
components/
  PortfolioExperience.tsx client shell: ScrollTrigger -> progress ref, section state
  scene/PortfolioScene.tsx single Canvas; camera, asteroid, bear, projects, transitions
  ui/overlay.tsx          nav, clock, project info, about content
lib/projects.ts           project data (single source of truth)
shaders/                  GLSL vertex/fragment shaders (nebula backdrop)
styles/
  globals.scss            entry, imports Tailwind + partials
  _base.scss              tokens, reset, story layout
  _nav.scss               floating navigation
  _works.scss             project overlay
  _about.scss             about section
  _footer.scss            footer + loader
  _responsive.scss        breakpoints + reduced motion
types/glsl.d.ts           ambient module declarations for .glsl imports
```

Scroll progress is written to a ref by one ScrollTrigger and read inside `useFrame`,
so scrolling never triggers a React render. The scene has one Canvas and morphs the
camera/asteroid/bear continuously between the three environments.

## Commands

```bash
npm run dev     # http://localhost:3000
npm run build
npm run lint
```
