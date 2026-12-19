extends CanvasLayer
## On-screen panels: destinations and search, the card for a system, travel status and sources.

const API := "https://cosmodex.nuttakul-sv.workers.dev"
const REPOSITORY := "https://github.com/nuttakulsv/cosmodex"
const Tours := preload("res://tours.gd")
const SPACE := Color("060a1c")
const PAPER := Color("efe6d2")
const FADED := Color("b3a990")
const RED := Color("ff7262")
const GLASS := Color(0.04, 0.063, 0.19, 0.84)
# Voyager 1 leaves the Solar System at about 17 km/s, 1/17,600 of the speed of light.
const VOYAGER := 17600.0
const DESTINATIONS := ["solar-system", "alpha-centauri", "sirius", "tau-cet", "trappist-1", "vega", "betelgeuse", "polaris", "kepler-452"]
const GALAXIES := {
	"milky-way": ["ทางช้างเผือก", "Milky Way"],
	"andromeda": ["แอนดรอมิดา", "Andromeda"],
	"m33": ["สามเหลี่ยม", "Triangulum"],
	"large-magellanic-cloud": ["เมฆแมเจลแลนใหญ่", "Large Magellanic Cloud"],
	"m51": ["วังน้ำวน", "Whirlpool"],
	"m104": ["หมวกปีกกว้าง", "Sombrero"],
	"m87": ["M87", "M87"],
	"m101": ["กังหัน", "Pinwheel"],
	"m82": ["ซิการ์", "Cigar"],
}
const KIND_WORDS := [["กาแล็กซี", "galaxy"], ["ดาว", "star"], ["ดาวเคราะห์", "planet"], ["ดวงจันทร์", "moon"]]

