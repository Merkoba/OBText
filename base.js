// ---------- Config ----------

let STORAGE_KEY = `obtext_script`
let LOOP_KEY = `obtext_loop`
let THEME_KEY = `obtext_theme`
let SLIDE_IN_DELAY = 60
let INTRO_DURATION = 5000

// Visuals live in style.css under [data-theme="id"]; swatch is only for the menu preview
let THEMES = [
  { id: `neon`, name: `Neon`, desc: `Cyber glow, 3D flips`, swatch: [`#07070c`, `#00e5ff`, `#00ff88`, `#ff007f`] },
  { id: `sunset`, name: `Sunset`, desc: `Synthwave, bold caps`, swatch: [`#14021f`, `#ffb347`, `#ff2a6d`, `#05d9e8`] },
  { id: `aurora`, name: `Aurora`, desc: `Soft light, slow focus`, swatch: [`#030712`, `#5eead4`, `#818cf8`, `#f472b6`] },
  { id: `terminal`, name: `Terminal`, desc: `Phosphor typewriter`, swatch: [`#010702`, `#a8ffbf`, `#ffb000`, `#3cf0ff`] },
  { id: `paper`, name: `Paper`, desc: `Light editorial serif`, swatch: [`#f3ede2`, `#1f1a14`, `#c84b31`, `#2a4b7c`] },
  { id: `mono`, name: `Mono`, desc: `Minimal, no backdrop`, swatch: [`#000000`, `#f5f5f5`, `#4d9fff`, `#ffd23f`] }
]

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
let dock = document.getElementById(`dock`)
let dock_status = document.getElementById(`dock_status`)
let slide_counter = document.getElementById(`slide_counter`)
let btn_info = document.getElementById(`btn_info`)
let btn_editor = document.getElementById(`btn_editor`)
let btn_start = document.getElementById(`btn_start`)
let btn_stop = document.getElementById(`btn_stop`)
let btn_restart = document.getElementById(`btn_restart`)
let btn_loop = document.getElementById(`btn_loop`)
let btn_theme = document.getElementById(`btn_theme`)
let theme_menu = document.getElementById(`theme_menu`)
let toast = document.getElementById(`toast`)
let editor = document.getElementById(`editor`)
let editor_backdrop = document.getElementById(`editor_backdrop`)
let editor_input = document.getElementById(`editor_input`)
let editor_count = document.getElementById(`editor_count`)
let editor_time = document.getElementById(`editor_time`)
let btn_apply = document.getElementById(`btn_apply`)
let btn_editor_close = document.getElementById(`btn_editor_close`)
let info_modal = document.getElementById(`info_modal`)
let btn_info_close = document.getElementById(`btn_info_close`)

// ---------- State ----------

let slides = []
let active_timeouts = []
let current_chars = []
let current_index = -1
let is_running = false
let is_done = false
let loop_enabled = false
let phase_counter = 0
let current_theme = THEMES[0].id
let mouse_timer = null
let editor_focus_timer = null
let info_focus_timer = null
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
  for (let id of active_timeouts) {
    clearTimeout(id)
  }

  active_timeouts = []
}

// setTimeout that is tracked so clear_all_timeouts can cancel it
function add_timeout(fn, delay) {
  let id = setTimeout(fn, delay)
  active_timeouts.push(id)
  return id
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

// How long a slide stays on screen, based on reveal time plus reading time
function compute_duration(lines) {
  let word_count = 0
  let char_count = 0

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
  return Math.round(Math.min(TIMING.max, Math.max(TIMING.min, reveal + read)))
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

  return loop_enabled ? 0 : -1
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

    animate_out(chars, () => {
      show_slide(next)
    })
  }, slide.duration)
}

// ---------- Playback controls ----------

// Starts playback from slide 1 (opens the editor if there is nothing to play)
function start_presentation() {
  if (is_running) {
    return
  }

  end_intro()
  close_theme_menu()

  if (!slides.length) {
    open_editor()
    return
  }

  clear_all_timeouts()
  is_running = true
  is_done = false
  phase_counter = 0
  update_ui()
  reset_progress()

  clear_stage(() => {
    show_slide(0)
  })
}

