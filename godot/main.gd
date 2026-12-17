extends Node3D
## CosmoDex Explorer: fly between real star systems near the Sun.
## Positions are in light-years on galactic axes: +x toward the galactic center, +y toward the north galactic pole.

const Tours := preload("res://tours.gd")
const DATA_PATH := "res://data/universe.bin"
const PAPER := Color("efe6d2")
const RED := Color("ff7262")
const FOV := 60.0

var count := 0
var positions := PackedVector3Array()
var colors := PackedColorArray()
var luminosity := PackedFloat32Array()
var temperature := PackedFloat32Array()
var planet_count := PackedInt32Array()
var offsets := PackedInt32Array()
var links := PackedInt32Array()
var ids := PackedStringArray()
var names_en := PackedStringArray()
var names_th := PackedStringArray()
var types := PackedStringArray()

var camera: Camera3D
var star_material: ShaderMaterial
var selected_ring: MeshInstance3D
var ship_ring: MeshInstance3D
var trail: ImmediateMesh
var trail_material: StandardMaterial3D
var ui: CanvasLayer
var viewer: Node3D
var map: Node3D
var astar: AStar3D
var calm := false

# The camera orbits a focus point. Every value eases toward its target each frame.
var focus := Vector3.ZERO
var focus_target := Vector3.ZERO
var yaw := 0.9
var yaw_target := 0.9
var pitch := 0.32
var pitch_target := 0.32
var log_distance := log(2600.0)
var log_distance_target := log(42.0)
var warp := 0.0
var lift := 0.0
var idle := 0.0

var current := 0
var selected := -1
var visited := {0: true}
var route := PackedInt64Array()
var hop_times := PackedFloat32Array()
var hop := 0
var hop_clock := 0.0
var traveling := false

var dragging := false
var drag_moved := 0.0
var touches := {}
var pinch := 0.0
var quality_clock := 0.0


func _ready() -> void:
	calm = OS.get_cmdline_user_args().has("reduced-motion")
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("origin="):
			preload("res://look.gd").origin = arg.substr(7)
	if calm:
		log_distance = log_distance_target
	load_data()
	build_scene()
	ui = preload("res://ui.gd").new()
	ui.world = self
	add_child(ui)
	viewer = preload("res://viewer.gd").new()
	viewer.world = self
	viewer.ui = ui
	add_child(viewer)
	# Systems reached by ship on earlier visits, from the logbook in the browser's storage.
	for id in viewer.logbook.get("traveled", []):
		var k := ids.find(id)
		if k >= 0:
			visited[k] = true
	ui.update_footer()
	get_viewport().size_changed.connect(update_lens)
	update_lens()
	update_labels()
	# A link such as /explore/#saturn opens that system, body or galaxy; otherwise the opening zoom
	# ends by pointing out the nearest neighbor as a first destination.
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("open="):
			open_link(arg.substr(5))
			return
	get_tree().create_timer(0.6 if calm else 3.2).timeout.connect(suggest_first)


func open_link(id: String) -> void:
	if id == "local-group":
		viewer.open_group()
		return
	for k in Tours.TOURS.size():
		if "tour-" + Tours.TOURS[k].id == id:
			viewer.start_tour(k)
			return
	var i := ids.find(id)
	if i >= 0:
		log_distance = log_distance_target
		select(i)
		return
	viewer.load_bodies()
	if viewer.index.has(id):
		open_body(viewer.index[id])


func suggest_first() -> void:
	if selected < 0:
		select(ids.find("alpha-centauri"))


func load_data() -> void:
	var f := FileAccess.open(DATA_PATH, FileAccess.READ)
	if f == null or f.get_buffer(4).get_string_from_ascii() != "CDXE":
		push_error("Missing or invalid " + DATA_PATH)
		return
	f.get_32()
	count = f.get_32()
	var m := f.get_32()
	var xyz := f.get_buffer(12 * count).to_float32_array()
	var rgb := f.get_buffer(12 * count).to_float32_array()
	luminosity = f.get_buffer(4 * count).to_float32_array()
	temperature = f.get_buffer(4 * count).to_float32_array()
	planet_count = f.get_buffer(4 * count).to_int32_array()
	offsets = f.get_buffer(4 * (count + 1)).to_int32_array()
	links = f.get_buffer(4 * m).to_int32_array()
	ids = read_strings(f)
	names_en = read_strings(f)
	names_th = read_strings(f)
	types = read_strings(f)
	positions.resize(count)
	colors.resize(count)
	for i in count:
		positions[i] = Vector3(xyz[3 * i], xyz[3 * i + 1], xyz[3 * i + 2])
		# Alpha carries log10 luminosity from 10^-4 to 10^6 for the shader.
		var a := clampf((log(maxf(luminosity[i], 1e-4)) / log(10.0) + 4.0) / 10.0, 0.0, 1.0)
		colors[i] = Color(rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2], a)


