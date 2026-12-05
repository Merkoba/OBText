// ---------- Config ----------

let STORAGE_KEY = `obtext_script`
let THEME_KEY = `obtext_theme`
let SLIDE_IN_DELAY = 60
let APPLY_START_DELAY = 800
let INTRO_DURATION = 5000
let CURSOR_IDLE_DELAY = 1800

// Visuals live in style.css under [data-theme="id"]; swatch is only for the settings preview
let THEMES = [
  { id: `neon`, name: `Neon`, desc: `Cyber glow, 3D flips`, swatch: [`#07070c`, `#00e5ff`, `#00ff88`, `#ff007f`] },
  { id: `sunset`, name: `Sunset`, desc: `Synthwave, bold caps`, swatch: [`#14021f`, `#ffb347`, `#ff2a6d`, `#05d9e8`] },
  { id: `aurora`, name: `Aurora`, desc: `Soft light, slow focus`, swatch: [`#030712`, `#5eead4`, `#818cf8`, `#f472b6`] },
  { id: `terminal`, name: `Terminal`, desc: `Phosphor typewriter`, swatch: [`#010702`, `#a8ffbf`, `#ffb000`, `#3cf0ff`] },
  { id: `paper`, name: `Paper`, desc: `Light editorial serif`, swatch: [`#f3ede2`, `#1f1a14`, `#c84b31`, `#2a4b7c`] },
  { id: `mono`, name: `Mono`, desc: `Minimal, no backdrop`, swatch: [`#000000`, `#f5f5f5`, `#4d9fff`, `#ffd23f`] }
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
  pace: { key: `obtext_pace`, value: `normal` }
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

// A marker pair (*x*, _x_, ~x~) not glued to word chars, so snake_case and a*b stay plain
let MARKUP_REGEX = /(?<![\w*_~])([*_~])(?!\s)(.+?)(?<!\s)\1(?![\w*_~])/g

// Smart timing knobs (ms)
let TIMING = {
  min: 2200,
  max: 15000,
  base_read: 600,
  per_word: 220,
  per_extra_line: 250,
  reveal_tail: 650
}

// ---------- Elements ----------

let text_target = document.getElementById(`text_target`)
let progress_bar = document.getElementById(`progress_bar`)
let stage = document.getElementById(`stage`)
let particles_container = document.getElementById(`particles`)
let dock_status = document.getElementById(`dock_status`)
let slide_counter = document.getElementById(`slide_counter`)
let btn_editor = document.getElementById(`btn_editor`)
let btn_start = document.getElementById(`btn_start`)
let btn_stop = document.getElementById(`btn_stop`)
let btn_restart = document.getElementById(`btn_restart`)
let btn_settings = document.getElementById(`btn_settings`)
let toast = document.getElementById(`toast`)
let backdrop = document.getElementById(`editor_backdrop`)
let editor = document.getElementById(`editor`)
let editor_input = document.getElementById(`editor_input`)
let editor_count = document.getElementById(`editor_count`)
let editor_time = document.getElementById(`editor_time`)
let btn_apply = document.getElementById(`btn_apply`)
let btn_editor_close = document.getElementById(`btn_editor_close`)
let info_modal = document.getElementById(`info_modal`)
let btn_info_close = document.getElementById(`btn_info_close`)
let settings_modal = document.getElementById(`settings_modal`)
let btn_settings_close = document.getElementById(`btn_settings_close`)
let btn_about = document.getElementById(`btn_about`)
let theme_grid = document.getElementById(`theme_grid`)

// ---------- State ----------

let settings = {}
let applied_script = ``
let slides = []
let active_timeouts = []
let current_chars = []
let current_index = -1
let is_running = false
let is_done = false
let is_paused = false
let held_step = null
let phase_counter = 0
let current_theme = THEMES[0].id
let mouse_timer = null
let last_mouse_x = null
let last_mouse_y = null
let modal_focus_timer = null
let toast_timer = null
let intro_timer = null
let intro_ended = false

// Split into user-perceived characters so emoji / combined glyphs aren't torn apart
let grapheme_segmenter = (typeof Intl !== `undefined` && Intl.Segmenter)
  ? new Intl.Segmenter(undefined, { granularity: `grapheme` })
  : null

// ---------- Utils ----------

// Splits text into visible characters (graphemes when supported)
function split_chars(text) {
  if (grapheme_segmenter) {
    return Array.from(grapheme_segmenter.segment(text), s => s.segment)
  }

  return Array.from(text)
}

// Cancels every pending animation / slide timer
function clear_all_timeouts() {
  for (let timer of active_timeouts) {
    clearTimeout(timer.id)
  }

  active_timeouts = []
}

// setTimeout that is tracked so clear_all_timeouts can cancel it.
// Finished timers drop out of the list so long loops don't accumulate them.
function add_timeout(fn, delay) {
  let timer = { id: null }

  timer.id = setTimeout(() => {
    active_timeouts = active_timeouts.filter(t => t !== timer)
    fn()
  }, delay)

  active_timeouts.push(timer)
}

// Reads a localStorage value, falling back when storage is unavailable (e.g. file://)
function storage_get(key, fallback) {
  try {
    let value = localStorage.getItem(key)
    return (value === null) ? fallback : value
  }
  catch (err) {
    return fallback
  }
}

// Writes a localStorage value, silently ignoring unavailable storage
function storage_set(key, value) {
  try {
    localStorage.setItem(key, value)
  }
  catch (err) {
    // Storage may be blocked; settings just won't persist
  }
}

// Fills the background with floating particles
function create_particles() {
  let count = 25

  for (let i = 0; i < count; i++) {
    let p = document.createElement(`div`)
    let size = Math.random() * 4 + 2
    p.className = `particle`
    p.style.width = size + `px`
    p.style.height = size + `px`
    p.style.left = (Math.random() * 100) + `vw`
    p.style.animationDelay = (Math.random() * 6) + `s`
    p.style.animationDuration = (Math.random() * 4 + 4) + `s`

    // Glow colours come from the theme (--particle-a / --particle-b)
    if ((i % 2) === 1) {
      p.classList.add(`alt`)
    }

    particles_container.appendChild(p)
  }
}

// ---------- Parsing ----------

// A line becomes a list of words; each word is a list of parts { text, cls }
// so punctuation glued to a highlight (e.g. "*Grasshopper*.") stays in the same word.
function parse_line(line) {
  let words = []
  let break_next = true
  let last = 0

  // Adds text to the word list, starting a new word after any whitespace
  function push_segment(text, cls) {
    for (let tok of text.split(/(\s+)/)) {
      if (!tok) {
        continue
      }

      if (/^\s+$/.test(tok)) {
        break_next = true
        continue
      }

      if (!break_next && words.length) {
        words[words.length - 1].push({ text: tok, cls })
      }
      else {
        words.push([{ text: tok, cls }])
      }

      break_next = false
    }
  }

  for (let m of line.matchAll(MARKUP_REGEX)) {
    push_segment(line.slice(last, m.index), null)
    push_segment(m[2], HIGHLIGHT_CLASSES[m[1]])
    last = m.index + m[0].length
  }

  push_segment(line.slice(last), null)
  return words
}

// Delay between characters appearing; shrinks for long slides so the reveal stays ~1.5s max
function get_in_stagger(char_count) {
  return Math.min(22, 1500 / Math.max(char_count, 1))
}

// Delay between characters leaving; capped so the exit stays ~0.7s max
function get_out_stagger(char_count) {
  return Math.min(12, 700 / Math.max(char_count, 1))
}

// How long a slide stays on screen: reveal time plus reading time (scaled by the reading pace)
function compute_duration(lines) {
  let word_count = 0
  let char_count = 0
  let pace = PACES[settings.pace] || 1

  for (let line of lines) {
    for (let word of line) {
      word_count += 1

      for (let part of word) {
        char_count += split_chars(part.text).length
      }
    }
  }

  let reveal = (char_count * get_in_stagger(char_count)) + TIMING.reveal_tail
  let read = TIMING.base_read + (word_count * TIMING.per_word) + ((lines.length - 1) * TIMING.per_extra_line)
  return Math.round(Math.min(TIMING.max, Math.max(TIMING.min, reveal + (read * pace))))
}

// Turns the raw script into slides, split on lines made of 3+ dashes
function parse_script(raw) {
  let chunks = raw.replace(/\r\n?/g, `\n`).split(/^[ \t]*-{3,}[ \t]*$/m)
  let result = []

  for (let chunk of chunks) {
    let lines = chunk.split(`\n`)
      .map(l => l.trim())
      .filter(Boolean)
      .map(parse_line)
      .filter(l => l.length)

    if (lines.length) {
      result.push({ lines, duration: compute_duration(lines) })
    }
  }

  return result
}

// Replaces the current slide script
function load_script(raw) {
  applied_script = raw
  slides = parse_script(raw)
}

// ---------- Rendering / animation ----------

// Renders a slide as line > word > part > char spans and returns the char spans
function build_slide_dom(slide) {
  let char_elements = []
  text_target.innerHTML = ``

  for (let line of slide.lines) {
    let line_div = document.createElement(`div`)
    line_div.className = `line`

    for (let word of line) {
      let word_span = document.createElement(`span`)
      word_span.className = `word`

      for (let part of word) {
        let part_span = document.createElement(`span`)
        let part_chars = split_chars(part.text)
        part_span.className = `part`

        if (part.cls) {
          part_span.classList.add(part.cls)
        }

        for (let i = 0; i < part_chars.length; i++) {
          let char_span = document.createElement(`span`)
          char_span.className = `char`
          char_span.textContent = part_chars[i]

          // Lets each char show its slice of one gradient spanning the whole highlight
          if (part.cls) {
            char_span.style.setProperty(`--hl-n`, part_chars.length)
            char_span.style.setProperty(`--hl-i`, i)
            char_span.style.setProperty(`--hl-d`, Math.max(part_chars.length - 1, 1))
          }

          part_span.appendChild(char_span)
          char_elements.push(char_span)
        }

        word_span.appendChild(part_span)
      }

      line_div.appendChild(word_span)
    }

    text_target.appendChild(line_div)
  }

  return char_elements
}

// Reveals chars one after another
function animate_in(chars) {
  let step = get_in_stagger(chars.length)

  for (let i = 0; i < chars.length; i++) {
    add_timeout(() => {
      chars[i].classList.add(`visible`)
    }, i * step)
  }
}

// Hides chars one after another, then calls back once the last exit transition ends
function animate_out(chars, callback) {
  let step = get_out_stagger(chars.length)

  for (let i = 0; i < chars.length; i++) {
    add_timeout(() => {
      chars[i].classList.remove(`visible`)
      chars[i].classList.add(`exit`)
    }, i * step)
  }

  add_timeout(callback, (chars.length * step) + 450)
}

// Fills the progress bar over `duration` ms
function run_progress(duration) {
  progress_bar.style.transition = `none`
  progress_bar.style.width = `0%`

  // Force a reflow so the reset applies before the new transition starts
  void progress_bar.offsetWidth

  progress_bar.style.transition = `width ` + Math.max(0, duration) + `ms linear`
  progress_bar.style.width = `100%`
}

// Smoothly empties the progress bar
function reset_progress() {
  progress_bar.style.transition = `width 0.5s cubic-bezier(0.16, 1, 0.3, 1)`
  progress_bar.style.width = `0%`
}

// Exits whatever is currently on screen, then calls back
function clear_stage(callback) {
  let visible = current_chars.filter(c => c.classList.contains(`visible`))
  current_chars = []

  if (!visible.length) {
    text_target.innerHTML = ``
    callback()
    return
  }

  animate_out(visible, () => {
    text_target.innerHTML = ``
    callback()
  })
}

// Index of the slide after `index`, or -1 when playback should end.
// Decided when the slide ends (not when it starts) so toggling loop mid-slide takes effect.
function get_next_index(index) {
  if (index < slides.length - 1) {
    return index + 1
  }

  return settings.loop ? 0 : -1
}

// Shows a slide, then schedules its exit and the next slide (or the end of playback)
function show_slide(index) {
  let slide = slides[index]
  let chars = build_slide_dom(slide)
  current_index = index
  current_chars = chars

  // Alternate accents across the whole run so looping keeps alternating
  stage.classList.toggle(`phase-2`, (phase_counter % 2) === 1)
  phase_counter += 1

  update_ui()

  add_timeout(() => {
    animate_in(chars)
    run_progress(slide.duration - SLIDE_IN_DELAY)
  }, SLIDE_IN_DELAY)

  add_timeout(() => {
    let next = get_next_index(index)

    if (next < 0) {
      is_running = false
      is_done = true
      update_ui()
      return
    }

    // Moves on to the next slide
    let advance = () => {
      animate_out(chars, () => {
        show_slide(next)
      })
    }

    // Page is hidden / unfocused: keep this fully shown slide up and wait (see sync_pause)
    if (is_away()) {
      held_step = advance
      set_paused(true)
      return
    }

    advance()
  }, slide.duration)
}

// ---------- Playback controls ----------

// Starts playback from slide 1 (opens the editor if there is nothing to play).
// `delay` is the minimum ms before slide 1 appears; the old slide's exit plays during it.
function start_presentation(delay = 0) {
  if (is_running) {
    return
  }

  end_intro()

  if (!slides.length) {
    open_editor()
    return
  }

  clear_all_timeouts()
  hide_cursor()
  hide_toast()
  set_paused(false)
  is_running = true
  is_done = false
  phase_counter = 0
  update_ui()
  reset_progress()
  let started_at = Date.now()

  clear_stage(() => {
    let remaining = Math.max(0, delay - (Date.now() - started_at))

    add_timeout(() => {
      show_slide(0)
    }, remaining)
  })
}

// Stops playback and clears the stage
function stop_presentation() {
  clear_all_timeouts()
  set_paused(false)
  is_running = false
  is_done = false
  current_index = -1
  update_ui()
  reset_progress()

  clear_stage(() => {
    stage.classList.remove(`phase-2`)
    update_ui()
  })
}

// Starts again from slide 1, even while running
function restart_presentation() {
  is_running = false
  start_presentation()
}

// Space bar behaviour: start when idle, stop when running
function toggle_presentation() {
  if (is_running) {
    stop_presentation()
  }
  else {
    start_presentation()
  }
}

// Whether playback should hold: tab hidden, or window unfocused when that setting is on
function is_away() {
  return document.hidden || (settings.pause_on_blur && !document.hasFocus())
}

// Marks playback as paused or not (dock status + frozen background animations)
function set_paused(paused) {
  is_paused = paused

  if (!paused) {
    held_step = null
  }

  document.body.classList.toggle(`is-paused`, paused)
  update_ui()
}

// Resumes a held presentation once the page is visible / focused again.
// Pausing itself only happens between slides (in show_slide), so a slide always plays in full.
function sync_pause() {
  if (!is_paused || is_away()) {
    return
  }

  let step = held_step
  set_paused(false)

  if (step) {
    step()
  }
}

// Syncs the dock (status, counter, button states) with the playback state
function update_ui() {
  let state = is_paused ? `paused` : (is_running ? `running` : (is_done ? `done` : `idle`))
  let shown = (current_index >= 0) ? (current_index + 1) : `–`
  dock_status.dataset.state = state
  document.body.classList.toggle(`is-running`, is_running)
  slide_counter.textContent = shown + ` / ` + slides.length
  btn_start.disabled = is_running || !slides.length
  btn_stop.disabled = !is_running && !current_chars.length
  btn_restart.disabled = !slides.length
}

// Briefly shows a small message at the bottom of the screen
function show_toast(text) {
  toast.textContent = text
  toast.classList.add(`show`)
  clearTimeout(toast_timer)
  toast_timer = setTimeout(hide_toast, 1400)
}

// Hides the toast message right away
function hide_toast() {
  clearTimeout(toast_timer)
  toast.classList.remove(`show`)
}

// ---------- Settings ----------

// Loads every setting from storage (booleans are stored as "1" / "0")
function load_settings() {
  for (let [name, def] of Object.entries(SETTINGS)) {
    let raw = storage_get(def.key, null)

    if (raw === null) {
      settings[name] = def.value
    }
    else if (typeof def.value === `boolean`) {
      settings[name] = raw === `1`
    }
    else {
      settings[name] = raw
    }
  }
}

// Changes a setting, remembers it and applies its effect right away
function set_setting(name, value) {
  settings[name] = value
  storage_set(SETTINGS[name].key, (typeof value === `boolean`) ? (value ? `1` : `0`) : value)
  apply_settings()

  // Pace changes slide durations; re-parse so upcoming slides use it
  if (name === `pace`) {
    load_script(applied_script)
    update_editor_meta()
  }

  if (name === `loop`) {
    update_editor_meta()
  }

  if (name === `pause_on_blur`) {
    sync_pause()
  }
}

// Applies settings that affect the page directly and syncs the settings controls
function apply_settings() {
  document.body.classList.toggle(`no-progress`, !settings.progress)

  for (let el of settings_modal.querySelectorAll(`[data-setting]`)) {
    el.setAttribute(`aria-checked`, settings[el.dataset.setting] ? `true` : `false`)
  }

  for (let el of settings_modal.querySelectorAll(`[data-pace]`)) {
    el.classList.toggle(`active`, el.dataset.pace === settings.pace)
    el.setAttribute(`aria-checked`, (el.dataset.pace === settings.pace) ? `true` : `false`)
  }
}

// Flips loop mode and announces the new state (L shortcut)
function toggle_loop() {
  set_setting(`loop`, !settings.loop)
  show_toast(settings.loop ? `Loop on` : `Loop off`)
}

// Wires the switches and pace buttons in the settings modal
function bind_settings_controls() {
  for (let el of settings_modal.querySelectorAll(`[data-setting]`)) {
    bind_button(el, () => set_setting(el.dataset.setting, !settings[el.dataset.setting]))
  }

  for (let el of settings_modal.querySelectorAll(`[data-pace]`)) {
    bind_button(el, () => set_setting(`pace`, el.dataset.pace))
  }
}

// ---------- Themes ----------

// Looks up a theme by id, defaulting to the first one
function get_theme(id) {
  return THEMES.find(t => t.id === id) || THEMES[0]
}

// Applies a theme, remembers it and marks it in the settings grid
function set_theme(id) {
  let theme = get_theme(id)
  current_theme = theme.id
  document.documentElement.dataset.theme = theme.id
  storage_set(THEME_KEY, theme.id)

  for (let card of theme_grid.children) {
    let active = card.dataset.theme === theme.id
    card.classList.toggle(`active`, active)
    card.setAttribute(`aria-checked`, active ? `true` : `false`)
  }
}

// Moves to the next (dir = 1) or previous (dir = -1) theme (T shortcut)
function cycle_theme(dir) {
  let i = THEMES.findIndex(t => t.id === current_theme)
  let next = THEMES[(i + dir + THEMES.length) % THEMES.length]
  set_theme(next.id)
  show_toast(`Theme: ` + next.name)
}

// Creates one card per theme in the settings modal, with a small colour preview
function build_theme_grid() {
  for (let theme of THEMES) {
    let card = document.createElement(`button`)
    let [bg, a, b, c] = theme.swatch
    card.className = `theme-card`
    card.dataset.theme = theme.id
    card.setAttribute(`role`, `radio`)

    card.innerHTML = `
      <span class="theme-swatch" style="background:${bg}">
        <i style="background:${a}"></i><i style="background:${b}"></i><i style="background:${c}"></i>
      </span>
      <span class="theme-name">${theme.name}</span>
      <span class="theme-desc">${theme.desc}</span>`

    bind_button(card, () => set_theme(theme.id))
    theme_grid.appendChild(card)
  }
}

// ---------- Modals (editor, settings, info) ----------

// Whether a modal is showing
function is_modal_open(modal) {
  return modal.classList.contains(`open`)
}

// Shows or hides a modal; `inert` keeps hidden ones out of the tab order
function set_modal_open(modal, open) {
  modal.classList.toggle(`open`, open)
  modal.setAttribute(`aria-hidden`, open ? `false` : `true`)
  modal.inert = !open
  backdrop.classList.toggle(`open`, [editor, settings_modal, info_modal].some(is_modal_open))
}

// Opens a modal (closing any other) and focuses `focus_el` once it has animated in
function open_modal(modal, focus_el) {
  end_intro()
  close_modals()
  set_modal_open(modal, true)
  clearTimeout(modal_focus_timer)

  modal_focus_timer = setTimeout(() => {
    if (is_modal_open(modal)) {
      focus_el.focus()
    }
  }, 250)
}

// Closes a modal and drops focus from anything inside it
function close_modal(modal) {
  clearTimeout(modal_focus_timer)
  set_modal_open(modal, false)

  if (modal.contains(document.activeElement)) {
    document.activeElement.blur()
  }
}

// Opens or closes a modal via its open function
function toggle_modal(modal, open_fn) {
  if (is_modal_open(modal)) {
    close_modal(modal)
  }
  else {
    open_fn()
  }
}

// Closes whichever modal is open
function close_modals() {
  for (let modal of [editor, settings_modal, info_modal]) {
    if (is_modal_open(modal)) {
      close_modal(modal)
    }
  }
}

// Opens the slide editor with the textarea focused
function open_editor() {
  open_modal(editor, editor_input)
  update_editor_meta()
}

// Opens settings with the close button focused
function open_settings() {
  open_modal(settings_modal, btn_settings_close)
}

// Opens the about box with the close button focused so Enter / Space dismisses it
function open_info() {
  open_modal(info_modal, btn_info_close)
}

// Formats a duration as "~42s" or "~1m 5s"
function format_seconds(ms) {
  let s = Math.round(ms / 1000)
  return (s < 60) ? (`~` + s + `s`) : (`~` + Math.floor(s / 60) + `m ` + (s % 60) + `s`)
}

// Updates the slide count and total runtime pills in the editor header
function update_editor_meta() {
  let parsed = parse_script(editor_input.value)
  let total = parsed.reduce((acc, s) => acc + s.duration, 0)
  editor_count.textContent = parsed.length + (parsed.length === 1 ? ` slide` : ` slides`)
  editor_time.textContent = format_seconds(total) + (settings.loop ? ` ↻` : ``)
}

// Saves the script, closes the editor and plays it from the top
function apply_script() {
  let raw = editor_input.value
  storage_set(STORAGE_KEY, raw)
  load_script(raw)
  close_modal(editor)

  if (!slides.length) {
    stop_presentation()
    return
  }

  // Force a fresh start even if something was already running
  clear_all_timeouts()
  is_running = false
  start_presentation(APPLY_START_DELAY)
}

// ---------- Intro (points at the dock on load) ----------

// Highlights the dock and shows the "controls are up here" hint for a few seconds
function begin_intro() {
  // Wait two frames so the hint's transition actually plays
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (!intro_ended) {
        document.body.classList.add(`intro`)
      }
    })
  })

  intro_timer = setTimeout(end_intro, INTRO_DURATION)
}

