// OBText: Small helpers: character splitting, tracked timeouts, storage, particles

// ---------- Utils ----------

// Splits text into visible characters (graphemes when supported)
function split_chars(text) {
  if (grapheme_segmenter) {
    return Array.from(grapheme_segmenter.segment(text), s => s.segment)
  }

  return Array.from(text)
}

// Cancels every pending animation / slide timer
function clear_all_timeouts() {
  for (let timer of active_timeouts) {
    clearTimeout(timer.id)
  }

  active_timeouts = []
}

// setTimeout that is tracked so clear_all_timeouts can cancel it.
// Finished timers drop out of the list so long loops don't accumulate them.
function add_timeout(fn, delay) {
  let timer = { id: null }

  timer.id = setTimeout(() => {
    active_timeouts = active_timeouts.filter(t => t !== timer)
    fn()
  }, delay)

  active_timeouts.push(timer)
}

// Reads a localStorage value, falling back when storage is unavailable (e.g. file://)
function storage_get(key, fallback) {
  try {
    let value = localStorage.getItem(key)
    return (value === null) ? fallback : value
  }
  catch (err) {
    return fallback
  }
}

// Writes a localStorage value, silently ignoring unavailable storage
function storage_set(key, value) {
  try {
    localStorage.setItem(key, value)
  }
  catch (err) {
    // Storage may be blocked; settings just won't persist
  }
}

// Fills the background with floating particles
function create_particles() {
  let count = 25

  for (let i = 0; i < count; i++) {
    let p = document.createElement(`div`)
    let size = Math.random() * 4 + 2
    p.className = `particle`
    p.style.width = size + `px`
    p.style.height = size + `px`
    p.style.left = (Math.random() * 100) + `vw`
    p.style.animationDelay = (Math.random() * 6) + `s`
    p.style.animationDuration = (Math.random() * 4 + 4) + `s`

    // Glow colours come from the theme (--particle-a / --particle-b)
    if ((i % 2) === 1) {
      p.classList.add(`alt`)
    }

    particles_container.appendChild(p)
  }
}