func read_strings(f: FileAccess) -> PackedStringArray:
	var size := f.get_32()
	return f.get_buffer(size).get_string_from_utf8().split("\n")


func build_scene() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var sky_material := ShaderMaterial.new()
	sky_material.shader = preload("res://shaders/sky.gdshader")
	sky.sky_material = sky_material
	sky.radiance_size = Sky.RADIANCE_SIZE_32
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_DISABLED
	env.reflected_light_source = Environment.REFLECTION_SOURCE_DISABLED
	var world := WorldEnvironment.new()
	world.environment = env
	add_child(world)

	camera = Camera3D.new()
	camera.fov = FOV
	camera.near = 0.01
	camera.far = 60000.0
	add_child(camera)
	# The star map lives under one node, so the close-up viewer can hide it in one step.
	map = Node3D.new()
	add_child(map)

	# All systems in one draw call.
	var multimesh := MultiMesh.new()
	multimesh.transform_format = MultiMesh.TRANSFORM_3D
	multimesh.use_colors = true
	var quad := QuadMesh.new()
	quad.size = Vector2.ONE
	multimesh.mesh = quad
	multimesh.instance_count = count
	for i in count:
		multimesh.set_instance_transform(i, Transform3D(Basis.IDENTITY, positions[i]))
		multimesh.set_instance_color(i, colors[i])
	star_material = ShaderMaterial.new()
	star_material.shader = preload("res://shaders/stars.gdshader")
	var stars := MultiMeshInstance3D.new()
	stars.multimesh = multimesh
	stars.material_override = star_material
	stars.extra_cull_margin = 16384.0
	map.add_child(stars)

	selected_ring = ring(RED, 38.0, 1.0)
	ship_ring = ring(Color(PAPER, 0.7), 22.0, 0.0)

	trail = ImmediateMesh.new()
	trail_material = StandardMaterial3D.new()
	trail_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	trail_material.vertex_color_use_as_albedo = true
	trail_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	trail_material.no_depth_test = true
	var trail_node := MeshInstance3D.new()
	trail_node.mesh = trail
	trail_node.extra_cull_margin = 16384.0
	map.add_child(trail_node)

	# Faint rings around the Sun in the galactic plane give a sense of scale.
	var scale_mesh := ImmediateMesh.new()
	var scale_material := trail_material.duplicate() as StandardMaterial3D
	for radius in [10.0, 100.0, 1000.0]:
		scale_mesh.surface_begin(Mesh.PRIMITIVE_LINE_STRIP, scale_material)
		scale_mesh.surface_set_color(Color(PAPER, 0.09))
		for k in 129:
			var a := TAU * k / 128.0
			scale_mesh.surface_add_vertex(Vector3(cos(a), 0.0, sin(a)) * radius)
		scale_mesh.surface_end()
	var scale_node := MeshInstance3D.new()
	scale_node.mesh = scale_mesh
	scale_node.extra_cull_margin = 16384.0
	map.add_child(scale_node)


func ring(color: Color, size: float, pulse: float) -> MeshInstance3D:
	var material := ShaderMaterial.new()
	material.shader = preload("res://shaders/ring.gdshader")
	material.set_shader_parameter("color", color)
	material.set_shader_parameter("size_px", size)
	material.set_shader_parameter("pulse", pulse)
	var quad := QuadMesh.new()
	quad.size = Vector2.ONE
	var node := MeshInstance3D.new()
	node.mesh = quad
	node.material_override = material
	node.extra_cull_margin = 16384.0
	node.visible = false
	map.add_child(node)
	return node


## Star size in pixels follows the lens, so it is set again when the window or the field of view changes.
func update_lens() -> void:
	var height := get_viewport().get_visible_rect().size.y
	var per_pixel := 2.0 * tan(deg_to_rad(camera.fov) / 2.0) / maxf(height, 1.0)
	star_material.set_shader_parameter("pixel_angle", per_pixel)
	for node in [selected_ring, ship_ring]:
		(node.material_override as ShaderMaterial).set_shader_parameter("pixel_angle", per_pixel)


func display_name_for(i: int, thai: bool) -> String:
	return names_th[i] if thai else names_en[i]


