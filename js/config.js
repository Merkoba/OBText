// OBText: Constants: storage keys, timing, themes, fonts, settings and markup rules

// ---------- Config ----------

let STORAGE_KEY = `obtext_script`
let THEME_KEY = `obtext_theme`
let API_VERSION = `1`
let SLIDE_IN_DELAY = 60
let APPLY_START_DELAY = 800
let INTRO_DURATION = 5000
let CURSOR_IDLE_DELAY = 1800
let MIN_SLIDE_MS = 300
let STREAM_PAGE_CHARS = 200
let STREAM_STAGGER = 16
let STREAM_MIN_HOLD = 1500

// Visuals live in style.css under [data-theme="id"]; swatch is only for the settings preview
let THEMES = [
  { id: `neon`, name: `Neon`, desc: `Cyber glow, 3D flips`, swatch: [`#07070c`, `#00e5ff`, `#00ff88`, `#ff007f`] },
  { id: `sunset`, name: `Sunset`, desc: `Synthwave orange & magenta`, swatch: [`#14021f`, `#ffb347`, `#ff2a6d`, `#05d9e8`] },
  { id: `aurora`, name: `Aurora`, desc: `Soft light, slow focus`, swatch: [`#030712`, `#5eead4`, `#818cf8`, `#f472b6`] },
  { id: `terminal`, name: `Terminal`, desc: `Phosphor typewriter`, swatch: [`#010702`, `#a8ffbf`, `#ffb000`, `#3cf0ff`] },
  { id: `paper`, name: `Paper`, desc: `Light, warm paper`, swatch: [`#f3ede2`, `#1f1a14`, `#c84b31`, `#2a4b7c`] },
  { id: `mono`, name: `Mono`, desc: `Minimal, no backdrop`, swatch: [`#000000`, `#f5f5f5`, `#4d9fff`, `#ffd23f`] }
]

// Display fonts, independent of the theme; the CSS lives under [data-font="id"]
let FONTS = [
  { id: `outfit`, name: `Outfit`, family: `'Outfit', sans-serif`, weight: 800 },
  { id: `outfit-light`, name: `Outfit Light`, family: `'Outfit', sans-serif`, weight: 300 },
  { id: `grotesk`, name: `Grotesk`, family: `'Space Grotesk', sans-serif`, weight: 700 },
  { id: `syne`, name: `Syne`, family: `'Syne', sans-serif`, weight: 800 },
  { id: `bebas`, name: `Bebas`, family: `'Bebas Neue', sans-serif`, weight: 400 },
  { id: `serif`, name: `Serif`, family: `'Fraunces', Georgia, serif`, weight: 700 },
  { id: `mono`, name: `Mono`, family: `'JetBrains Mono', monospace`, weight: 500 }
]

// Reading-time multipliers for the "Reading pace" setting (reveal speed is unaffected)
let PACES = {
  relaxed: 1.4,
  normal: 1,
  quick: 0.7
}

// Persisted settings: name -> { storage key, default }
let SETTINGS = {
  loop: { key: `obtext_loop`, value: false },
  pause_on_blur: { key: `obtext_pause_blur`, value: true },
  progress: { key: `obtext_progress`, value: true },
  pace: { key: `obtext_pace`, value: `normal` },
  font: { key: `obtext_font`, value: `outfit` },
  uppercase: { key: `obtext_uppercase`, value: false },
  manual: { key: `obtext_manual`, value: false },
  transparent: { key: `obtext_transparent`, value: false }
}

let DEFAULT_SCRIPT = `Use the *container buttons* on the _favorites bar_ of ~Grasshopper~
---
You can use this to handle _multiple accounts_ in the *same website*`

// Inline markup -> highlight classes
let HIGHLIGHT_CLASSES = {
  "*": `highlight-cyan`,
  "_": `highlight-pink`,
  "~": `highlight-green`
}

// A marker pair (*x*, _x_, ~x~) around whole words only: markers can't touch a letter / digit
// on the outside, so wh~aaa~t, snake_case_names and a*b*c stay plain (Unicode-aware, so café counts)
let MARKUP_REGEX = /(?<![\p{L}\p{N}_*~])([*_~])(?!\s)(.+?)(?<!\s)\1(?![\p{L}\p{N}_*~])/gu

// A letter, digit or underscore: what highlight markers must not touch on the outside
let WORD_CHAR_REGEX = /[\p{L}\p{N}_]/u

// A slide separator line: 3+ dashes, optionally followed by the timing of the slide above
// ("--- 5s", "--- 2.5s" or "--- wait"). Anything else after the dashes keeps it a text line.
// "hold" is still accepted as an old spelling of "wait".
let SEPARATOR_REGEX = /^[ \t]*-{3,}(?:[ \t]+(wait|hold|\d+(?:\.\d+)?s))?[ \t]*$/m
let SEPARATOR_REGEX_ALL = new RegExp(SEPARATOR_REGEX.source, `gm`)

// Smart timing knobs (ms)
let TIMING = {
  min: 2200,
  max: 15000,
  base_read: 600,
  per_word: 220,
  per_extra_line: 250,
  reveal_tail: 650
}
