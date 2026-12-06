// OBText: DOM element lookups and mutable playback state shared by every file

// ---------- Elements ----------

let text_target = document.getElementById(`text_target`)
let progress_bar = document.getElementById(`progress_bar`)
let stage = document.getElementById(`stage`)
let particles_container = document.getElementById(`particles`)
let dock_status = document.getElementById(`dock_status`)
let slide_counter = document.getElementById(`slide_counter`)
let btn_editor = document.getElementById(`btn_editor`)
let btn_start = document.getElementById(`btn_start`)
let btn_stop = document.getElementById(`btn_stop`)
let btn_restart = document.getElementById(`btn_restart`)
let btn_prev = document.getElementById(`btn_prev`)
let btn_next = document.getElementById(`btn_next`)
let btn_settings = document.getElementById(`btn_settings`)
let toast = document.getElementById(`toast`)
let backdrop = document.getElementById(`editor_backdrop`)
let editor = document.getElementById(`editor`)
let editor_input = document.getElementById(`editor_input`)
let editor_count = document.getElementById(`editor_count`)
let editor_time = document.getElementById(`editor_time`)
let btn_apply = document.getElementById(`btn_apply`)
let btn_demo = document.getElementById(`btn_demo`)
let btn_editor_close = document.getElementById(`btn_editor_close`)
let info_modal = document.getElementById(`info_modal`)
let btn_info_close = document.getElementById(`btn_info_close`)
let settings_modal = document.getElementById(`settings_modal`)
let btn_settings_close = document.getElementById(`btn_settings_close`)
let btn_about = document.getElementById(`btn_about`)
let theme_grid = document.getElementById(`theme_grid`)
let font_grid = document.getElementById(`font_grid`)
let tool_status = document.getElementById(`tool_status`)
let btn_timing = document.getElementById(`btn_timing`)
let btn_new_slide = document.getElementById(`btn_new_slide`)
let slide_pop = document.getElementById(`slide_pop`)
let slide_pop_title = document.getElementById(`slide_pop_title`)
let slide_pop_text = document.getElementById(`slide_pop_text`)
let slide_pop_seconds = document.getElementById(`slide_pop_seconds`)
let btn_slide_pop_ok = document.getElementById(`btn_slide_pop_ok`)
let btn_slide_pop_cancel = document.getElementById(`btn_slide_pop_cancel`)

// ---------- State ----------

let settings = {}
let applied_script = ``
let slides = []
let interrupt = null
let interrupt_queue = []
let last_state = ``
let active_timeouts = []
let current_chars = []
let current_index = -1
let is_running = false
let is_done = false
let is_waiting = false
let slide_pop_mode = ``
let phase_counter = 0
let current_theme = THEMES[0].id
let mouse_timer = null
let last_mouse_x = null
let last_mouse_y = null
let modal_focus_timer = null
let toast_timer = null
let intro_timer = null
let intro_ended = false

// Split into user-perceived characters so emoji / combined glyphs aren't torn apart
let grapheme_segmenter = (typeof Intl !== `undefined` && Intl.Segmenter)
  ? new Intl.Segmenter(undefined, { granularity: `grapheme` })
  : null