func _process(delta: float) -> void:
	if viewer and viewer.active:
		adapt_quality(delta)
		return
	var blend := 1.0 - exp(-delta * 6.0)
	if traveling:
		advance(delta)
	else:
		idle += delta
		if idle > 10.0 and not calm:
			yaw_target += delta * 0.025
	focus = focus.lerp(focus_target, blend)
	yaw = lerpf(yaw, yaw_target, blend)
	pitch = lerpf(pitch, pitch_target, blend)
	log_distance = lerpf(log_distance, log_distance_target, 1.0 - exp(-delta * (2.2 if log_distance > 7.0 else 4.0)))
	var distance := exp(log_distance)
	var offset := Vector3(cos(pitch) * sin(yaw), sin(pitch), cos(pitch) * cos(yaw)) * distance
	camera.look_at_from_position(focus + offset, focus, Vector3.UP)
	lift = lerpf(lift, ui.lift, blend)
	camera.v_offset = -lift * distance * tan(deg_to_rad(camera.fov) / 2.0)
	var fov := FOV + (0.0 if calm else warp * 22.0)
	if absf(camera.fov - fov) > 0.01:
		camera.fov = fov
		update_lens()
	star_material.set_shader_parameter("warp", 0.0 if calm else warp)
	star_material.set_shader_parameter("floor_strength", lerpf(0.15, 0.55, smoothstep(log(80.0), log(3000.0), log_distance)))
	adapt_quality(delta)


## Lower the 3D resolution when frames run slow, as on older phones.
func adapt_quality(delta: float) -> void:
	var viewport := get_viewport()
	if Engine.get_frames_per_second() < 40.0 and viewport.scaling_3d_scale > 0.55:
		quality_clock += delta
		if quality_clock > 3.0:
			viewport.scaling_3d_scale -= 0.15
			quality_clock = 0.0
	else:
		quality_clock = 0.0


func _unhandled_input(event: InputEvent) -> void:
	if viewer and viewer.active:
		return
	idle = 0.0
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
		elif ui.covers(button.position):
			# Scrolling a panel past its end leaves the map's zoom alone.
			return
		elif button.pressed and button.button_index == MOUSE_BUTTON_WHEEL_UP:
			zoom(-0.12 * button.factor if button.factor > 0.0 else -0.12)
		elif button.pressed and button.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			zoom(0.12 * button.factor if button.factor > 0.0 else 0.12)
	elif event is InputEventMouseMotion and dragging and touches.size() < 2:
		var motion := event as InputEventMouseMotion
		drag_moved += motion.relative.length()
		turn(motion.relative)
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
		var key := (event as InputEventKey).keycode
		match key:
			KEY_LEFT: yaw_target -= 0.15
			KEY_RIGHT: yaw_target += 0.15
			KEY_UP: pitch_target = clampf(pitch_target + 0.12, -1.45, 1.45)
			KEY_DOWN: pitch_target = clampf(pitch_target - 0.12, -1.45, 1.45)
			KEY_EQUAL, KEY_KP_ADD: zoom(-0.25)
			KEY_MINUS, KEY_KP_SUBTRACT: zoom(0.25)
			KEY_SPACE, KEY_ENTER:
				if selected >= 0:
					travel_to(selected)
			KEY_H: travel_to(0)


func spread() -> float:
	if touches.size() < 2:
		return 0.0
	var points := touches.values()
	return (points[0] as Vector2).distance_to(points[1])


func turn(relative: Vector2) -> void:
	yaw_target -= relative.x * 0.006
	pitch_target = clampf(pitch_target + relative.y * 0.005, -1.45, 1.45)


func zoom(amount: float) -> void:
	log_distance_target = clampf(log_distance_target + amount, log(0.4), log(8000.0))


## The system nearest the pointer on screen, preferring those that look brighter.
func pick(at: Vector2) -> void:
	var view := camera.global_transform.affine_inverse()
	var best := -1
	var best_score := INF
	for i in count:
		var local := view * positions[i]
		if local.z > -0.05:
			continue
		var screen := camera.unproject_position(positions[i])
		var gap := screen.distance_to(at)
		if gap > 22.0:
			continue
		var score := gap - 3.0 * log(1.0 + 3.0 * luminosity[i] / local.length_squared())
		if score < best_score:
			best_score = score
			best = i
	if best >= 0:
		select(best)
	else:
		ui.close_card()


func select(i: int) -> void:
	if i < 0:
		return
	selected = i
	selected_ring.position = positions[i]
	selected_ring.visible = true
	# The camera turns to the chosen system; the ship stays where it is until the trip starts.
	if not traveling:
		focus_target = positions[i]
	ui.show_card(i)
	update_labels()


func deselect() -> void:
	selected = -1
	selected_ring.visible = false
	if not traveling:
		focus_target = positions[current]
	update_labels()


func build_graph() -> void:
	astar = AStar3D.new()
	astar.reserve_space(count)
	for i in count:
		astar.add_point(i, positions[i])
	for i in count:
		for k in range(offsets[i], offsets[i + 1]):
			if links[k] > i:
				astar.connect_points(i, links[k], true)