const TEXT := {
	"subtitle": ["ท่องระบบดาวจริง 12,911 ระบบรอบดวงอาทิตย์", "Fly between 12,911 real star systems around the Sun"],
	"hint": ["ลากเพื่อหมุน เลื่อนหรือถ่างนิ้วเพื่อซูม แตะดาวเพื่อดูข้อมูล", "Drag to turn. Scroll or pinch to zoom. Tap a star to learn about it."],
	"places": ["จุดหมายแนะนำ", "Destinations"],
	"galaxies": ["กาแล็กซี", "Galaxies"],
	"group": ["กลุ่มท้องถิ่น", "Local Group"],
	"tours": ["ทัวร์นำเที่ยว", "Guided tours"],
	"logbook": ["สมุดบันทึกการสำรวจ", "Exploration logbook"],
	"log_systems": ["เดินทางไปแล้ว %d ระบบดาว", "%d star systems reached by ship"],
	"log_recent": ["ดูล่าสุด", "Seen most recently"],
	"log_empty": ["ยังไม่มีบันทึก ลองกด ดูระบบนี้ใกล้ ๆ หรือเริ่มทัวร์นำเที่ยว", "Nothing logged yet. Choose Look closer or start a guided tour."],
	"log_note": ["สมุดบันทึกเก็บไว้ในเบราว์เซอร์นี้เท่านั้น", "The logbook is kept in this browser only."],
	"look": ["ดูระบบนี้ใกล้ ๆ", "Look closer"],
	"search": ["ค้นหาดาว เช่น Sirius", "Search, for example Sirius"],
	"fly": ["เดินทางไปที่นี่", "Fly here"],
	"here": ["ยานอยู่ที่นี่", "You are here"],
	"record": ["ข้อมูลเต็มจาก API", "Full record"],
	"close": ["ปิด", "Close"],
	"licenses": ["สัญญาอนุญาตทั้งหมด", "All licenses"],
	"home": ["กลับบ้าน", "Fly home"],
	"sources": ["แหล่งข้อมูล", "Sources"],
	"star": ["ให้ดาวบน GitHub", "Star on GitHub"],
	"language": ["English", "ภาษาไทย"],
	"menu": ["จุดหมาย", "Destinations"],
	"visited": ["สำรวจแล้ว %d ระบบ", "%d systems explored"],
	"ship": ["ยานอยู่ที่ %s", "Ship at %s"],
	"jump": ["กระโดดครั้งที่ %d จาก %d ไกล %s ปีแสง", "Jump %d of %d, %s light-years"],
	"start": ["ออกเดินทาง %d ช่วงตามเส้นทางที่สั้นที่สุด", "Setting off on the shortest route, %d jumps"],
	"arrived": ["ถึงแล้ว %d ช่วง รวม %s ปีแสง", "Arrived after %d jumps and %s light-years"],
	"none": ["ไม่พบดาวชื่อนี้", "No system by that name"],
	"log_kinds": [
		["กาแล็กซีที่ดูใกล้ ๆ แล้ว %d แห่ง", "%d galaxies seen up close"],
		["ดาวฤกษ์ที่ดูใกล้ ๆ แล้ว %d ดวง", "%d stars seen up close"],
		["ดาวเคราะห์ที่ดูใกล้ ๆ แล้ว %d ดวง", "%d planets seen up close"],
		["ดวงจันทร์ที่ดูใกล้ ๆ แล้ว %d ดวง", "%d moons seen up close"],
	],
	"about": [
		"ตำแหน่งดาวมาจาก CosmoDex API ซึ่งรวมข้อมูลจาก NASA Exoplanet Archive, IAU Catalog of Star Names, Yale Bright Star Catalogue, Hipparcos และชื่อภาษาไทยจาก Wikidata เส้นทางเชื่อมดาวแต่ละดวงกับเพื่อนบ้านใกล้สุด 12 ดวง แล้วหาเส้นทางที่สั้นที่สุดด้วย A* เหมือน /v1/route ระยะทางเป็นค่าจากแคตตาล็อกและไม่คิดการเคลื่อนที่ของดาว ภาพท้องฟ้าทางช้างเผือกเป็นภาพประกอบ ดาวเคราะห์ ดาวฤกษ์ และกาแล็กซีในมุมมองใกล้วาดจากโค้ดดาวที่อ่านจากข้อมูลจริง ส่วนดาว 20 ดวงในระบบสุริยะใช้แผนที่จริงจากภาพถ่ายของยานสำรวจ ตำแหน่งดาวเคราะห์ในระบบสุริยะคำนวณจากวงโคจรเฉลี่ยของ JPL ตำแหน่งและข้อมูลกาแล็กซีมาจาก Local Volume Database, OpenNGC (CC BY-SA 4.0), Hubble Messier Catalog ของ NASA และ Wikidata แผนที่ผิวดาว 20 ดวงเป็นสาธารณสมบัติจาก NASA, JPL, USGS, NASA Earth Observatory, Scientific Visualization Studio ของ NASA, Space Science Institute, Lunar and Planetary Institute, JHU APL, SwRI, Carnegie Institution, University of Arizona และ DLR จากยาน Viking, Voyager, Galileo, Cassini, MESSENGER, LRO, Dawn และ New Horizons\n\nฟอนต์ IBM Plex Sans Thai และ Trirong ใช้สัญญาอนุญาต SIL Open Font License 1.1\nสร้างด้วย Godot Engine สัญญาอนุญาต MIT © Juan Linietsky, Ariel Manzur และผู้ร่วมพัฒนา",
		"Positions come from the CosmoDex API, which draws on the NASA Exoplanet Archive, the IAU Catalog of Star Names, the Yale Bright Star Catalogue, Hipparcos and Wikidata. Each system links to its 12 nearest neighbors, and A* finds the shortest chain of jumps, as /v1/route does. Distances are catalog values and ignore stellar motion. The Milky Way backdrop is illustrative. Close-up planets, stars and galaxies are drawn from look codes built from the measurements, and 20 Solar System bodies wear real maps made from spacecraft images. Solar System positions come from JPL mean orbital elements. Galaxy positions and facts come from the Local Volume Database, OpenNGC (CC BY-SA 4.0), NASA's Hubble Messier Catalog and Wikidata. The 20 surface maps are public domain from NASA, JPL, USGS, NASA Earth Observatory, NASA's Scientific Visualization Studio, the Space Science Institute, the Lunar and Planetary Institute, JHU APL, SwRI, the Carnegie Institution, the University of Arizona and DLR, made from Viking, Voyager, Galileo, Cassini, MESSENGER, LRO, Dawn and New Horizons images.\n\nIBM Plex Sans Thai and Trirong are under the SIL Open Font License 1.1.\nBuilt with Godot Engine, MIT License © Juan Linietsky, Ariel Manzur and contributors.",
	],
}

var world: Node3D
var thai := false
const LANGUAGE_PATH := "user://language.txt"
var root: Control
var heading_font: Font
var strong_font: Font
var title: Label
var subtitle: Label
var language: Button
var about_button: Button
var star_button: Button
var menu_button: Button
var places: PanelContainer
var places_title: Label
var places_scroll: ScrollContainer
var places_list: VBoxContainer
var search: LineEdit
var results: VBoxContainer
var shortcuts: HFlowContainer
var galaxies_title: Label
var galaxy_chips: HFlowContainer
var tours_title: Label
var tour_chips: HFlowContainer
var logbook: PanelContainer
var log_box: VBoxContainer
var look: Button
var blockers: Array = []
var card: PanelContainer
var card_name: Label
var card_other: Label
var card_kind: Label
var facts: VBoxContainer
var fly: Button
var record: Button
var close: Button
var status: Label
var status_panel: PanelContainer
var footer: Label
var about: PanelContainer
var about_text: Label
var shown := -1
var status_clock := 0.0
var narrow := false
var corner: HBoxContainer
var lift := 0.0
var marks_layer: Control
var marks: Array = []
var lower_en := PackedStringArray()
var lower_th := PackedStringArray()
var header: VBoxContainer


