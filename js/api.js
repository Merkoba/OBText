// OBText: Public scripting API exposed as window.obtext

// ---------- Public API (window.obtext) ----------

// Fires a window event named "obtext:<name>" for obtext.on() listeners
function emit(name, detail) {
  window.dispatchEvent(new CustomEvent(`obtext:` + name, { detail }))
}

// Snapshot of the playback state
function get_state() {
  return {
    running: is_running,
    waiting: is_waiting,
    done: is_done,
    streaming: Boolean(active_stream()),
    interrupting: Boolean(interrupt),
    queued: interrupt_queue.length,
    index: current_index,
    count: get_slides().length,
    theme: current_theme,
    deck: current_deck,
    settings: { ...settings }
  }
}

// Shows text right away on top of the playlist, which resumes afterwards.
// Calls made while one is showing are queued. Resolves true once shown, false if cancelled.
// opts.duration (ms) overrides every slide's time; opts.wait makes every slide wait for next().
// Afterwards the page goes back to what it was doing (playing, ended or stopped); opts.hold keeps
// the last message slide up instead when the playlist wasn't playing.
function api_show(text, opts = {}) {
  let list = parse_script(String(text))

  if (!list.length) {
    return Promise.resolve(false)
  }

  for (let slide of list) {
    if (opts.duration) {
      slide.duration = Math.max(MIN_SLIDE_MS, Number(opts.duration))
    }

    if (opts.wait) {
      slide.wait = true
    }
  }

  return new Promise((resolve) => {
    let item = { slides: list, hold: Boolean(opts.hold), resolve }

    if (interrupt) {
      interrupt_queue.push(item)
      return
    }

    begin_interrupt(item, playback_snapshot())
  })
}

// Replaces the playlist (and the editor text). Plays it unless { play: false };
// only persists it across reloads with { save: true }.
function api_set_script(text, opts = {}) {
  let raw = String(text)
  editor_input.value = raw
  load_script(raw)

  // Saves into the open deck when there is one, else into the scratch workspace
  if (opts.save && current_deck) {
    save_deck(current_deck)
  }
  else if (opts.save) {
    storage_set(STORAGE_KEY, raw)
  }

  update_deck_ui()

  if ((opts.play === false) || !slides.length) {
    stop_presentation()
    return
  }

  clear_all_timeouts()
  is_running = false
  start_presentation()
}

// Starts a live stream: obtext.stream({ wait, hold }) returns { write, end, cancel, done }.
// obtext.stream(source, { wait, hold }) also pipes an async iterable / ReadableStream into it.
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

// Opens a saved deck by name (null opens scratch); throws on unknown names. Unsaved edits are dropped
function api_open_deck(name) {
  if (name === null) {
    switch_deck(null)
    return
  }

  let clean = clean_deck_name(name)

  if (!list_decks().includes(clean)) {
    throw new Error(`Unknown deck "${name}". Saved: ` + (list_decks().join(`, `) || `none`))
  }

  switch_deck(clean)
}

// Saves the page (text, theme, settings) as a deck: the open one by default. Returns whether it saved
function api_save_deck(name) {
  let clean = clean_deck_name((name === undefined) ? current_deck : name)

  if (!clean) {
    throw new Error(`No deck is open: pass a name, e.g. obtext.save_deck("intro")`)
  }

  return save_deck(clean)
}

// Subscribes to "slide", "end", "state" or "deck"; returns a function that unsubscribes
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
    `obtext.show(text, { duration, wait, hold })   Show text now; afterwards the page goes back to what it was doing`,
    `                                    (hold: keep it up if nothing was playing). Queued. Returns a Promise.`,
    `obtext.stream({ wait, hold })       Live text: returns { write(text), end(), cancel(), done }. Types in as it arrives,`,
    `                                    pages itself when long. obtext.stream(readable_or_async_iterable) pipes a source.`,
    `obtext.set_script(text, { play, save })   Replace the playlist. play defaults to true, save to false`,
    `                                    (save stores it in the open deck, or the scratch workspace).`,
    `obtext.decks() / deck()             Saved deck names / the open one (null = scratch)`,
    `obtext.open_deck(name)              Open a saved deck (null = scratch). Unsaved edits are dropped`,
    `obtext.save_deck(name?)             Save text, theme and settings as a deck (default: the open one)`,
    `obtext.get_script()                 Current playlist text`,
    `obtext.play() / stop() / restart()  Playback`,
    `obtext.next() / prev()              Step slides (next also releases a waiting slide)`,
    `obtext.set_theme(id) / themes()     ` + THEMES.map(t => t.id).join(`, `),
    `obtext.fonts()                      Font ids for obtext.set("font", id)`,
    `obtext.set(name, value) / get(name) loop, manual, pace (relaxed|normal|quick), progress, transparent, uppercase, live_restart,`,
    `                                    font (` + FONTS.map(f => f.id).join(`|`) + `)`,
    `obtext.state()                      Playback state snapshot`,
    `obtext.on(event, fn)                "slide" | "end" | "state" | "deck"; returns an unsubscribe function`,
    ``,
    `Text uses the editor syntax: --- between slides (--- 5s / --- wait set the slide above's timing),`,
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
  decks: list_decks,
  deck: () => current_deck,
  open_deck: api_open_deck,
  save_deck: api_save_deck,
  state: get_state,
  on: api_on,
  help: api_help
})
