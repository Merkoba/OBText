// OBText: Decks: named, saved slideshows (text, theme and settings) shared by every open copy.
// Without a deck open the page uses the "scratch" workspace, saved automatically as before.

// ---------- Deck storage ----------

// localStorage key of a deck
function deck_key(name) {
  return DECK_PREFIX + name
}

// Tidies a deck name: single spaces, trimmed, capped length
function clean_deck_name(name) {
  return String(name || ``).replace(/\s+/g, ` `).trim().slice(0, DECK_NAME_MAX)
}

// Saved deck names, sorted alphabetically
function list_decks() {
  return storage_keys(DECK_PREFIX)
    .map(k => k.slice(DECK_PREFIX.length))
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: `base` }))
}

// One setting from deck data, falling back to its default when missing or invalid
function deck_setting(data, name) {
  let def = SETTINGS[name].value
  let value = data.settings ? data.settings[name] : undefined

  if (typeof value !== typeof def) {
    return def
  }

  if (((name === `pace`) && !(value in PACES)) || ((name === `font`) && !FONTS.some(f => f.id === value))) {
    return def
  }

  return value
}

// Deck data in a fixed shape and key order, so two snapshots can be compared as JSON strings
function normalize_deck(data) {
  let out = { text: String(data.text || ``), theme: get_theme(data.theme).id, settings: {} }

  for (let name of Object.keys(SETTINGS)) {
    out.settings[name] = deck_setting(data, name)
  }

  return out
}

// A saved deck, or null when it doesn't exist or can't be read
function read_deck(name) {
  try {
    let data = JSON.parse(storage_get(deck_key(name), `null`))
    return (data && (typeof data === `object`)) ? normalize_deck(data) : null
  }
  catch (err) {
    return null
  }
}

// The scratch workspace as stored in the shared keys
function read_scratch() {
  return normalize_deck({
    text: storage_get(STORAGE_KEY, DEFAULT_SCRIPT),
    theme: storage_get(THEME_KEY, THEMES[0].id),
    settings: read_stored_settings()
  })
}

// What this page holds right now in deck form (the editor text, which Save stores)
function current_snapshot() {
  return normalize_deck({ text: editor_input.value, theme: current_theme, settings })
}

// Whether switching away would lose edits: deck changes since it was opened / saved,
// or (in scratch) editor text that was never applied
function has_unsaved_changes() {
  if (current_deck) {
    return JSON.stringify(current_snapshot()) !== deck_baseline
  }

  return editor_input.value !== storage_get(STORAGE_KEY, DEFAULT_SCRIPT)
}

// ---------- Opening / saving ----------

// Sets which deck this page has open (null = scratch) and remembers it for reloads of this tab / source
function set_current_deck(name) {
  current_deck = name
  deck_stale = false
  session_set(DECK_SESSION_KEY, name)
}

// Puts deck data on this page: editor text, settings and theme. The playlist is swapped in place,
// so running playback carries on and the new slides show from the next one on.
function apply_deck_data(data) {
  editor_input.value = data.text

  for (let name of Object.keys(SETTINGS)) {
    if (settings[name] !== data.settings[name]) {
      set_setting(name, data.settings[name])
    }
  }

  set_theme(data.theme)
  load_script(data.text)
  update_editor_meta()
  update_ui()
}

// Switches this page to a deck, or to scratch with name = null. A deck that isn't saved
// (yet) keeps the current content under its name. Running playback restarts from the top.
function switch_deck(name) {
  let was_running = is_running
  close_deck_popups()
  set_current_deck(name)
  let data = name ? read_deck(name) : read_scratch()

  if (data) {
    apply_deck_data(data)
  }

  deck_baseline = JSON.stringify(current_snapshot())
  update_deck_ui()
  emit(`deck`, { name })

  if (was_running && slides.length) {
    clear_all_timeouts()
    is_running = false
    start_presentation(APPLY_START_DELAY)
  }
  else if (was_running) {
    stop_presentation()
  }
}

