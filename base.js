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
// ("--- 5s", "--- 2.5s" or "--- hold"). Anything else after the dashes keeps it a text line.
let SEPARATOR_REGEX = /^[ \t]*-{3,}(?:[ \t]+(hold|\d+(?:\.\d+)?s))?[ \t]*$/m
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
let btn_prev = document.getElementById(`btn_prev`)
let btn_next = document.getElementById(`btn_next`)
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
let font_grid = document.getElementById(`font_grid`)
let tool_status = document.getElementById(`tool_status`)
let btn_timing = document.getElementById(`btn_timing`)
let btn_new_slide = document.getElementById(`btn_new_slide`)
let slide_pop = document.getElementById(`slide_pop`)
let slide_pop_title = document.getElementById(`slide_pop_title`)
let slide_pop_text = document.getElementById(`slide_pop_text`)
let slide_pop_seconds = document.getElementById(`slide_pop_seconds`)
let btn_slide_pop_ok = document.getElementById(`btn_slide_pop_ok`)
let btn_slide_pop_cancel = document.getElementById(`btn_slide_pop_cancel`)

// ---------- State ----------

let settings = {}
let applied_script = ``
let slides = []
let interrupt = null
let interrupt_queue = []
let last_state = ``
let active_timeouts = []
let current_chars = []
let current_index = -1
let is_running = false
let is_done = false
let is_paused = false
let is_waiting = false
let slide_pop_mode = ``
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

// Turns text into rendered lines (list of words), dropping blank lines
function parse_lines(text) {
  return text.split(`\n`)
    .map(l => l.trim())
    .filter(Boolean)
    .map(parse_line)
    .filter(l => l.length)
}

