// OBText: Constants: storage keys, timing, themes, fonts, settings and markup rules

// ---------- Config ----------

let STORAGE_KEY = `obtext_script`
let THEME_KEY = `obtext_theme`
let DECK_PREFIX = `obtext_deck:`
let DECK_SESSION_KEY = `obtext_open_deck`
let DECK_PIN_SEEN_KEY = `obtext_pin_seen`
let DECK_PIN_VAR = `--obtext-deck`
let DECK_NAME_MAX = 40
let DECK_SYNC_DELAY = 300
let API_VERSION = `1`
let SLIDE_IN_DELAY = 60
let APPLY_START_DELAY = 800
let INTRO_DURATION = 5000
let CURSOR_IDLE_DELAY = 1800
let MIN_SLIDE_MS = 300
let STREAM_PAGE_CHARS = 200
let STREAM_STAGGER = 16
let STREAM_MIN_HOLD = 1500

// Remote control through OBS's WebSocket server (obs-websocket v5): connection settings are
// shared by every page that shares storage (all OBText sources in OBS, or tabs of one browser)
let REMOTE_KEY = `obtext_remote`
let REMOTE_URL_KEY = `obtext_remote_url`
let REMOTE_PASSWORD_KEY = `obtext_remote_password`
let REMOTE_DEFAULT_URL = `ws://127.0.0.1:4455`
let REMOTE_APP = `obtext`
let REMOTE_HEARTBEAT = 5000
let REMOTE_STALE = 12000
let REMOTE_STATUS_DELAY = 60
let REMOTE_RETRY_MIN = 2000
let REMOTE_RETRY_MAX = 30000
let OBS_WS_SUBPROTOCOL = `obswebsocket.json`
let OBS_WS_RPC_VERSION = 1
let OBS_WS_EVENTS_GENERAL = 1
let OBS_WS_AUTH_FAILED = 4009

// Visuals live in style.css under [data-theme="id"]; swatch is only for the settings preview
let THEMES = [
  { id: `neon`, name: `Neon`, desc: `Cyber glow, 3D flips`, swatch: [`#07070c`, `#00e5ff`, `#00ff88`, `#ff007f`] },
  { id: `sunset`, name: `Sunset`, desc: `Synthwave orange & magenta`, swatch: [`#14021f`, `#ffb347`, `#ff2a6d`, `#05d9e8`] },
  { id: `aurora`, name: `Aurora`, desc: `Soft light, slow focus`, swatch: [`#030712`, `#5eead4`, `#818cf8`, `#f472b6`] },
  { id: `terminal`, name: `Terminal`, desc: `Phosphor typewriter`, swatch: [`#010702`, `#a8ffbf`, `#ffb000`, `#3cf0ff`] },
  { id: `paper`, name: `Paper`, desc: `Light, warm paper`, swatch: [`#f3ede2`, `#1f1a14`, `#c84b31`, `#2a4b7c`] },
  { id: `mono`, name: `Mono`, desc: `Minimal, no backdrop`, swatch: [`#000000`, `#f5f5f5`, `#4d9fff`, `#ffd23f`] }
]

// Display fonts (native system stacks, no downloads), independent of the theme.
// The font stacks live in style.css under [data-font="id"]
let FONTS = [
  { id: `sans`, name: `Sans`, weight: 800 },
  { id: `sans-light`, name: `Sans Light`, weight: 300 },
  { id: `rounded`, name: `Rounded`, weight: 800 },
  { id: `serif`, name: `Serif`, weight: 700 },
  { id: `condensed`, name: `Condensed`, weight: 400 },
  { id: `mono`, name: `Mono`, weight: 600 }
]

// Reading-time multipliers for the "Reading pace" setting (reveal speed is unaffected)
let PACES = {
  relaxed: 1.4,
  normal: 1,
  quick: 0.7
}

// Persisted settings: name -> { storage key, default }
let SETTINGS = {
  loop: { key: `obtext_loop`, value: true },
  progress: { key: `obtext_progress`, value: false },
  pace: { key: `obtext_pace`, value: `normal` },
  font: { key: `obtext_font`, value: `sans` },
  uppercase: { key: `obtext_uppercase`, value: false },
  manual: { key: `obtext_manual`, value: false },
  transparent: { key: `obtext_transparent`, value: false },
  live_restart: { key: `obtext_live_restart`, value: true }
}

// The built-in demo slideshow: shown on first run and restorable with the editor's "Load demo" button
let DEFAULT_SCRIPT = `Meet *OBText*
--- 3s
Animated ~text slides~
for your _videos_ and _streams_
---
You write *plain text*
It does the ~animation~
---
No video editor
No keyframes
No ~install~
---
Just open *index.html*
in any browser
---
Made for _OBS_, _YouTube_ demos
and ~screen recordings~
---
Three dashes
start a *new slide*
---
Highlight words in
*cyan*, _pink_ or ~green~
---
Each slide stays up
just long enough to *read it*
---
Or give it an *exact time*
This one lasts ~two seconds~
--- 2s
This slide *waits for you*
Press ~→~ to continue
--- wait
Arrow keys step through slides
Presenter _clickers_ work too
---
Turn on *Manual advance*
to match every slide to your ~voice~
---
The editor has a *toolbar*
for highlights, timing and ~new slides~
---
Six *themes*
_Neon_ · _Sunset_ · _Aurora_ · _Terminal_ · _Paper_ · _Mono_
---
Six ~fonts~
that mix with *any theme*
---
*Loop* it, change the _reading pace_
or switch to ~all caps~
---
*Transparent background*
puts the text right over your ~video~
---
The controls and cursor
*vanish* while it plays
---
Works fully *offline*
no downloads, no ~accounts~
---
It's also *scriptable*
---
Send text from the _console_
a ~userscript~ or an *extension*
---
Show *notifications*
_build results_ or ~LLM replies~
---
Stream text in
*as it arrives*
---
Free and open source
~GPLv3~
---
Now go make something *cool* ✨`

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