// Saves this page's text, theme and settings as a deck; other pages showing it pick it up.
// The editor text also becomes this page's playlist, the same way the other pages get it.
function save_deck(name) {
  let data = current_snapshot()

  if (!storage_set(deck_key(name), JSON.stringify({ ...data, updated: Date.now() }))) {
    show_toast(`Couldn't save: storage is unavailable`)
    return false
  }

  let changed = name !== current_deck
  set_current_deck(name)
  deck_baseline = JSON.stringify(data)

  if (data.text !== applied_script) {
    load_script(data.text)
    update_ui()
  }

  update_deck_ui()
  show_toast(`Saved "${name}"`)

  if (changed) {
    emit(`deck`, { name })
  }

  return true
}

// Moves the open deck's saved copy to a new name (unsaved edits stay unsaved)
function rename_deck(name) {
  let saved = storage_get(deck_key(current_deck), null)

  if (saved !== null) {
    if (!storage_set(deck_key(name), saved)) {
      show_toast(`Couldn't rename: storage is unavailable`)
      return
    }

    storage_remove(deck_key(current_deck))
  }

  set_current_deck(name)
  update_deck_ui()
  show_toast(`Renamed to "${name}"`)
  emit(`deck`, { name })
}

// ---------- Deck bar UI (menu, inline prompt, status) ----------

// Opens the deck list under the Decks button
function open_deck_menu() {
  close_deck_prompt()
  build_deck_menu()
  deck_menu.classList.add(`open`)
  btn_deck_menu.setAttribute(`aria-expanded`, `true`)
}

// Closes the deck list
function close_deck_menu() {
  deck_menu.classList.remove(`open`)
  btn_deck_menu.setAttribute(`aria-expanded`, `false`)
}

// Fills the deck list: scratch first, then every saved deck
function build_deck_menu() {
  let names = list_decks()
  deck_menu.innerHTML = ``
  add_deck_menu_item(null, `Scratch`, `not a deck`)
  let sep = document.createElement(`div`)
  sep.className = `deck-menu-sep`
  deck_menu.appendChild(sep)

  if (!names.length) {
    let empty = document.createElement(`div`)
    empty.className = `deck-menu-empty`
    empty.textContent = `No saved decks yet`
    deck_menu.appendChild(empty)
  }

  for (let name of names) {
    add_deck_menu_item(name, name, (name === deck_pin) ? `pinned` : ``)
  }
}

// Adds one entry to the deck list (textContent only: names are user text)
function add_deck_menu_item(name, label, desc) {
  let item = document.createElement(`button`)
  let label_el = document.createElement(`span`)
  let desc_el = document.createElement(`span`)
  item.className = `deck-item`
  item.setAttribute(`role`, `menuitemradio`)
  item.setAttribute(`aria-checked`, (name === current_deck) ? `true` : `false`)
  label_el.className = `deck-item-name`
  label_el.textContent = label
  desc_el.className = `deck-item-desc`
  desc_el.textContent = desc
  item.append(label_el, desc_el)
  bind_button(item, () => request_switch(name))
  deck_menu.appendChild(item)
}

// A pick from the deck list: switches right away, or asks first when edits would be lost
function request_switch(name) {
  close_deck_menu()

  if (!has_unsaved_changes()) {
    switch_deck(name)
    return
  }

  open_deck_prompt(`Discard unsaved changes?`, null, `Discard`, () => switch_deck(name))
}

// Shows the inline prompt in place of the deck buttons: a name field prefilled with `value`,
// or a plain yes / no question when value is null. on_ok gets the cleaned name.
function open_deck_prompt(label, value, ok_label, on_ok) {
  close_deck_menu()
  deck_prompt_handler = on_ok
  deck_prompt_label.textContent = label
  btn_deck_prompt_ok.textContent = ok_label
  deck_prompt_input.hidden = value === null
  deck_prompt_input.value = value || ``
  deck_bar.classList.add(`prompting`)

  if (value === null) {
    btn_deck_prompt_ok.focus()
  }
  else {
    deck_prompt_input.focus()
    deck_prompt_input.select()
  }
}

