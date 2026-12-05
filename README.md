# OBText ✨

> **Cinematic, animated text slides designed for OBS Studio and product showcases.**

OBText turns plain text into smooth, cyber-aesthetic kinetic typography with 3D character reveals, neon highlights, ambient lighting, and particle effects. Built specifically for explainer videos, feature announcements, live streams, and video demos where text presentation needs to look premium without editing software keyframing.

---

![](input.png)

![](demo.webp)

---

## 🌟 Highlights

- **OBS-Optimized Clean Capture**: Minimalist, ghosted control dock that auto-hides entirely during playback alongside the mouse cursor.
- **Configurable Slides via `---`**: Easily separate slides with markdown-style horizontal rules (`---`). Multi-line slides are fully supported.
- **Smart Reading Duration**: Slide display durations automatically scale based on character and word counts with smooth acceleration for longer passages.
- **Inline Text Highlights**: Highlight key phrases with instant inline markup (`*cyan*`, `_pink_`, `~green~`).
- **Live Slide Editor**: Built-in glassmorphism dropdown editor with real-time slide count, total runtime estimation, and `localStorage` persistence.
- **Zero Build Tools**: Pure HTML, CSS, and vanilla JavaScript—runs straight from the filesystem or any static web server.

---

## 🚀 Quick Start

