// OBText: Slide flow (timed / waiting slides, next / prev), interrupts and playback controls

// ---------- Slide flow ----------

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

// Whether a slide waits for next() instead of timing out ("--- wait", or Manual advance for the playlist)
function slide_waits(slide) {
  return interrupt ? slide.wait : (slide.wait || settings.manual)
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
