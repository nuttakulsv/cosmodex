extends Node3D
## Close-up views: a star system with its planets in orbit, one body to turn in your hands, a whole galaxy,
## or the Milky Way's neighbors at their real places. Bodies come from data/bodies.bin, and each is drawn
## from its look code by look.gd. Guided tours and the logbook of bodies seen up close live here too.

const Look := preload("res://look.gd")
const Tours := preload("res://tours.gd")
const BEACON := preload("res://shaders/beacon.gdshader")
const DATA_PATH := "res://data/bodies.bin"
const LOG_PATH := "user://logbook.json"
# In the Local Group view one scene unit is 10,000 light-years, with the Sun at the origin.
const UNIT_LY := 10000.0
const NEIGHBORS := ["milky-way", "andromeda", "m33", "large-magellanic-cloud", "small-magellanic-cloud"]
const RINGS := [1e6, 3e6, 1e7, 3e7]
const GROUP_LABELS := 30
const API := "https://cosmodex.nuttakul-sv.workers.dev"
const PAPER := Color("efe6d2")
const FADED := Color("b3a990")
const RED := Color("ff7262")
const FOV := 50.0
const J2000 := 946728000.0
const SPEEDS := [1.0, 30.0, 0.0]
const EARTH_KM := 6371.0084
const EARTH_KG := 5.97217e24
const SUN_KM := 695700.0
const SUN_KG := 1.98840987e30
const AU_KM := 149597870.7
const MOONS_SHOWN := 12
const GALAXIES := ["milky-way", "andromeda", "m33", "large-magellanic-cloud", "m51", "m104", "m87", "m101", "m82"]
const COLLECTIONS := ["galaxies", "stars", "planets", "moons"]
const MONTHS_TH := ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."]
const MONTHS_EN := ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

const TEXT := {
	"back": ["กลับแผนที่ดาว", "Star map"],
	"whole": ["ทั้งระบบ", "Whole system"],
	"speed": [["1 วัน ต่อวินาที", "1 day/s"], ["1 เดือน ต่อวินาที", "1 month/s"], ["หยุดเวลา", "Paused"]],
	"record": ["ข้อมูลเต็มจาก API", "Full record"],
	"code": ["โค้ดดาว", "Look code"],
	"apply": ["ใช้โค้ดนี้", "Use this code"],
	"reset": ["คืนค่าเดิม", "Restore"],
	"close": ["ปิด", "Close"],
	"code_help": [
		"ดาวทุกดวงวาดจากโค้ดบรรทัดเดียว ลองแก้สีใน colors= เพิ่ม ring=1.5,2.4,.8,d8c7a4 หรือ spot=20,0,15,ffffff แล้วกดใช้โค้ดนี้",
		"Every body is drawn from one line of code. Change the colors=, add ring=1.5,2.4,.8,d8c7a4 or spot=20,0,15,ffffff, then use the code.",
	],
	"bad_code": ["อ่านโค้ดนี้ไม่ได้ ต้องขึ้นต้นด้วย rock, gas, star หรือ galaxy", "This code can't be read. Start it with rock, gas, star or galaxy."],
	"here": ["ดวงอาทิตย์อยู่ตรงนี้", "The Sun is here"],
	"note_home": [
		"สีและลวดลายวาดจากโค้ดดาวตามภาพถ่ายของยานสำรวจ ไม่ใช่ภาพถ่ายหรือแผนที่จริง",
		"Colors and patterns are drawn from its look code after spacecraft images. This is not a photograph or a map.",
	],
	"note_map": [
		"ผิวดาวเป็นแผนที่จริงจากภาพถ่ายของยานสำรวจ (NASA และ USGS) ห่อรอบทรงกลม",
		"The surface is a real map made from spacecraft images by NASA and USGS, wrapped around the globe.",
	],
	"note_far": [
		"ยังไม่มีใครเห็นหน้าตาดาวดวงนี้ ภาพนี้วาดจากขนาด มวล และอุณหภูมิที่วัดได้",
		"No one has seen this world up close. It is drawn from its measured size, mass and temperature.",
	],
	"note_star": ["ผิวดาววาดจากอุณหภูมิและชนิดของดาว", "The surface is drawn from the star's temperature and type."],
	"note_galaxy": ["รูปทรงวาดจากชนิดของกาแล็กซี ไม่ใช่ภาพถ่าย", "Its shape is drawn from the galaxy's type, not from a photograph."],
	"note_orbits": ["ขนาดและระยะห่างถูกย่อให้เห็นพร้อมกัน", "Sizes and distances are squeezed to fit."],
	"note_dates": ["ดาวเคราะห์อยู่ตามตำแหน่งจริงในวันที่แสดง", "The planets sit where they really are on the date shown."],
	"group": ["กลุ่มท้องถิ่น", "Local Group"],
	"group_whole": ["ภาพรวม", "Overview"],
	"group_kind": ["กาแล็กซีเพื่อนบ้านของทางช้างเผือก", "The Milky Way's neighbors"],
	"group_count": ["มีกาแล็กซีอยู่ตามตำแหน่งจริง %d แห่ง เมื่อมองจากดวงอาทิตย์", "%d galaxies sit at their real places as seen from the Sun."],
	"group_rings": ["วงกลมบอกระยะจากใจกลางทางช้างเผือก", "Circles mark distances from the Milky Way's center."],
	"group_members": [
		"ทางช้างเผือก แอนดรอเมดา และกาแล็กซีสามเหลี่ยมเป็นสมาชิกใหญ่ ที่เหลือส่วนใหญ่เป็นกาแล็กซีแคระ",
		"The Milky Way, Andromeda and Triangulum are the big members. Most of the rest are dwarf galaxies.",
	],
	"group_zoom": ["ซูมออกเพื่อดูกาแล็กซีที่ไกลกว่านั้น เช่น M87 ในกระจุกดาราจักรหญิงสาว", "Zoom out for farther galaxies, such as M87 in the Virgo Cluster."],
	"note_group": ["ขนาดของกาแล็กซีเป็นสัดส่วนจริง รูปทรงวาดจากชนิดของกาแล็กซี ไม่ใช่ภาพถ่าย", "Galaxy sizes are to scale. Shapes are drawn from their types, not from photographs."],
	"from_mw": ["ห่างจากใจกลางทางช้างเผือก %s ปีแสง", "%s light-years from the Milky Way's center."],
	"light_years": ["%s ปีแสง", "%s light-years"],
	"closer": ["ดูกาแล็กซีนี้ใกล้ ๆ", "Look closer"],
	"stop": ["ป้ายที่ %d จาก %d", "Stop %d of %d"],
	"previous": ["ก่อนหน้า", "Back"],
	"next": ["ถัดไป", "Next"],
	"end_tour": ["จบทัวร์", "End tour"],
}

const TYPE_TEXT := {
	"terrestrial planet": ["ดาวเคราะห์หิน", "Rocky planet"],
	"gas giant": ["ดาวเคราะห์ยักษ์แก๊ส", "Gas giant"],
	"ice giant": ["ดาวเคราะห์ยักษ์น้ำแข็ง", "Ice giant"],
	"dwarf planet": ["ดาวเคราะห์แคระ", "Dwarf planet"],
	"ultra-hot-jupiter": ["ดาวพฤหัสร้อนจัด นอกระบบสุริยะ", "Ultra-hot Jupiter beyond the Solar System"],
	"hot-jupiter": ["ดาวพฤหัสร้อน นอกระบบสุริยะ", "Hot Jupiter beyond the Solar System"],
	"warm-giant": ["ดาวยักษ์แก๊สอุ่น นอกระบบสุริยะ", "Warm gas giant beyond the Solar System"],
	"cold-giant": ["ดาวยักษ์แก๊สเย็น นอกระบบสุริยะ", "Cold gas giant beyond the Solar System"],
	"ice-giant": ["ดาวยักษ์น้ำแข็ง นอกระบบสุริยะ", "Ice giant beyond the Solar System"],
	"sub-neptune": ["ดาวเนปจูนจิ๋ว นอกระบบสุริยะ", "Sub-Neptune beyond the Solar System"],
	"super-earth": ["ซูเปอร์เอิร์ธ นอกระบบสุริยะ", "Super-Earth beyond the Solar System"],
	"rocky-planet": ["ดาวเคราะห์หิน นอกระบบสุริยะ", "Rocky planet beyond the Solar System"],
	"lava-world": ["ดาวลาวา นอกระบบสุริยะ", "Lava world beyond the Solar System"],
	"icy-world": ["ดาวน้ำแข็ง นอกระบบสุริยะ", "Icy world beyond the Solar System"],
}
const GALAXY_TEXT := {
	"spiral": ["กาแล็กซีกังหัน", "Spiral galaxy"],
	"barred": ["กาแล็กซีกังหันมีคาน", "Barred spiral galaxy"],
	"elliptical": ["กาแล็กซีรี", "Elliptical galaxy"],
	"lenticular": ["กาแล็กซีรูปเลนส์", "Lenticular galaxy"],
	"irregular": ["กาแล็กซีไร้รูปแบบ", "Irregular galaxy"],
	"dwarf": ["กาแล็กซีแคระ", "Dwarf galaxy"],
	"ring": ["กาแล็กซีวงแหวน", "Ring galaxy"],
}