// Ends the intro early (or on schedule); it never comes back after this
function end_intro() {
  intro_ended = true
  clearTimeout(intro_timer)
  document.body.classList.remove(`intro`)
}

// ---------- Input ----------

// Shows the cursor and dock after real mouse movement, hiding them again once it stops
function on_mouse_activity(e) {
  // Some browsers fire mousemove without movement (e.g. after layout changes); ignore those
  if ((e.screenX === last_mouse_x) && (e.screenY === last_mouse_y)) {
    return
  }

  last_mouse_x = e.screenX
  last_mouse_y = e.screenY
  document.body.classList.add(`mouse-active`)
  clearTimeout(mouse_timer)
  mouse_timer = setTimeout(hide_cursor, CURSOR_IDLE_DELAY)
}

// Treats the mouse as idle right away (hides the cursor and dock while running)
function hide_cursor() {
  clearTimeout(mouse_timer)
  document.body.classList.remove(`mouse-active`)
}

// Click handler that drops focus afterwards so Space isn't swallowed by the button
function bind_button(btn, fn) {
  btn.addEventListener(`click`, (e) => {
    e.stopPropagation()
    btn.blur()
    fn()
  })
}

// Keys inside the editor textarea: Ctrl+Enter applies, Escape closes
function on_editor_keydown(e) {
  if ((e.ctrlKey || e.metaKey) && (e.key === `Enter`)) {
    e.preventDefault()
    apply_script()
  }
  else if (e.key === `Escape`) {
    e.preventDefault()
    close_modal(editor)
  }
}