// Hides the inline prompt and brings the deck buttons back
function close_deck_prompt() {
  deck_prompt_handler = null
  deck_bar.classList.remove(`prompting`)
}

// OK in the inline prompt. Closes it before running the handler, which may open another one
function confirm_deck_prompt() {
  let handler = deck_prompt_handler

  if (!handler) {
    return
  }

  if (deck_prompt_input.hidden) {
    close_deck_prompt()
    handler()
    return
  }

  let name = clean_deck_name(deck_prompt_input.value)

  if (!name) {
    deck_prompt_input.focus()
    return
  }

  close_deck_prompt()
  handler(name)
}

// Closes the deck list and the inline prompt; returns whether either was open
function close_deck_popups() {
  let was_open = deck_menu.classList.contains(`open`) || deck_bar.classList.contains(`prompting`)
  close_deck_menu()
  close_deck_prompt()
  return was_open
}

// Save: overwrites the open deck, or asks for a name in scratch
function save_open_deck() {
  if (current_deck) {
    save_deck(current_deck)
    return
  }

  prompt_save_as()
}

// Save as: asks for a name, then confirms before replacing a different existing deck
function prompt_save_as() {
  open_deck_prompt(`Save deck as`, current_deck || ``, `Save`, (name) => {
    if ((name !== current_deck) && list_decks().includes(name)) {
      open_deck_prompt(`Replace deck "${name}"?`, null, `Replace`, () => save_deck(name))
      return
    }

    save_deck(name)
  })
}

// Rename: asks for the new name, confirming before replacing a different existing deck
function prompt_rename() {
  if (!current_deck) {
    return
  }

  open_deck_prompt(`Rename deck`, current_deck, `Rename`, (name) => {
    if (name === current_deck) {
      return
    }

    if (list_decks().includes(name)) {
      open_deck_prompt(`Replace deck "${name}"?`, null, `Replace`, () => rename_deck(name))
      return
    }

    rename_deck(name)
  })
}

// Delete: confirms, removes the deck and goes back to scratch
function prompt_delete() {
  let name = current_deck

  if (!name) {
    return
  }

  open_deck_prompt(`Delete deck "${name}"?`, null, `Delete`, () => {
    storage_remove(deck_key(name))
    switch_deck(null)
    show_toast(`Deleted "${name}"`)
  })
}

// Syncs the editor title, unsaved dot, buttons and status line with the open deck
function update_deck_ui() {
  let dirty = has_unsaved_changes()
  let status = `Scratch · not a deck`
  deck_title.textContent = current_deck || `Scratch`
  editor.classList.toggle(`deck-dirty`, dirty)
  btn_deck_rename.disabled = !current_deck
  btn_deck_delete.disabled = !current_deck
  settings_saved.textContent = current_deck ? `Saved with the deck` : `Saved automatically`

  if (current_deck) {
    if (deck_stale) {
      status = `Changed elsewhere · Save overwrites it`
    }
    else if (storage_get(deck_key(current_deck), null) === null) {
      status = `Not saved yet`
    }
    else {
      status = dirty ? `Unsaved changes` : `Saved`
    }

    if (current_deck === deck_pin) {
      status = `Pinned · ` + status
    }
  }

  deck_status.textContent = status
}

// ---------- Live sync between open copies ----------

// Another page (tab or OBS source) changed storage. Deck changes are batched briefly,
// since a save can arrive while someone is still clicking around.
function on_storage_change(e) {
  if ((e.key !== null) && !e.key.startsWith(DECK_PREFIX)) {
    return
  }

  clearTimeout(deck_sync_timer)
  deck_sync_timer = setTimeout(sync_decks, DECK_SYNC_DELAY)
}