var world: Node3D
var ui: CanvasLayer
var active := false
var loaded := false

var n := 0
var system_of := PackedInt32Array()
var parent_of := PackedInt32Array()
var kind_of := PackedInt32Array()
var flags_of := PackedInt32Array()
var radius_of := PackedFloat32Array()
var mass_of := PackedFloat32Array()
var temp_of := PackedFloat32Array()
var day_of := PackedFloat32Array()
var year_of := PackedFloat32Array()
var orbit_of := PackedFloat32Array()
var distance_of := PackedFloat32Array()
var elements := PackedFloat64Array()
var ids := PackedStringArray()
var names_en := PackedStringArray()
var names_th := PackedStringArray()
var types := PackedStringArray()
var looks := PackedStringArray()
var lower_en := PackedStringArray()
var lower_th := PackedStringArray()
var index := {}
var kids := {}
var tops := {}
var element_row := {}

var camera: Camera3D
var holder: Node3D
var orbit_mesh: ImmediateMesh
var moon_orbit_mesh: ImmediateMesh
var moon_orbit_node: MeshInstance3D
var line_material: StandardMaterial3D
var shown := {}
var size_of := {}
var path_of := {}
var angle_of := {}
var star_at := {}
var mode := ""
var system := -1
var focus_body := -1
var overview := true
var moons_for := -1
var extent := 10.0
var sim_days := 0.0
var speed := 0
var edited := {}
var here_mark := Vector3.INF
var focus_offset := Vector3.ZERO
var last_sun_angle := INF
var galaxy_count := 0
var place_of := PackedVector3Array()
var galaxy_at := {}
var group_center := Vector3.ZERO
var group_labels: Array[int] = []
var beacon_material: ShaderMaterial
var extra_galaxy := -1
var tour := -1
var stop := 0
var logbook := {}

var focus := Vector3.ZERO
var yaw := 0.7
var yaw_target := 0.7
var pitch := 0.42
var pitch_target := 0.42
var log_distance := log(30.0)
var log_distance_target := log(30.0)
var dragging := false
var drag_moved := 0.0
var touches := {}
var pinch := 0.0

var bar: PanelContainer
var back: Button
var speed_button: Button
var date_label: Label
var strip_scroll: ScrollContainer
var strip: HBoxContainer
var card: PanelContainer
var card_name: Label
var card_other: Label
var card_kind: Label
var facts: VBoxContainer
var note: Label
var record: Button
var code_button: Button
var editor: PanelContainer
var code_box: TextEdit
var code_message: Label
var closer: Button
var tour_panel: PanelContainer
var tour_title: Label
var tour_step: Label
var tour_text: Label
var tour_back: Button
var tour_next: Button
var tour_end: Button
var narrow := false
var lift := 0.0
var lift_amount := 0.0


func t(key: String) -> String:
	return TEXT[key][0 if ui.thai else 1]


func _ready() -> void:
	camera = Camera3D.new()
	camera.fov = FOV
	camera.near = 0.005
	camera.far = 4000.0
	add_child(camera)
	holder = Node3D.new()
	add_child(holder)
	line_material = StandardMaterial3D.new()
	line_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	line_material.vertex_color_use_as_albedo = true
	line_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	orbit_mesh = ImmediateMesh.new()
	var orbit_node := MeshInstance3D.new()
	orbit_node.mesh = orbit_mesh
	orbit_node.extra_cull_margin = 4000.0
	add_child(orbit_node)
	moon_orbit_mesh = ImmediateMesh.new()
	moon_orbit_node = MeshInstance3D.new()
	moon_orbit_node.mesh = moon_orbit_mesh
	moon_orbit_node.extra_cull_margin = 4000.0
	add_child(moon_orbit_node)
	get_viewport().size_changed.connect(layout)
	load_log()


func load_bodies() -> void:
	if loaded:
		return
	loaded = true
	var f := FileAccess.open(DATA_PATH, FileAccess.READ)
	if f == null or f.get_buffer(4).get_string_from_ascii() != "CDXB":
		push_error("Missing or invalid " + DATA_PATH)
		return
	f.get_32()
	n = f.get_32()
	var planets := f.get_32()
	system_of = f.get_buffer(4 * n).to_int32_array()
	parent_of = f.get_buffer(4 * n).to_int32_array()
	kind_of = f.get_buffer(4 * n).to_int32_array()
	flags_of = f.get_buffer(4 * n).to_int32_array()
	radius_of = f.get_buffer(4 * n).to_float32_array()
	mass_of = f.get_buffer(4 * n).to_float32_array()
	temp_of = f.get_buffer(4 * n).to_float32_array()
	day_of = f.get_buffer(4 * n).to_float32_array()
	year_of = f.get_buffer(4 * n).to_float32_array()
	orbit_of = f.get_buffer(4 * n).to_float32_array()
	distance_of = f.get_buffer(4 * n).to_float32_array()
	# Galaxies come first, each with its position from the Sun in light-years.
	while galaxy_count < n and kind_of[galaxy_count] == 0:
		galaxy_count += 1
	var raw := f.get_buffer(12 * galaxy_count).to_float32_array()
	for k in galaxy_count:
		place_of.append(Vector3(raw[3 * k], raw[3 * k + 1], raw[3 * k + 2]))
	elements = f.get_buffer(8 * 12 * planets).to_float64_array()
	ids = read_strings(f)
	names_en = read_strings(f)
	names_th = read_strings(f)
	types = read_strings(f)
	looks = read_strings(f)
	var element_ids := read_strings(f)
	for i in n:
		index[ids[i]] = i
		var up := parent_of[i]
		if up >= 0:
			if not kids.has(up):
				kids[up] = []
			kids[up].append(i)
		elif system_of[i] >= 0:
			if not tops.has(system_of[i]):
				tops[system_of[i]] = []
			tops[system_of[i]].append(i)
	for k in element_ids.size():
		if index.has(element_ids[k]):
			element_row[index[element_ids[k]]] = k


func read_strings(f: FileAccess) -> PackedStringArray:
	var size := f.get_32()
	return f.get_buffer(size).get_string_from_utf8().split("\n")


func display_name(i: int) -> String:
	return names_th[i] if ui.thai else names_en[i]


## Galaxies, planets and moons whose names start with or contain the query, for the search box.
func search(q: String, limit: int) -> Array[int]:
	load_bodies()
	if lower_en.is_empty():
		for i in n:
			lower_en.append(names_en[i].to_lower())
			lower_th.append(names_th[i].to_lower())
	var first: Array[int] = []
	var later: Array[int] = []
	for i in n:
		if kind_of[i] == 1:
			continue
		if lower_en[i].begins_with(q) or lower_th[i].begins_with(q) or ids[i].begins_with(q):
			first.append(i)
		elif later.size() < limit and (lower_en[i].contains(q) or lower_th[i].contains(q)):
			later.append(i)
		if first.size() >= limit:
			break
	return (first + later).slice(0, limit)


## Opens the system a star, planet or moon belongs to, or the galaxy itself.
func open_body(i: int) -> void:
	if kind_of[i] == 0:
		open_galaxy(ids[i])
	elif mode == "system" and system == system_of[i] and i != tops[system][0]:
		focus_on(i)
	elif mode == "system" and system == system_of[i]:
		show_whole()
	else:
		open_system(system_of[i], i)


