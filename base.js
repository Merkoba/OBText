let STORAGE_KEY = `obtext_script`
let LOOP_KEY = `obtext_loop`
let THEME_KEY = `obtext_theme`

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

let text_target = document.getElementById(`text_target`)
let progress_bar = document.getElementById(`progress_bar`)
let stage = document.getElementById(`stage`)
let particles_container = document.getElementById(`particles`)

let btn_editor = document.getElementById(`btn_editor`)
let btn_start = document.getElementById(`btn_start`)
let btn_stop = document.getElementById(`btn_stop`)
let btn_restart = document.getElementById(`btn_restart`)
let btn_loop = document.getElementById(`btn_loop`)
let btn_theme = document.getElementById(`btn_theme`)
let theme_menu = document.getElementById(`theme_menu`)
let dock = document.getElementById(`dock`)
let toast = document.getElementById(`toast`)
let dock_status = document.getElementById(`dock_status`)
let slide_counter = document.getElementById(`slide_counter`)

let editor = document.getElementById(`editor`)
let editor_backdrop = document.getElementById(`editor_backdrop`)
let editor_input = document.getElementById(`editor_input`)
let editor_count = document.getElementById(`editor_count`)
let editor_time = document.getElementById(`editor_time`)
let btn_apply = document.getElementById(`btn_apply`)
let btn_editor_close = document.getElementById(`btn_editor_close`)

let slides = []
let active_timeouts = []
let current_chars = []
let current_index = -1
let is_running = false
let is_done = false
let loop_enabled = false
let phase_counter = 0
let mouse_timer = null
let editor_focus_timer = null
let apply_timer = null
let toast_timer = null
let current_theme = THEMES[0].id

// Split into user-perceived characters so emoji / combined glyphs aren't torn apart
let grapheme_segmenter = (typeof Intl !== `undefined` && Intl.Segmenter)
  ? new Intl.Segmenter(undefined, { granularity: `grapheme` })
  : null

function split_chars(text) {
  if (grapheme_segmenter) {
    return Array.from(grapheme_segmenter.segment(text), s => s.segment)
  }

  return Array.from(text)
}

function clear_all_timeouts() {
  for (let i = 0; i < active_timeouts.length; i++) {
    clearTimeout(active_timeouts[i])
  }

  active_timeouts = []
}

function add_timeout(fn, delay) {
  let id = setTimeout(fn, delay)
  active_timeouts.push(id)
  return id
}

