// OBText: Settings (persisted options) plus theme and font pickers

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

    if (slide && !slide.wait) {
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