### 1. Open Locally
Simply open [`index.html`](file:///mnt/struct_1/code/obtext/index.html) in any modern web browser (Chrome, Firefox, Edge, Safari):

```bash
# Optional: serve locally with any static server
python3 -m http.server 8080
```

### 2. Add to OBS Studio
1. In OBS Studio, add a new **Browser Source**.
2. Point it to your local file path (or `http://localhost:8080/index.html`):
   - **URL / Path**: `file:///path/to/obtext/index.html`
   - **Width**: `1920` (or `1280` depending on your canvas)
   - **Height**: `1080` (or `720`)
   - **FPS**: `60`
3. Check **Shutdown source when not visible** (recommended).
4. Interact with the source by right-clicking it in OBS and selecting **Interact** to open the editor or start/stop playback.

---

## ✍️ Slide Syntax & Formatting

Open the slide editor by hovering over the top-right corner dock and clicking the **Script Editor** button (or press <kbd>E</kbd>).

### Slide Separation
Separate each slide using three or more dashes (`---`):

```text
Welcome to the product demo
---
Built for high-impact presentations
---
This slide has
two stacked lines!
```

### Inline Highlights
Add vibrant neon gradients and glows to words or phrases:

| Markup | Highlight Effect | CSS Class |
| :--- | :--- | :--- |
| `*text*` | Neon Cyan to Purple gradient glow | `highlight-cyan` |
| `_text_` | Hot Pink to Purple gradient glow | `highlight-pink` |
| `~text~` | Electric Green to Cyan gradient glow | `highlight-green` |

#### Highlight Example:

```text
Use the *container buttons* on the _favorites bar_ of ~Grasshopper~
---
Handle _multiple accounts_ in the *same browser session*
---
Deploy instantly with ~zero downtime~
```

> **Note**: Punctuation right outside highlights (e.g. `*Grasshopper*!`) stays attached cleanly, and snake_case variable names (`my_var_name`) won't trigger unwanted formatting.

---

## ⏱️ Smart Timing System

Instead of rigid fixed delays, OBText calculates display times adaptively:

$$\text{Duration} = \text{Reveal Stagger Time} + \text{Base Read (600ms)} + (\text{Word Count} \times \text{220ms}) + (\text{Extra Lines} \times \text{250ms})$$

- **Short titles** transition promptly without awkward pauses.
- **Longer descriptions** linger long enough for viewers to comfortably read.
- **Dynamic Reveal Stagger**: Character animation speeds dynamically cap on longer sentences (max ~1.5s in, ~0.7s out) to maintain video momentum.
- **Bounded**: Clamped between a minimum of `2.2s` and a maximum of `15.0s`.

*All timing parameters can be customized directly in [`base.js`](file:///mnt/struct_1/code/obtext/base.js) under the `TIMING` object.*

---

## 🎮 Controls & Shortcuts

The subtle control dock lives in the **top-right corner**:

| Action | Dock Icon | Shortcut | Description |
| :--- | :---: | :---: | :--- |
| **Settings** | ⚙️ | <kbd>S</kbd> | Theme, font, all caps, loop, reading pace, progress bar and focus-pausing (all remembered between sessions) |
| **Edit Slides** | 📝 | <kbd>E</kbd> | Opens the dropdown slide editor |
| **Start / Stop** | ▶ / ⏹ | <kbd>Space</kbd> | Starts or halts the presentation |
| **Restart** | 🔄 | <kbd>R</kbd> | Restarts presentation from slide 1 |
| **Loop** | — | <kbd>L</kbd> | Toggles loop mode: after the last slide, playback restarts from slide 1 (also in Settings) |
| **Theme** | — | <kbd>T</kbd> / <kbd>Shift</kbd>+<kbd>T</kbd> | Cycles themes forward / back (also in Settings) |
| **About** | — | <kbd>I</kbd> | Shows what OBText is and how to use it (also linked from Settings) |
| **Apply & Play** | — | <kbd>Ctrl</kbd> + <kbd>Enter</kbd> | Saves the script, closes the editor and plays it from slide 1 |
| **Close Editor** | ✕ | <kbd>Esc</kbd> | Closes the slide editor |

### Ghost Dock & Mouse Auto-Hide
- **Idle**: The dock sits at a faint, non-intrusive 14% opacity.
- **Running**: The dock and mouse cursor fade to **0% opacity** so OBS recordings capture only the animated card.
- **Waking Dock**: Moving the mouse during playback momentarily reveals the dock at low opacity so you can pause or restart on demand.
- **Instant Hide**: Starting playback hides the dock, cursor and any hints instantly (no fade), so a recording that's already rolling never catches them.
- **Auto-Pause**: When the tab is hidden or the window loses focus, the current slide plays to the end and then holds, fully shown; playback continues when you come back. Turn off *Pause when window loses focus* in Settings to only hold when the tab is hidden (recommended for OBS Browser Sources, which lose focus after closing *Interact*).

---

## 🧩 Scripting API

OBText exposes `window.obtext` so you can drive it from the browser console, a userscript (Tampermonkey / Violentmonkey) or a browser extension, e.g. to show LLM replies, build results, notifications, or to turn a spare screen into a live display. No server or URL parameters needed.

```js
obtext.show(text, { duration })          // Show now; interrupts the playlist, which resumes after. Queued. Returns a Promise<boolean>
obtext.set_script(text, { play, save })  // Replace the playlist (play defaults to true; save persists it across reloads)
obtext.get_script()
obtext.play() / obtext.stop() / obtext.restart()
obtext.set_theme(id) / obtext.themes()   // neon, sunset, aurora, terminal, paper, mono
obtext.set(name, value) / obtext.get(name)   // loop, pace ("relaxed" | "normal" | "quick"), progress, pause_on_blur, font, uppercase
obtext.fonts()                           // outfit, outfit-light, grotesk, syne, bebas, serif, mono
obtext.state()                           // { running, paused, done, interrupting, queued, index, count, theme, settings }
obtext.on(event, fn)                     // "slide" | "end" | "state"; returns an unsubscribe function
obtext.help()                            // Prints this summary in the console
```

`show()` messages always play through, even when the page is unfocused or hidden (e.g. while you're typing in the devtools console); the focus-pause setting only applies to the playlist.

Text uses the same syntax as the editor (`---` between slides, `*cyan*` `_pink_` `~green~`). Errors (unknown theme / setting) throw with the list of valid values. A `obtext:ready` window event fires once the API is available.

Example userscript that runs on the OBText page and announces the time every minute:

```js
// ==UserScript==
// @name   OBText clock
// @match  file:///*/obtext/index.html
// ==/UserScript==

setInterval(() => {
  obtext.show(`It's *${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}*`)
}, 60000)
```

---

## 🎨 Visual Architecture & Styling

### Themes
Pick a theme in Settings (⚙️ in the dock, or <kbd>S</kbd>), or press <kbd>T</kbd> to cycle:

| Theme | Look | Animation |
| :--- | :--- | :--- |
| **Neon** | Cyber glow, cyan / pink / green neon | 3D character flips with blur |
| **Sunset** | Synthwave orange & magenta | Springy skewed rise |
| **Aurora** | Soft teal / violet light | Slow defocus-to-sharp |
| **Terminal** | Green phosphor, heavy scanlines, blinking caret | Typewriter snap-in |
| **Paper** | Light, warm paper | Gentle fade-up |
| **Mono** | Pure black, no backdrop (great for chroma / overlays) | Clean slide-up |

Each theme is a block of CSS variables under `[data-theme="..."]` in `style.css` (colours, stage, highlights and the character in/out motion). To add one, copy a block, then register it in the `THEMES` list in `base.js`.

### Fonts
The display font is picked separately in Settings, so any font works with any theme:

| Font | Face |
| :--- | :--- |
| **Outfit** (default) | [Outfit](https://fonts.google.com/specimen/Outfit) 800, geometric and heavy |
| **Outfit Light** | Outfit 300, airy |
| **Grotesk** | [Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk) 700, tight and technical |
| **Syne** | [Syne](https://fonts.google.com/specimen/Syne) 800, wide display |
| **Bebas** | [Bebas Neue](https://fonts.google.com/specimen/Bebas+Neue), condensed caps (great for video titles) |
| **Serif** | [Fraunces](https://fonts.google.com/specimen/Fraunces) 700, editorial |
| **Mono** | [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono) 500, code / terminal |

Text is shown exactly as you typed it; turn on **All caps** in Settings to uppercase everything (Bebas is a caps-only face, so it always looks uppercase).

Each font is a `[data-font="..."]` block in `style.css` with its own weight, letter spacing and size; register new ones in `FONTS` in `base.js`.

### Default theme details

- **Stage Card**: Glassmorphism container with backdrop blur, deep shadow, and alternating phase accent colors per slide (cyan / pink themes).
- **Typography**: Display text uses the font chosen in Settings (see Fonts); the UI uses:
  - Accents & Status: **[Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk)**
  - Script Editor: **[JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono)**
- **Atmosphere**:
  - 3 floating radial gradient orbs
  - Perspective-tilted infinite moving cyber grid
  - Floating ambient particles
  - Vintage scanlines and edge vignette

---

## 🛠️ Project Structure

```text
obtext/
├── index.html      # Stage, overlays, dock navigation & modal editor markup
├── style.css      # Cyberpunk visual system, animations, and responsive styles
├── base.js        # Script parser, timing engine, animation runner & state management
├── favicon.svg    # Tab icon
└── README.md      # Documentation
```

---

## 📄 License

Copyright © Merkoba. Licensed under the [GNU General Public License v3.0](LICENSE). You are free to use, modify and redistribute it; derivative works must also be released under GPLv3.
