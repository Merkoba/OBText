// OBText: Editor toolbar: highlight buttons, slide timing and the new-slide popover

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
  let timing = is_wait_directive(directive) ? `waits for →` : (directive || `auto`)
  tool_status.textContent = `Slide ` + (k + 1) + ` · ` + timing
}

// Opens the slide popover: "new" inserts a slide after the cursor's, "timing" edits the cursor's slide
function open_slide_pop(mode) {
  let value = editor_input.value
  let k = get_cursor_slide(value, editor_input.selectionStart)
  let sep = get_separators(value)[k]
  let directive = (mode === `timing`) && sep ? sep.directive : ``
  let choice = is_wait_directive(directive) ? `wait` : (directive ? `seconds` : `auto`)
  slide_pop_mode = mode
  slide_pop.dataset.mode = mode
  slide_pop_title.textContent = (mode === `new`) ? `New slide after slide ` + (k + 1) : `Timing of slide ` + (k + 1)
  btn_slide_pop_ok.textContent = (mode === `new`) ? `Insert slide` : `Set timing`
  slide_pop_text.value = ``
  slide_pop_seconds.value = (directive && !is_wait_directive(directive)) ? parseFloat(directive) : 5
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
  let directive = (choice === `wait`) ? `wait` : ((choice === `seconds`) ? (+seconds.toFixed(2) + `s`) : ``)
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
