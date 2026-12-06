// OBText Remote: controls OBText pages (OBS Browser Sources, browser tabs) through OBS's WebSocket server.
// Meant as an OBS custom dock (Docks → Custom Browser Docks), but works in any browser tab too.
// Pages report their state with "status" messages; this page sends them "cmd" messages.

// ---------- Elements ----------

let conn = document.getElementById(`conn`)
let conn_text = document.getElementById(`conn_text`)
let btn_conn = document.getElementById(`btn_conn`)
let conn_panel = document.getElementById(`conn_panel`)
let conn_url = document.getElementById(`conn_url`)
let conn_password = document.getElementById(`conn_password`)
let btn_connect = document.getElementById(`btn_connect`)
let source_list = document.getElementById(`source_list`)
let empty_hint = document.getElementById(`empty_hint`)
let show_text = document.getElementById(`show_text`)
let show_target = document.getElementById(`show_target`)
let show_wait = document.getElementById(`show_wait`)
let btn_show = document.getElementById(`btn_show`)

// ---------- State ----------

let link = null
let peer_id = make_peer_id()

// Page id -> { data (its last status), seen (ms), card (its DOM refs) }
let sources = new Map()

let ICONS = {
  prev: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>`,
  next: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>`,
  stop: `<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>`,
  restart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>`
}

// ---------- Connection ----------

// Connects with the address / password fields, remembering them for next time
function connect() {
  let url = conn_url.value.trim() || REMOTE_DEFAULT_URL
  conn_url.value = url
  storage_set(REMOTE_URL_KEY, url)
  storage_set(REMOTE_PASSWORD_KEY, conn_password.value)
  link_connect(link, url, conn_password.value)
}

// Shows or hides the connection settings
function set_conn_panel(open) {
  conn_panel.hidden = !open
  btn_conn.setAttribute(`aria-expanded`, open ? `true` : `false`)
}

// Connection status changed. Once connected, asks every page to report in; otherwise the
// page list is unknown, so it's cleared and the connection settings open to fix things.
function on_status(status) {
  conn.dataset.status = status
  conn_text.textContent = link_status_text(status)

  if (status === `connected`) {
    set_conn_panel(false)
    sort_sources()
    link_send(link, { kind: `ping`, from: peer_id })
    return
  }

  for (let id of [...sources.keys()]) {
    remove_source(id)
  }

  sort_sources()

  if (status !== `connecting`) {
    set_conn_panel(true)
  }
}

// A message from another client: page status reports and goodbyes (other remotes are ignored)
function on_message(msg) {
  if ((msg.from === peer_id) || (typeof msg.from !== `string`)) {
    return
  }

  if (msg.kind === `status`) {
    update_source(msg)
  }
  else if (msg.kind === `bye`) {
    remove_source(msg.from)
  }
}

// Sends a command to some pages (ids) or to "all"
function send_command(to, action, extra = {}) {
  link_send(link, { kind: `cmd`, from: peer_id, to, action, ...extra })
}

// ---------- Source list ----------

// Name shown for a page: its open deck, or Scratch
function source_label(data) {
  return data.deck || `Scratch`
}

// Short playback state: slide counter, or what's on instead
function source_state_text(data) {
  if (data.streaming) {
    return `live text`
  }

  if (data.interrupting) {
    return `message`
  }

  if (!data.running && !data.done) {
    return `stopped`
  }

  let counter = ((data.index >= 0) ? (data.index + 1) : `–`) + ` / ` + data.count

  if (data.waiting) {
    return counter + ` · waiting`
  }

  return data.done ? (counter + ` · ended`) : counter
}

// The current slide's text without highlight markup, on one line
function plain_text(text) {
  return String(text || ``).replace(MARKUP_REGEX, `$2`).replace(/\s*\n\s*/g, ` · `)
}

// A small icon button that sends `action` to one page
function make_action_button(id, action, title) {
  let btn = document.createElement(`button`)
  btn.className = `icon-btn`
  btn.title = title
  btn.setAttribute(`aria-label`, title)
  btn.innerHTML = ICONS[action]

  btn.addEventListener(`click`, () => {
    let entry = sources.get(id)

    // The play button doubles as stop while the page is playing
    if ((action === `play`) && entry && entry.data.running) {
      send_command([id], `stop`)
      return
    }

    send_command([id], action)
  })

  return btn
}

// Builds the card for a new page
function create_card(id) {
  let el = document.createElement(`article`)
  let head = document.createElement(`div`)
  let dot = document.createElement(`i`)
  let name = document.createElement(`span`)
  let tag = document.createElement(`span`)
  let state = document.createElement(`span`)
  let text = document.createElement(`div`)
  let controls = document.createElement(`div`)
  let toggle = make_action_button(id, `play`, `Play / stop`)
  let deck = document.createElement(`select`)
  el.className = `source`
  head.className = `source-head`
  dot.className = `source-dot`
  name.className = `source-name`
  tag.className = `source-tag`
  state.className = `source-state`
  text.className = `source-text`
  controls.className = `source-controls`
  deck.className = `source-deck`
  deck.title = `Open a deck`
  deck.setAttribute(`aria-label`, `Deck`)

  deck.addEventListener(`change`, () => {
    send_command([id], `deck`, { deck: deck.value || null })
  })

  head.append(dot, name, tag, state)

  controls.append(
    make_action_button(id, `prev`, `Previous slide`),
    toggle,
    make_action_button(id, `next`, `Next slide`),
    make_action_button(id, `restart`, `Restart from slide 1`),
    deck
  )

  el.append(head, text, controls)
  return { el, dot, name, tag, state, text, toggle, deck, decks_key: null }
}

// Fills a card from the page's latest status
function render_card(entry) {
  let { data, card } = entry
  let playing = data.running ? `running` : (data.done ? `done` : `idle`)
  card.el.classList.toggle(`live`, data.active === true)
  card.dot.dataset.state = data.waiting ? `waiting` : playing
  card.name.textContent = source_label(data)
  card.tag.textContent = (data.active === true) ? `LIVE` : (data.obs ? `` : `browser`)
  card.tag.hidden = !card.tag.textContent
  card.state.textContent = source_state_text(data)
  card.text.textContent = data.streaming ? `Streaming text…` : plain_text(data.text)
  card.toggle.innerHTML = data.running ? ICONS.stop : ICONS.play
  card.toggle.title = data.running ? `Stop` : `Play`
  let decks = Array.isArray(data.decks) ? data.decks.map(String) : []
  let decks_key = JSON.stringify(decks)

  // Rebuild the deck options only when the list changed, and never under an open dropdown
  if (document.activeElement !== card.deck) {
    if (decks_key !== card.decks_key) {
      card.decks_key = decks_key
      card.deck.innerHTML = ``
      card.deck.append(new Option(`Scratch`, ``))

      for (let name of decks) {
        card.deck.append(new Option(name, name))
      }
    }

    card.deck.value = data.deck || ``
  }
}

// Adds or refreshes a page from its status report
function update_source(data) {
  let entry = sources.get(data.from)
  let is_new = !entry

  if (is_new) {
    entry = { card: create_card(data.from) }
    sources.set(data.from, entry)
  }

  let reorder = is_new || !entry.data || (entry.data.active !== data.active) || (entry.data.deck !== data.deck)
  entry.data = data
  entry.seen = Date.now()
  render_card(entry)

  if (reorder) {
    sort_sources()
  }
}

// Drops a page that left or went quiet
function remove_source(id) {
  let entry = sources.get(id)

  if (!entry) {
    return
  }

  entry.card.el.remove()
  sources.delete(id)
  sort_sources()
}

// Orders cards (live first, then by name), and refreshes the "Show" target list and empty hint
function sort_sources() {
  let entries = [...sources.entries()].sort(([, a], [, b]) => {
    if ((a.data.active === true) !== (b.data.active === true)) {
      return (a.data.active === true) ? -1 : 1
    }

    return source_label(a.data).localeCompare(source_label(b.data), undefined, { sensitivity: `base` })
  })

  for (let [, entry] of entries) {
    source_list.appendChild(entry.card.el)
  }

  let picked = show_target.value
  show_target.innerHTML = ``
  show_target.append(new Option(`All pages`, `all`))

  for (let [id, entry] of entries) {
    show_target.append(new Option(source_label(entry.data) + ((entry.data.active === true) ? ` (live)` : ``), id))
  }

  show_target.value = sources.has(picked) ? picked : `all`
  empty_hint.hidden = (link.status !== `connected`) || (sources.size > 0)
}

// Pages that stopped sending heartbeats (closed, crashed, or their connection dropped)
function prune_sources() {
  let now = Date.now()

  for (let [id, entry] of sources) {
    if ((now - entry.seen) > REMOTE_STALE) {
      remove_source(id)
    }
  }
}

// ---------- Show text ----------

// Sends the message box text to the picked page(s), on top of their playlist
function send_show() {
  let text = show_text.value.trim()

  if (!text || (link.status !== `connected`)) {
    return
  }

  let to = (show_target.value === `all`) ? `all` : [show_target.value]
  send_command(to, `show`, { text, wait: show_wait.checked })
  show_text.value = ``
  show_text.focus()
}

// ---------- Init ----------

link = create_obs_link(on_message, on_status)
conn_url.value = storage_get(REMOTE_URL_KEY, REMOTE_DEFAULT_URL)
conn_password.value = storage_get(REMOTE_PASSWORD_KEY, ``)
btn_connect.addEventListener(`click`, connect)
btn_show.addEventListener(`click`, send_show)
btn_conn.addEventListener(`click`, () => set_conn_panel(conn_panel.hidden))

for (let input of [conn_url, conn_password]) {
  input.addEventListener(`keydown`, (e) => {
    if (e.key === `Enter`) {
      e.preventDefault()
      connect()
    }
  })
}

show_text.addEventListener(`keydown`, (e) => {
  if ((e.ctrlKey || e.metaKey) && (e.key === `Enter`)) {
    e.preventDefault()
    send_show()
  }
})

setInterval(prune_sources, 2000)
sort_sources()
connect()