func open_system(k: int, target := -1) -> void:
	load_bodies()
	if not tops.has(k):
		return
	mode = "system"
	enter()
	system = k
	sim_days = Time.get_unix_time_from_system() / 86400.0 - J2000 / 86400.0
	var x := 0.0
	var first := true
	for s in tops[k]:
		var node := add_body(s, 256)
		size_of[s] = star_size(s) if kind_of[s] == 1 else planet_size(s)
		node.set_radius(size_of[s])
		var reach := lay_out_planets(s)
		if not first:
			x += reach + 3.0
		star_at[s] = Vector3(x, 0.0, 0.0)
		x += reach
		first = false
	extent = maxf(x, 4.0)
	draw_orbits()
	if target >= 0 and target != tops[k][0]:
		focus_on(target)
	else:
		show_whole()


## Places each planet of a star on its own orbit. Real distances span too much to show at once,
## so orbits grow with the logarithm of the distance and keep a gap wide enough for their planets.
func lay_out_planets(star: int) -> float:
	var list: Array = kids.get(star, []).duplicate()
	list.sort_custom(func(a: int, b: int) -> bool: return orbit_of[a] < orbit_of[b])
	var reach: float = size_of[star]
	var last := reach + 0.6
	var last_size := 0.0
	for p in list:
		var node := add_body(p, 256)
		size_of[p] = planet_size(p)
		node.set_radius(size_of[p])
		var a: float = orbit_of[p]
		var r: float = size_of[star] + 2.0 + 2.4 * log(1.0 + maxf(a, 0.0005) / 0.05) / log(2.0) if a > 0.0 else last + 1.0
		r = maxf(r, last + 1.8 * maxf(size_of[p], last_size) + 0.25)
		path_of[p] = r
		angle_of[p] = start_angle(p)
		last = r
		last_size = size_of[p]
		reach = r + size_of[p]
	return reach


func start_angle(i: int) -> float:
	var phase := float(hash(ids[i]) % 6283) / 1000.0
	return phase + (TAU * sim_days / year_of[i] if year_of[i] > 0.0 else 0.0)


func star_size(i: int) -> float:
	var r: float = radius_of[i] / SUN_KM
	if r <= 0.0:
		var type := types[i]
		if type.begins_with("D"):
			r = 0.012
		elif RegEx.create_from_string("(?<![IVX])(Iab|Ia|Ib|I)(?![IV])").search(type) != null:
			r = 60.0
		elif RegEx.create_from_string("(?<![IVX])(III|II)(?![IV])").search(type) != null:
			r = 12.0
		else:
			r = clampf(temp_of[i] / 5772.0, 0.3, 2.0)
	return 1.2 * clampf(pow(r, 0.3), 0.3, 4.0)


func planet_size(i: int) -> float:
	var r: float = radius_of[i] / EARTH_KM
	if r <= 0.0:
		var guess := {"ultra-hot-jupiter": 14.0, "hot-jupiter": 13.0, "warm-giant": 11.0, "cold-giant": 11.0, "ice-giant": 4.0, "sub-neptune": 2.6, "super-earth": 1.5}
		r = guess.get(types[i], 1.0)
	return 0.12 + 0.16 * log(1.0 + r) / log(2.0)


func add_body(i: int, map_size: int) -> Look:
	var node := Look.new()
	holder.add_child(node)
	node.show_code(edited.get(i, looks[i]), map_size)
	shown[i] = node
	return node


## Shows the larger moons of one planet, each on an orbit scaled like the planets'.
func show_moons(planet: int) -> void:
	if moons_for == planet:
		return
	for m in kids.get(moons_for, []):
		if shown.has(m):
			shown[m].queue_free()
			shown.erase(m)
	moons_for = planet
	moon_orbit_mesh.clear_surfaces()
	var list: Array = kids.get(planet, []).duplicate()
	if list.is_empty():
		return
	list.sort_custom(func(a: int, b: int) -> bool: return radius_of[a] > radius_of[b])
	list = list.slice(0, MOONS_SHOWN)
	list.sort_custom(func(a: int, b: int) -> bool: return orbit_of[a] < orbit_of[b])
	var host: float = size_of[planet]
	var host_km: float = radius_of[planet] if radius_of[planet] > 0.0 else EARTH_KM
	var ring_edge := 0.0
	var parsed := Look.parse(edited.get(planet, looks[planet]))
	for entry in parsed.settings.get("ring", []):
		ring_edge = maxf(ring_edge, (entry[1] as String).to_float())
	var last := host * maxf(1.6, ring_edge + 0.3)
	var last_size := 0.0
	for m in list:
		var node := add_body(m, 256)
		var own_km: float = radius_of[m] if radius_of[m] > 0.0 else 10.0
		size_of[m] = host * clampf(sqrt(own_km / host_km) * 0.5, 0.05, 0.45)
		node.set_radius(size_of[m])
		var a_km: float = orbit_of[m] * AU_KM
		var r := host * (1.8 + 1.5 * log(1.0 + a_km / (host_km * 2.0)) / log(2.0))
		r = maxf(maxf(r, host * maxf(1.6, ring_edge + 0.3)), last + 2.2 * maxf(size_of[m], last_size) + host * 0.05)
		path_of[m] = r
		angle_of[m] = start_angle(m)
		last = r
		last_size = size_of[m]
		moon_orbit_mesh.surface_begin(Mesh.PRIMITIVE_LINE_STRIP, line_material)
		moon_orbit_mesh.surface_set_color(Color(PAPER, 0.14))
		for k in 97:
			var a := TAU * k / 96.0
			moon_orbit_mesh.surface_add_vertex(Vector3(cos(a), 0.0, -sin(a)) * r)
		moon_orbit_mesh.surface_end()


func draw_orbits() -> void:
	orbit_mesh.clear_surfaces()
	for i in path_of:
		if kind_of[i] != 2:
			continue
		var center: Vector3 = star_at.get(parent_of[i], Vector3.ZERO)
		orbit_mesh.surface_begin(Mesh.PRIMITIVE_LINE_STRIP, line_material)
		orbit_mesh.surface_set_color(Color(PAPER, 0.16))
		for k in 129:
			var p: Vector3
			if element_row.has(i):
				var a: float = elements[element_row[i] * 12]
				p = heliocentric(element_row[i], sim_days + 365.25 * pow(a, 1.5) * k / 128.0).normalized()
			else:
				var angle := TAU * k / 128.0
				p = Vector3(cos(angle), 0.0, -sin(angle))
			orbit_mesh.surface_add_vertex(center + p * path_of[i])
		orbit_mesh.surface_end()


## Heliocentric ecliptic position in AU from the JPL mean elements, with Godot's y toward ecliptic north.
func heliocentric(row: int, days: float) -> Vector3:
	var t := days / 36525.0
	var e0 := row * 12
	var at := func(j: int) -> float: return elements[e0 + j] + elements[e0 + j + 6] * t
	var a: float = at.call(0)
	var e: float = at.call(1)
	var inc := deg_to_rad(at.call(2))
	var mean_long := deg_to_rad(at.call(3))
	var peri := deg_to_rad(at.call(4))
	var node := deg_to_rad(at.call(5))
	var m := fmod(mean_long - peri, TAU)
	var big_e := m
	for k in 10:
		big_e -= (big_e - e * sin(big_e) - m) / (1.0 - e * cos(big_e))
	var x := a * (cos(big_e) - e)
	var y := a * sqrt(1.0 - e * e) * sin(big_e)
	var w := peri - node
	var u := x * cos(w) - y * sin(w)
	var v := x * sin(w) + y * cos(w)
	var ex := u * cos(node) - v * cos(inc) * sin(node)
	var ey := u * sin(node) + v * cos(inc) * cos(node)
	var ez := v * sin(inc)
	return Vector3(ex, ez, -ey)


func place(i: int) -> Vector3:
	if star_at.has(i):
		return star_at[i]
	var up := parent_of[i]
	var center := place(up) if up >= 0 else Vector3.ZERO
	var r: float = path_of.get(i, 0.0)
	if element_row.has(i):
		return center + heliocentric(element_row[i], sim_days).normalized() * r
	var angle: float = angle_of.get(i, 0.0)
	return center + Vector3(cos(angle), 0.0, -sin(angle)) * r