func t(key: String) -> String:
	return TEXT[key][0 if thai else 1]


# English counts read "1 system", not "1 systems"; Thai has no plural to fix.
func one(text: String, n: int) -> String:
	if n != 1:
		return text
	for word in ["systems", "galaxies", "stars", "planets", "moons", "jumps"]:
		text = text.replace(word, "galaxy" if word == "galaxies" else word.left(-1))
	return text


func _ready() -> void:
	# English, unless the reader chose Thai before or a first visit comes from a Thai browser.
	if FileAccess.file_exists(LANGUAGE_PATH):
		thai = FileAccess.get_file_as_string(LANGUAGE_PATH) == "th"
	else:
		thai = OS.get_locale_language() == "th"
	heading_font = preload("res://fonts/Trirong-Italic.ttf")
	strong_font = preload("res://fonts/IBMPlexSansThai-SemiBold.ttf")
	root = Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.theme = make_theme()
	add_child(root)

	# Names of systems drawn in 2D over the stars, so they stay sharp at any 3D resolution.
	marks_layer = Control.new()
	marks_layer.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	marks_layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(marks_layer)

	header = VBoxContainer.new()
	header.position = Vector2(24, 18)
	header.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(header)
	title = text_label("CosmoDex Explorer", 34, PAPER, heading_font)
	subtitle = text_label("", 15, FADED)
	for label in [title, subtitle]:
		label.autowrap_mode = TextServer.AUTOWRAP_OFF
	header.add_child(title)
	header.add_child(subtitle)

	corner = HBoxContainer.new()
	corner.add_theme_constant_override("separation", 8)
	root.add_child(corner)
	menu_button = button("", false, toggle_places)
	language = button("", false, switch_language)
	about_button = button("", false, toggle_about)
	star_button = button("", false, func() -> void: OS.shell_open(REPOSITORY))
	for b in [menu_button, language, about_button, star_button]:
		corner.add_child(b)

	places = panel()
	root.add_child(places)
	# Destinations, galaxies and tours scroll when the window is too short for all of them.
	places_scroll = ScrollContainer.new()
	places_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	places.add_child(places_scroll)
	var list := VBoxContainer.new()
	list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	list.add_theme_constant_override("separation", 10)
	places_scroll.add_child(list)
	places_list = list
	places_title = text_label("", 20, PAPER, heading_font)
	search = LineEdit.new()
	search.clear_button_enabled = true
	search.text_changed.connect(find)
	search.text_submitted.connect(submit_search)
	results = VBoxContainer.new()
	shortcuts = HFlowContainer.new()
	galaxies_title = text_label("", 20, PAPER, heading_font)
	galaxy_chips = HFlowContainer.new()
	tours_title = text_label("", 20, PAPER, heading_font)
	tour_chips = HFlowContainer.new()
	for flow in [shortcuts, galaxy_chips, tour_chips]:
		flow.add_theme_constant_override("h_separation", 6)
		flow.add_theme_constant_override("v_separation", 6)
	for node in [places_title, search, results, shortcuts, galaxies_title, galaxy_chips, tours_title, tour_chips]:
		list.add_child(node)

	card = panel()
	card.visible = false
	root.add_child(card)
	var body := VBoxContainer.new()
	body.add_theme_constant_override("separation", 8)
	card.add_child(body)
	card_name = text_label("", 30, PAPER, heading_font)
	card_other = text_label("", 14, FADED)
	card_kind = text_label("", 16, RED, strong_font)
	facts = VBoxContainer.new()
	facts.add_theme_constant_override("separation", 6)
	var actions := HFlowContainer.new()
	actions.add_theme_constant_override("h_separation", 8)
	actions.add_theme_constant_override("v_separation", 8)
	fly = button("", true, func() -> void: world.travel_to(shown))
	look = button("", false, func() -> void: world.open_system(shown))
	record = button("", false, func() -> void: OS.shell_open(API + "/v1/systems/" + world.ids[shown] + ("?locale=th" if thai else "")))
	close = button("", false, close_card)
	for b in [fly, look, record, close]:
		actions.add_child(b)
	for node in [card_name, card_other, card_kind, facts, actions]:
		body.add_child(node)

	status_panel = panel(10)
	status_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(status_panel)
	status = text_label("", 15, PAPER)
	status.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	status_panel.add_child(status)

	footer = text_label("", 14, FADED)
	footer.autowrap_mode = TextServer.AUTOWRAP_OFF
	root.add_child(footer)

	about = panel()
	about.visible = false
	root.add_child(about)
	var about_box := VBoxContainer.new()
	about_box.add_theme_constant_override("separation", 12)
	about.add_child(about_box)
	about_text = text_label("", 15, PAPER)
	about_box.add_child(about_text)
	var about_actions := HFlowContainer.new()
	about_actions.add_theme_constant_override("h_separation", 8)
	about_actions.add_theme_constant_override("v_separation", 8)
	about_box.add_child(about_actions)
	about_actions.add_child(button("", false, func() -> void: about.visible = false))
	about_actions.add_child(button("", false, func() -> void: OS.shell_open(API + "/explore/licenses.txt")))
	about_actions.add_child(button("", false, func() -> void: OS.shell_open(REPOSITORY)))

	logbook = panel()
	logbook.visible = false
	root.add_child(logbook)
	log_box = VBoxContainer.new()
	log_box.add_theme_constant_override("separation", 8)
	logbook.add_child(log_box)

	get_viewport().size_changed.connect(layout)
	refresh_text()
	layout()


