// OBText: Slide DOM building, character in / out animation and the progress bar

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
