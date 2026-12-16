# AGENTS.md — Alexius Personal Website

Guidelines for any AI coding agent or contributor working on `AlexCodery/alexius-website`.

## Ground Rules

1. **Do not invent facts.** Only use verified details listed below or explicitly provided by Alexius. Never add unstated jobs, freelance/client work, degrees, dates, awards, or skill levels. Mark missing details clearly with `[TODO: ...]` and ask.
2. **Keep it static with zero build step.** The site deploys directly from `main` (host-agnostic static files, e.g. Vercel or Cloudflare Pages). No frameworks, no bundlers, no npm runtime dependencies. Every asset path must stay relative (`css/...`, `js/...`, `fonts/...`, `assets/...`) so opening `index.html` directly over `file://` works.
3. **Usability over effects.** Never let visual effects degrade readability, performance, click responsiveness, or accessibility.
4. **Ask before changing identity, content, or architecture.**

## Verified Identity & Content

- **Name:** Alexius (navbar brand pill displays **Alexius**; Home hero `<h1>` displays **Michell Budiman**)
- **Current education:** Student at Universitas Ciputra
- **High school:** Graduated from SMAK Frateran
- **Interests:** Programming, technology, graphic design, digital creativity
- **Explored:** Java, web development, Android app development, deployment & infrastructure (DNS, hosting, domains)
- **Personal projects** *(frame as personal projects/explorations, never employment or client work)*:
  - **Sonora** — personal Android music app; the first app Alexius wanted to create, built purely as a fun personal project with no benefits attached
  - **This website** — static personal site without frameworks or build tools
- **Design:** Graphic design and poster composition
- **Way of working:** Learns by experimenting and building practical things
- **Social links:**
  - Instagram: `https://www.instagram.com/mang_alek911/`
  - GitHub: `https://github.com/AlexCodery`
  - Display format: minimal horizontal `[icon] Name` pills, single clickable `<a>` opening in a new tab (`rel="noopener noreferrer"`), inline official-style SVGs, no follower counts or bios.

## Visual Direction

- **Theme:** Forest Green, nature-inspired sunlit-canopy atmosphere (`#F4F6F1` canvas, `#FBFCF9` surface, `#E7EFE5` canopy tint, `#1B4332` primary forest, `#2D6A4F` interactive pine, `#16231C` primary text, `#46584E` muted text, `#B68B3A` restrained sunlight accent, `#D3DFD1` subtle border).
- **UI Language:** Bubble UI with calm, mature proportions (`8 / 16 / 28 / 999px` radii, `4px` spacing base, minimal soft shadows, depth from surface layering).
- **Typography:** Self-hosted `Fraunces` (500, 600) for headings + `Plus Jakarta Sans` (400, 500, 600) for body in `fonts/`. Maximum 2 families; preload key `.woff2` weights.
- **Anti-slop rules:** No emoji-heavy headings, no "Hi, I'm X 👋" heroes, no identical template grids, no stock buzzwords (`passionate`, `innovative`, `cutting-edge`), no clip-art or purple-blue gradients.

## Favicon Rule

- Favicons (`favicon.ico`, `assets/icons/favicon-{16,32,48}.png`, `apple-touch-icon.png`, `icon-{192,512}.png`) are derived strictly from user-supplied Frieren chibi artwork.
- Never draw, generate, trace, or substitute copyrighted characters yourself.

## Interactions & Accessibility

- **Crosshair cursor (`js/cursor.js`):** Forest-green SVG reticle using `transform: translate3d` + demand-driven `requestAnimationFrame`, `pointer-events: none`, enlarged active state on links/buttons. Enabled **only** when `(hover: hover) and (pointer: fine)` matches and Effects are On.
- **Click shot effect (`js/cursor.js`):** Passive `pointerdown` burst (`<= 300ms`), never calls `preventDefault()` or `stopPropagation()`, cleans up DOM nodes automatically. Disabled under `prefers-reduced-motion: reduce` (crosshair stays static).
- **Effects toggle & smooth scroll (`js/main.js`, `css/base.css`):** Header `Effects: On/Off` toggle persisted in `localStorage` inside `try/catch`; CSS `scroll-behavior: smooth` applies only when `data-effects="on"` and `prefers-reduced-motion: no-preference`. No scroll-jacking.
- **Accessibility & performance targets:** Full keyboard navigation with visible `:focus-visible`, WCAG AA+ contrast, touch fallback with no custom cursor, responsive at `360px`, `768px`, `1024px`, and `1440px+`, Lighthouse 90+ performance & accessibility.

## Project Structure

```text
index.html                  Home page
about.html                  Dedicated About Me page
favicon.ico                 Multi-size Frieren favicon (16/32/48)
site.webmanifest            Web app manifest referencing 192/512 icons
css/
  tokens.css                Self-hosted @font-face + color, type, radius, spacing tokens
  base.css                  Reset, sunlit-canopy background, typography, accessibility
  components.css            Bubble UI components, responsive rules, cursor & shot CSS
js/
  main.js                   Effects toggle (localStorage), one-shot section reveals
  cursor.js                 Desktop fine-pointer crosshair + <=300ms click shot burst
assets/icons/               Social SVGs + PNG favicons & Apple/Android touch icons
fonts/                      Self-hosted Fraunces & Plus Jakarta Sans .woff2 subsets
AGENTS.md                   This project specification
```