func _process(delta: float) -> void:
	if status_clock > 0.0:
		status_clock -= delta
		if status_clock <= 0.0:
			status.text = t("hint")
	place_marks()


## Each mark is [text, position in space, color], most important first.
func set_marks(items: Array) -> void:
	while marks_layer.get_child_count() < items.size():
		var label := text_label("", 14, PAPER)
		label.autowrap_mode = TextServer.AUTOWRAP_OFF
		label.add_theme_constant_override("outline_size", 6)
		label.add_theme_color_override("font_outline_color", Color(SPACE, 0.85))
		marks_layer.add_child(label)
	marks = items
	for k in marks_layer.get_child_count():
		var label := marks_layer.get_child(k) as Label
		label.visible = false
		if k < items.size():
			label.text = items[k][0]
			label.add_theme_color_override("font_color", items[k][2])
			label.reset_size()
	# Only place_marks shows a label, once it has a free spot on screen.
	place_marks()


## Follow the camera, and skip a name that would cover a more important one.
func place_marks() -> void:
	var camera := get_viewport().get_camera_3d()
	if camera == null:
		return
	var taken: Array[Rect2] = []
	for box in [header, corner, places, card, about, logbook, status_panel] + blockers:
		if box.visible:
			taken.append(box.get_rect())
	var screen := Rect2(Vector2.ZERO, root.size)
	for k in marks.size():
		var label := marks_layer.get_child(k) as Label
		var at: Vector3 = marks[k][1]
		label.visible = false
		if camera.is_position_behind(at):
			continue
		# Try the right of the star first, then the left.
		var point := camera.unproject_position(at)
		for side in [Vector2(13.0, -label.size.y / 2.0), Vector2(-13.0 - label.size.x, -label.size.y / 2.0)]:
			var box := Rect2(point + side, label.size).grow(2.0)
			if screen.encloses(box) and not taken.any(func(other: Rect2) -> bool: return other.intersects(box)):
				label.position = point + side
				label.visible = true
				taken.append(box)
				break


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.is_pressed() and (event as InputEventKey).keycode == KEY_ESCAPE:
		if logbook.visible:
			toggle_logbook()
		elif world.viewer.active and not about.visible:
			world.viewer.escape()
		elif about.visible:
			about.visible = false
		else:
			close_card()


