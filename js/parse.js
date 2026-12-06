// OBText: Script parsing: slides, separators / timing, highlight markup, durations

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

// Whether a separator directive means "wait for next()" ("hold" is the old spelling)
function is_wait_directive(directive) {
  return (directive === `wait`) || (directive === `hold`)
}

// Turns the raw script into slides, split on separator lines (see SEPARATOR_REGEX).
// Each slide: { text, lines, duration, wait, timing: "auto" | "fixed" | "wait" }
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

    let slide = { text: parts[i].trim(), lines, duration: compute_duration(lines), wait: false, timing: `auto` }

    if (is_wait_directive(directive)) {
      slide.wait = true
      slide.timing = `wait`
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