function create_particles() {
  let count = 25

  for (let i = 0; i < count; i++) {
    let p = document.createElement(`div`)
    p.className = `particle`
    let size = Math.random() * 4 + 2
    let left = Math.random() * 100
    let delay = Math.random() * 6
    let duration = Math.random() * 4 + 4

    p.style.width = size + `px`
    p.style.height = size + `px`
    p.style.left = left + `vw`
    p.style.animationDelay = delay + `s`
    p.style.animationDuration = duration + `s`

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

  function push_segment(text, cls) {
    let tokens = text.split(/(\s+)/)

    for (let tok of tokens) {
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

  let last = 0

  for (let m of line.matchAll(MARKUP_REGEX)) {
    push_segment(line.slice(last, m.index), null)
    push_segment(m[2], HIGHLIGHT_CLASSES[m[1]])
    last = m.index + m[0].length
  }

  push_segment(line.slice(last), null)
  return words
}

function get_in_stagger(char_count) {
  return Math.min(22, 1500 / Math.max(char_count, 1))
}

function get_out_stagger(char_count) {
  return Math.min(12, 700 / Math.max(char_count, 1))
}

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
  let total = reveal + read

  return Math.round(Math.min(TIMING.max, Math.max(TIMING.min, total)))
}

function parse_script(raw) {
  let chunks = raw.replace(/\r\n?/g, `\n`).split(/^[ \t]*-{3,}[ \t]*$/m)
  let result = []

  for (let chunk of chunks) {
    let raw_lines = chunk.split(`\n`).map(l => l.trim()).filter(Boolean)

    if (!raw_lines.length) {
      continue
    }

    let lines = raw_lines.map(parse_line).filter(l => l.length)

    if (!lines.length) {
      continue
    }

    result.push({ lines, duration: compute_duration(lines) })
  }

  return result
}

// ---------- Rendering / animation ----------

function build_slide_dom(slide_obj) {
  text_target.innerHTML = ``
  let char_elements = []

  for (let line of slide_obj.lines) {
    let line_div = document.createElement(`div`)
    line_div.className = `line`

    for (let word of line) {
      let word_span = document.createElement(`span`)
      word_span.className = `word`

      for (let part of word) {
        let part_span = document.createElement(`span`)
        part_span.className = `part`

        if (part.cls) {
          part_span.classList.add(part.cls)
        }

        let part_chars = split_chars(part.text)

        for (let ci = 0; ci < part_chars.length; ci++) {
          let char_span = document.createElement(`span`)
          char_span.className = `char`
          char_span.textContent = part_chars[ci]

          // Lets each char show its slice of one gradient spanning the whole highlight
          if (part.cls) {
            char_span.style.setProperty(`--hl-n`, part_chars.length)
            char_span.style.setProperty(`--hl-i`, ci)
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

function animate_in(chars) {
  let step = get_in_stagger(chars.length)

  for (let i = 0; i < chars.length; i++) {
    add_timeout(() => {
      chars[i].classList.add(`visible`)
    }, i * step)
  }
}

function animate_out(chars, callback) {
  let step = get_out_stagger(chars.length)

  for (let i = 0; i < chars.length; i++) {
    add_timeout(() => {
      chars[i].classList.remove(`visible`)
      chars[i].classList.add(`exit`)
    }, i * step)
  }

  let total_exit_time = (chars.length * step) + 450
  add_timeout(callback, total_exit_time)
}

function run_progress(duration) {
  progress_bar.style.transition = `none`
  progress_bar.style.width = `0%`
  // Force a reflow so the reset applies before the new transition starts
  void progress_bar.offsetWidth
  progress_bar.style.transition = `width ` + Math.max(0, duration) + `ms linear`
  progress_bar.style.width = `100%`
}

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

let SLIDE_IN_DELAY = 60

// Decided when the slide ends (not when it starts) so toggling loop mid-slide takes effect
function get_next_index(index) {
  if (index < slides.length - 1) {
    return index + 1
  }

  return loop_enabled ? 0 : -1
}

function show_slide(index) {
  let slide = slides[index]
  current_index = index
  // Alternate accents across the whole run so looping keeps alternating
  stage.classList.toggle(`phase-2`, (phase_counter % 2) === 1)
  phase_counter += 1

  let chars = build_slide_dom(slide)
  current_chars = chars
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

// ---------- Controls ----------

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

function restart_presentation() {
  is_running = false
  start_presentation()
}

function toggle_presentation() {
  if (is_running) {
    stop_presentation()
  }
  else {
    start_presentation()
  }
}

function set_loop(enabled) {
  loop_enabled = enabled

  try {
    localStorage.setItem(LOOP_KEY, enabled ? `1` : `0`)
  }
  catch (err) {
    // ignore
  }

  update_ui()
}

function toggle_loop() {
  set_loop(!loop_enabled)
  show_toast(loop_enabled ? `Loop on` : `Loop off`)
}

// ---------- Themes ----------

function get_theme(id) {
  return THEMES.find(t => t.id === id) || THEMES[0]
}

function set_theme(id) {
  let theme = get_theme(id)
  current_theme = theme.id
  document.documentElement.dataset.theme = theme.id

  try {
    localStorage.setItem(THEME_KEY, theme.id)
  }
  catch (err) {
    // ignore
  }

  for (let opt of theme_menu.children) {
    let active = opt.dataset.theme === theme.id
    opt.classList.toggle(`active`, active)
    opt.setAttribute(`aria-checked`, active ? `true` : `false`)
  }
}

function cycle_theme(dir) {
  let i = THEMES.findIndex(t => t.id === current_theme)
  let next = THEMES[(i + dir + THEMES.length) % THEMES.length]
  set_theme(next.id)
  show_toast(`Theme: ` + next.name)
}

function build_theme_menu() {
  for (let theme of THEMES) {
    let opt = document.createElement(`button`)
    opt.className = `theme-option`
    opt.dataset.theme = theme.id
    opt.setAttribute(`role`, `menuitemradio`)

    let [bg, a, b, c] = theme.swatch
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

function is_theme_menu_open() {
  return dock.classList.contains(`menu-open`)
}

function open_theme_menu() {
  end_intro()
  dock.classList.add(`menu-open`)
  btn_theme.setAttribute(`aria-expanded`, `true`)
}

function close_theme_menu() {
  dock.classList.remove(`menu-open`)
  btn_theme.setAttribute(`aria-expanded`, `false`)

  if (theme_menu.contains(document.activeElement)) {
    document.activeElement.blur()
  }
}

function toggle_theme_menu() {
  if (is_theme_menu_open()) {
    close_theme_menu()
  }
  else {
    open_theme_menu()
  }
}

function get_saved_theme() {
  try {
    return localStorage.getItem(THEME_KEY) || THEMES[0].id
  }
  catch (err) {
    return THEMES[0].id
  }
}

function show_toast(text) {
  toast.textContent = text
  toast.classList.add(`show`)
  clearTimeout(toast_timer)

  toast_timer = setTimeout(() => {
    toast.classList.remove(`show`)
  }, 1400)
}

function update_ui() {
  let state = is_running ? `running` : (is_done ? `done` : `idle`)
  dock_status.dataset.state = state
  document.body.classList.toggle(`is-running`, is_running)

  let shown = (current_index >= 0) ? (current_index + 1) : `–`
  slide_counter.textContent = shown + ` / ` + slides.length

  btn_start.disabled = is_running || !slides.length
  btn_stop.disabled = !is_running && !current_chars.length
  btn_restart.disabled = !slides.length

  btn_loop.classList.toggle(`is-on`, loop_enabled)
  btn_loop.setAttribute(`aria-pressed`, loop_enabled ? `true` : `false`)
  btn_loop.title = (loop_enabled ? `Loop: on` : `Loop: off`) + ` (L)`
}

// ---------- Editor ----------

function format_seconds(ms) {
  let s = Math.round(ms / 1000)
  return (s < 60) ? (`~` + s + `s`) : (`~` + Math.floor(s / 60) + `m ` + (s % 60) + `s`)
}

function update_editor_meta() {
  let parsed = parse_script(editor_input.value)
  let total = parsed.reduce((acc, s) => acc + s.duration, 0)
  editor_count.textContent = parsed.length + (parsed.length === 1 ? ` slide` : ` slides`)
  editor_time.textContent = format_seconds(total) + (loop_enabled ? ` ↻` : ``)
}

function is_editor_open() {
  return editor.classList.contains(`open`)
}

function set_editor_open(open) {
  editor.classList.toggle(`open`, open)
  editor_backdrop.classList.toggle(`open`, open)
  editor.setAttribute(`aria-hidden`, open ? `false` : `true`)
  // Keep the hidden editor out of the tab order / focus
  editor.inert = !open
}

function open_editor() {
  end_intro()
  close_theme_menu()
  clearTimeout(apply_timer)
  reset_apply_button()
  set_editor_open(true)
  update_editor_meta()
  clearTimeout(editor_focus_timer)

  editor_focus_timer = setTimeout(() => {
    if (is_editor_open()) {
      editor_input.focus()
    }
  }, 250)
}

function close_editor() {
  clearTimeout(editor_focus_timer)
  clearTimeout(apply_timer)
  reset_apply_button()
  set_editor_open(false)

  if (editor.contains(document.activeElement)) {
    document.activeElement.blur()
  }
}

function reset_apply_button() {
  btn_apply.classList.remove(`applied`)
  btn_apply.querySelector(`.btn-apply-label`).textContent = `Apply`
}

function toggle_editor() {
  if (is_editor_open()) {
    close_editor()
  }
  else {
    open_editor()
  }
}

function load_script(raw) {
  slides = parse_script(raw)
}

function apply_script() {
  let raw = editor_input.value

  try {
    localStorage.setItem(STORAGE_KEY, raw)
  }
  catch (err) {
    // storage may be unavailable (e.g. file:// in some browsers)
  }

  load_script(raw)
  stop_presentation()

  btn_apply.classList.add(`applied`)
  btn_apply.querySelector(`.btn-apply-label`).textContent = `Applied`
  clearTimeout(apply_timer)

  apply_timer = setTimeout(() => {
    close_editor()
  }, 650)
}

function get_saved_script() {
  try {
    let saved = localStorage.getItem(STORAGE_KEY)

    if (saved !== null) {
      return saved
    }
  }
  catch (err) {
    // ignore
  }

  return DEFAULT_SCRIPT
}

function get_saved_loop() {
  try {
    return localStorage.getItem(LOOP_KEY) === `1`
  }
  catch (err) {
    return false
  }
}

// ---------- Mouse activity (hide cursor + dock while running) ----------

function on_mouse_activity() {
  document.body.classList.add(`mouse-active`)
  clearTimeout(mouse_timer)

  mouse_timer = setTimeout(() => {
    document.body.classList.remove(`mouse-active`)
  }, 1800)
}

// ---------- Wiring ----------

function bind_button(btn, fn) {
  btn.addEventListener(`click`, (e) => {
    e.stopPropagation()
    btn.blur()
    fn()
  })
}

bind_button(btn_editor, toggle_editor)
bind_button(btn_start, start_presentation)
bind_button(btn_stop, stop_presentation)
bind_button(btn_restart, restart_presentation)
bind_button(btn_loop, toggle_loop)
bind_button(btn_theme, toggle_theme_menu)

// Clicking anywhere outside the dock closes the theme menu
document.addEventListener(`click`, (e) => {
  if (is_theme_menu_open() && !dock.contains(e.target)) {
    close_theme_menu()
  }
})
bind_button(btn_apply, apply_script)
bind_button(btn_editor_close, close_editor)

editor_backdrop.addEventListener(`click`, close_editor)
editor_input.addEventListener(`input`, update_editor_meta)

editor_input.addEventListener(`keydown`, (e) => {
  if ((e.ctrlKey || e.metaKey) && (e.key === `Enter`)) {
    e.preventDefault()
    apply_script()
  }
  else if (e.key === `Escape`) {
    e.preventDefault()
    close_editor()
  }
})

window.addEventListener(`keydown`, (e) => {
  if (e.target === editor_input) {
    return
  }

  if (e.ctrlKey || e.metaKey || e.altKey) {
    return
  }

  // While the editor is open only Escape should do anything
  if (is_editor_open()) {
    if (e.code === `Escape`) {
      close_editor()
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
})

window.addEventListener(`mousemove`, on_mouse_activity)

// ---------- Intro (points at the dock on load) ----------

let intro_timer = null

function begin_intro() {
  // Wait a frame so the hint's transition actually plays
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      document.body.classList.add(`intro`)
    })
  })

  intro_timer = setTimeout(end_intro, 5000)
}

function end_intro() {
  clearTimeout(intro_timer)
  document.body.classList.remove(`intro`)
}

// ---------- Init ----------

create_particles()
build_theme_menu()
set_theme(get_saved_theme())
set_editor_open(false)
loop_enabled = get_saved_loop()
editor_input.value = get_saved_script()
load_script(editor_input.value)
update_ui()
begin_intro()