## Fit the panels to the window. Narrow windows, such as phones held upright, stack the card at the bottom.
func layout() -> void:
	# On the web the canvas has one pixel per device pixel, so the interface scales by the device pixel ratio.
	var window := Vector2(get_window().size)
	var factor := clampf(DisplayServer.screen_get_scale(), 1.0, 4.0)
	if absf(get_window().content_scale_factor - factor) > 0.001:
		get_window().content_scale_factor = factor
	var size := window / factor
	narrow = size.x < 820.0
	title.add_theme_font_size_override("font_size", 24 if narrow else 34)
	subtitle.visible = not narrow
	menu_button.visible = narrow
	# Sources also offers the repository link on phones with limited space in the top row.
	star_button.visible = size.x >= 480.0
	# Phones put the buttons in a row under the title.
	corner.reset_size()
	corner.position = Vector2(16, 58) if narrow else Vector2(size.x - corner.size.x - 24, 20)
	places.position = Vector2(24, 118)
	places.size = Vector2(300, 0)
	places.visible = not narrow
	if narrow:
		places.position = Vector2(12, 108)
		places.size = Vector2(size.x - 24, 0)
	var card_width := size.x - 24.0 if narrow else 372.0
	card.custom_minimum_size = Vector2(card_width, 0)
	card.size = Vector2(card_width, 0)
	card.position = Vector2(12, 0) if narrow else Vector2(size.x - card_width - 24, 96)
	status_panel.custom_minimum_size = Vector2(minf(size.x - 24.0, 560.0), 0)
	status_panel.size = Vector2(status_panel.custom_minimum_size.x, 0)
	footer.position = Vector2(24, size.y - 34)
	for box in [about, logbook]:
		box.custom_minimum_size = Vector2(minf(size.x - 24.0, 560.0), 0)
		box.size = Vector2(box.custom_minimum_size.x, 0)
	# Wrapped text knows its height only once its width is set, so shrink the panels a frame later.
	await get_tree().process_frame
	places_scroll.custom_minimum_size = Vector2(0, minf(places_list.get_combined_minimum_size().y, size.y - places.position.y - (60.0 if narrow else 100.0)))
	for box in [places, card, status_panel, about, logbook]:
		box.size = Vector2(box.size.x, 0)
	if narrow:
		card.position.y = size.y - card.size.y - 12
	status_panel.position = Vector2((size.x - status_panel.size.x) / 2.0, (card.position.y - status_panel.size.y - 10) if narrow and card.visible else size.y - status_panel.size.y - 52)
	footer.visible = not (narrow and card.visible)
	# When the card covers the bottom of a phone screen, the camera raises the view into the space above it.
	lift = 0.0
	if narrow and card.visible:
		lift = clampf((size.y / 2.0 - (100.0 + status_panel.position.y) / 2.0) / (size.y / 2.0), 0.0, 0.7)
	about.position = (size - about.size) / 2.0
	logbook.position = (size - logbook.size) / 2.0
	if viewing():
		for box in [places, card, status_panel, footer, menu_button]:
			box.visible = false


## Whether a point on screen falls on an open panel.
func covers(point: Vector2) -> bool:
	for box in [places, card, about, logbook]:
		if box.visible and box.get_global_rect().has_point(point):
			return true
	return false


func viewing() -> bool:
	return world.viewer != null and world.viewer.active


func enter_viewer() -> void:
	set_marks([])
	layout()


func exit_viewer() -> void:
	set_marks([])
	status.text = t("hint")
	layout()
	world.update_labels()


func toggle_about() -> void:
	about.visible = not about.visible
	layout()


func toggle_places() -> void:
	places.visible = not places.visible
	if places.visible:
		card.visible = false
		search.grab_focus()


func switch_language() -> void:
	thai = not thai
	var f := FileAccess.open(LANGUAGE_PATH, FileAccess.WRITE)
	if f:
		f.store_string("th" if thai else "en")
	refresh_text()
	world.update_labels()
	if card.visible:
		show_card(shown)
	if viewing():
		world.viewer.refresh_text()


func refresh_text() -> void:
	subtitle.text = t("subtitle")
	language.text = t("language")
	about_button.text = t("sources")
	star_button.text = t("star")
	menu_button.text = t("menu")
	places_title.text = t("places")
	search.placeholder_text = t("search")
	about_text.text = t("about")
	var about_actions := about.get_child(0).get_child(1)
	(about_actions.get_child(0) as Button).text = t("close")
	(about_actions.get_child(1) as Button).text = t("licenses")
	(about_actions.get_child(2) as Button).text = t("star")
	record.text = t("record")
	look.text = t("look")
	galaxies_title.text = t("galaxies")
	for child in galaxy_chips.get_children():
		child.queue_free()
	galaxy_chips.add_child(button(t("group"), false, choose_group))
	for id in GALAXIES:
		galaxy_chips.add_child(button(GALAXIES[id][0 if thai else 1], false, choose_galaxy.bind(id)))
	tours_title.text = t("tours")
	for child in tour_chips.get_children():
		child.queue_free()
	for k in Tours.TOURS.size():
		tour_chips.add_child(button(Tours.TOURS[k].title[0 if thai else 1], false, choose_tour.bind(k)))
	tour_chips.add_child(button(t("logbook"), false, toggle_logbook))
	if logbook.visible:
		fill_logbook()
	close.text = t("close")
	status.text = t("hint")
	for child in shortcuts.get_children():
		child.queue_free()
	for id in DESTINATIONS:
		var i: int = world.ids.find(id)
		if i >= 0:
			shortcuts.add_child(button(t("home") if i == 0 else world.display_name_for(i, thai), false, choose.bind(i)))
	find(search.text)
	update_footer()


