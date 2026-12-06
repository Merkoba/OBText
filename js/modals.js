// OBText: Editor / settings / info modals, editor meta and Apply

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
    close_deck_popups()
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
  let timed = parsed.filter(s => !s.wait)
  let waits = parsed.length - timed.length
  let total = timed.reduce((acc, s) => acc + s.duration, 0)
  editor_count.textContent = parsed.length + (parsed.length === 1 ? ` slide` : ` slides`)

  if (settings.manual) {
    editor_time.textContent = `manual →`
  }
  else {
    editor_time.textContent = format_seconds(total) + (waits ? ` + ` + waits + ` wait` + (waits === 1 ? `` : `s`) : ``) + (settings.loop ? ` ↻` : ``)
  }

  update_tool_status()
  update_deck_ui()
}

// Puts the built-in demo slideshow in the editor (undoable with Ctrl+Z); Apply & Play runs it
function load_demo_script() {
  replace_range(0, editor_input.value.length, DEFAULT_SCRIPT, 0, 0)
  editor_input.scrollTop = 0
  show_toast(`Demo loaded: press Apply & Play`)
}

// Saves the script (without a deck open; decks are saved with Save), closes the editor and plays it from the top
function apply_script() {
  let raw = editor_input.value

  if (!current_deck) {
    storage_set(STORAGE_KEY, raw)
  }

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
