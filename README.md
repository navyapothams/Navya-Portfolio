# Navya Pothams — Personal Portfolio

A single-page personal portfolio for **Navya Pothams**, a Computer Science Engineering student.  
Concept: **“A World of My Own — Still Becoming.”**  
Design direction: **The Modern Atelier** (editorial, warm, technology-forward, personally curated).

## What this site includes

The portfolio has exactly **5 primary sections** (single-page):

1. **Welcome** (`#home`) — the landing section: a deep-plum editorial hero with a film grain wash and a canvas background (parallax dust motes, warm spotlight with live coordinates, constellation lines), opened by a 2-second loading curtain with an ENTER button.
2. **About** (`#about`) — editorial introduction with portrait, “Currently, me.” details, an interests collage and a closing statement.
3. **Learning** (`#learning`) — “The Exploration Lab” (foundations, fields of curiosity, approach).
4. **Projects** (`#projects`) — editable project showcase/placeholders.
5. **Connect** (`#connect`) — editable contact and social placeholders.

The navigation bar links to **About, Learning, Projects and Connect** only. Welcome remains the landing page (`#home`) reached through the site name/logo, without its own nav link.

Navigation uses **buttery horizontal scrolling on desktop** (`min-width: 900px`): all five full-screen sections sit in `#smooth-h-viewport` → `#smooth-h-track`, driven by a single `requestAnimationFrame` LERP controller (`ease = 0.085`) that responds to mouse wheels, horizontal trackpad/touch swipes, Left/Right arrow keys, nav links, and next-page stickers. Panel width is measured from `#smooth-h-viewport.clientWidth` (exposed as `--panel-w`) and chapter stops are read from the sections' real offsets, then clamped to `track.scrollWidth - viewport.clientWidth`; `ResizeObserver`, `visualViewport`, `orientationchange`, `document.fonts.ready`, and `load` keep everything aligned through resizing and browser zoom. The Iris Ink transition, sticker/dappled-light parallax, chapter Ink Lift reveals, 3px gradient progress bar, and active nav underline stay in sync. On mobile (`max-width: 899px`) the track falls back to normal vertical scrolling with a compact 3-mode theme switcher and hamburger menu. The URL hash follows the active chapter, so browser back/forward works. Without JavaScript the site remains a normal scrolling document.

## Project structure

```text
Navya-Portfolio/
├── index.html
├── README.md
├── css/
│   ├── variables.css      # Design tokens: colors, fonts, spacing, motion
│   ├── fonts.css          # Self-hosted @font-face declarations
│   ├── base.css           # Reset + base typography/accessibility
│   └── styles.css         # Layout/components/responsive rules
├── js/
│   ├── main.js            # Loading curtain, Copper Orbit cursor, nav, smooth scroll, reveals
│   └── welcome-canvas.js  # Dust motes, spotlight + coordinates, constellation lines
└── assets/
    ├── fonts/             # Local font files
    ├── icons/
    │   └── favicon.svg
    └── images/            # Local WebP images used by the site
```

## Run locally

No build tools required.

### Option 1: open directly
- Double-click `index.html`.

### Option 2: VS Code Live Server (recommended)
1. Open the folder in VS Code.
2. Install the **Live Server** extension.
3. Right-click `index.html` → **Open with Live Server**.

### Option 3: simple local server
```bash
python -m http.server 8000
```
Then open `http://localhost:8000`.

## How to edit content

### 1) Text & section content
Edit `index.html`. Sections are clearly labeled with comments:
- `#welcome` (spread) / `#home` = Welcome/Hero
- `#about` = About
- `#learning` = The Exploration Lab
- `#projects` = Projects
- `#connect` = Connect

### 2) Add your real contact links
In the **Connect** section (`index.html`), replace placeholders:

- Email: replace `[your.email@example.com]` with a real `mailto:` link.
- LinkedIn/GitHub/Instagram: replace the placeholder `<span>` items with real `<a>` links.

Example:
```html
<a class="connect__link connect__link--email" href="mailto:you@example.com">you@example.com</a>

<li class="connect__social">
  <a class="connect__link" href="https://www.linkedin.com/in/your-profile" target="_blank" rel="noopener noreferrer">
    <span class="connect__social-name">LinkedIn</span>
    <span class="connect__social-arrow" aria-hidden="true">&nearr;</span>
  </a>
</li>
```

### 3) Add or update projects
Projects live in `index.html` inside `<section id="projects">`. Each project is an `<article class="project">`.