func open_galaxy(id: String) -> void:
	load_bodies()
	if not index.has(id):
		return
	var i: int = index[id]
	mode = "galaxy"
	enter()
	system = -1
	var node := add_body(i, 256)
	size_of[i] = Look.GALAXY_RADIUS
	here_mark = node.here
	extent = Look.GALAXY_RADIUS
	focus_body = i
	overview = true
	var view := 55.0
	for entry in Look.parse(edited.get(i, looks[i])).settings.get("view", []):
		view = (entry[0] as String).to_float()
	pitch_target = deg_to_rad(clampf(90.0 - view, 4.0, 88.0))
	pitch = pitch_target
	log_distance_target = log(Look.GALAXY_RADIUS * 2.5)
	log_distance = log_distance_target + 0.6
	focus = Vector3.ZERO
	update_pixel_scale()
	fill_card(i)
	fill_strip()
	note_seen(i)


## The Milky Way's neighbors at their real places from the Sun. Nearby big galaxies are drawn star by star,
## the rest as soft points sized to their real width.
func open_group(target := -1) -> void:
	load_bodies()
	mode = "group"
	enter()
	system = -1
	camera.near = 0.05
	camera.far = 400000.0
	extent = 1.0
	var where := PackedVector3Array()
	var colors := PackedColorArray()
	var radii := PackedVector2Array()
	for i in galaxy_count:
		if (flags_of[i] & 8) == 0:
			continue
		var p := place_of[i] / UNIT_LY
		galaxy_at[i] = p
		extent = maxf(extent, p.length())
		where.append(p)
		colors.append(galaxy_tint(i))
		radii.append(Vector2(maxf(radius_of[i], 300.0) / UNIT_LY, 0.0))
		group_labels.append(i)
	group_labels.sort_custom(func(a: int, b: int) -> bool: return radius_of[a] > radius_of[b])
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = where
	arrays[Mesh.ARRAY_COLOR] = colors
	arrays[Mesh.ARRAY_TEX_UV] = radii
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_POINTS, arrays)
	beacon_material = ShaderMaterial.new()
	beacon_material.shader = BEACON
	var beacons := MeshInstance3D.new()
	beacons.mesh = mesh
	beacons.material_override = beacon_material
	beacons.extra_cull_margin = 100.0
	holder.add_child(beacons)
	for id in NEIGHBORS:
		if index.has(id):
			show_galaxy(index[id])
	var mw: Vector3 = galaxy_at.get(index.get("milky-way", -1), Vector3.ZERO)
	group_center = (mw + galaxy_at.get(index.get("andromeda", -1), mw)) / 2.0
	draw_rings(mw)
	if galaxy_at.has(target):
		focus = galaxy_at[target]
		focus_galaxy(target)
	else:
		focus = group_center
		group_whole()
	log_distance = log_distance_target + 0.8


func galaxy_tint(i: int) -> Color:
	match Look.parse(looks[i]).settings.get("form", [["dwarf"]])[0][0]:
		"spiral", "ring":
			return Color(0.75, 0.82, 1.0)
		"elliptical", "lenticular":
			return Color(1.0, 0.86, 0.66)
		"irregular":
			return Color(0.7, 0.8, 1.0)
	return Color(0.6, 0.56, 0.48)


func view_of(i: int) -> float:
	var view := 55.0
	for entry in Look.parse(edited.get(i, looks[i])).settings.get("view", []):
		view = (entry[0] as String).to_float()
	return view


## A galaxy drawn from its look code at its real size and place. Its disk is turned as we see it from Earth,
## and the Milky Way lies in the galactic plane with its Sun marker on the real Sun.
func show_galaxy(i: int) -> void:
	if shown.has(i) or not galaxy_at.has(i):
		return
	var node := add_body(i, 256)
	var scale := maxf(radius_of[i], 300.0) / UNIT_LY / Look.GALAXY_RADIUS
	size_of[i] = Look.GALAXY_RADIUS * scale
	var at: Vector3 = galaxy_at[i]
	var turn := Basis.IDENTITY
	if ids[i] == "milky-way":
		if node.here != Vector3.INF:
			turn = Basis(Vector3.UP, atan2(-at.x, -at.z) - atan2(node.here.x, node.here.z))
	else:
		var d := at.normalized()
		var side := d.cross(Vector3.UP)
		side = side.normalized() if side.length() > 0.01 else Vector3.RIGHT
		var view := deg_to_rad(view_of(i))
		var up := (d * cos(view) + side * sin(view)).normalized()
		var x := up.cross(d).normalized() if absf(up.dot(d)) < 0.99 else side
		turn = Basis(x, up, x.cross(up))
	node.transform = Transform3D(turn.scaled(Vector3.ONE * scale), at)


func draw_rings(center: Vector3) -> void:
	for r_ly in RINGS:
		var r: float = r_ly / UNIT_LY
		orbit_mesh.surface_begin(Mesh.PRIMITIVE_LINE_STRIP, line_material)
		orbit_mesh.surface_set_color(Color(PAPER, 0.13))
		for k in 129:
			var a := TAU * k / 128.0
			orbit_mesh.surface_add_vertex(center + Vector3(cos(a), 0.0, -sin(a)) * r)
		orbit_mesh.surface_end()


func group_whole() -> void:
	focus_offset = focus - group_center
	overview = true
	focus_body = -1
	log_distance_target = log(560.0)
	pitch_target = 0.6
	fill_group_card()
	fill_strip()


func focus_galaxy(i: int) -> void:
	# A far galaxy is drawn star by star only while it is in view.
	if extra_galaxy >= 0 and extra_galaxy != i and shown.has(extra_galaxy):
		shown[extra_galaxy].queue_free()
		shown.erase(extra_galaxy)
		extra_galaxy = -1
	if not shown.has(i):
		show_galaxy(i)
		extra_galaxy = i
	focus_offset = focus - galaxy_at[i]
	overview = false
	focus_body = i
	log_distance_target = log(maxf(size_of[i] * 3.4, 0.5))
	update_pixel_scale()
	fill_card(i)
	fill_strip()
	note_seen(i)


func look_closer() -> void:
	if focus_body >= 0:
		open_galaxy(ids[focus_body])


func enter() -> void:
	clear()
	camera.near = 0.005
	camera.far = 4000.0
	if not active:
		active = true
		build_interface()
		world.map.visible = false
		camera.current = true
		ui.enter_viewer()
	speed = 0
	bar.visible = true
	strip_scroll.visible = true
	refresh_text()
	layout()


func leave() -> void:
	clear()
	active = false
	mode = ""
	tour = -1
	for box in [bar, strip_scroll, card, editor, tour_panel]:
		box.visible = false
	world.map.visible = true
	world.camera.current = true
	ui.exit_viewer()


func clear() -> void:
	for child in holder.get_children():
		child.queue_free()
	holder.transform = Transform3D.IDENTITY
	shown.clear()
	size_of.clear()
	path_of.clear()
	angle_of.clear()
	star_at.clear()
	orbit_mesh.clear_surfaces()
	moon_orbit_mesh.clear_surfaces()
	moons_for = -1
	focus_body = -1
	here_mark = Vector3.INF
	galaxy_at.clear()
	group_labels.clear()
	beacon_material = null
	extra_galaxy = -1
	if editor:
		editor.visible = false


func show_whole() -> void:
	focus_offset = focus - place(tops[system][0])
	overview = true
	focus_body = tops[system][0]
	set_detail_for(-1)
	log_distance_target = log(maxf(maxf(extent * 1.9, 6.0), size_of[focus_body] * 5.5))
	if log_distance < log_distance_target - 2.0:
		log_distance = log_distance_target - 0.5
	pitch_target = 0.5
	fill_card(focus_body)
	fill_strip()
	note_seen(focus_body)


## While a planet or moon goes around its star, the camera turns with it, so the side in view stays lit.
func keep_day_side() -> void:
	if mode != "system" or overview or focus_body < 0 or kind_of[focus_body] == 1:
		last_sun_angle = INF
		return
	var star := parent_of[focus_body] if kind_of[focus_body] == 2 else parent_of[parent_of[focus_body]]
	var d := (place(star) if star >= 0 else Vector3.ZERO) - place(focus_body)
	var angle := atan2(d.x, d.z)
	if last_sun_angle != INF:
		var turn := wrapf(angle - last_sun_angle, -PI, PI)
		yaw += turn
		yaw_target += turn
	last_sun_angle = angle