// Stops playback and clears the stage
function stop_presentation() {
  clear_all_timeouts()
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

// Sets loop mode and remembers it
function set_loop(enabled) {
  loop_enabled = enabled
  storage_set(LOOP_KEY, enabled ? `1` : `0`)
  update_ui()
}

// Flips loop mode and announces the new state
function toggle_loop() {
  set_loop(!loop_enabled)
  show_toast(loop_enabled ? `Loop on` : `Loop off`)
}

// Syncs the dock (status, counter, button states) with the playback state
function update_ui() {
  let state = is_running ? `running` : (is_done ? `done` : `idle`)
  let shown = (current_index >= 0) ? (current_index + 1) : `–`
  dock_status.dataset.state = state
  document.body.classList.toggle(`is-running`, is_running)
  slide_counter.textContent = shown + ` / ` + slides.length
  btn_start.disabled = is_running || !slides.length
  btn_stop.disabled = !is_running && !current_chars.length
  btn_restart.disabled = !slides.length
  btn_loop.classList.toggle(`is-on`, loop_enabled)
  btn_loop.setAttribute(`aria-pressed`, loop_enabled ? `true` : `false`)
  btn_loop.title = (loop_enabled ? `Loop: on` : `Loop: off`) + ` (L)`
}

// Briefly shows a small message at the bottom of the screen
function show_toast(text) {
  toast.textContent = text
  toast.classList.add(`show`)
  clearTimeout(toast_timer)

  toast_timer = setTimeout(() => {
    toast.classList.remove(`show`)
  }, 1400)
}

// ---------- Themes ----------

// Looks up a theme by id, defaulting to the first one
function get_theme(id) {
  return THEMES.find(t => t.id === id) || THEMES[0]
}

// Applies a theme, remembers it and marks it in the menu
function set_theme(id) {
  let theme = get_theme(id)
  current_theme = theme.id
  document.documentElement.dataset.theme = theme.id
  storage_set(THEME_KEY, theme.id)

  for (let opt of theme_menu.children) {
    let active = opt.dataset.theme === theme.id
    opt.classList.toggle(`active`, active)
    opt.setAttribute(`aria-checked`, active ? `true` : `false`)
  }
}

// Moves to the next (dir = 1) or previous (dir = -1) theme
function cycle_theme(dir) {
  let i = THEMES.findIndex(t => t.id === current_theme)
  let next = THEMES[(i + dir + THEMES.length) % THEMES.length]
  set_theme(next.id)
  show_toast(`Theme: ` + next.name)
}

// Creates one menu entry per theme, with a small colour preview
function build_theme_menu() {
  for (let theme of THEMES) {
    let opt = document.createElement(`button`)
    let [bg, a, b, c] = theme.swatch
    opt.className = `theme-option`
    opt.dataset.theme = theme.id
    opt.setAttribute(`role`, `menuitemradio`)

    opt.innerHTML = `
      <span class="theme-swatch" style="background:${bg}">
        <i style="background:${a}"></i><i style="background:${b}"></i><i style="background:${c}"></i>
      </span>
      <span class="theme-text">
        <span class="theme-name">${theme.name}</span>
        <span class="theme-desc">${theme.desc}</span>
      </span>
      <svg class="theme-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"
        stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>`

    opt.addEventListener(`click`, (e) => {
      e.stopPropagation()
      set_theme(theme.id)
    })

    theme_menu.appendChild(opt)
  }
}

// Whether the theme dropdown is showing
function is_theme_menu_open() {
  return dock.classList.contains(`menu-open`)
}

// Shows the theme dropdown under the dock
function open_theme_menu() {
  end_intro()
  dock.classList.add(`menu-open`)
  btn_theme.setAttribute(`aria-expanded`, `true`)
}

// Hides the theme dropdown
function close_theme_menu() {
  dock.classList.remove(`menu-open`)
  btn_theme.setAttribute(`aria-expanded`, `false`)

  if (theme_menu.contains(document.activeElement)) {
    document.activeElement.blur()
  }
}

// Opens or closes the theme dropdown
function toggle_theme_menu() {
  if (is_theme_menu_open()) {
    close_theme_menu()
  }
  else {
    open_theme_menu()
  }
}

// ---------- Modals (editor + info) ----------

// Shared backdrop: visible while any modal is open
function sync_backdrop() {
  editor_backdrop.classList.toggle(`open`, is_editor_open() || is_info_open())
}

// Whether the slide editor is showing
function is_editor_open() {
  return editor.classList.contains(`open`)
}

// Shows or hides the editor; `inert` keeps the hidden one out of the tab order
function set_editor_open(open) {
  editor.classList.toggle(`open`, open)
  editor.setAttribute(`aria-hidden`, open ? `false` : `true`)
  editor.inert = !open
  sync_backdrop()
}

// Opens the editor and focuses the textarea once it has slid in
function open_editor() {
  end_intro()
  close_theme_menu()
  close_info()
  set_editor_open(true)
  update_editor_meta()
  clearTimeout(editor_focus_timer)

  editor_focus_timer = setTimeout(() => {
    if (is_editor_open()) {
      editor_input.focus()
    }
  }, 250)
}

// Closes the editor without applying changes
function close_editor() {
  clearTimeout(editor_focus_timer)
  set_editor_open(false)

  if (editor.contains(document.activeElement)) {
    document.activeElement.blur()
  }
}

// Opens or closes the editor
function toggle_editor() {
  if (is_editor_open()) {
    close_editor()
  }
  else {
    open_editor()
  }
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
  editor_time.textContent = format_seconds(total) + (loop_enabled ? ` ↻` : ``)
}

// Saves the script, closes the editor and plays it from the top
function apply_script() {
  let raw = editor_input.value
  storage_set(STORAGE_KEY, raw)
  load_script(raw)
  close_editor()

  if (!slides.length) {
    stop_presentation()
    return
  }

  // Force a fresh start even if something was already running
  clear_all_timeouts()
  is_running = false
  start_presentation()
}

// Whether the info box is showing
function is_info_open() {
  return info_modal.classList.contains(`open`)
}

// Shows or hides the info box
function set_info_open(open) {
  info_modal.classList.toggle(`open`, open)
  info_modal.setAttribute(`aria-hidden`, open ? `false` : `true`)
  info_modal.inert = !open
  sync_backdrop()
}

// Opens the info box and focuses its close button so Enter / Space dismisses it
function open_info() {
  end_intro()
  close_theme_menu()
  close_editor()
  set_info_open(true)
  clearTimeout(info_focus_timer)

  info_focus_timer = setTimeout(() => {
    if (is_info_open()) {
      btn_info_close.focus()
    }
  }, 250)
}

// Closes the info box
function close_info() {
  clearTimeout(info_focus_timer)
  set_info_open(false)

  if (info_modal.contains(document.activeElement)) {
    document.activeElement.blur()
  }
}

// Opens or closes the info box
function toggle_info() {
  if (is_info_open()) {
    close_info()
  }
  else {
    open_info()
  }
}

// Closes whichever modal is open
function close_modals() {
  close_editor()
  close_info()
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

// Shows the cursor and dock briefly after the mouse moves
function on_mouse_activity() {
  document.body.classList.add(`mouse-active`)
  clearTimeout(mouse_timer)

  mouse_timer = setTimeout(() => {
    document.body.classList.remove(`mouse-active`)
  }, 1800)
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
    close_editor()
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

  // While a modal is open only Escape (and I to toggle info) should do anything
  if (is_editor_open() || is_info_open()) {
    if (e.code === `Escape`) {
      close_modals()
    }
    else if ((e.code === `KeyI`) && is_info_open()) {
      close_info()
    }

    return
  }

  if (is_theme_menu_open() && (e.code === `Escape`)) {
    close_theme_menu()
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
    toggle_editor()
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

// Clicking anywhere outside the dock closes the theme menu
function on_document_click(e) {
  if (is_theme_menu_open() && !dock.contains(e.target)) {
    close_theme_menu()
  }
}

// ---------- Init ----------

bind_button(btn_info, toggle_info)
bind_button(btn_editor, toggle_editor)
bind_button(btn_start, start_presentation)
bind_button(btn_stop, stop_presentation)
bind_button(btn_restart, restart_presentation)
bind_button(btn_loop, toggle_loop)
bind_button(btn_theme, toggle_theme_menu)
bind_button(btn_apply, apply_script)
bind_button(btn_editor_close, close_editor)
bind_button(btn_info_close, close_info)
editor_backdrop.addEventListener(`click`, close_modals)
editor_input.addEventListener(`input`, update_editor_meta)
editor_input.addEventListener(`keydown`, on_editor_keydown)
window.addEventListener(`keydown`, on_keydown)
window.addEventListener(`mousemove`, on_mouse_activity)
document.addEventListener(`click`, on_document_click)
create_particles()
build_theme_menu()
set_theme(storage_get(THEME_KEY, THEMES[0].id))
set_editor_open(false)
set_info_open(false)
loop_enabled = storage_get(LOOP_KEY, `0`) === `1`
editor_input.value = storage_get(STORAGE_KEY, DEFAULT_SCRIPT)
load_script(editor_input.value)
update_ui()
begin_intro()
