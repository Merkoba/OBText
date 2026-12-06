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
- **Remote Control**: An OBS dock (`control.html`) that shows every OBText source with its slide and on-air state, steps or restarts them, switches decks and pushes messages on air, through OBS's built-in WebSocket server.
- **Restart When Live**: In OBS, a source starts over from slide 1 each time its scene goes on air.
- **Scriptable**: A `window.obtext` API (with live text streaming) for the console, userscripts and extensions.
- **Inline Text Highlights**: Highlight key phrases with instant inline markup (`*cyan*`, `_pink_`, `~green~`).
- **Decks**: Save slideshows (text, theme and settings) under a name and switch between them. Every open copy (tabs, OBS Browser Sources) sees changes as soon as you save.
- **Live Slide Editor**: Built-in glassmorphism dropdown editor with real-time slide count, total runtime estimation, and `localStorage` persistence.
- **Zero Build Tools, Fully Offline**: Pure HTML, CSS, and vanilla JavaScript with native system fonts. No downloads; runs straight from the filesystem or any static web server.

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
3. Leave **Shutdown source when not visible** unchecked. OBText starts over from slide 1 by itself whenever the source goes on air (*Restart when live* in Settings), and the source keeps its open deck and its [remote](#-remote-control-obs-dock) connection.
4. It starts playing as soon as it loads. To open the editor or stop / restart playback, right-click the source in OBS and select **Interact**.
5. Optional: turn on **Transparent background** in Settings so only the text card is drawn over your scene (OBS Browser Sources support transparency; in a normal browser it's shown as a checkerboard). Pick the **Mono** theme too if you want just the text, without the card.
6. Optional: to have a source always open a certain [deck](#-decks), add this line to its **Custom CSS** box (in the Browser Source properties):

   ```css
   :root { --obtext-deck: "intro"; }
   ```

---

## 🗂️ Decks

A **deck** is a saved slideshow: its text plus the theme and every setting (font, loop, pace, transparency…). Prepare several ahead of time (an intro, a "be right back", an outro) and open whichever one you need.

- The bar at the top of the editor has **Decks** (open one), **Save** (<kbd>Ctrl</kbd>+<kbd>S</kbd>), **Save as…**, **Rename** and **Delete**. The editor title shows the open deck, with a pink dot while it has unsaved changes.
- **Scratch** is what you get without a deck open. It works like OBText always has: the text is saved when you apply it and settings save as you change them. While a deck is open, changes to its text, theme and settings only stick when you **Save**.
- **Every open copy shares the decks.** Tabs and OBS Browser Sources all see the same list. When you save a deck, every other copy showing it updates within a moment. If it's playing, the new text shows from the next slide on, so a stream never jumps. A copy with unsaved edits of its own keeps them and shows *Changed elsewhere* instead.
- **Each copy remembers its own open deck** when it reloads. Without OBS Custom CSS, a source that OBS fully restarts (e.g. with *Shutdown source when not visible*) opens Scratch again.
- **Pin a deck to an OBS source** with the Custom CSS line above (`--obtext-deck`). The source opens that deck whenever it starts. You can still switch decks by hand in **Interact**, and that choice sticks until the source fully restarts.

For example, edit the *intro* deck in one source's **Interact** window, press <kbd>Ctrl</kbd>+<kbd>S</kbd>, and another source showing *intro* on air picks it up at its next slide.

> Each browser keeps its own storage: decks made in Firefox or Chrome don't show up in OBS (and vice versa). Make the decks for your stream inside OBS, through **Interact**.

---

## 📡 Remote Control (OBS dock)

`control.html` is a small remote for your OBText sources, meant to sit in OBS as a dock so you never need **Interact** while live. For each OBText page it shows the open deck, the slide counter, the current text and a red **LIVE** badge while the source is on air, with buttons to go back / play or stop / skip / restart and a picker to open another deck. The box at the bottom shows a message right away (like `obtext.show()`) on one page or all of them. Afterwards each page goes back to what it was doing: its playlist carries on, its ended last slide comes back, or a stopped page clears again. Tick **Wait** to keep the message up until you skip it.

It talks to the sources through OBS's built-in WebSocket server, since an OBS dock can't see the sources' storage directly.

1. In OBS, open **Tools → WebSocket Server Settings**, check **Enable WebSocket server** and copy the password (**Show Connect Info**).
2. In any OBText source, right-click → **Interact** → Settings (<kbd>S</kbd>) → **Remote control**: paste the password and turn **OBText Remote** on. Doing it once is enough: every OBText source in OBS shares this setting and connects.
3. Add the remote as a dock: **Docks → Custom Browser Docks**, name it e.g. *OBText* and use `file:///path/to/obtext/control.html` as the URL.
4. Enter the same password in the dock and press **Connect**. It reconnects by itself from then on.

- On Linux under Wayland, OBS hides **Custom Browser Docks**. Start OBS with `QT_QPA_PLATFORM=xcb obs` (XWayland) to get it, or just open `control.html` in a browser window instead: it works the same, since it only needs the WebSocket server.
- The remote also works in a normal browser tab, and it can control OBText tabs open in a browser (turn *Remote control* on in their settings too).
- Several remotes can be open at once.
- The WebSocket password is stored unencrypted in the browser storage of the sources and of the remote.

---

## ✍️ Slide Syntax & Formatting

Open the slide editor with the **Edit slides** button in the top-right dock (or press <kbd>E</kbd>).

### Editor Toolbar
You don't need to remember the syntax; the toolbar writes it for you:

- **Cyan / Pink / Green**: wrap the selection in a highlight (click again to remove it). With nothing selected, inserts a highlighted placeholder to type over. Multi-line selections are wrapped line by line. The buttons are disabled when the selection (or cursor) would cut a word in half, since highlights only work on whole words.
- **Timing**: sets how long the slide under the cursor stays up: *Auto*, *Fixed* seconds, or *Wait* for <kbd>→</kbd>.
- **New slide**: inserts a slide after the one under the cursor, with its own text and timing.
- The right side of the toolbar shows which slide the cursor is in and its timing. Everything the toolbar does can be undone with <kbd>Ctrl</kbd>+<kbd>Z</kbd>.
- **Load demo** (next to *Apply & Play*) restores the built-in demo slideshow, a ~1m40s tour of OBText's features that is also the default script on first run. It's undoable with <kbd>Ctrl</kbd>+<kbd>Z</kbd> until you apply it.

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
| **Settings** | ⚙️ | <kbd>S</kbd> | Theme, font, all caps, loop, manual advance, reading pace, restart when live, transparent background and progress bar (off by default). Remembered between sessions, or saved with the open deck. Also holds the [remote control](#-remote-control-obs-dock) connection |
| **Edit Slides** | 📝 | <kbd>E</kbd> | Opens the dropdown slide editor |
| **Start / Stop** | ▶ / ⏹ | <kbd>Space</kbd> | Starts or halts the presentation (it starts by itself when the page loads) |
| **Next slide** | › | <kbd>→</kbd> / <kbd>PageDown</kbd> | Skips ahead now, or releases a waiting slide |
| **Previous slide** | ‹ | <kbd>←</kbd> / <kbd>PageUp</kbd> | Goes back one slide |
| **Restart** | 🔄 | <kbd>R</kbd> | Restarts presentation from slide 1 |
| **Loop** | — | <kbd>L</kbd> | Toggles loop mode (on by default): after the last slide, playback restarts from slide 1. Turn it off to stop on the last slide, e.g. for a one-off recording (also in Settings) |
| **Theme** | — | <kbd>T</kbd> / <kbd>Shift</kbd>+<kbd>T</kbd> | Cycles themes forward / back (also in Settings) |
| **About** | — | <kbd>I</kbd> | Shows what OBText is and how to use it (also linked from Settings) |
| **Apply & Play** | — | <kbd>Ctrl</kbd> + <kbd>Enter</kbd> | Applies the script (saving it in Scratch), closes the editor and plays it from slide 1 |
| **Save deck** | — | <kbd>Ctrl</kbd> + <kbd>S</kbd> | In the editor: saves the open deck (asks for a name in Scratch) |
| **Close Editor** | ✕ | <kbd>Esc</kbd> | Closes the slide editor |

### Ghost Dock & Mouse Auto-Hide
- **Hidden by default**: The dock only appears while the mouse moves (faint, fully visible on hover). About two seconds after the mouse stops it disappears completely, playing or not, so a capture never shows it.
- **Running**: The mouse cursor hides too, so OBS recordings capture only the animated card.
- **Instant Hide**: Starting playback hides the dock, cursor and any hints instantly (no fade), so a recording that's already rolling never catches them.
- **Load-time hint**: In a normal browser the dock lights up for a few seconds on load to show where the controls are. Inside OBS this is skipped, since it would show on air.

---

## 🧩 Scripting API

OBText exposes `window.obtext` so you can drive it from the browser console, a userscript (Tampermonkey / Violentmonkey) or a browser extension, e.g. to show LLM replies, build results, notifications, or to turn a spare screen into a live display. No server or URL parameters needed.

```js
obtext.show(text, { duration, wait, hold }) // Show now, then go back to what was playing. Queued. Returns a Promise<boolean>
obtext.stream({ wait, hold })            // Live text that types in as it arrives: returns { write, end, cancel, done }
obtext.stream(source, { wait })          // Same, fed from a ReadableStream (e.g. a fetch body) or async iterable
obtext.set_script(text, { play, save })  // Replace the playlist (play defaults to true; save stores it in the open deck or Scratch)
obtext.get_script()
obtext.decks() / obtext.deck()           // Saved deck names / the open one (null = Scratch)
obtext.open_deck(name)                   // Open a saved deck (null = Scratch); unsaved edits are dropped
obtext.save_deck(name?)                  // Save text, theme and settings as a deck (default: the open one)
obtext.play() / obtext.stop() / obtext.restart()
obtext.next() / obtext.prev()            // Step slides; next() also releases a waiting slide
obtext.set_theme(id) / obtext.themes()   // neon, sunset, aurora, terminal, paper, mono
obtext.set(name, value) / obtext.get(name)
                                         // loop, manual, pace ("relaxed" | "normal" | "quick"), progress, transparent,
                                         // font, uppercase, live_restart
obtext.fonts()                           // sans, sans-light, rounded, serif, condensed, mono
obtext.state()                           // { running, waiting, done, streaming, interrupting, queued, index, count, theme, deck, settings }
obtext.on(event, fn)                     // "slide" | "end" | "state" | "deck"; returns an unsubscribe function
obtext.help()                            // Prints this summary in the console
```

- `show(text, { duration })` overrides every slide's time (ms); `{ wait: true }` makes them wait for `next()` instead.
- After a message the page goes back to what it was doing: a playing playlist resumes on the slide it was on, an ended one shows its last slide again, and a stopped page clears. `{ hold: true }` keeps the last message slide up instead when nothing was playing (handy for a spare screen used as a live display).
- Separators with timing (`--- 5s`, `--- wait`) work in `show()` and `set_script()` too.

### Streaming (LLMs and other live text)

`obtext.stream()` shows text **while it's still arriving**: new characters type in, already shown ones stay put. Long output pages itself at sentence breaks (about 200 characters per page), a `---` line forces a new page, and each finished page stays up long enough to read before the next one. After `end()`, the last page shows for its reading time and the page goes back to what it was doing, like after `show()` (or, with `{ wait: true }`, it waits for `next()` first). `{ hold }` works the same as in `show()`.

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

Streams are queued with `show()` messages and are cancelled by `stop()`, `play()` or `s.cancel()`.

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
| **Sans** (default) | The system UI font, heavy: San Francisco (macOS / iOS), Segoe UI (Windows), Roboto / Cantarell / Noto (Linux) |
| **Sans Light** | The system UI font at a light weight, airy |
| **Rounded** | SF Pro Rounded on Apple, Arial Rounded MT Bold elsewhere, else the system sans |
| **Serif** | New York / Georgia / Cambria / DejaVu Serif, editorial |
| **Condensed** | Impact / Arial Narrow / Liberation Sans Narrow, tall and punchy (great for video titles) |
| **Mono** | SF Mono / Cascadia / Consolas / DejaVu Sans Mono, code / terminal |

All fonts are **native system fonts**: nothing is downloaded, so OBText works fully offline and loads instantly. The exact face depends on the OS, and a font a system doesn't have falls back to the next one in its list.

Text is shown exactly as you typed it; turn on **All caps** in Settings to uppercase everything (pairs nicely with **Condensed**).

Each font is a `[data-font="..."]` block in `style.css` with its own weight, letter spacing and size; register new ones in `FONTS` in `js/config.js`.

### Default theme details

- **Stage Card**: Glassmorphism container with backdrop blur, deep shadow, and alternating phase accent colors per slide (cyan / pink themes).
- **Typography**: Display text uses the font chosen in Settings (see Fonts); the interface uses the system UI font, and the script editor the system monospace font.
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
├── control.html         # OBText Remote (OBS dock): controls OBText pages through OBS's WebSocket server
├── style.css            # Themes, fonts, animations, dock, modals and responsive styles
├── control.css          # OBText Remote styles
├── favicon.svg          # Tab icon
├── js/
│   ├── config.js        # Constants: timing, themes, fonts, settings, markup rules
│   ├── state.js         # DOM element lookups and shared mutable state
│   ├── utils.js         # Character splitting, tracked timeouts, storage, particles
│   ├── obsws.js         # Minimal obs-websocket client (handshake, SHA-256 auth, custom events)
│   ├── parse.js         # Script parsing: separators / timing, highlights, durations
│   ├── render.js        # Slide DOM, character in / out animation, progress bar
│   ├── playback.js      # Slide flow, next / prev, interrupts, play / stop / pause, dock UI
│   ├── stream.js        # obtext.stream(): live typed text with automatic paging
│   ├── settings.js      # Settings plus theme and font pickers
│   ├── modals.js        # Editor / settings / info modals, Apply
│   ├── decks.js         # Saved decks: save / open / rename / delete, live sync, OBS pinning
│   ├── editor_tools.js  # Editor toolbar and the new-slide / timing popover
│   ├── remote.js        # Remote control, page side: status reports and commands
│   ├── obs.js           # OBS source events: restart when live, on-air state
│   ├── control.js       # OBText Remote (control.html only)
│   ├── input.js         # Load intro, cursor hiding, keyboard shortcuts
│   ├── api.js           # window.obtext
│   └── main.js          # Wiring and startup (loads last)
└── README.md            # Documentation
```

The scripts are plain `<script>` tags sharing one global scope rather than ES modules, because browsers block modules on `file://` and OBText is meant to run straight from disk. Load order matters: `config.js` / `state.js` first, `main.js` last.

---

## 📄 License

Copyright © Merkoba. Licensed under the [GNU General Public License v3.0](LICENSE). You are free to use, modify and redistribute it; derivative works must also be released under GPLv3.