To add a new project:
1. Copy an existing `<article class="project"> ... </article>` block.
2. Update the title, description, contribution, technologies, and links.
3. Add an image in `assets/images/` and replace the placeholder:
```html
<div class="project__media">
  <img src="assets/images/your-project.jpg" alt="Screenshot of Your Project" loading="lazy" decoding="async">
</div>
```

Only add real project details/links you actually have.

### 4) About portrait
The About section displays `assets/images/navya-portrait.jpg` in a vertical 4:5 frame. To change it later, replace that file (keep a 4:5 crop with your face and shoulders near the top), or edit the `<img src="...">` in the About section of `index.html`. If the file is missing, the frame shows a labelled placeholder instead of a broken image.

### 5) Update images
- Store images locally in `assets/images/`.
- Prefer optimized `.webp` files.
- Keep meaningful `alt` text (or `alt=""` only for purely decorative images).
- The Welcome section uses local images so the site works without fragile external image URLs.

### 6) The Welcome screen
- Markup: `#home` in `index.html`, plus the loading curtain (`#curtain`) at the top of `<body>` and the decorative `<canvas id="hero-canvas">` inside the hero.
- Loading curtain: `setupCurtain()` in `js/main.js` runs the 2-second counter, expands ENTER, slides the curtain away and triggers the staggered hero entrance. The ↻ Replay intro button in the nav replays it.
- Canvas: `js/welcome-canvas.js` draws three layers of drifting dust with mouse parallax, a warm spotlight with hairline crosshairs and live X/Y coordinates, and constellation lines between lit motes. It is `pointer-events: none`, pauses off-screen, and is static under `prefers-reduced-motion`.
- Colours live in the welcome-scoped `--w-*` tokens at the top of the Welcome CSS block in `css/styles.css`.
- Without JavaScript the `<noscript>` rule hides the curtain, so the page and navigation remain usable.
- The “Explore my portfolio” button links to `#about`.

### 7) The Copper Orbit cursor
- Markup: `#cursor` at the bottom of `index.html`.
- Styles: search for “CUSTOM CURSOR” in `css/styles.css`.
- Behaviour: `setupCursor()` in `js/main.js`.
- It activates only on precise pointers (`pointer: fine`), is disabled for `prefers-reduced-motion`, never captures clicks (`pointer-events: none`), and leaves the native cursor untouched until it is running.
- To show the “VIEW” label over an image, add `data-cursor="view"`; to make any element expand the ring, add `data-cursor="hover"`.

## Design system (where to change the look)

- **Colors, fonts, spacing, motion tokens:** `css/variables.css` (Modern Atelier palette lives here).
- **Font files/imports:** `css/fonts.css` + `assets/fonts/`.
- **Base/reset/accessibility:** `css/base.css`.
- **Layout/components/responsive rules:** `css/styles.css`.

## Accessibility & behavior notes

- Semantic landmarks (`header`, `main`, `section`, `footer`) and a skip link.
- Keyboard-accessible navigation and visible focus states.
- The loading curtain can be dismissed with ENTER or Escape and is hidden entirely without JavaScript.
- View switching moves focus to the new view and marks inactive views `inert` / `aria-hidden`.
- Smooth scrolling and reveal animations respect `prefers-reduced-motion`; the canvas becomes a still frame and the view sweep is skipped.
- Mobile navigation is keyboard/toggle accessible.
- The custom cursor is pointer-only, click-through, and disabled for reduced motion and touch devices.
- The canvas is decorative (`aria-hidden`), never receives pointer events, and pauses off-screen or when the tab is hidden.

## Image credits / sources

Local editorial images were downloaded from Unsplash (free to use under the Unsplash License) and saved in `assets/images/` as WebP:
- `hero-workspace.webp` (Unsplash `photo-1517694712202-14dd9538aa97`)
- `hero-code.webp` (Unsplash `photo-1555066931-4365d14bab8c`)
- `hero-ai.webp` (Unsplash `photo-1677442136019-21780ecad995`)
- `moodboard-books.webp` (Unsplash `photo-1495446815901-a7297e633e8d`)
- `moodboard-film.webp` (Unsplash `photo-1516035069371-29a1b244cc32`)
- `moodboard-music.webp` (Unsplash `photo-1461360370896-922624d12aa1`)
- `field-ai.webp` (Unsplash `photo-1620712943543-bcc4688e7485`)
- `field-web.webp` (Unsplash `photo-1547658719-da2b51169166`)
- `field-data.webp` (Unsplash `photo-1551288049-bebda4e38f71`)
- `field-cyber.webp` (Unsplash `photo-1550751827-4bd374c3f58b`)

All images are used as editorial/atmospheric visuals, not as personal claims.