func submit_search(_text: String) -> void:
	for child in results.get_children():
		if child is Button:
			(child as Button).pressed.emit()
			return


func choose(i: int) -> void:
	world.select(i)
	if narrow:
		places.visible = false


func choose_galaxy(id: String) -> void:
	world.open_galaxy(id)


func choose_body(i: int) -> void:
	world.open_body(i)


func choose_group() -> void:
	world.viewer.open_group()


func choose_tour(k: int) -> void:
	world.viewer.start_tour(k)


func toggle_logbook() -> void:
	logbook.visible = not logbook.visible
	if logbook.visible:
		fill_logbook()
	layout()


## Counts of what has been seen up close, then the latest few to open again.
func fill_logbook() -> void:
	for child in log_box.get_children():
		child.queue_free()
	var viewer = world.viewer
	viewer.load_bodies()
	var seen: Dictionary = viewer.logbook.get("seen", {})
	var counts := [0, 0, 0, 0]
	var known: Array = []
	for id in seen:
		if viewer.index.has(id):
			counts[viewer.kind_of[viewer.index[id]]] += 1
			known.append(id)
	known.sort_custom(func(a: String, b: String) -> bool: return seen[a] > seen[b])
	log_box.add_child(text_label(t("logbook"), 22, PAPER, heading_font))
	log_box.add_child(text_label(one(t("log_systems") % world.visited.size(), world.visited.size()), 15, PAPER))
	for kind in [2, 3, 1, 0]:
		log_box.add_child(text_label(one(TEXT.log_kinds[kind][0 if thai else 1] % counts[kind], counts[kind]), 15, PAPER))
	if known.is_empty():
		log_box.add_child(text_label(t("log_empty"), 14, FADED))
	else:
		log_box.add_child(text_label(t("log_recent"), 16, RED, strong_font))
		var recent := HFlowContainer.new()
		recent.add_theme_constant_override("h_separation", 6)
		recent.add_theme_constant_override("v_separation", 6)
		for id in known.slice(0, 8):
			var i: int = viewer.index[id]
			recent.add_child(button(viewer.display_name(i), false, open_logged.bind(i)))
		log_box.add_child(recent)
	log_box.add_child(text_label(t("log_note"), 13, FADED))
	var close_log := button(t("close"), false, toggle_logbook)
	close_log.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	log_box.add_child(close_log)


func open_logged(i: int) -> void:
	toggle_logbook()
	world.open_body(i)


## Names that start with the query come first, then names that contain it.
func find(query: String) -> void:
	for child in results.get_children():
		child.queue_free()
	var q := query.strip_edges().to_lower()
	if q.length() < 2:
		return
	if lower_en.is_empty():
		for i in world.count:
			lower_en.append(world.names_en[i].to_lower())
			lower_th.append(world.names_th[i].to_lower())
	var first: Array[int] = []
	var later: Array[int] = []
	for i in world.count:
		if lower_en[i].begins_with(q) or lower_th[i].begins_with(q) or world.ids[i].begins_with(q):
			first.append(i)
		elif later.size() < 6 and (lower_en[i].contains(q) or lower_th[i].contains(q)):
			later.append(i)
		if first.size() >= 6:
			break
	var found := (first + later).slice(0, 6)
	# Galaxies, planets and moons follow the star systems.
	var bodies: Array[int] = world.viewer.search(q, 6 - found.size()) if found.size() < 6 else []
	if found.is_empty() and bodies.is_empty():
		results.add_child(text_label(t("none"), 14, FADED))
	for i in found:
		results.add_child(button(world.display_name_for(i, thai), false, choose.bind(i)))
	for i in bodies:
		var word: String = KIND_WORDS[world.viewer.kind_of[i]][0 if thai else 1]
		results.add_child(button(world.viewer.display_name(i) + " · " + word, false, choose_body.bind(i)))


func show_card(i: int) -> void:
	shown = i
	var names := [world.names_th[i], world.names_en[i]]
	card_name.text = names[0 if thai else 1]
	card_other.text = names[1 if thai else 0] if names[0] != names[1] else world.ids[i]
	card_kind.text = describe(i)
	for child in facts.get_children():
		child.queue_free()
	for line in fact_lines(i):
		facts.add_child(text_label(line, 15, PAPER))
	fly.text = t("here") if i == world.current else t("fly")
	fly.disabled = i == world.current or world.traveling
	look.disabled = world.traveling
	card.visible = true
	if narrow:
		places.visible = false
	layout()