## Jump along the shortest chain of links, the same route as /v1/route.
func travel_to(target: int) -> void:
	if traveling or target < 0 or target == current:
		return
	if astar == null:
		build_graph()
	route = astar.get_id_path(current, target)
	if route.size() < 2:
		return
	# Each jump takes longer the farther it goes, and the whole trip stays under about ten seconds.
	hop_times = PackedFloat32Array()
	var total := 0.0
	for k in route.size() - 1:
		var seconds := 1.6 + 0.25 * sqrt(positions[route[k]].distance_to(positions[route[k + 1]]))
		hop_times.append(seconds)
		total += seconds
	var squeeze := minf(1.0, (3.0 if calm else 10.0) / total)
	for k in hop_times.size():
		hop_times[k] = maxf(0.6, hop_times[k] * squeeze)
	traveling = true
	hop = 0
	hop_clock = 0.0
	log_distance_target = clampf(log_distance_target, log(3.0), log(60.0))
	draw_trail()
	ui.travel_started(route.size() - 1)
	aim(hop)


## Turn the camera to look along the jump, so the stars stream past.
func aim(k: int) -> void:
	var direction := (positions[route[k + 1]] - positions[route[k]]).normalized()
	var back := -direction
	var target_yaw := atan2(back.x, back.z)
	yaw_target = yaw + wrapf(target_yaw - yaw, -PI, PI)
	pitch_target = clampf(asin(clampf(back.y, -1.0, 1.0)) + 0.18, -1.3, 1.3)


func advance(delta: float) -> void:
	hop_clock += delta
	var a := positions[route[hop]]
	var b := positions[route[hop + 1]]
	var t := clampf(hop_clock / hop_times[hop], 0.0, 1.0)
	focus_target = a.lerp(b, t * t * (3.0 - 2.0 * t))
	focus = focus.lerp(focus_target, 1.0 - exp(-delta * 10.0))
	warp = sin(PI * t) * clampf(a.distance_to(b) / 6.0, 0.35, 1.0)
	if t < 1.0:
		return
	hop += 1
	hop_clock = 0.0
	current = route[hop]
	visited[current] = true
	viewer.note_travel(ids[current])
	ship_ring.position = positions[current]
	draw_trail()
	if hop >= route.size() - 1:
		traveling = false
		warp = 0.0
		ship_ring.visible = current != 0
		ui.travel_finished(current, route.size() - 1, path_length())
		select(current)
	else:
		ui.travel_progress(hop + 1, route.size() - 1, a.distance_to(b))
		update_labels()
		aim(hop)


func path_length() -> float:
	var total := 0.0
	for k in route.size() - 1:
		total += positions[route[k]].distance_to(positions[route[k + 1]])
	return total


## The route so far in coral, the rest faintly.
func draw_trail() -> void:
	trail.clear_surfaces()
	if route.size() < 2:
		return
	trail.surface_begin(Mesh.PRIMITIVE_LINE_STRIP, trail_material)
	for k in route.size():
		trail.surface_set_color(Color(RED, 0.9) if k <= hop else Color(PAPER, 0.25))
		trail.surface_add_vertex(positions[route[k]])
	trail.surface_end()


## Name the ship, the selection, the Sun and the systems that look brightest from where the camera is going,
## in that order of priority, then the scale rings.
func update_labels() -> void:
	const NAMED := 12
	if viewer and viewer.active:
		return
	var picks: Array[int] = []
	for i in [selected, current, 0]:
		if i >= 0 and not picks.has(i):
			picks.append(i)
	var best: Array = []
	for i in count:
		var flux := luminosity[i] / maxf(focus_target.distance_squared_to(positions[i]), 0.5)
		if best.size() < NAMED or flux > best[-1][0]:
			best.append([flux, i])
			best.sort_custom(func(x: Array, y: Array) -> bool: return x[0] > y[0])
			if best.size() > NAMED:
				best.pop_back()
	for entry in best:
		if picks.size() >= NAMED:
			break
		if not picks.has(entry[1]):
			picks.append(entry[1])
	var marks: Array = []
	for i in picks:
		var strong := i == selected or i == current
		marks.append([display_name_for(i, ui.thai), positions[i], Color(RED if i == selected else PAPER, 0.95 if strong else 0.7)])
	for radius in [10, 100, 1000]:
		marks.append(["%s ly" % group_digits(radius), Vector3(radius, 0.0, 0.0), Color(PAPER, 0.35)])
	ui.set_marks(marks)


## Close-up views, drawn by viewer.gd.
func open_system(i: int) -> void:
	viewer.open_system(i)


func open_galaxy(id: String) -> void:
	viewer.open_galaxy(id)


func open_body(i: int) -> void:
	viewer.open_body(i)


static func group_digits(value: int) -> String:
	var text := str(absi(value))
	var out := ""
	while text.length() > 3:
		out = "," + text.substr(text.length() - 3) + out
		text = text.substr(0, text.length() - 3)
	return ("-" if value < 0 else "") + text + out