// Turns the raw script into slides, split on separator lines (see SEPARATOR_REGEX).
// Each slide: { text, lines, duration, hold, timing: "auto" | "fixed" | "hold" }
function parse_script(raw) {
  // split() with a capture group interleaves chunks and directives: chunk, directive, chunk, ...
  let parts = raw.replace(/\r\n?/g, `\n`).split(SEPARATOR_REGEX)
  let result = []

  for (let i = 0; i < parts.length; i += 2) {
    let lines = parse_lines(parts[i])
    let directive = parts[i + 1]

    if (!lines.length) {
      continue
    }

    let slide = { text: parts[i].trim(), lines, duration: compute_duration(lines), hold: false, timing: `auto` }

    if (directive === `hold`) {
      slide.hold = true
      slide.timing = `hold`
    }
    else if (directive) {
      slide.duration = Math.max(MIN_SLIDE_MS, parseFloat(directive) * 1000)
      slide.timing = `fixed`
    }

    result.push(slide)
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

// The slides being played right now: an interrupt from obtext.show() or the playlist
function get_slides() {
  return interrupt ? (interrupt.slides || []) : slides
}

// Index of the slide after `index`, or -1 when the current list is over.
// Decided when the slide ends (not when it starts) so toggling loop mid-slide takes effect.
function get_next_index(index) {
  if (index < get_slides().length - 1) {
    return index + 1
  }

  return (settings.loop && !interrupt) ? 0 : -1
}

// Alternates the stage accent on every slide so consecutive slides look distinct
function next_phase() {
  stage.classList.toggle(`phase-2`, (phase_counter % 2) === 1)
  phase_counter += 1
}

// Whether a slide waits for next() instead of timing out ("--- hold", or Manual advance for the playlist)
function slide_waits(slide) {
  return interrupt ? slide.hold : (slide.hold || settings.manual)
}

// Roughly how long a slide's characters take to finish appearing
function reveal_time(char_count) {
  return SLIDE_IN_DELAY + (char_count * get_in_stagger(char_count)) + TIMING.reveal_tail
}

// Shows a slide, then schedules its exit and the next slide (or waits for next())
function show_slide(index) {
  let slide = get_slides()[index]
  let chars = build_slide_dom(slide)
  let waits = slide_waits(slide)
  current_index = index
  current_chars = chars
  is_waiting = false
  next_phase()
  update_ui()
  emit(`slide`, { index, count: get_slides().length, text: slide.text, interrupt: Boolean(interrupt) })

  add_timeout(() => {
    animate_in(chars)

    if (waits) {
      reset_progress()
    }
    else {
      run_progress(slide.duration - SLIDE_IN_DELAY)
    }
  }, SLIDE_IN_DELAY)

  // Waiting slides stay up until next() (→ key, dock button, API)
  if (waits) {
    add_timeout(() => {
      is_waiting = true
      update_ui()
    }, reveal_time(chars.length))

    return
  }

  add_timeout(() => {
    end_slide(index, chars)
  }, slide.duration)
}

// A timed slide is over: go to the next one, hand back after an interrupt, or end
function end_slide(index, chars) {
  let next = get_next_index(index)

  if ((next < 0) && !interrupt) {
    finish_playback()
    return
  }

  // Moves on to the next slide, or hands back after an interrupt
  let advance = () => {
    if (next < 0) {
      finish_interrupt()
      return
    }

    animate_out(chars, () => {
      show_slide(next)
    })
  }

  // Page is hidden / unfocused: keep this fully shown slide up and wait (see sync_pause).
  // obtext.show() messages never hold: the console / an extension usually has focus when they're sent.
  if (is_away() && !interrupt) {
    held_step = advance
    set_paused(true)
    return
  }

  advance()
}

// Jumps straight to a playlist slide (used by next / prev), exiting whatever is on screen
function go_to(index) {
  clear_all_timeouts()
  set_paused(false)
  is_waiting = false
  is_running = true
  is_done = false
  current_index = index
  update_ui()
  reset_progress()

  clear_stage(() => {
    show_slide(index)
  })
}

// Advances right away: starts playback when idle, skips a waiting or timed slide,
// moves a stream to its next page, or ends an interrupt / the playlist at the last slide
function next_slide() {
  end_intro()

  if (!is_running && !is_done) {
    start_presentation()
    return
  }

  if (interrupt && interrupt.stream) {
    stream_skip()
    return
  }

  let next = get_next_index(current_index)

  if (next >= 0) {
    if (interrupt) {
      clear_all_timeouts()
      is_waiting = false
      reset_progress()

      clear_stage(() => {
        show_slide(next)
      })

      return
    }

    go_to(next)
    return
  }

  if (interrupt) {
    clear_all_timeouts()
    is_waiting = false
    finish_interrupt()
    return
  }

  if (is_running) {
    clear_all_timeouts()
    is_waiting = false
    reset_progress()
    finish_playback()
  }
}

// Goes back one playlist slide (wrapping to the last one when looping)
function prev_slide() {
  end_intro()

  if ((!is_running && !is_done) || interrupt) {
    return
  }

  let prev = current_index - 1

  if (prev < 0) {
    prev = settings.loop ? (slides.length - 1) : 0
  }

  go_to(prev)
}

// Playback reached the end: the last slide stays on screen
function finish_playback() {
  is_running = false
  is_waiting = false
  is_done = true
  update_ui()
  emit(`end`, {})
}

// ---------- Interrupts (obtext.show) ----------

// Plays a one-off list of slides on top of the playlist, remembering where to resume
function begin_interrupt(item, resume_index) {
  interrupt = { ...item, resume_index }
  clear_all_timeouts()
  end_intro()
  hide_toast()
  set_paused(false)
  is_waiting = false
  is_running = true
  is_done = false
  update_ui()
  reset_progress()

  clear_stage(() => {
    if (item.stream) {
      stream_begin_page()
      return
    }

    show_slide(0)
  })
}

// An interrupt finished: play the next queued one, resume the playlist, or end
function finish_interrupt() {
  let done = interrupt
  interrupt = null
  done.resolve(true)

  if (interrupt_queue.length) {
    begin_interrupt(interrupt_queue.shift(), done.resume_index)
    return
  }

  // Wasn't playing before the interrupt: leave its last slide up, like a normal end
  if ((done.resume_index < 0) || !slides.length) {
    finish_playback()
    return
  }

  reset_progress()

  clear_stage(() => {
    show_slide(Math.min(done.resume_index, slides.length - 1))
  })
}

// Drops the current and queued interrupts; their promises resolve to false
function cancel_interrupts() {
  for (let item of [interrupt, ...interrupt_queue]) {
    if (item) {
      if (item.stream) {
        item.stream.cancelled = true
      }

      item.resolve(false)
    }
  }

  interrupt = null
  interrupt_queue = []
}

// ---------- Streams (obtext.stream) ----------

// Splits streamed text into pages: on "---" lines, and automatically at a sentence (or word)
// boundary once a page passes STREAM_PAGE_CHARS. Cuts only look at text that has fully
// arrived, so earlier pages never change as more text streams in.
function split_stream_pages(text) {
  let pages = []

  for (let part of text.split(/\n[ \t]*-{3,}[ \t]*(?:\n|$)/)) {
    let rest = part

    while (rest.length > STREAM_PAGE_CHARS) {
      let cut = find_page_cut(rest)
      pages.push(rest.slice(0, cut))
      rest = rest.slice(cut)
    }

    pages.push(rest)
  }

  return pages.map(p => p.trim()).filter(Boolean)
}

// Where to end a page that's too long: last sentence end in its second half, else the last space
function find_page_cut(text) {
  let window = text.slice(0, STREAM_PAGE_CHARS + 1)
  let half = STREAM_PAGE_CHARS * 0.5
  let cut = -1

  for (let m of window.matchAll(/[.!?…](?=\s)/g)) {
    if (m.index >= half) {
      cut = m.index + 1
    }
  }

  if (cut < 0) {
    let space = window.lastIndexOf(` `, STREAM_PAGE_CHARS)
    cut = (space >= half) ? space : STREAM_PAGE_CHARS
  }

  return cut
}

// The stream state of the running interrupt, if it is a stream
function active_stream() {
  return (interrupt && interrupt.stream) ? interrupt.stream : null
}

// Starts showing the stream's current page
function stream_begin_page() {
  let st = active_stream()
  st.page_started = Date.now()
  st.rendered_text = ``
  st.shown_count = 0
  st.advance_scheduled = false
  next_phase()
  update_ui()
  emit(`slide`, { index: st.page, count: null, text: ``, interrupt: true, stream: true })
  stream_render()
}

// Batches re-renders while text pours in (plain setTimeout so it also runs in hidden tabs)
function stream_schedule_render(st) {
  if (st.render_pending || (active_stream() !== st)) {
    return
  }

  st.render_pending = true

  setTimeout(() => {
    st.render_pending = false

    if (active_stream() === st) {
      stream_render()
    }
  }, 30)
}

// Redraws the current page with any new text. Chars already shown appear instantly;
// only new ones animate in, which gives the typing effect.
function stream_render() {
  let st = active_stream()
  let pages = split_stream_pages(st.text)
  let page_text = pages[st.page] || ``

  // Ended without any text: nothing to show
  if (st.closed && !pages.length) {
    finish_interrupt()
    return
  }

  if (page_text !== st.rendered_text) {
    let chars = build_slide_dom({ lines: parse_lines(page_text) })
    let keep = Math.min(st.shown_count, chars.length)

    for (let i = 0; i < chars.length; i++) {
      if (i < keep) {
        chars[i].classList.add(`instant`, `visible`)
        continue
      }

      add_timeout(() => {
        chars[i].classList.add(`visible`)
      }, (i - keep) * STREAM_STAGGER)
    }

    st.typing_until = Date.now() + ((chars.length - keep) * STREAM_STAGGER)
    st.shown_count = chars.length
    st.rendered_text = page_text
    current_chars = chars
  }

  let is_last = st.page >= pages.length - 1
  let complete = !is_last || st.closed

  if (!complete || st.advance_scheduled) {
    return
  }

  st.advance_scheduled = true

  // The final page of a { hold: true } stream waits for next()
  if (is_last && st.hold) {
    is_waiting = true
    update_ui()
    return
  }

  // Leave a finished page up long enough to read (from when it started), then move on
  let read = compute_duration(parse_lines(page_text)) - (Date.now() - st.page_started)
  let typing = Math.max(0, st.typing_until - Date.now())
  add_timeout(stream_advance, Math.max(STREAM_MIN_HOLD, read) + typing)
}

// Moves to the stream's next page, or finishes it after the last one
function stream_advance() {
  let st = active_stream()
  let pages = split_stream_pages(st.text)
  is_waiting = false

  if (st.page < pages.length - 1) {
    st.page += 1

    animate_out(current_chars, () => {
      stream_begin_page()
    })

    return
  }

  finish_interrupt()
}

// next() during a stream: skip ahead once the current page is complete
function stream_skip() {
  let st = active_stream()

  if (st.advance_scheduled) {
    clear_all_timeouts()

    // Reveal everything that was still typing so the exit animates the whole page
    for (let c of current_chars) {
      c.classList.add(`visible`)
    }

    stream_advance()
  }
}

// Creates a stream handle; text written to it plays as a live interrupt (see obtext.stream)
function create_stream(opts = {}) {
  let st = { text: ``, closed: false, cancelled: false, hold: Boolean(opts.hold), page: 0 }
  let holder = {}

  let done = new Promise((resolve) => {
    let item = { stream: st, slides: [], resolve }
    holder.item = item

    if (interrupt) {
      interrupt_queue.push(item)
      return
    }

    begin_interrupt(item, (is_running && !interrupt) ? current_index : -1)
  })

  // Appends text (any chunk size, e.g. LLM tokens)
  function write(chunk) {
    if (st.closed || st.cancelled) {
      return
    }

    st.text += String(chunk)
    stream_schedule_render(st)
  }

  // Marks the stream complete; the last page shows for its reading time, then playback resumes
  function end() {
    if (st.closed || st.cancelled) {
      return
    }

    st.closed = true
    stream_schedule_render(st)
  }

  // Stops the stream now (done resolves to false)
  function cancel() {
    if (st.cancelled) {
      return
    }

    st.cancelled = true
    holder.item.resolve(false)
    interrupt_queue = interrupt_queue.filter(i => i !== holder.item)

    if (active_stream() === st) {
      clear_all_timeouts()
      is_waiting = false
      finish_interrupt()
    }
  }

  // `done` resolves true once fully shown, false if cancelled or stopped
  return Object.freeze({ write, end, cancel, done })
}

// Feeds an async iterable / ReadableStream (strings or bytes, e.g. a fetch body) into a stream
async function pipe_into_stream(source, handle) {
  let decoder = new TextDecoder()

  // Turns a chunk into text (fetch bodies give Uint8Array)
  let to_text = (chunk) => (typeof chunk === `string`) ? chunk : decoder.decode(chunk, { stream: true })

  try {
    if (source.getReader) {
      let reader = source.getReader()

      while (true) {
        let { value, done } = await reader.read()

        if (done) {
          break
        }

        handle.write(to_text(value))
      }
    }
    else {
      for await (let chunk of source) {
        handle.write(to_text(chunk))
      }
    }
  }
  finally {
    handle.end()
  }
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
  cancel_interrupts()
  hide_cursor()
  hide_toast()
  set_paused(false)
  is_waiting = false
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
  cancel_interrupts()
  set_paused(false)
  is_waiting = false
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
  let state = is_paused ? `paused` : (is_waiting ? `waiting` : (is_running ? `running` : (is_done ? `done` : `idle`)))
  let shown = (current_index >= 0) ? (current_index + 1) : `–`
  dock_status.dataset.state = state
  dock_status.title = (state === `waiting`) ? `Waiting for → (next)` : ``
  document.body.classList.toggle(`is-running`, is_running)
  slide_counter.textContent = (interrupt && interrupt.stream) ? `live` : (shown + ` / ` + get_slides().length)
  btn_start.disabled = is_running || !slides.length
  btn_stop.disabled = !is_running && !current_chars.length
  btn_restart.disabled = !slides.length
  btn_prev.disabled = !slides.length
  btn_next.disabled = !slides.length && !interrupt

  if (state !== last_state) {
    last_state = state
    emit(`state`, get_state())
  }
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

  // Turning Manual advance off releases a slide that was only waiting because of it
  if ((name === `manual`) && !value && is_waiting && !interrupt) {
    let slide = slides[current_index]

    if (slide && !slide.hold) {
      end_slide(current_index, current_chars)
    }
  }

  if (name === `manual`) {
    update_editor_meta()
  }
}

// Applies settings that affect the page directly and syncs the settings controls
function apply_settings() {
  // A stored font that no longer exists falls back to the default
  if (!FONTS.some(f => f.id === settings.font)) {
    settings.font = SETTINGS.font.value
  }

  document.body.classList.toggle(`no-progress`, !settings.progress)
  document.body.classList.toggle(`uppercase`, settings.uppercase)
  document.body.classList.toggle(`transparent-bg`, settings.transparent)
  document.documentElement.dataset.font = settings.font

  for (let card of font_grid.children) {
    let active = card.dataset.font === settings.font
    card.classList.toggle(`active`, active)
    card.setAttribute(`aria-checked`, active ? `true` : `false`)
  }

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

// Creates one card per font in the settings modal, each previewed in its own face
function build_font_grid() {
  for (let font of FONTS) {
    let card = document.createElement(`button`)
    card.className = `font-card`
    card.dataset.font = font.id
    card.setAttribute(`role`, `radio`)

    card.innerHTML = `
      <span class="font-sample" style="font-family:${font.family};font-weight:${font.weight}">Aa</span>
      <span class="font-name">${font.name}</span>`

    bind_button(card, () => set_setting(`font`, font.id))
    font_grid.appendChild(card)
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

  if (modal === editor) {
    close_slide_pop(false)
  }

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
  let timed = parsed.filter(s => !s.hold)
  let holds = parsed.length - timed.length
  let total = timed.reduce((acc, s) => acc + s.duration, 0)
  editor_count.textContent = parsed.length + (parsed.length === 1 ? ` slide` : ` slides`)

  if (settings.manual) {
    editor_time.textContent = `manual →`
  }
  else {
    editor_time.textContent = format_seconds(total) + (holds ? ` + ` + holds + ` hold` + (holds === 1 ? `` : `s`) : ``) + (settings.loop ? ` ↻` : ``)
  }

  update_tool_status()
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

// ---------- Editor tools (toolbar + slide popover) ----------

// Separator lines in the editor text, with their positions and timing directive
function get_separators(text) {
  return [...text.matchAll(SEPARATOR_REGEX_ALL)].map(m => {
    return { start: m.index, end: m.index + m[0].length, directive: m[1] || `` }
  })
}

// Which slide (0-based chunk) the cursor is in; a cursor on a separator line belongs to the slide above
function get_cursor_slide(text, pos) {
  return get_separators(text).filter(s => s.end < pos).length
}

// The separator line text for a timing directive ("" = auto)
function separator_line(directive) {
  return directive ? (`--- ` + directive) : `---`
}

// Replaces a range of the editor text in a way that keeps Ctrl+Z working, then selects [sel_start, sel_end]
function replace_range(start, end, text, sel_start, sel_end) {
  editor_input.focus()
  editor_input.setSelectionRange(start, end)

  // execCommand keeps the native undo stack; setRangeText is the fallback
  if (!document.execCommand(`insertText`, false, text)) {
    editor_input.setRangeText(text, start, end, `end`)
  }

  editor_input.setSelectionRange(sel_start ?? start + text.length, sel_end ?? start + text.length)
  update_editor_meta()
  update_mark_buttons()
}

// Whether highlighting the current selection would cut a word. Highlights only work on whole
// words, so the text just outside the (space-trimmed) selection must not be a letter or digit.
// Selections that are already a highlight (markers inside or right around them) are fine to unwrap.
function selection_cuts_word() {
  let value = editor_input.value
  let start = editor_input.selectionStart
  let end = editor_input.selectionEnd
  let sel = value.slice(start, end)

  if (/^[*_~]/.test(sel) || /[*_~]$/.test(sel) || /[*_~]/.test(value[start - 1] || ``)) {
    return false
  }

  let core_start = start + (sel.length - sel.trimStart().length)
  let core_end = end - (sel.length - sel.trimEnd().length)

  if (core_end < core_start) {
    return false
  }

  let before = value[core_start - 1] || ``
  let after = value[core_end] || ``
  return WORD_CHAR_REGEX.test(before) || WORD_CHAR_REGEX.test(after)
}

// Enables the highlight buttons only when they would produce a valid whole-word highlight
function update_mark_buttons() {
  let cuts = selection_cuts_word()

  for (let btn of editor.querySelectorAll(`[data-mark]`)) {
    btn.disabled = cuts
  }
}

// Wraps the selection in a highlight marker (or unwraps it if it already is). With no selection,
// inserts a placeholder word inside markers and selects it so you can type over it.
function wrap_selection(mark) {
  let value = editor_input.value
  let start = editor_input.selectionStart
  let end = editor_input.selectionEnd
  let sel = value.slice(start, end)

  // Highlights only work on whole words (buttons are disabled in this case anyway)
  if (selection_cuts_word()) {
    return
  }

  if (!sel) {
    replace_range(start, end, mark + `text` + mark, start + 1, start + 5)
    return
  }

  // Already wrapped: markers included in the selection, or right around it
  if ((sel.length > 2) && sel.startsWith(mark) && sel.endsWith(mark)) {
    replace_range(start, end, sel.slice(1, -1), start, end - 2)
    return
  }

  if ((value[start - 1] === mark) && (value[end] === mark)) {
    replace_range(start - 1, end + 1, sel, start - 1, end - 1)
    return
  }

  // Markers must hug the text, so keep surrounding spaces outside; wrap each line separately
  let wrapped = sel.split(`\n`).map(line => {
    let core = line.trim()

    if (!core) {
      return line
    }

    let lead = line.slice(0, line.indexOf(core))
    let tail = line.slice(lead.length + core.length)
    return lead + mark + core + mark + tail
  }).join(`\n`)

  replace_range(start, end, wrapped, start, start + wrapped.length)
}

// Sets the timing of slide `k` by rewriting the separator after it (adding one if it's the last slide)
function set_slide_timing(k, directive) {
  let value = editor_input.value
  let sep = get_separators(value)[k]
  let line = separator_line(directive)

  if (sep) {
    replace_range(sep.start, sep.end, line)
    return
  }

  // Last slide with auto timing needs no trailing separator
  if (!directive) {
    return
  }

  let prefix = (!value || value.endsWith(`\n`)) ? `` : `\n`
  replace_range(value.length, value.length, prefix + line)
}

// Inserts a new slide after slide `k` with its own timing, and selects its text for typing
function insert_slide_after(k, text, directive) {
  let value = editor_input.value
  let sep = get_separators(value)[k]
  let body = text.trim() || `New slide`

  // Between slides: keep slide k's separator, then the new slide and its own separator
  if (sep) {
    let insert = `\n` + body + `\n` + separator_line(directive)
    let body_start = sep.end + 1
    replace_range(sep.end, sep.end, insert, body_start, body_start + body.length)
    return
  }

  // After the last slide
  let prefix = value.trim() ? ((value.endsWith(`\n`) ? `` : `\n`) + `---\n`) : ``
  let insert = prefix + body + (directive ? (`\n` + separator_line(directive)) : ``)
  let body_start = value.length + prefix.length
  replace_range(value.length, value.length, insert, body_start, body_start + body.length)
}

// Shows which slide the cursor is in and its timing, under the toolbar
function update_tool_status() {
  let value = editor_input.value
  let k = get_cursor_slide(value, editor_input.selectionStart)
  let sep = get_separators(value)[k]
  let directive = sep ? sep.directive : ``
  let timing = (directive === `hold`) ? `waits for →` : (directive || `auto`)
  tool_status.textContent = `Slide ` + (k + 1) + ` · ` + timing
}

// Opens the slide popover: "new" inserts a slide after the cursor's, "timing" edits the cursor's slide
function open_slide_pop(mode) {
  let value = editor_input.value
  let k = get_cursor_slide(value, editor_input.selectionStart)
  let sep = get_separators(value)[k]
  let directive = (mode === `timing`) && sep ? sep.directive : ``
  let choice = (directive === `hold`) ? `hold` : (directive ? `seconds` : `auto`)
  slide_pop_mode = mode
  slide_pop.dataset.mode = mode
  slide_pop_title.textContent = (mode === `new`) ? `New slide after slide ` + (k + 1) : `Timing of slide ` + (k + 1)
  btn_slide_pop_ok.textContent = (mode === `new`) ? `Insert slide` : `Set timing`
  slide_pop_text.value = ``
  slide_pop_seconds.value = directive && (directive !== `hold`) ? parseFloat(directive) : 5
  slide_pop.querySelector(`input[name="slide_timing"][value="${choice}"]`).checked = true
  slide_pop.classList.add(`open`)

  setTimeout(() => {
    ((mode === `new`) ? slide_pop_text : slide_pop.querySelector(`input[name="slide_timing"]:checked`)).focus()
  }, 50)
}

// Hides the slide popover and returns focus to the script
function close_slide_pop(refocus = true) {
  if (!slide_pop.classList.contains(`open`)) {
    return
  }

  slide_pop.classList.remove(`open`)
  slide_pop_mode = ``

  if (refocus) {
    editor_input.focus()
  }
}

// Applies the popover: builds the directive from the chosen timing and inserts / updates the slide
function confirm_slide_pop() {
  let choice = slide_pop.querySelector(`input[name="slide_timing"]:checked`).value
  let seconds = Math.max(0.5, parseFloat(slide_pop_seconds.value) || 5)
  let directive = (choice === `hold`) ? `hold` : ((choice === `seconds`) ? (+seconds.toFixed(2) + `s`) : ``)
  let k = get_cursor_slide(editor_input.value, editor_input.selectionStart)
  let mode = slide_pop_mode
  close_slide_pop()

  if (mode === `new`) {
    insert_slide_after(k, slide_pop_text.value, directive)
  }
  else {
    set_slide_timing(k, directive)
  }
}

// Keys inside the popover: Enter confirms, Escape closes (without closing the editor)
function on_slide_pop_keydown(e) {
  if (e.key === `Enter`) {
    e.preventDefault()
    confirm_slide_pop()
  }
  else if (e.key === `Escape`) {
    e.preventDefault()
    e.stopPropagation()
    close_slide_pop()
  }
}

// Wires the toolbar buttons and the popover
function bind_editor_tools() {
  for (let btn of editor.querySelectorAll(`[data-mark]`)) {
    btn.addEventListener(`mousedown`, (e) => e.preventDefault())
    bind_button(btn, () => wrap_selection(btn.dataset.mark))
  }

  bind_button(btn_timing, () => open_slide_pop(`timing`))
  bind_button(btn_new_slide, () => open_slide_pop(`new`))
  bind_button(btn_slide_pop_ok, confirm_slide_pop)
  bind_button(btn_slide_pop_cancel, () => close_slide_pop())
  slide_pop.addEventListener(`keydown`, on_slide_pop_keydown)

  // Typing seconds picks the "seconds" option
  slide_pop_seconds.addEventListener(`input`, () => {
    slide_pop.querySelector(`input[name="slide_timing"][value="seconds"]`).checked = true
  })

  for (let ev of [`keyup`, `click`, `select`]) {
    editor_input.addEventListener(ev, update_tool_status)
  }

  // Selection changes (mouse drags, shift+arrows, programmatic) decide if highlighting is allowed
  document.addEventListener(`selectionchange`, () => {
    if (document.activeElement === editor_input) {
      update_mark_buttons()
    }
  })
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

// Keys inside the editor textarea: Ctrl+Enter applies, Escape closes (the popover first)
function on_editor_keydown(e) {
  if ((e.ctrlKey || e.metaKey) && (e.key === `Enter`)) {
    e.preventDefault()
    apply_script()
  }
  else if (e.key === `Escape`) {
    e.preventDefault()

    if (slide_pop.classList.contains(`open`)) {
      close_slide_pop()
      return
    }

    close_modal(editor)
  }
}

// Global keyboard shortcuts
function on_keydown(e) {
  // Typing in the editor or popover; synthetic events can target window, which isn't a Node
  if ((e.target === editor_input) || ((e.target instanceof Node) && slide_pop.contains(e.target))) {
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

  // Next / previous: arrows, plus PageDown / PageUp which presenter clickers send
  if ((e.code === `ArrowRight`) || (e.code === `PageDown`)) {
    e.preventDefault()
    next_slide()
  }
  else if ((e.code === `ArrowLeft`) || (e.code === `PageUp`)) {
    e.preventDefault()
    prev_slide()
  }
  else if (e.code === `Space`) {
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

// ---------- Public API (window.obtext) ----------

// Fires a window event named "obtext:<name>" for obtext.on() listeners
function emit(name, detail) {
  window.dispatchEvent(new CustomEvent(`obtext:` + name, { detail }))
}

// Snapshot of the playback state
function get_state() {
  return {
    running: is_running,
    paused: is_paused,
    waiting: is_waiting,
    done: is_done,
    streaming: Boolean(active_stream()),
    interrupting: Boolean(interrupt),
    queued: interrupt_queue.length,
    index: current_index,
    count: get_slides().length,
    theme: current_theme,
    settings: { ...settings }
  }
}

// Shows text right away on top of the playlist, which resumes afterwards.
// Calls made while one is showing are queued. Resolves true once shown, false if cancelled.
// opts.duration (ms) overrides every slide's time; opts.hold makes every slide wait for next().
function api_show(text, opts = {}) {
  let list = parse_script(String(text))

  if (!list.length) {
    return Promise.resolve(false)
  }

  for (let slide of list) {
    if (opts.duration) {
      slide.duration = Math.max(MIN_SLIDE_MS, Number(opts.duration))
    }

    if (opts.hold) {
      slide.hold = true
    }
  }

  return new Promise((resolve) => {
    let item = { slides: list, resolve }

    if (interrupt) {
      interrupt_queue.push(item)
      return
    }

    begin_interrupt(item, (is_running && !interrupt) ? current_index : -1)
  })
}

// Replaces the playlist (and the editor text). Plays it unless { play: false };
// only persists it across reloads with { save: true }.
function api_set_script(text, opts = {}) {
  let raw = String(text)
  editor_input.value = raw
  load_script(raw)

  if (opts.save) {
    storage_set(STORAGE_KEY, raw)
  }

  if ((opts.play === false) || !slides.length) {
    stop_presentation()
    return
  }

  clear_all_timeouts()
  is_running = false
  start_presentation()
}

// Starts a live stream: obtext.stream({ hold }) returns { write, end, cancel, done }.
// obtext.stream(source, { hold }) also pipes an async iterable / ReadableStream into it.
function api_stream(source, opts) {
  let is_source = source && (source.getReader || source[Symbol.asyncIterator])

  if (!is_source) {
    return create_stream(source || {})
  }

  let handle = create_stream(opts || {})
  pipe_into_stream(source, handle)
  return handle
}

// Switches theme; throws on unknown ids so typos are obvious in the console
function api_set_theme(id) {
  if (!THEMES.some(t => t.id === id)) {
    throw new Error(`Unknown theme "${id}". Available: ` + THEMES.map(t => t.id).join(`, `))
  }

  set_theme(id)
}

// Changes a setting (see SETTINGS) with validation
function api_set(name, value) {
  if (!(name in SETTINGS)) {
    throw new Error(`Unknown setting "${name}". Available: ` + Object.keys(SETTINGS).join(`, `))
  }

  if (name === `font`) {
    if (!FONTS.some(f => f.id === value)) {
      throw new Error(`Unknown font "${value}". Available: ` + FONTS.map(f => f.id).join(`, `))
    }

    set_setting(name, value)
    return
  }

  if (name === `pace`) {
    if (!(value in PACES)) {
      throw new Error(`Unknown pace "${value}". Available: ` + Object.keys(PACES).join(`, `))
    }

    set_setting(name, value)
    return
  }

  set_setting(name, Boolean(value))
}

// Reads a setting's current value
function api_get(name) {
  return settings[name]
}

// Subscribes to "slide", "end" or "state"; returns a function that unsubscribes
function api_on(name, fn) {
  let handler = (e) => fn(e.detail)
  window.addEventListener(`obtext:` + name, handler)
  return () => window.removeEventListener(`obtext:` + name, handler)
}

// Prints a usage summary to the console
function api_help() {
  console.log([
    `OBText API (v${API_VERSION})`,
    ``,
    `obtext.show(text, { duration, hold })   Show text now (interrupts, then the playlist resumes). Queued. Returns a Promise.`,
    `obtext.stream({ hold })             Live text: returns { write(text), end(), cancel(), done }. Types in as it arrives,`,
    `                                    pages itself when long. obtext.stream(readable_or_async_iterable) pipes a source.`,
    `obtext.set_script(text, { play, save })   Replace the playlist. play defaults to true, save to false.`,
    `obtext.get_script()                 Current playlist text`,
    `obtext.play() / stop() / restart()  Playback`,
    `obtext.next() / prev()              Step slides (next also releases a waiting slide)`,
    `obtext.set_theme(id) / themes()     ` + THEMES.map(t => t.id).join(`, `),
    `obtext.fonts()                      Font ids for obtext.set("font", id)`,
    `obtext.set(name, value) / get(name) loop, manual, pace (relaxed|normal|quick), progress, transparent,`,
    `                                    pause_on_blur, uppercase,`,
    `                                    font (` + FONTS.map(f => f.id).join(`|`) + `)`,
    `obtext.state()                      Playback state snapshot`,
    `obtext.on(event, fn)                "slide" | "end" | "state"; returns an unsubscribe function`,
    ``,
    `Text uses the editor syntax: --- between slides (--- 5s / --- hold set the slide above's timing),`,
    `*cyan* _pink_ ~green~ highlights.`,
    `Example: obtext.show("Build *passed* ✅", { duration: 4000 })`
  ].join(`\n`))
}

// Frozen so page scripts / userscripts can't accidentally replace parts of it
let api = Object.freeze({
  version: API_VERSION,
  show: api_show,
  stream: api_stream,
  set_script: api_set_script,
  get_script: () => applied_script,
  play: () => start_presentation(),
  stop: stop_presentation,
  restart: restart_presentation,
  next: next_slide,
  prev: prev_slide,
  set_theme: api_set_theme,
  themes: () => THEMES.map(t => t.id),
  fonts: () => FONTS.map(f => f.id),
  set: api_set,
  get: api_get,
  state: get_state,
  on: api_on,
  help: api_help
})

// ---------- Init ----------

bind_button(btn_editor, () => toggle_modal(editor, open_editor))
bind_button(btn_settings, () => toggle_modal(settings_modal, open_settings))
bind_button(btn_start, start_presentation)
bind_button(btn_stop, stop_presentation)
bind_button(btn_restart, restart_presentation)
bind_button(btn_prev, prev_slide)
bind_button(btn_next, next_slide)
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
document.body.classList.toggle(`in-obs`, Boolean(window.obsstudio))
bind_editor_tools()
create_particles()
build_theme_grid()
build_font_grid()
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
window.obtext = api
emit(`ready`, get_state())
console.info(`%cOBText%c is scriptable: run obtext.help()`, `color:#00e5ff;font-weight:bold`, ``)
