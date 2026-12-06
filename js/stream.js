// OBText: obtext.stream(): live text that types in as it arrives, paged automatically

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

  // The final page of a { wait: true } stream waits for next()
  if (is_last && st.wait) {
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
  let st = { text: ``, closed: false, cancelled: false, wait: Boolean(opts.wait), page: 0 }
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