func focus_on(i: int) -> void:
	focus_offset = focus - (place(i) if mode == "system" else Vector3.ZERO)
	last_sun_angle = INF
	if not shown.has(i):
		if kind_of[i] == 3:
			show_moons(parent_of[i])
		if not shown.has(i):
			return
	if kind_of[i] == 2:
		show_moons(i)
	overview = false
	focus_body = i
	set_detail_for(i)
	var ring_edge := 1.0
	for entry in Look.parse(edited.get(i, looks[i])).settings.get("ring", []):
		ring_edge = maxf(ring_edge, (entry[1] as String).to_float())
	log_distance_target = log(size_of[i] * (5.5 if kind_of[i] == 1 else maxf(4.2, ring_edge * 2.9)))
	# Look from the day side, a little off the line to the star so the terminator shows relief.
	if kind_of[i] != 1:
		var star := parent_of[i] if kind_of[i] == 2 else parent_of[parent_of[i]]
		var to_star := (place(star) if star >= 0 else Vector3.ZERO) - place(i)
		if to_star.length() > 0.001:
			var d := to_star.normalized()
			yaw_target = yaw + wrapf(atan2(d.x, d.z) + 0.6 - yaw, -PI, PI)
			pitch_target = 0.3
	fill_card(i)
	fill_strip()
	note_seen(i)


## The body in view gets a sharp surface map; the rest keep small ones.
func set_detail_for(i: int) -> void:
	var big := 1024 if narrow else 2048
	for k in shown:
		shown[k].set_detail(big if k == i else 256)


func _process(delta: float) -> void:
	if not active:
		return
	var blend := 1.0 - exp(-delta * 6.0)
	if mode == "system":
		sim_days += SPEEDS[speed] * delta
		for i in angle_of:
			if year_of[i] > 0.0 and not element_row.has(i):
				# Fast orbits are slowed on screen so they never blur.
				angle_of[i] += minf(TAU * SPEEDS[speed] / year_of[i], 0.8 * SPEEDS[speed]) * delta
		for i in shown:
			var node: Look = shown[i]
			node.position = place(i)
			if kind_of[i] != 1:
				var star := parent_of[i] if kind_of[i] == 2 else parent_of[parent_of[i]]
				node.set_light(place(star) if star >= 0 else Vector3.ZERO)
				node.spin_rate = spin_for(i)
		if moons_for >= 0:
			moon_orbit_node.position = place(moons_for)
		if speed != 2 and Engine.get_process_frames() % 10 == 0:
			update_date()
	elif mode == "galaxy" and not world.calm:
		holder.rotate_y(delta * 0.02)
	var target := Vector3.ZERO
	if mode == "system" and focus_body >= 0:
		target = place(focus_body)
	elif mode == "group":
		target = galaxy_at.get(focus_body, group_center)
	# The camera stays locked on a moving body; only the jump to a new one eases in.
	focus_offset = focus_offset.lerp(Vector3.ZERO, 1.0 - exp(-delta * 5.0))
	focus = target + focus_offset
	keep_day_side()
	yaw = lerpf(yaw, yaw_target, blend)
	pitch = lerpf(pitch, pitch_target, blend)
	log_distance = lerpf(log_distance, log_distance_target, 1.0 - exp(-delta * 3.5))
	var distance := exp(log_distance)
	var offset := Vector3(cos(pitch) * sin(yaw), sin(pitch), cos(pitch) * cos(yaw)) * distance
	camera.look_at_from_position(focus + offset, focus, Vector3.UP)
	lift = lerpf(lift, lift_amount, blend)
	camera.v_offset = -lift * distance * tan(deg_to_rad(FOV) / 2.0)
	# On wide screens the card covers the right side, so the view slides to keep the body in the open part.
	var rect := get_viewport().get_visible_rect().size
	# With the tour on the left as well, the body stays in the middle.
	var slide := 0.32 if card and (card.visible or editor.visible) and not narrow and tour < 0 else 0.0
	camera.h_offset = lerpf(camera.h_offset, slide * distance * tan(deg_to_rad(FOV) / 2.0) * rect.x / maxf(rect.y, 1.0), blend)
	update_marks()


## Display spin: one turn in seconds that grow with the real day, backward for retrograde bodies.
func spin_for(i: int) -> float:
	var hours := absf(day_of[i])
	var seconds := 30.0 if hours <= 0.0 else clampf(12.0 * sqrt(hours / 24.0), 4.0, 120.0)
	return (TAU / seconds) * (-1.0 if day_of[i] < 0.0 else 1.0) * (0.0 if world.calm else 1.0)


func update_marks() -> void:
	var marks: Array = []
	if mode == "group":
		if focus_body >= 0:
			marks.append([display_name(focus_body), galaxy_at[focus_body], Color(RED, 0.95)])
		# Name the largest galaxies near what is in view, so far ones seen behind the group stay quiet.
		var reach := exp(log_distance) * 1.6
		var named := 0
		for i in group_labels:
			if named >= GROUP_LABELS:
				break
			if i != focus_body and (galaxy_at[i] as Vector3).distance_to(focus) < reach:
				marks.append([display_name(i), galaxy_at[i], Color(PAPER, 0.8)])
				named += 1
		marks.append([t("here"), Vector3.ZERO, Color(RED, 0.8)])
		var center: Vector3 = galaxy_at.get(index.get("milky-way", -1), Vector3.ZERO)
		for r_ly in RINGS:
			marks.append([t("light_years") % big(r_ly), center + Vector3(cos(0.7), 0.0, -sin(0.7)) * (r_ly / UNIT_LY), Color(FADED, 0.75)])
		ui.set_marks(marks)
		return
	if mode == "galaxy":
		if here_mark != Vector3.INF and focus_body >= 0:
			marks.append([t("here"), holder.global_transform * here_mark, Color(RED, 0.95)])
		ui.set_marks(marks)
		return
	var order: Array = shown.keys()
	order.sort_custom(func(a: int, b: int) -> bool: return (a == focus_body) or (b != focus_body and kind_of[a] < kind_of[b]))
	for i in order:
		var strong: bool = i == focus_body
		var shade := Color(RED, 0.95) if strong else Color(PAPER, 0.8 if kind_of[i] < 3 else 0.6)
		marks.append([display_name(i), place(i) + Vector3.UP * size_of[i] * 1.25, shade])
	ui.set_marks(marks)


func update_pixel_scale() -> void:
	var height := get_viewport().get_visible_rect().size.y
	var pixels := height / (2.0 * tan(deg_to_rad(FOV) / 2.0))
	# A galaxy drawn smaller than life keeps its stars the same size on screen.
	for k in shown:
		shown[k].set_pixel_scale(pixels * shown[k].scale.x, 5.0 if mode == "group" else 28.0)
	if beacon_material:
		beacon_material.set_shader_parameter("pixel_scale", pixels)