// Global keyboard shortcuts
function on_keydown(e) {
  if (e.target === editor_input) {
    return
  }

  if (e.ctrlKey || e.metaKey || e.altKey) {
    return
  }

  // While a modal is open only Escape (or the key that opened it) should do anything
  if ([editor, settings_modal, info_modal].some(is_modal_open)) {
    if (e.code === `Escape`) {
      close_modals()
    }
    else if ((e.code === `KeyS`) && is_modal_open(settings_modal)) {
      close_modal(settings_modal)
    }
    else if ((e.code === `KeyI`) && is_modal_open(info_modal)) {
      close_modal(info_modal)
    }

    return
  }

  // Ignore auto-repeat so holding a key doesn't rapidly toggle
  if (e.repeat) {
    return
  }

  if (e.code === `Space`) {
    e.preventDefault()
    toggle_presentation()
  }
  else if (e.code === `KeyR`) {
    restart_presentation()
  }
  else if (e.code === `KeyE`) {
    e.preventDefault()
    open_editor()
  }
  else if (e.code === `KeyS`) {
    open_settings()
  }
  else if (e.code === `KeyL`) {
    toggle_loop()
  }
  else if (e.code === `KeyT`) {
    cycle_theme(e.shiftKey ? -1 : 1)
  }
  else if (e.code === `KeyI`) {
    open_info()
  }
}

