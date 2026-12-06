// OBText: Wires events and starts the app. Must load last: it calls into every other file

// ---------- Init ----------

bind_button(btn_editor, () => toggle_modal(editor, open_editor))
bind_button(btn_settings, () => toggle_modal(settings_modal, open_settings))
bind_button(btn_start, start_presentation)
bind_button(btn_stop, stop_presentation)
bind_button(btn_restart, restart_presentation)
bind_button(btn_prev, prev_slide)
bind_button(btn_next, next_slide)
bind_button(btn_apply, apply_script)
bind_button(btn_demo, load_demo_script)
bind_button(btn_editor_close, () => close_modal(editor))
bind_button(btn_settings_close, () => close_modal(settings_modal))
bind_button(btn_info_close, () => close_modal(info_modal))
bind_button(btn_about, open_info)
backdrop.addEventListener(`click`, close_modals)
editor_input.addEventListener(`input`, update_editor_meta)
editor_input.addEventListener(`keydown`, on_editor_keydown)
window.addEventListener(`keydown`, on_keydown)
window.addEventListener(`mousemove`, on_mouse_activity)
load_settings()
document.body.classList.toggle(`in-obs`, Boolean(window.obsstudio))
bind_editor_tools()
create_particles()
build_theme_grid()
build_font_grid()
bind_settings_controls()
apply_settings()
set_theme(storage_get(THEME_KEY, THEMES[0].id))
set_modal_open(editor, false)
set_modal_open(settings_modal, false)
set_modal_open(info_modal, false)
editor_input.value = storage_get(STORAGE_KEY, DEFAULT_SCRIPT)
load_script(editor_input.value)
init_decks()
update_ui()
begin_intro()

// Autoplay on load (nothing to play just leaves the stage empty, rather than popping the editor open)
if (slides.length) {
  start_presentation(APPLY_START_DELAY, true)
}

window.obtext = api
emit(`ready`, get_state())
console.info(`%cOBText%c is scriptable: run obtext.help()`, `color:#00e5ff;font-weight:bold`, ``)