func _unhandled_input(event: InputEvent) -> void:
	if not active:
		return
	if event is InputEventMouseButton:
		var button := event as InputEventMouseButton
		if button.button_index == MOUSE_BUTTON_LEFT:
			if button.pressed:
				dragging = true
				drag_moved = 0.0
			else:
				if dragging and drag_moved < 8.0 and touches.size() < 2:
					pick(button.position)
				dragging = false
		elif button.pressed and button.button_index == MOUSE_BUTTON_WHEEL_UP:
			zoom(-0.12 * button.factor if button.factor > 0.0 else -0.12)
		elif button.pressed and button.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			zoom(0.12 * button.factor if button.factor > 0.0 else 0.12)
	elif event is InputEventMouseMotion and dragging and touches.size() < 2:
		var motion := event as InputEventMouseMotion
		drag_moved += motion.relative.length()
		yaw_target -= motion.relative.x * 0.006
		pitch_target = clampf(pitch_target + motion.relative.y * 0.005, -1.5, 1.5)
	elif event is InputEventMagnifyGesture:
		zoom(-log((event as InputEventMagnifyGesture).factor))
	elif event is InputEventPanGesture:
		zoom((event as InputEventPanGesture).delta.y * 0.04)
	elif event is InputEventScreenTouch:
		var touch := event as InputEventScreenTouch
		if touch.pressed:
			touches[touch.index] = touch.position
		else:
			touches.erase(touch.index)
		pinch = spread()
		if touches.size() >= 2:
			drag_moved = 99.0
	elif event is InputEventScreenDrag:
		var drag := event as InputEventScreenDrag
		touches[drag.index] = drag.position
		if touches.size() >= 2:
			var now := spread()
			if pinch > 0.0 and now > 0.0:
				zoom(-log(now / pinch))
			pinch = now
	elif event is InputEventKey and event.is_pressed():
		match (event as InputEventKey).keycode:
			KEY_LEFT: yaw_target -= 0.15
			KEY_RIGHT: yaw_target += 0.15
			KEY_UP: pitch_target = clampf(pitch_target + 0.12, -1.5, 1.5)
			KEY_DOWN: pitch_target = clampf(pitch_target - 0.12, -1.5, 1.5)
			KEY_EQUAL, KEY_KP_ADD: zoom(-0.25)
			KEY_MINUS, KEY_KP_SUBTRACT: zoom(0.25)


func spread() -> float:
	if touches.size() < 2:
		return 0.0
	var points := touches.values()
	return (points[0] as Vector2).distance_to(points[1])


func zoom(amount: float) -> void:
	var near: float = size_of.get(focus_body, 1.0) * (1.15 if mode == "system" else 0.15 if mode == "galaxy" else 0.6)
	log_distance_target = clampf(log_distance_target + amount, log(near), log(extent * 6.0))


## The body under the pointer, or the nearest one to the camera when several overlap.
func pick(at: Vector2) -> void:
	if mode == "group":
		pick_galaxy(at)
	if mode != "system":
		return
	var best := -1
	var best_depth := INF
	var height := get_viewport().get_visible_rect().size.y
	for i in shown:
		var p := place(i)
		if camera.is_position_behind(p):
			continue
		var depth := camera.global_position.distance_to(p)
		var pixels: float = size_of[i] / depth * height / (2.0 * tan(deg_to_rad(FOV) / 2.0))
		if camera.unproject_position(p).distance_to(at) <= maxf(pixels, 16.0) and depth < best_depth:
			best_depth = depth
			best = i
	if best >= 0:
		focus_on(best)


## The galaxy under the pointer: the one whose center is closest, within its drawn size or a finger's width.
func pick_galaxy(at: Vector2) -> void:
	var pixels := get_viewport().get_visible_rect().size.y / (2.0 * tan(deg_to_rad(FOV) / 2.0))
	var best := -1
	var best_share := INF
	for i in galaxy_at:
		var p: Vector3 = galaxy_at[i]
		if camera.is_position_behind(p):
			continue
		var gap := camera.unproject_position(p).distance_to(at)
		var reach := maxf(18.0, maxf(radius_of[i], 300.0) / UNIT_LY / camera.global_position.distance_to(p) * pixels)
		# In a crowd, a tap picks the big galaxy unless it lands right on a small one.
		var share := gap / reach - 0.5 * clampf(log(maxf(radius_of[i], 1000.0) / 1000.0) / log(100.0), 0.0, 1.0)
		if gap <= reach and share < best_share:
			best_share = share
			best = i
	if best >= 0:
		focus_galaxy(best)


func escape() -> void:
	if editor.visible:
		toggle_editor()
	else:
		leave()


func next_speed() -> void:
	speed = (speed + 1) % SPEEDS.size()
	refresh_text()


func update_date() -> void:
	var stamp := Time.get_datetime_dict_from_unix_time(int(J2000 + sim_days * 86400.0))
	date_label.text = ("%d %s %d" % [stamp.day, MONTHS_TH[stamp.month - 1], stamp.year + 543]) if ui.thai else ("%d %s %d" % [stamp.day, MONTHS_EN[stamp.month - 1], stamp.year])


func build_interface() -> void:
	if bar:
		return
	bar = ui.panel(10)
	ui.root.add_child(bar)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	bar.add_child(row)
	back = ui.button("", false, leave)
	speed_button = ui.button("", false, next_speed)
	date_label = ui.text_label("", 15, PAPER)
	date_label.autowrap_mode = TextServer.AUTOWRAP_OFF
	date_label.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	for node in [back, speed_button, date_label]:
		row.add_child(node)

	strip_scroll = ScrollContainer.new()
	strip_scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	strip = HBoxContainer.new()
	strip.add_theme_constant_override("separation", 6)
	strip_scroll.add_child(strip)
	ui.root.add_child(strip_scroll)

	card = ui.panel()
	ui.root.add_child(card)
	var body := VBoxContainer.new()
	body.add_theme_constant_override("separation", 8)
	card.add_child(body)
	card_name = ui.text_label("", 30, PAPER, ui.heading_font)
	card_other = ui.text_label("", 14, FADED)
	card_kind = ui.text_label("", 16, RED, ui.strong_font)
	facts = VBoxContainer.new()
	facts.add_theme_constant_override("separation", 6)
	note = ui.text_label("", 13, FADED)
	var actions := HFlowContainer.new()
	actions.add_theme_constant_override("h_separation", 8)
	actions.add_theme_constant_override("v_separation", 8)
	closer = ui.button("", true, look_closer)
	record = ui.button("", false, open_record)
	code_button = ui.button("", false, toggle_editor)
	for b in [closer, record, code_button]:
		actions.add_child(b)
	for node in [card_name, card_other, card_kind, facts, note, actions]:
		body.add_child(node)

	editor = ui.panel()
	editor.visible = false
	ui.root.add_child(editor)
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 10)
	editor.add_child(box)
	code_message = ui.text_label("", 14, FADED)
	code_box = TextEdit.new()
	code_box.wrap_mode = TextEdit.LINE_WRAPPING_BOUNDARY
	code_box.custom_minimum_size = Vector2(0, 120)
	code_box.add_theme_font_size_override("font_size", 15)
	var buttons := HFlowContainer.new()
	buttons.add_theme_constant_override("h_separation", 8)
	buttons.add_theme_constant_override("v_separation", 8)
	buttons.add_child(ui.button("", true, apply_code))
	buttons.add_child(ui.button("", false, reset_code))
	buttons.add_child(ui.button("", false, toggle_editor))
	for node in [code_message, code_box, buttons]:
		box.add_child(node)

	tour_panel = ui.panel()
	tour_panel.visible = false
	ui.root.add_child(tour_panel)
	var tour_box := VBoxContainer.new()
	tour_box.add_theme_constant_override("separation", 8)
	tour_panel.add_child(tour_box)
	tour_title = ui.text_label("", 20, PAPER, ui.heading_font)
	tour_step = ui.text_label("", 13, FADED)
	tour_text = ui.text_label("", 16, PAPER)
	var steps := HFlowContainer.new()
	steps.add_theme_constant_override("h_separation", 8)
	steps.add_theme_constant_override("v_separation", 8)
	tour_back = ui.button("", false, func() -> void: go_to_stop(stop - 1))
	tour_next = ui.button("", true, func() -> void: go_to_stop(stop + 1))
	tour_end = ui.button("", false, end_tour)
	for b in [tour_back, tour_next, tour_end]:
		steps.add_child(b)
	for node in [tour_title, tour_step, tour_text, steps]:
		tour_box.add_child(node)
	ui.blockers = [bar, strip_scroll, card, editor, tour_panel]


func refresh_text() -> void:
	if not bar:
		return
	back.text = t("back")
	speed_button.text = TEXT.speed[speed][0 if ui.thai else 1]
	speed_button.visible = mode == "system"
	date_label.visible = mode == "system"
	record.text = t("record")
	code_button.text = t("code")
	closer.text = t("closer")
	tour_back.text = t("previous")
	tour_end.text = t("end_tour")
	show_tour()
	var buttons := editor.get_child(0).get_child(2)
	(buttons.get_child(0) as Button).text = t("apply")
	(buttons.get_child(1) as Button).text = t("reset")
	(buttons.get_child(2) as Button).text = t("close")
	code_message.text = t("code_help")
	update_date()
	if focus_body >= 0:
		fill_card(focus_body)
	elif mode == "group":
		fill_group_card()
	fill_strip()


