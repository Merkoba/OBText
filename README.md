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
- **Smart or Manual Timing**: Durations scale with the amount of text, or set them per slide (`--- 5s`), or make slides wait for <kbd>→</kbd> / a presenter clicker (`--- wait`, or *Manual advance* for all).
- **Editor Toolbar**: Highlight, timing and new-slide buttons, so you never have to remember the syntax.
- **Transparent Background**: Float just the text over your video in an OBS Browser Source.
- **Scriptable**: A `window.obtext` API (with live text streaming) for the console, userscripts and extensions.
- **Inline Text Highlights**: Highlight key phrases with instant inline markup (`*cyan*`, `_pink_`, `~green~`).
- **Live Slide Editor**: Built-in glassmorphism dropdown editor with real-time slide count, total runtime estimation, and `localStorage` persistence.
- **Zero Build Tools**: Pure HTML, CSS, and vanilla JavaScript—runs straight from the filesystem or any static web server.

---

## 🚀 Quick Start

### 1. Open Locally
Simply open [`index.html`](index.html) in any modern web browser (Chrome, Firefox, Edge, Safari):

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
5. Optional: turn on **Transparent background** in Settings so only the text card is drawn over your scene (OBS Browser Sources support transparency; in a normal browser it's shown as a checkerboard). Pick the **Mono** theme too if you want just the text, without the card.
6. Recommended: turn off **Pause when window loses focus** in Settings, since a Browser Source loses focus after you close *Interact*.

---

## ✍️ Slide Syntax & Formatting

Open the slide editor with the **Edit slides** button in the top-right dock (or press <kbd>E</kbd>).

### Editor Toolbar
You don't need to remember the syntax; the toolbar writes it for you:

- **Cyan / Pink / Green**: wrap the selection in a highlight (click again to remove it). With nothing selected, inserts a highlighted placeholder to type over. Multi-line selections are wrapped line by line. The buttons are disabled when the selection (or cursor) would cut a word in half, since highlights only work on whole words.
- **Timing**: sets how long the slide under the cursor stays up: *Auto*, *Fixed* seconds, or *Wait* for <kbd>→</kbd>.
- **New slide**: inserts a slide after the one under the cursor, with its own text and timing.
- The right side of the toolbar shows which slide the cursor is in and its timing. Everything the toolbar does can be undone with <kbd>Ctrl</kbd>+<kbd>Z</kbd>.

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

### Slide Timing
A separator can carry the timing of the slide **above** it:

```text
Welcome to the product demo
--- 3s
This part needs time to sink in
--- wait
Thanks for watching!
```

| Separator | Slide above it… |
| :--- | :--- |
| `---` | uses automatic timing (see Smart Timing below) |
| `--- 5s` / `--- 2.5s` | stays up exactly that many seconds |
| `--- wait` | stays up until you press <kbd>→</kbd> (or a clicker / `obtext.next()`) |

To time the **last** slide, end the script with a separator (e.g. a final `--- 4s`). The older spelling `--- hold` still works as an alias for `--- wait`. Anything else after the dashes (like `--- note`) is treated as normal text, not a separator.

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

> **Note**: Highlights work on **whole words only**: a marker can't touch a letter or digit on the outside, so `wh~aaa~t`, `x*y*z` and snake_case names (`my_var_name`) stay plain text. Punctuation right outside a highlight (e.g. `*Grasshopper*!`) is fine and stays attached to the word.

---

## ⏱️ Smart Timing System

Instead of rigid fixed delays, OBText calculates display times adaptively:

$$\text{Duration} = \text{Reveal Stagger Time} + \text{Base Read (600ms)} + (\text{Word Count} \times \text{220ms}) + (\text{Extra Lines} \times \text{250ms})$$

- **Short titles** transition promptly without awkward pauses.
- **Longer descriptions** linger long enough for viewers to comfortably read.
- **Dynamic Reveal Stagger**: Character animation speeds dynamically cap on longer sentences (max ~1.5s in, ~0.7s out) to maintain video momentum.
- **Bounded**: Clamped between a minimum of `2.2s` and a maximum of `15.0s`.

*All timing parameters can be customized directly in [`js/config.js`](js/config.js) under the `TIMING` object. Per-slide `--- 5s` / `--- wait` separators override the automatic duration.*

### Manual Control
- <kbd>→</kbd> / <kbd>PageDown</kbd> (or the **›** dock button) skips to the next slide right away, or releases a waiting slide. When stopped, it starts playback.
- <kbd>←</kbd> / <kbd>PageUp</kbd> (or **‹**) goes back one slide.
- Presenter clickers send <kbd>PageDown</kbd> / <kbd>PageUp</kbd>, so they work out of the box.
- **Manual advance** (Settings) makes every slide wait for <kbd>→</kbd>, which is handy for syncing slides with narration. The dock's status dot turns purple while a slide is waiting.

---

## 🎮 Controls & Shortcuts

The subtle control dock lives in the **top-right corner**:

| Action | Dock Icon | Shortcut | Description |
| :--- | :---: | :---: | :--- |
| **Settings** | ⚙️ | <kbd>S</kbd> | Theme, font, all caps, loop, manual advance, reading pace, focus-pausing, transparent background and progress bar (all remembered between sessions) |
| **Edit Slides** | 📝 | <kbd>E</kbd> | Opens the dropdown slide editor |
| **Start / Stop** | ▶ / ⏹ | <kbd>Space</kbd> | Starts or halts the presentation |
| **Next slide** | › | <kbd>→</kbd> / <kbd>PageDown</kbd> | Skips ahead now, or releases a waiting slide |
| **Previous slide** | ‹ | <kbd>←</kbd> / <kbd>PageUp</kbd> | Goes back one slide |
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
obtext.show(text, { duration, wait })    // Show now; interrupts the playlist, which resumes after. Queued. Returns a Promise<boolean>
obtext.stream({ wait })                  // Live text that types in as it arrives: returns { write, end, cancel, done }
obtext.stream(source, { wait })          // Same, fed from a ReadableStream (e.g. a fetch body) or async iterable
obtext.set_script(text, { play, save })  // Replace the playlist (play defaults to true; save persists it across reloads)
obtext.get_script()
obtext.play() / obtext.stop() / obtext.restart()
obtext.next() / obtext.prev()            // Step slides; next() also releases a waiting slide
obtext.set_theme(id) / obtext.themes()   // neon, sunset, aurora, terminal, paper, mono
obtext.set(name, value) / obtext.get(name)
                                         // loop, manual, pace ("relaxed" | "normal" | "quick"), progress, transparent,
                                         // pause_on_blur, font, uppercase
obtext.fonts()                           // outfit, outfit-light, grotesk, syne, bebas, serif, mono
obtext.state()                           // { running, paused, waiting, done, streaming, interrupting, queued, index, count, theme, settings }
obtext.on(event, fn)                     // "slide" | "end" | "state"; returns an unsubscribe function
obtext.help()                            // Prints this summary in the console
```

- `show(text, { duration })` overrides every slide's time (ms); `{ wait: true }` makes them wait for `next()` instead.
- Separators with timing (`--- 5s`, `--- wait`) work in `show()` and `set_script()` too.

### Streaming (LLMs and other live text)

`obtext.stream()` shows text **while it's still arriving**: new characters type in, already shown ones stay put. Long output pages itself at sentence breaks (about 200 characters per page), a `---` line forces a new page, and each finished page stays up long enough to read before the next one. After `end()`, the last page shows for its reading time and the playlist resumes (or, with `{ wait: true }`, it waits for `next()`).

```js
// Write chunks yourself (e.g. tokens from an LLM SDK)
let s = obtext.stream()
s.write("Thinking about ")
s.write("*your question*...")
s.end()
await s.done            // true once fully shown, false if cancelled / stopped

// Or hand it a stream directly
let res = await fetch("http://localhost:8080/some-text-endpoint")
obtext.stream(res.body)
```

Streams are queued with `show()` messages, never wait for focus, and are cancelled by `stop()`, `play()` or `s.cancel()`.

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

Each theme is a block of CSS variables under `[data-theme="..."]` in `style.css` (colours, stage, highlights and the character in/out motion). To add one, copy a block, then register it in the `THEMES` list in `js/config.js`.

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

Each font is a `[data-font="..."]` block in `style.css` with its own weight, letter spacing and size; register new ones in `FONTS` in `js/config.js`.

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
├── index.html           # Stage, dock, editor / settings / info markup; loads the scripts in order
├── style.css            # Themes, fonts, animations, dock, modals and responsive styles
├── favicon.svg          # Tab icon
├── js/
│   ├── config.js        # Constants: timing, themes, fonts, settings, markup rules
│   ├── state.js         # DOM element lookups and shared mutable state
│   ├── utils.js         # Character splitting, tracked timeouts, storage, particles
│   ├── parse.js         # Script parsing: separators / timing, highlights, durations
│   ├── render.js        # Slide DOM, character in / out animation, progress bar
│   ├── playback.js      # Slide flow, next / prev, interrupts, play / stop / pause, dock UI
│   ├── stream.js        # obtext.stream(): live typed text with automatic paging
│   ├── settings.js      # Settings plus theme and font pickers
│   ├── modals.js        # Editor / settings / info modals, Apply
│   ├── editor_tools.js  # Editor toolbar and the new-slide / timing popover
│   ├── input.js         # Load intro, cursor hiding, keyboard shortcuts
│   ├── api.js           # window.obtext
│   └── main.js          # Wiring and startup (loads last)
└── README.md            # Documentation
```

The scripts are plain `<script>` tags sharing one global scope rather than ES modules, because browsers block modules on `file://` and OBText is meant to run straight from disk. Load order matters: `config.js` / `state.js` first, `main.js` last.

---

## 📄 License

Copyright © Merkoba. Licensed under the [GNU General Public License v3.0](LICENSE). You are free to use, modify and redistribute it; derivative works must also be released under GPLv3.