// ---------- Init ----------

bind_button(btn_editor, () => toggle_modal(editor, open_editor))
bind_button(btn_settings, () => toggle_modal(settings_modal, open_settings))
bind_button(btn_start, start_presentation)
bind_button(btn_stop, stop_presentation)
bind_button(btn_restart, restart_presentation)
bind_button(btn_apply, apply_script)
bind_button(btn_editor_close, () => close_modal(editor))
bind_button(btn_settings_close, () => close_modal(settings_modal))
bind_button(btn_info_close, () => close_modal(info_modal))
bind_button(btn_about, open_info)
backdrop.addEventListener(`click`, close_modals)
editor_input.addEventListener(`input`, update_editor_meta)
editor_input.addEventListener(`keydown`, on_editor_keydown)
window.addEventListener(`keydown`, on_keydown)
window.addEventListener(`mousemove`, on_mouse_activity)
document.addEventListener(`visibilitychange`, sync_pause)
window.addEventListener(`focus`, sync_pause)
load_settings()
create_particles()
build_theme_grid()
bind_settings_controls()
apply_settings()
set_theme(storage_get(THEME_KEY, THEMES[0].id))
set_modal_open(editor, false)
set_modal_open(settings_modal, false)
set_modal_open(info_modal, false)
editor_input.value = storage_get(STORAGE_KEY, DEFAULT_SCRIPT)
load_script(editor_input.value)
update_ui()
begin_intro()