func close_card() -> void:
	card.visible = false
	if world.selected >= 0:
		world.deselect()
	layout()


func describe(i: int) -> String:
	return describe_star(world.types[i], world.temperature[i], i == 0)


## A plain description from temperature and spectral type, such as "Red dwarf (M5.5 V)".
func describe_star(kind: String, temp: float, sun: bool) -> String:
	if sun:
		return "ดาวฤกษ์ของเรา ดวงอาทิตย์ (G2 V)" if thai else "Our star, the Sun (G2 V)"
	var giant := RegEx.create_from_string("(?<![IVX])(III|II)(?![IV])").search(kind) != null
	var supergiant := RegEx.create_from_string("(?<![IVX])(Iab|Ia|Ib|I)(?![IV])").search(kind) != null
	var colour: Array = ["สีแดง", "red"]
	if temp >= 10000.0:
		colour = ["สีฟ้าขาว", "blue-white"]
	elif temp >= 7500.0:
		colour = ["สีขาว", "white"]
	elif temp >= 6000.0:
		colour = ["สีขาวอมเหลือง", "yellow-white"]
	elif temp >= 5200.0:
		colour = ["สีเหลือง", "yellow"]
	elif temp >= 3700.0:
		colour = ["สีส้ม", "orange"]
	var text := ""
	if kind.begins_with("D"):
		text = "ดาวแคระขาว" if thai else "White dwarf"
	elif supergiant and not giant:
		text = ("ดาวยักษ์ใหญ่" + colour[0]) if thai else sentence(colour[1] + " supergiant")
	elif giant:
		text = ("ดาวยักษ์" + colour[0]) if thai else sentence(colour[1] + " giant")
	elif temp < 3700.0:
		text = "ดาวแคระแดง" if thai else "Red dwarf"
	elif temp < 5200.0:
		text = "ดาวแคระสีส้ม" if thai else "Orange dwarf"
	elif temp < 6000.0:
		text = "ดาวสีเหลืองคล้ายดวงอาทิตย์" if thai else "Yellow star like the Sun"
	else:
		text = ("ดาว" + colour[0]) if thai else sentence(colour[1] + " star")
	return text + (" (" + kind + ")" if kind != "" else "")


static func sentence(text: String) -> String:
	return text.substr(0, 1).to_upper() + text.substr(1)


func fact_lines(i: int) -> Array[String]:
	var out: Array[String] = []
	var d: float = world.positions[i].length()
	var lum: float = world.luminosity[i]
	var planets: int = world.planet_count[i]
	if i == 0:
		out.append("บ้านของเรา ดาวเคราะห์ 8 ดวงโคจรรอบดวงอาทิตย์ รวมถึงโลก" if thai else "Our home. Eight planets orbit the Sun, Earth among them.")
	else:
		out.append(("อยู่ห่างจากดวงอาทิตย์ %s ปีแสง" if thai else "%s light-years from the Sun.") % number(d))
		out.append(("แสงที่เราเห็นคืนนี้ออกจากดาวนี้เมื่อ %s ปีก่อน" if thai else "The light we see tonight left it %s years ago.") % number(d))
	out.append(("ผิวดาวร้อนราว %s เคลวิน" if thai else "Surface about %s K.") % number(world.temperature[i]))
	if i != 0:
		if lum >= 1.5:
			out.append(("ส่องสว่างกว่าดวงอาทิตย์ %s เท่า" if thai else "%s times as luminous as the Sun.") % number(lum))
		elif lum <= 0.67:
			out.append(("ส่องสว่างเพียง 1 ใน %s ของดวงอาทิตย์" if thai else "1/%s as luminous as the Sun.") % number(1.0 / lum))
		else:
			out.append("ส่องสว่างใกล้เคียงดวงอาทิตย์" if thai else "About as luminous as the Sun.")
		if planets > 0:
			out.append(one(("พบดาวเคราะห์แล้ว %d ดวง" if thai else "%d known planets.") % planets, planets))
		else:
			out.append("ยังไม่พบดาวเคราะห์" if thai else "No known planets yet.")
	if i != world.current:
		var gap: float = world.positions[i].distance_to(world.positions[world.current])
		if world.current != 0:
			out.append(("ห่างจากยาน %s ปีแสง" if thai else "%s light-years from the ship.") % number(gap))
		out.append(("ยานวอยเอเจอร์ 1 ต้องใช้เวลาราว %s ปีจึงจะไปถึง" if thai else "Voyager 1 would need about %s years to get there.") % number(gap * VOYAGER))
	return out