// Refreshes the deck list and picks up a new version of the open deck. Local edits are never
// overwritten: the deck is marked as changed elsewhere instead.
function sync_decks() {
  if (deck_menu.classList.contains(`open`)) {
    build_deck_menu()
  }

  if (!current_deck) {
    update_deck_ui()
    return
  }

  let data = read_deck(current_deck)

  if (!data || (JSON.stringify(data) === deck_baseline)) {
    update_deck_ui()
    return
  }

  if (has_unsaved_changes()) {
    deck_stale = true
    update_deck_ui()
    return
  }

  apply_deck_data(data)
  deck_baseline = JSON.stringify(current_snapshot())
  update_deck_ui()
}

// ---------- Pinning a deck to an OBS source ----------

// Deck named by the --obtext-deck CSS variable (set in a Browser Source's Custom CSS), or ``
function read_pinned_deck() {
  let raw = getComputedStyle(document.documentElement).getPropertyValue(DECK_PIN_VAR).trim()
  return clean_deck_name(raw.replace(/^(["'])(.*)\1$/, `$2`))
}

// Opens the pinned deck when the pin first shows up. Each pin is honoured once per tab / source
// session, so picking another deck by hand sticks across reloads.
function check_pinned_deck() {
  let pin = read_pinned_deck()

  if (pin === deck_pin) {
    return
  }

  deck_pin = pin

  if (pin && (session_get(DECK_PIN_SEEN_KEY, ``) !== pin)) {
    session_set(DECK_PIN_SEEN_KEY, pin)

    if ((pin !== current_deck) && !has_unsaved_changes()) {
      switch_deck(pin)
    }
  }

  update_deck_ui()
}

// OBS injects the Custom CSS after the page loads, so keep an eye on <head> for it
function watch_pinned_deck() {
  let observer = new MutationObserver(check_pinned_deck)
  observer.observe(document.head, { childList: true, subtree: true, characterData: true })
  observer.observe(document.body, { childList: true })
  window.addEventListener(`load`, check_pinned_deck)
  check_pinned_deck()
}

// ---------- Init ----------

// Reopens the deck this tab / source had open, wires the deck bar and starts syncing
function init_decks() {
  let open = clean_deck_name(session_get(DECK_SESSION_KEY, ``))

  // A deck deleted since the last reload falls back to scratch
  if (open && list_decks().includes(open)) {
    switch_deck(open)
  }
  else {
    session_set(DECK_SESSION_KEY, null)
  }

  bind_button(btn_deck_menu, () => {
    if (deck_menu.classList.contains(`open`)) {
      close_deck_menu()
    }
    else {
      open_deck_menu()
    }
  })

  bind_button(btn_deck_save, save_open_deck)
  bind_button(btn_deck_save_as, prompt_save_as)
  bind_button(btn_deck_rename, prompt_rename)
  bind_button(btn_deck_delete, prompt_delete)
  bind_button(btn_deck_prompt_ok, confirm_deck_prompt)
  bind_button(btn_deck_prompt_cancel, close_deck_prompt)

  // Enter / Escape belong to the prompt, not to the editor or the global shortcuts
  deck_prompt_input.addEventListener(`keydown`, (e) => {
    if (e.key === `Enter`) {
      e.preventDefault()
      e.stopPropagation()
      confirm_deck_prompt()
    }
    else if (e.key === `Escape`) {
      e.preventDefault()
      e.stopPropagation()
      close_deck_prompt()
    }
  })

  // Clicking anywhere outside the deck list closes it
  document.addEventListener(`pointerdown`, (e) => {
    if (deck_menu.classList.contains(`open`) && !deck_menu.parentElement.contains(e.target)) {
      close_deck_menu()
    }
  }, true)

  window.addEventListener(`storage`, on_storage_change)
  update_deck_ui()
  watch_pinned_deck()
}