func fill_strip() -> void:
	if not strip:
		return
	for child in strip.get_children():
		child.queue_free()
	var chips: Array = []
	if mode == "system":
		chips.append([t("whole"), -1])
		for s in tops.get(system, []):
			chips.append([display_name(s), s])
			for p in kids.get(s, []):
				chips.append([display_name(p), p])
		for m in kids.get(moons_for, []):
			if shown.has(m):
				chips.append([display_name(m), m])
	else:
		chips.append([t("group_whole") if mode == "group" else t("group"), -1 if mode == "group" else -2])
		for id in GALAXIES:
			if index.has(id):
				chips.append([display_name(index[id]), index[id]])
	for chip in chips:
		var i: int = chip[1]
		var current := (i == -1 and overview) or (i == focus_body and not (overview and mode == "system"))
		var b: Button = ui.button(chip[0], current, choose.bind(i))
		strip.add_child(b)


func choose(i: int) -> void:
	if mode == "group":
		if i < 0:
			group_whole()
		else:
			focus_galaxy(i)
	elif mode == "galaxy":
		if i == -2:
			open_group(focus_body)
		else:
			open_galaxy(ids[i])
	elif i < 0:
		show_whole()
	else:
		focus_on(i)


func open_record() -> void:
	if focus_body >= 0:
		OS.shell_open(API + "/v1/" + COLLECTIONS[kind_of[focus_body]] + "/" + ids[focus_body] + ("?locale=th" if ui.thai else ""))


func toggle_editor() -> void:
	editor.visible = not editor.visible
	if editor.visible and focus_body >= 0:
		code_box.text = edited.get(focus_body, looks[focus_body])
		code_message.text = t("code_help")
	layout()


func apply_code() -> void:
	var text := code_box.text.strip_edges().replace("\n", " ")
	if focus_body < 0 or not ["rock", "gas", "star", "galaxy"].has(Look.parse(text).form) or (Look.parse(text).form == "galaxy") != (kind_of[focus_body] == 0):
		code_message.text = t("bad_code")
		return
	edited[focus_body] = text
	redraw(focus_body)


func reset_code() -> void:
	if focus_body < 0:
		return
	edited.erase(focus_body)
	code_box.text = looks[focus_body]
	redraw(focus_body)


func redraw(i: int) -> void:
	if not shown.has(i):
		return
	var node: Look = shown[i]
	node.show_code(edited.get(i, looks[i]), 1024 if narrow else 2048)
	if mode == "system":
		node.set_radius(size_of[i])
	else:
		here_mark = node.here
		update_pixel_scale()


func fill_card(i: int) -> void:
	if not card or i < 0:
		return
	var thai: bool = ui.thai
	card_name.text = display_name(i)
	card_other.text = (names_en[i] if thai else names_th[i]) if names_en[i] != names_th[i] else ids[i]
	card_kind.text = kind_text(i)
	for child in facts.get_children():
		child.queue_free()
	var lines := fact_lines(i)
	if mode == "system" and overview:
		lines.append(t("note_orbits") + (" " + t("note_dates") if system == 0 else ""))
	# The card stops above the bodies and time controls, so a short window shows fewer facts.
	for line in lines.slice(0, 4 if narrow else clampi(int((get_window().size.y / get_window().content_scale_factor - 500.0) / 32.0), 3, 9)):
		facts.add_child(ui.text_label(line, 15, PAPER))
	match kind_of[i]:
		0: note.text = t("note_galaxy")
		1: note.text = t("note_star")
		_: note.text = t("note_map") if " map=" in edited.get(i, looks[i]) else t("note_home") if system_of[i] == 0 else t("note_far")
	if mode == "group":
		note.text = t("note_group")
	closer.visible = mode == "group"
	record.visible = true
	code_button.visible = mode != "group"
	card.visible = true
	if editor.visible:
		code_box.text = edited.get(i, looks[i])
	layout()


func fill_group_card() -> void:
	if not card:
		return
	card_name.text = t("group")
	card_other.text = TEXT.group[1 if ui.thai else 0]
	card_kind.text = t("group_kind")
	for child in facts.get_children():
		child.queue_free()
	var lines := [t("group_count") % galaxy_at.size(), t("group_rings"), t("group_members"), t("group_zoom")]
	for line in lines.slice(0, 2 if narrow else 4):
		facts.add_child(ui.text_label(line, 15, PAPER))
	note.text = t("note_group")
	for b in [closer, record, code_button]:
		b.visible = false
	card.visible = true
	layout()


func kind_text(i: int) -> String:
	var thai: bool = ui.thai
	match kind_of[i]:
		0:
			var parsed := Look.parse(looks[i])
			var shape: String = parsed.settings.get("form", [["dwarf"]])[0][0]
			if shape == "spiral" and float((parsed.settings.get("bar", [["0"]])[0][0] as String)) > 0.0:
				shape = "barred"
			var words: Array = GALAXY_TEXT.get(shape, GALAXY_TEXT.dwarf)
			return words[0 if thai else 1] + (" (" + types[i] + ")" if types[i] != "" else "")
		1:
			return ui.describe_star(types[i], temp_of[i], ids[i] == "sun")
		2:
			var words: Array = TYPE_TEXT.get(types[i], ["ดาวเคราะห์", "Planet"])
			return words[0 if thai else 1]
		_:
			return ("ดวงจันทร์ของ" + display_name(parent_of[i])) if thai else ("Moon of " + display_name(parent_of[i]))