func travel_started(jumps: int) -> void:
	card.visible = false
	say(one(t("start") % jumps, jumps), 0.0)
	layout()


func travel_progress(jump: int, jumps: int, length: float) -> void:
	say(t("jump") % [jump, jumps, number(length)], 0.0)


func travel_finished(_at: int, jumps: int, length: float) -> void:
	say(one(t("arrived") % [jumps, number(length)], jumps), 7.0)
	update_footer()


func say(text: String, seconds: float) -> void:
	status.text = text
	status_clock = seconds


func update_footer() -> void:
	footer.text = one(t("visited") % world.visited.size(), world.visited.size()) + "    " + (t("ship") % world.display_name_for(world.current, thai))


## Readable numbers: whole numbers with separators from 100, one decimal from 10, two below.
func number(x: float) -> String:
	if x >= 100.0:
		return world.group_digits(roundi(x))
	if x >= 10.0:
		return String.num(x, 1)
	return String.num(x, 2)


func text_label(text: String, size: int, color: Color, font: Font = null) -> Label:
	var label := Label.new()
	label.text = text
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.add_theme_font_size_override("font_size", size)
	label.add_theme_color_override("font_color", color)
	if font:
		label.add_theme_font_override("font", font)
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return label


func button(text: String, primary: bool, action: Callable) -> Button:
	var b := Button.new()
	b.text = text
	b.pressed.connect(action)
	if primary:
		b.theme_type_variation = "Primary"
	return b


func panel(margin := 18) -> PanelContainer:
	var box := PanelContainer.new()
	var style := StyleBoxFlat.new()
	style.bg_color = GLASS
	style.border_color = Color(PAPER, 0.16)
	style.set_border_width_all(1)
	style.set_corner_radius_all(16)
	style.set_content_margin_all(margin)
	box.add_theme_stylebox_override("panel", style)
	return box


func pill(fill: Color, edge: Color) -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.bg_color = fill
	style.border_color = edge
	style.set_border_width_all(1)
	style.set_corner_radius_all(20)
	style.content_margin_left = 16
	style.content_margin_right = 16
	style.content_margin_top = 7
	style.content_margin_bottom = 7
	return style


func make_theme() -> Theme:
	var theme := Theme.new()
	theme.default_font = preload("res://fonts/IBMPlexSansThai-Regular.ttf")
	theme.default_font_size = 16
	theme.set_color("font_color", "Label", PAPER)
	var styles := {
		"normal": pill(Color(0, 0, 0, 0), Color(RED, 0.45)),
		"hover": pill(Color(RED, 0.14), RED),
		"pressed": pill(Color(RED, 0.24), RED),
		"disabled": pill(Color(0, 0, 0, 0), Color(PAPER, 0.15)),
		"focus": pill(Color(0, 0, 0, 0), RED),
	}
	for state in styles:
		theme.set_stylebox(state, "Button", styles[state])
	for state in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
		theme.set_color(state, "Button", RED)
	theme.set_color("font_disabled_color", "Button", FADED)
	theme.set_font("font", "Button", strong_font)
	theme.set_font_size("font_size", "Button", 15)
	theme.set_type_variation("Primary", "Button")
	theme.set_stylebox("normal", "Primary", pill(RED, RED))
	theme.set_stylebox("hover", "Primary", pill(Color("ff8b7d"), Color("ff8b7d")))
	theme.set_stylebox("pressed", "Primary", pill(Color("e86354"), RED))
	for state in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
		theme.set_color(state, "Primary", Color("1a0b08"))
	var field := StyleBoxFlat.new()
	field.bg_color = Color(SPACE, 0.7)
	field.border_color = Color(PAPER, 0.2)
	field.set_border_width_all(1)
	field.set_corner_radius_all(10)
	field.set_content_margin_all(9)
	theme.set_stylebox("normal", "LineEdit", field)
	var focused := field.duplicate() as StyleBoxFlat
	focused.border_color = RED
	theme.set_stylebox("focus", "LineEdit", focused)
	theme.set_color("font_color", "LineEdit", PAPER)
	theme.set_color("font_placeholder_color", "LineEdit", Color(FADED, 0.8))
	theme.set_color("caret_color", "LineEdit", RED)
	theme.set_stylebox("normal", "TextEdit", field)
	theme.set_stylebox("focus", "TextEdit", focused)
	theme.set_color("font_color", "TextEdit", PAPER)
	theme.set_color("caret_color", "TextEdit", RED)
	return theme
