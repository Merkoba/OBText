// OBText: Remote control (page side): reports this page's state to OBText Remote (control.html)
// and runs its commands, through OBS's WebSocket server (see obsws.js)

// ---------- Settings (shared by every page that shares storage) ----------

// The stored remote connection settings
function read_remote_config() {
  return {
    enabled: storage_get(REMOTE_KEY, `0`) === `1`,
    url: storage_get(REMOTE_URL_KEY, REMOTE_DEFAULT_URL),
    password: storage_get(REMOTE_PASSWORD_KEY, ``)
  }
}

// Connects or disconnects to match the stored settings, and syncs the settings controls
function apply_remote_config() {
  let config = read_remote_config()
  remote_switch.setAttribute(`aria-checked`, config.enabled ? `true` : `false`)

  // Don't overwrite a field while it's being typed in
  if (document.activeElement !== remote_url) {
    remote_url.value = config.url
  }

  if (document.activeElement !== remote_password) {
    remote_password.value = config.password
  }

  if (config.enabled) {
    link_connect(remote_link, config.url, config.password)
  }
  else {
    link_close(remote_link)
  }
}

// Stores the address / password fields and reconnects with them
function save_remote_fields() {
  storage_set(REMOTE_URL_KEY, remote_url.value.trim() || REMOTE_DEFAULT_URL)
  storage_set(REMOTE_PASSWORD_KEY, remote_password.value)
  apply_remote_config()
}

// The Remote control switch in settings
function toggle_remote() {
  let enabled = !read_remote_config().enabled
  storage_set(REMOTE_KEY, enabled ? `1` : `0`)
  save_remote_fields()
}

// Shows the connection status in settings; once connected, reports in right away and keeps a heartbeat
// so remotes can tell this page is still there
function on_remote_status(status) {
  remote_state.textContent = link_status_text(status)
  remote_state.dataset.status = status
  clearInterval(remote_heartbeat_timer)

  if (status === `connected`) {
    send_remote_status()
    remote_heartbeat_timer = setInterval(send_remote_status, REMOTE_HEARTBEAT)
  }
}

// ---------- Messages ----------

// What remotes show for this page: deck, playback state, current text and OBS on-air state
function remote_status_payload() {
  let slide = get_slides()[current_index]
  let stream = active_stream()

  return {
    kind: `status`,
    from: remote_id,
    deck: current_deck,
    pin: deck_pin,
    decks: list_decks(),
    running: is_running,
    waiting: is_waiting,
    done: is_done,
    interrupting: Boolean(interrupt),
    streaming: Boolean(stream),
    index: current_index,
    count: stream ? null : get_slides().length,
    text: stream ? `` : (slide ? slide.text.slice(0, 200) : ``),
    obs: Boolean(window.obsstudio),
    active: obs_active,
    visible: obs_visible
  }
}

// Sends this page's status now
function send_remote_status() {
  clearTimeout(remote_status_timer)
  link_send(remote_link, remote_status_payload())
}

// Sends this page's status shortly, so a burst of changes (e.g. stop + start) goes out once
function queue_remote_status() {
  if (!remote_link || (remote_link.status !== `connected`)) {
    return
  }

  clearTimeout(remote_status_timer)
  remote_status_timer = setTimeout(send_remote_status, REMOTE_STATUS_DELAY)
}

// A message from another client: remotes ask for status ("ping") or send commands to some pages
function on_remote_message(msg) {
  if (msg.from === remote_id) {
    return
  }

  if (msg.kind === `ping`) {
    queue_remote_status()
    return
  }

  if (msg.kind !== `cmd`) {
    return
  }

  let targeted = (msg.to === `all`) || (Array.isArray(msg.to) && msg.to.includes(remote_id))

  if (targeted) {
    run_remote_command(msg)
    queue_remote_status()
  }
}

// Runs one remote command. Bad input (e.g. a deck deleted meanwhile) is ignored
function run_remote_command(msg) {
  // With nothing to play, starting would open the editor, which would show up on air
  if (!slides.length && [`next`, `play`, `restart`].includes(msg.action) && !interrupt) {
    return
  }

  try {
    if (msg.action === `next`) {
      next_slide()
    }
    else if (msg.action === `prev`) {
      prev_slide()
    }
    else if (msg.action === `play`) {
      start_presentation()
    }
    else if (msg.action === `stop`) {
      stop_presentation()
    }
    else if (msg.action === `restart`) {
      restart_presentation()
    }
    else if (msg.action === `show`) {
      api_show(String(msg.text || ``), { wait: Boolean(msg.wait) })
    }
    else if (msg.action === `deck`) {
      api_open_deck((msg.deck === null) ? null : String(msg.deck))
    }
  }
  catch (err) {
    console.warn(`OBText remote:`, err.message)
  }
}

// ---------- Init ----------

// Wires the settings controls, reports state changes and connects if Remote control is on
function init_remote() {
  remote_id = make_peer_id()
  remote_link = create_obs_link(on_remote_message, on_remote_status)
  bind_button(remote_switch, toggle_remote)
  remote_url.addEventListener(`change`, save_remote_fields)
  remote_password.addEventListener(`change`, save_remote_fields)

  // Enter applies the field right away (change also fires on blur)
  for (let input of [remote_url, remote_password]) {
    input.addEventListener(`keydown`, (e) => {
      if (e.key === `Enter`) {
        e.preventDefault()
        input.blur()
      }
    })
  }

  for (let name of [`slide`, `state`, `deck`, `end`]) {
    window.addEventListener(`obtext:` + name, queue_remote_status)
  }

  // Another page (e.g. another OBS source) changed the connection settings: follow them.
  // Deck list changes reach remotes with the next heartbeat.
  window.addEventListener(`storage`, (e) => {
    if ([REMOTE_KEY, REMOTE_URL_KEY, REMOTE_PASSWORD_KEY].includes(e.key)) {
      apply_remote_config()
    }
  })

  // Lets remotes drop this page right away instead of waiting for it to go stale
  window.addEventListener(`pagehide`, () => {
    link_send(remote_link, { kind: `bye`, from: remote_id })
  })

  on_remote_status(remote_link.status)
  apply_remote_config()
}