func fact_lines(i: int) -> Array[String]:
	var thai: bool = ui.thai
	var out: Array[String] = []
	var r := radius_of[i]
	var m := mass_of[i]
	match kind_of[i]:
		0:
			if ids[i] == "milky-way":
				out.append(("ดวงอาทิตย์อยู่ห่างจากใจกลาง %s ปีแสง" if thai else "The Sun is %s light-years from its center.") % big(distance_of[i]))
			elif distance_of[i] > 0.0:
				out.append(("อยู่ห่างออกไป %s ปีแสง" if thai else "%s light-years away.") % big(distance_of[i]))
				var mw: int = index.get("milky-way", -1)
				if mode == "group" and galaxy_at.has(i) and galaxy_at.has(mw):
					out.append(t("from_mw") % big((galaxy_at[i] as Vector3).distance_to(galaxy_at[mw]) * UNIT_LY))
				out.append(("แสงที่เราเห็นออกเดินทางมาตั้งแต่ %s ปีก่อน" if thai else "The light we see left it %s years ago.") % big(distance_of[i]))
			if r > 0.0:
				out.append(("กว้างราว %s ปีแสง" if thai else "About %s light-years across.") % big(r * 2.0))
			if m > 0.0:
				out.append(("มวลราว %s เท่าของดวงอาทิตย์" if thai else "About %s times the Sun's mass.") % big(m))
		1:
			if r > 0.0:
				out.append(("รัศมี %s เท่าของดวงอาทิตย์" if thai else "Radius %s times the Sun's.") % ui.number(r / SUN_KM))
			if m > 0.0:
				out.append(("มวล %s เท่าของดวงอาทิตย์" if thai else "Mass %s times the Sun's.") % ui.number(m / SUN_KG))
			if temp_of[i] > 0.0:
				out.append(("ผิวดาวร้อนราว %s เคลวิน" if thai else "Surface about %s K.") % ui.number(temp_of[i]))
			var planets: int = kids.get(i, []).size()
			if planets > 0:
				out.append(ui.one(("มีดาวเคราะห์ที่รู้จัก %d ดวง" if thai else "%d known planets.") % planets, planets))
			if distance_of[i] > 0.0:
				out.append(("อยู่ห่างจากดวงอาทิตย์ %s ปีแสง" if thai else "%s light-years from the Sun.") % ui.number(distance_of[i]))
		_:
			var host := display_name(parent_of[i]) if parent_of[i] >= 0 else ""
			if not thai and host == "Sun":
				host = "the Sun"
			if r > 0.0:
				out.append(("รัศมี %s กม. หรือ %s เท่าของโลก" if thai else "Radius %s km, %s times Earth's.") % [ui.number(r), small(r / EARTH_KM)])
			if m > 0.0:
				var text := ("มวลอย่างน้อย %s เท่าของโลก" if thai else "At least %s Earth masses.") if (flags_of[i] & 4) != 0 else ("มวล %s เท่าของโลก" if thai else "%s Earth masses.")
				text = text % small(m / EARTH_KG)
				if (flags_of[i] & 2) != 0:
					text += " (ประมาณจากขนาด)" if thai else " (estimated from its size)"
				out.append(text)
			if r > 0.0 and m > 0.0 and (flags_of[i] & 2) == 0:
				var g := 6.6743e-11 * m / pow(r * 1000.0, 2.0) / 9.80665
				out.append(("แรงโน้มถ่วงที่พื้นผิว %s เท่าของโลก" if thai else "Surface gravity %s times Earth's.") % small(g))
			if day_of[i] != 0.0:
				var hours := absf(day_of[i])
				var span := (("%s วัน" if thai else "%s days") % ui.number(hours / 24.0)) if hours >= 48.0 else (("%s ชั่วโมง" if thai else "%s hours") % ui.number(hours))
				out.append((("หมุนรอบตัวเองครบรอบใน %s" if thai else "Turns once in %s") % span) + ((" แบบหมุนกลับทิศ" if thai else ", backward") if day_of[i] < 0.0 else "") + ("" if thai else "."))
			if year_of[i] > 0.0 and host != "":
				var days := year_of[i]
				var span := (("%s ปี" if thai else "%s years") % ui.number(days / 365.25)) if days >= 730.0 else (("%s วัน" if thai else "%s days") % ui.number(days))
				out.append(("โคจรรอบ%s ครบรอบใน %s" if thai else "Goes around %s once in %s.") % [host, span])
			if orbit_of[i] > 0.0 and host != "":
				if kind_of[i] == 2:
					out.append(("ห่างจาก%s เฉลี่ย %s หน่วยดาราศาสตร์" if thai else "%s au from %s on average.") % ([host, ui.number(orbit_of[i])] if thai else [ui.number(orbit_of[i]), host]))
				else:
					out.append(("ห่างจาก%s เฉลี่ย %s กม." if thai else "%s km from %s on average.") % ([host, ui.number(orbit_of[i] * AU_KM)] if thai else [ui.number(orbit_of[i] * AU_KM), host]))
			if temp_of[i] > 0.0:
				var celsius: String = ui.number(absf(temp_of[i] - 273.15))
				var sign := "-" if temp_of[i] < 273.15 else ""
				out.append(((("อุณหภูมิสมดุลราว %s%s °C" if thai else "Equilibrium temperature about %s%s °C.") if (flags_of[i] & 1) != 0 else ("อุณหภูมิราว %s%s °C" if thai else "About %s%s °C."))) % [sign, celsius])
			var moons: int = kids.get(i, []).size()
			if moons > 0:
				out.append(ui.one(("มีดวงจันทร์ที่รู้จัก %d ดวง" if thai else "%d known moons.") % moons, moons))
	return out


## Large numbers in words: 2.5 million, 1.2 trillion.
func big(x: float) -> String:
	var thai: bool = ui.thai
	for step in [[1e12, "ล้านล้าน", "trillion"], [1e9, "พันล้าน", "billion"], [1e6, "ล้าน", "million"]]:
		if x >= step[0]:
			var v: float = x / step[0]
			return (str(roundi(v)) if v >= 10.0 or is_equal_approx(v, roundf(v)) else String.num(v, 1)) + (" " + step[1] if thai else " " + step[2])
	return ui.number(x)


## Small ratios keep two significant digits, so Pluto's mass reads 0.0022 rather than 0.0.
func small(x: float) -> String:
	if x >= 0.1 or x <= 0.0:
		return ui.number(x)
	return String.num(x, clampi(int(ceil(-log(x) / log(10.0))) + 1, 2, 8))


func layout() -> void:
	if not bar:
		return
	var factor := get_window().content_scale_factor
	var size := Vector2(get_window().size) / factor
	narrow = size.x < 820.0
	for box in [bar, card, editor, tour_panel]:
		box.reset_size()
	bar.position = Vector2(12 if narrow else 24, size.y - bar.size.y - (12 if narrow else 20))
	strip_scroll.position = Vector2(bar.position.x, bar.position.y - 52)
	strip_scroll.size = Vector2(size.x - 2.0 * bar.position.x, 46)
	var width := size.x - 24.0 if narrow else 372.0
	card.custom_minimum_size = Vector2(width, 0)
	card.size = Vector2(width, 0)
	editor.custom_minimum_size = Vector2(width, 0)
	editor.size = Vector2(width, 0)
	code_box.custom_minimum_size = Vector2(0, 120 if narrow else clampf(size.y - 420.0, 120.0, 300.0))
	# The tour panel is shown and sized before the wait, so its text has wrapped to the new width by the time it shrinks.
	tour_panel.visible = tour >= 0
	tour_panel.custom_minimum_size = Vector2(width if narrow else 340.0, 0)
	tour_panel.size = Vector2(tour_panel.custom_minimum_size.x, 0)
	tour_panel.position = Vector2(12, 112) if narrow else Vector2(24, 118)
	await get_tree().process_frame
	if not active:
		return
	for box in [card, editor, tour_panel]:
		box.size = Vector2(box.size.x, 0)
	var has_card := focus_body >= 0 or mode == "group"
	if narrow:
		# A phone has room for the tour or the card, not both; ending the tour brings the card back.
		card.visible = not editor.visible and has_card and tour < 0
		var bottom := strip_scroll.position.y - 10.0
		card.position = Vector2(12, bottom - card.size.y)
		editor.position = Vector2(12, bottom - editor.size.y)
		var low := (card.position.y if card.visible else editor.position.y if editor.visible else bottom)
		var high := (tour_panel.position.y + tour_panel.size.y) if tour_panel.visible else 110.0
		# The view centers the body in the open space between the panels.
		lift_amount = clampf((size.y / 2.0 - (high + low) / 2.0) / (size.y / 2.0), -0.7, 0.7)
	else:
		# The editor takes the card's place, so both fit on any screen.
		card.visible = has_card and not editor.visible
		card.position = Vector2(size.x - width - 24, 96)
		editor.position = card.position
		lift_amount = 0.0
	update_pixel_scale()


## Starts a guided tour from its first stop.
func start_tour(k: int) -> void:
	load_bodies()
	tour = k
	go_to_stop(0)


func go_to_stop(k: int) -> void:
	if tour < 0:
		return
	var stops: Array = Tours.TOURS[tour].stops
	if k >= stops.size():
		end_tour()
		return
	stop = clampi(k, 0, stops.size() - 1)
	var id: String = stops[stop][0]
	if id == "local-group":
		open_group()
	elif index.has(id):
		open_body(index[id])
	show_tour()


func show_tour() -> void:
	if not tour_panel or tour < 0:
		return
	var entry: Dictionary = Tours.TOURS[tour]
	var language := 0 if ui.thai else 1
	tour_title.text = entry.title[language]
	tour_step.text = t("stop") % [stop + 1, entry.stops.size()]
	tour_text.text = entry.stops[stop][1 + language]
	tour_back.disabled = stop == 0
	tour_next.text = t("next") if stop < entry.stops.size() - 1 else t("end_tour")
	tour_end.visible = stop < entry.stops.size() - 1
	layout()


func end_tour() -> void:
	tour = -1
	if tour_panel:
		tour_panel.visible = false
	layout()


## The logbook keeps the first time each body was seen up close, in the browser's storage.
func load_log() -> void:
	var f := FileAccess.open(LOG_PATH, FileAccess.READ)
	if f == null:
		return
	var data: Variant = JSON.parse_string(f.get_as_text())
	if data is Dictionary:
		logbook = data


func note_seen(i: int) -> void:
	if i < 0 or logbook.get("seen", {}).has(ids[i]):
		return
	if not logbook.has("seen"):
		logbook["seen"] = {}
	logbook["seen"][ids[i]] = int(Time.get_unix_time_from_system())
	save_log()


func note_travel(id: String) -> void:
	var trips: Array = logbook.get("traveled", [])
	if not trips.has(id):
		trips.append(id)
		logbook["traveled"] = trips
		save_log()


func save_log() -> void:
	var f := FileAccess.open(LOG_PATH, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(logbook))
