// OBText: Load-time intro, mouse / cursor hiding and keyboard shortcuts

// ---------- Intro (points at the dock on load) ----------

// Highlights the dock and shows the "controls are up here" hint for a few seconds.
// Skipped inside OBS, where it would show on air every time the source loads.
function begin_intro() {
  if (window.obsstudio) {
    end_intro()
    return
  }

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

    if (close_deck_popups()) {
      return
    }

    close_modal(editor)
  }
}

// Global keyboard shortcuts
function on_keydown(e) {
  // Ctrl+S in the editor saves the deck (or asks for a name in scratch) instead of saving the page
  if ((e.ctrlKey || e.metaKey) && (e.code === `KeyS`) && is_modal_open(editor)) {
    e.preventDefault()
    save_open_deck()
    return
  }

  // Typing in the editor or popover; synthetic events can target window, which isn't a Node
  if ((e.target === editor_input) || ((e.target instanceof Node) && slide_pop.contains(e.target))) {
    return
  }

  // Typing in a settings field (remote address / password): only Escape (close) gets through
  if ((e.target instanceof HTMLInputElement) && (e.code !== `Escape`)) {
    return
  }

  if (e.ctrlKey || e.metaKey || e.altKey) {
    return
  }

  // While a modal is open only Escape (or the key that opened it) should do anything
  if ([editor, settings_modal, info_modal].some(is_modal_open)) {
    if (e.code === `Escape`) {
      // The deck list / prompt closes first, then the editor
      if (!close_deck_popups()) {
        close_modals()
      }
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
