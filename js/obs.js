// OBText: OBS Browser Source events: restart when the source goes live, track whether it's on air

// ---------- OBS source events ----------

// The source went on air (shown in the program output) or off it. Going live restarts from
// slide 1 (the "Restart when live" setting), so a scene always opens on the first slide without
// OBS's "Shutdown source when not visible", which would also forget the open deck.
function on_obs_active(e) {
  obs_active = Boolean(e.detail && e.detail.active)
  queue_remote_status()

  if (!obs_active || !settings.live_restart || !slides.length) {
    return
  }

  // A show() / stream() message (e.g. sent from the remote just before cutting to the scene) plays out
  if (interrupt) {
    return
  }

  // Already starting, or still on slide 1: restarting would only replay its entrance
  if (is_running && (current_index <= 0)) {
    return
  }

  restart_presentation()
}

// The source became visible / hidden in any scene (including the Studio Mode preview)
function on_obs_visible(e) {
  obs_visible = Boolean(e.detail && e.detail.visible)
  queue_remote_status()
}

// Listens for the events OBS sends its Browser Sources (no-ops in a normal browser)
function init_obs_events() {
  window.addEventListener(`obsSourceActiveChanged`, on_obs_active)
  window.addEventListener(`obsSourceVisibleChanged`, on_obs_visible)
}
