extends Node3D
## One body drawn from its look code: a planet or moon, a star, or a whole galaxy.
## A code is a form (rock, gas, star or galaxy) followed by key=value settings; src/lib/look.ts documents them.

const SURFACE := preload("res://shaders/surface.gdshader")
const WORLD := preload("res://shaders/world.gdshader")
const AIR := preload("res://shaders/air.gdshader")
const RINGS := preload("res://shaders/rings.gdshader")
const SUN := preload("res://shaders/sun.gdshader")
const CORONA := preload("res://shaders/corona.gdshader")
const GALAXY := preload("res://shaders/galaxy.gdshader")
const DUST := preload("res://shaders/dust.gdshader")
## Galaxies are built with this radius; planets and stars with radius 1 and scaled by the viewer.
const GALAXY_RADIUS := 10.0

var code := ""
var form := "rock"
var settings := {}
var spin_rate := 0.25
var radius := 1.0
var detail := 256
var tilt: Node3D
var spinner: Node3D
var viewport: SubViewport
var paint: ShaderMaterial
var materials: Array[ShaderMaterial] = []
var point_materials: Array[ShaderMaterial] = []
var here := Vector3.INF
var flipped := false
var points := PackedVector3Array()
var point_colors := PackedColorArray()
var rng := RandomNumberGenerator.new()
const OLD := Color("f1e4cc")
## The page's address in a browser, for fetching surface maps; empty elsewhere, where noise stands in.
static var origin := ""
## Map files already fetched, by name, kept compressed.
static var map_files := {}


## Reads a code into {form, settings}, where settings maps each key to a list of value lists.
static func parse(text: String) -> Dictionary:
	var parts := text.strip_edges().split(" ", false)
	var out := {"form": parts[0] if parts.size() > 0 else "rock", "settings": {}}
	for k in range(1, parts.size()):
		var pair := parts[k].split("=")
		if pair.size() != 2:
			continue
		if not out.settings.has(pair[0]):
			out.settings[pair[0]] = []
		out.settings[pair[0]].append(pair[1].split(","))
	return out


func has(key: String) -> bool:
	return settings.has(key)


func value(key: String, index := 0, fallback := 0.0, entry := 0) -> float:
	if not settings.has(key) or settings[key].size() <= entry or settings[key][entry].size() <= index:
		return fallback
	var text: String = settings[key][entry][index]
	return text.to_float() if text.is_valid_float() else fallback


func tint(key: String, index: int, fallback: Color, entry := 0) -> Color:
	if not settings.has(key) or settings[key].size() <= entry or settings[key][entry].size() <= index:
		return fallback
	var text: String = settings[key][entry][index]
	return Color.html(text) if text.length() == 6 and Color.html_is_valid(text) else fallback


func entries(key: String) -> Array:
	return settings.get(key, [])


## Replaces whatever was drawn with the body this code describes.
func show_code(text: String, map_size := 256) -> void:
	for child in get_children():
		child.queue_free()
	materials.clear()
	point_materials.clear()
	viewport = null
	here = Vector3.INF
	flipped = false
	code = text
	var parsed := parse(text)
	form = parsed.form
	settings = parsed.settings
	detail = map_size
	match form:
		"star":
			build_star()
		"galaxy":
			build_galaxy()
		_:
			build_world()


func set_radius(r: float) -> void:
	radius = r
	scale = Vector3.ONE * r
	for m in materials:
		if m.shader == RINGS:
			m.set_shader_parameter("body_radius", r)


func set_light(at: Vector3) -> void:
	for m in materials:
		m.set_shader_parameter("light_position", at)


## Repaints the surface map at another size, larger when the body fills the screen.
func set_detail(size: int) -> void:
	if viewport == null or size == detail:
		return
	detail = size
	viewport.size = Vector2i(size, size / 2)
	viewport.render_target_update_mode = SubViewport.UPDATE_ONCE
	for m in materials:
		if m.shader == WORLD:
			m.set_shader_parameter("texel", Vector2(1.0 / size, 2.0 / size))


func set_pixel_scale(pixels: float, max_size := 28.0) -> void:
	for m in point_materials:
		m.set_shader_parameter("pixel_scale", pixels)
		m.set_shader_parameter("max_size", max_size)


func _process(delta: float) -> void:
	if spinner:
		spinner.rotate_y(spin_rate * delta * (-1.0 if flipped else 1.0))


func sphere(rings := 48) -> SphereMesh:
	var mesh := SphereMesh.new()
	mesh.radius = 1.0
	mesh.height = 2.0
	mesh.radial_segments = rings * 2
	mesh.rings = rings
	return mesh


func colors_of(key: String, fallback: PackedColorArray) -> PackedColorArray:
	var out := PackedColorArray()
	if settings.has(key):
		for text in settings[key][0]:
			if text.length() == 6 and Color.html_is_valid(text):
				out.append(Color.html(text))
	return out if out.size() >= 2 else fallback


func direction(lat: float, lon: float) -> Vector3:
	return Vector3(cos(lat) * cos(lon), sin(lat), -cos(lat) * sin(lon))


func build_world() -> void:
	var gas := form == "gas"
	viewport = SubViewport.new()
	viewport.disable_3d = true
	viewport.transparent_bg = true
	viewport.size = Vector2i(detail, detail / 2)
	viewport.render_target_update_mode = SubViewport.UPDATE_ONCE
	var canvas := ColorRect.new()
	canvas.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	paint = ShaderMaterial.new()
	paint.shader = SURFACE
	canvas.material = paint
	viewport.add_child(canvas)
	add_child(viewport)

	var palette := colors_of("colors", PackedColorArray([Color("5a5550"), Color("b8b0a4")]))
	var vectors := PackedVector3Array()
	for k in 5:
		var c := palette[mini(k, palette.size() - 1)]
		vectors.append(Vector3(c.r, c.g, c.b))
	var seed := value("seed", 0, 1.0)
	paint.set_shader_parameter("form", 1 if gas else 0)
	paint.set_shader_parameter("colors", vectors)
	paint.set_shader_parameter("color_count", mini(palette.size(), 5))
	paint.set_shader_parameter("scale", value("scale", 0, 2.0))
	paint.set_shader_parameter("warp", value("warp", 0, 0.3))
	paint.set_shader_parameter("seed", seed)
	paint.set_shader_parameter("bands", value("bands", 0, 8.0))
	paint.set_shader_parameter("craters", Vector2(value("craters", 0, 0.0), value("craters", 1, 6.0)))
	paint.set_shader_parameter("cracks", rgba(tint("cracks", 1, Color.BLACK), value("cracks", 0, 0.0)))
	paint.set_shader_parameter("dots", rgba(tint("dots", 1, Color.WHITE), value("dots", 0, 0.0)))
	paint.set_shader_parameter("dot_size", value("dots", 2, 2.0))
	paint.set_shader_parameter("sea", rgba(tint("sea", 1, Color.NAVY_BLUE), value("sea", 0, -1.0)))
	paint.set_shader_parameter("caps", rgba(tint("caps", 1, Color.WHITE), value("caps", 0, 99.0)))
	paint.set_shader_parameter("clouds", rgba(tint("clouds", 1, Color.WHITE), value("clouds", 0, 0.0)))
	paint.set_shader_parameter("haze", rgba(tint("haze", 1, Color.WHITE), value("haze", 0, 0.0)))
	var craters := PackedVector4Array()
	for k in mini(entries("crater").size(), 4):
		var d := direction(deg_to_rad(value("crater", 0, 0.0, k)), deg_to_rad(value("crater", 1, 0.0, k)))
		craters.append(Vector4(d.x, d.y, d.z, deg_to_rad(value("crater", 2, 5.0, k))))
	while craters.size() < 4:
		craters.append(Vector4.ZERO)
	paint.set_shader_parameter("crater_list", craters)
	paint.set_shader_parameter("crater_count", mini(entries("crater").size(), 4))
	var spots := PackedVector4Array()
	var spot_colors := PackedVector4Array()
	for k in mini(entries("spot").size(), 8):
		spots.append(Vector4(deg_to_rad(value("spot", 0, 0.0, k)), deg_to_rad(value("spot", 1, 0.0, k)), deg_to_rad(value("spot", 2, 10.0, k)), value("spot", 4, 1.0, k)))
		var c := tint("spot", 3, Color.GRAY, k)
		spot_colors.append(Vector4(c.r, c.g, c.b, value("spot", 5, 0.25, k)))
	while spots.size() < 8:
		spots.append(Vector4.ZERO)
		spot_colors.append(Vector4.ZERO)
	paint.set_shader_parameter("spots", spots)
	paint.set_shader_parameter("spot_colors", spot_colors)
	paint.set_shader_parameter("spot_count", mini(entries("spot").size(), 8))
	if has("map"):
		paint.set_shader_parameter("map_left", value("map", 1, -180.0) / 360.0)
		paint.set_shader_parameter("map_color", value("map", 2, 1.0))
		use_map(str(settings.map[0][0]))

	tilt = Node3D.new()
	tilt.rotation.z = deg_to_rad(value("tilt", 0, 0.0))
	# A tilt past 90 degrees already turns the spin backward, so the viewer's retrograde sign is not applied twice.
	flipped = value("tilt", 0, 0.0) > 90.0
	add_child(tilt)
	spinner = Node3D.new()
	tilt.add_child(spinner)
	var body := MeshInstance3D.new()
	body.mesh = sphere()
	# An uneven body keeps its volume: the three axes are scaled around their geometric mean.
	if has("shape"):
		var axes := Vector3(value("shape", 0, 1.0), value("shape", 1, 1.0), value("shape", 2, 1.0)).clamp(Vector3.ONE * 0.2, Vector3.ONE * 3.0)
		body.scale = axes / pow(axes.x * axes.y * axes.z, 1.0 / 3.0)
	var surface := ShaderMaterial.new()
	surface.shader = WORLD
	surface.set_shader_parameter("surface", viewport.get_texture())
	surface.set_shader_parameter("texel", Vector2(1.0 / detail, 2.0 / detail))
	surface.set_shader_parameter("relief", 0.0 if gas else value("relief", 0, 0.5))
	surface.set_shader_parameter("sea_level", value("sea", 0, -1.0))
	surface.set_shader_parameter("glow", rgba(tint("glow", 0, Color.BLACK), value("glow", 1, 0.0)))
	surface.set_shader_parameter("lumps", value("lumps", 0, 0.0))
	surface.set_shader_parameter("seed", seed)
	body.material_override = surface
	materials.append(surface)
	spinner.add_child(body)

	if has("air"):
		var shell := MeshInstance3D.new()
		shell.mesh = sphere(32)
		shell.scale = body.scale * 1.035
		var air := ShaderMaterial.new()
		air.shader = AIR
		air.set_shader_parameter("color", tint("air", 0, Color.SKY_BLUE))
		air.set_shader_parameter("strength", value("air", 1, 1.0))
		shell.material_override = air
		materials.append(air)
		tilt.add_child(shell)

	if has("ring"):
		var bands := PackedVector4Array()
		var colors := PackedVector4Array()
		var outer := 1.0
		for k in mini(entries("ring").size(), 4):
			var inner := value("ring", 0, 1.5, k)
			var edge := value("ring", 1, 2.0, k)
			outer = maxf(outer, edge)
			bands.append(Vector4(inner, edge, value("ring", 2, 0.5, k), 0.0))
			var c := tint("ring", 3, Color.WHEAT, k)
			colors.append(Vector4(c.r, c.g, c.b, 1.0))
		while bands.size() < 4:
			bands.append(Vector4.ZERO)
			colors.append(Vector4.ZERO)
		var disc := MeshInstance3D.new()
		var plane := PlaneMesh.new()
		plane.size = Vector2(2.0, 2.0)
		disc.mesh = plane
		disc.scale = Vector3.ONE * outer
		var rings := ShaderMaterial.new()
		rings.shader = RINGS
		rings.set_shader_parameter("bands", bands)
		rings.set_shader_parameter("band_colors", colors)
		rings.set_shader_parameter("band_count", mini(entries("ring").size(), 4))
		rings.set_shader_parameter("outer", outer)
		rings.set_shader_parameter("seed", seed)
		disc.material_override = rings
		materials.append(rings)
		tilt.add_child(disc)


## Paints the body from a photographic map once its file arrives; the noise from the rest of the code shows until then.
func use_map(name: String) -> void:
	if map_files.has(name):
		apply_map(map_files[name])
		return
	if origin == "" or not RegEx.create_from_string("^[a-z]+$").search(name):
		return
	var request := HTTPRequest.new()
	add_child(request)
	var target := paint
	request.request_completed.connect(func(result: int, status: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
		request.queue_free()
		if result == HTTPRequest.RESULT_SUCCESS and status == 200:
			map_files[name] = body
			if paint == target:
				apply_map(body))
	request.request(origin + "/explore/map-" + name + ".jpg")


func apply_map(file: PackedByteArray) -> void:
	var image := Image.new()
	if image.load_jpg_from_buffer(file) != OK:
		return
	paint.set_shader_parameter("map", ImageTexture.create_from_image(image))
	paint.set_shader_parameter("has_map", true)
	viewport.render_target_update_mode = SubViewport.UPDATE_ONCE


static func rgba(c: Color, a: float) -> Vector4:
	return Vector4(c.r, c.g, c.b, a)


## Star colors in sRGB by surface temperature, after Mitchell Charity's blackbody table.
static func blackbody(t: float) -> Color:
	const TABLE := [
		[2000, 255, 137, 18], [2500, 255, 161, 72], [3000, 255, 180, 107], [3500, 255, 196, 137],
		[4000, 255, 209, 163], [5000, 255, 228, 206], [6000, 255, 243, 239], [6500, 255, 249, 253],
		[7000, 245, 243, 255], [8000, 227, 233, 255], [10000, 204, 219, 255], [15000, 181, 205, 255],
		[30000, 159, 185, 255], [40000, 155, 176, 255],
	]
	var k := clampf(t, 2000.0, 40000.0)
	var i := 1
	while i < TABLE.size() - 1 and k > TABLE[i][0]:
		i += 1
	var a: Array = TABLE[i - 1]
	var b: Array = TABLE[i]
	var f: float = (k - a[0]) / float(b[0] - a[0])
	return Color(lerpf(a[1], b[1], f) / 255.0, lerpf(a[2], b[2], f) / 255.0, lerpf(a[3], b[3], f) / 255.0)


func build_star() -> void:
	var color := blackbody(value("temp", 0, 5772.0))
	spinner = Node3D.new()
	add_child(spinner)
	spin_rate = 0.05
	var body := MeshInstance3D.new()
	body.mesh = sphere()
	var surface := ShaderMaterial.new()
	surface.shader = SUN
	surface.set_shader_parameter("color", color)
	surface.set_shader_parameter("cells", value("cells", 0, 1.0))
	surface.set_shader_parameter("spots", value("spots", 0, 0.0))
	surface.set_shader_parameter("seed", value("seed", 0, 1.0))
	body.material_override = surface
	spinner.add_child(body)
	var halo := MeshInstance3D.new()
	var quad := QuadMesh.new()
	quad.size = Vector2.ONE
	halo.mesh = quad
	halo.scale = Vector3.ONE * (3.4 * maxf(value("corona", 0, 1.0), 0.2))
	var glow := ShaderMaterial.new()
	glow.shader = CORONA
	glow.set_shader_parameter("color", color)
	glow.set_shader_parameter("strength", 0.9)
	halo.material_override = glow
	add_child(halo)


## Lays out a galaxy as tens of thousands of points from its settings, the same every time for the same seed.
func build_galaxy() -> void:
	rng.seed = int(value("seed", 0, 1.0)) * 7919 + 17
	points = PackedVector3Array()
	point_colors = PackedColorArray()
	var shape: String = settings.get("form", [["spiral"]])[0][0]
	var arms := clampi(int(value("arms", 0, 2.0)), 1, 6)
	var bar := value("bar", 0, 0.0)
	var bulge := value("bulge", 0, 0.25)
	var wind := value("wind", 0, 0.6)
	var dust := value("dust", 0, 0.0)
	var knots := value("knots", 0, 0.3)
	var round := value("round", 0, 0.8)
	var ring := value("ring", 0, 0.0)
	var r_max := GALAXY_RADIUS
	var core := Color("ffd9a6")
	var old := OLD
	var young := Color("a9c4ff")
	var pink := Color("ff7fa6")
	var dark := PackedVector3Array()
	var dark_colors := PackedColorArray()

	match shape:
		"elliptical", "dwarf":
			var dwarf := shape == "dwarf"
			var count := 7000 if dwarf else 30000
			for k in count:
				# A steep fall-off toward the edge, as in real elliptical galaxies.
				var u := rng.randf()
				var r := r_max * (0.5 if dwarf else 0.16) * pow(-log(1.0 - u * 0.999), 1.6 if dwarf else 2.0)
				if r > r_max:
					continue
				var d := Vector3(rng.randfn(), rng.randfn(), rng.randfn()).normalized()
				var c := core.lerp(old, clampf(r / r_max * 2.0, 0.0, 1.0))
				add(Vector3(d.x, d.y * round, d.z) * r, c, rng.randf_range(0.5, 1.0) * (0.7 if dwarf else 1.0))
			if dust > 0.0:
				# A dust disk seen across the galaxy, as in Centaurus A.
				var lane := Basis(Vector3.RIGHT, deg_to_rad(70.0))
				for k in int(5000 * dust):
					var a := rng.randf() * TAU
					var r := r_max * rng.randf_range(0.04, 0.32)
					dark.append(lane * Vector3(cos(a) * r, rng.randfn(0.0, 0.02 * r_max), sin(a) * r))
					dark_colors.append(Color(0.06, 0.035, 0.02, rng.randf_range(1.0, 2.0)))
		"irregular":
			var blobs := 5 + rng.randi() % 5
			for b in blobs:
				var center := Vector3(rng.randfn(0.0, 0.32), rng.randfn(0.0, 0.08), rng.randfn(0.0, 0.32 * round)) * r_max
				var spread := Vector3.ONE * rng.randf_range(0.1, 0.22) * r_max
				spread.y *= 0.4
				cloud(center, spread, 2400, old.lerp(young, 0.5), 0.9)
				cloud(center, spread * 0.6, int(400 * knots), young, 1.4)
				cloud(center + Vector3(rng.randfn(), 0.0, rng.randfn()) * spread.x * 0.5, spread * 0.25, int(160 * knots), pink, 1.8)
			if bar > 0.0:
				cloud(Vector3.ZERO, Vector3(0.32, 0.05, 0.08) * r_max, int(6000 * bar), core.lerp(old, 0.5), 0.9)
			if dust > 0.0:
				for k in int(4000 * dust):
					dark.append(Vector3(rng.randfn(0.0, 0.25), rng.randfn(0.0, 0.02), rng.randfn(0.0, 0.25 * round)) * r_max)
					dark_colors.append(Color(0.07, 0.04, 0.03, rng.randf_range(1.0, 2.5)))
		_:
			var count := 46000
			var pitch := deg_to_rad(lerpf(32.0, 9.0, wind))
			var in_bulge := int(count * clampf(bulge * 0.6, 0.02, 0.5))
			cloud(Vector3.ZERO, Vector3(0.11, 0.075, 0.11) * r_max * (0.6 + bulge), in_bulge, core, 1.0)
			var bar_length := bar * 0.32 * r_max
			if bar > 0.0:
				cloud(Vector3.ZERO, Vector3(bar_length * 0.55, 0.03 * r_max, bar_length * 0.16), int(count * 0.08 * bar), core.lerp(old, 0.4), 0.9)
			var start := maxf(bar_length, 0.06 * r_max)
			var spiral := shape == "spiral"
			for k in count - in_bulge:
				var r: float
				if shape == "ring":
					r = r_max * clampf(rng.randfn(ring if ring > 0.0 else 0.85, 0.05), 0.05, 1.0)
				else:
					r = minf(start + r_max * 0.3 * -log(1.0 - rng.randf() * 0.995), r_max)
				var a := rng.randf() * TAU
				var on_arm := spiral and rng.randf() < 0.8
				# Arms keep about the same width in space, so they look narrower in angle farther out.
				var spread := clampf(0.9 / maxf(r, 1.0), 0.07, 0.45) * (0.7 + 0.6 * (1.0 - wind))
				var arm_angle := 0.0
				if on_arm:
					var arm := rng.randi() % arms
					# Logarithmic spirals that wind out from the ends of the bar.
					arm_angle = arm * TAU / arms + log(maxf(r, start) / start) / tan(pitch)
					a = arm_angle + rng.randfn(0.0, spread)
				var height := rng.randfn(0.0, 0.018 * r_max * (1.0 + 0.6 * r / r_max))
				var at := Vector3(cos(a) * r, height, -sin(a) * r)
				var c := old.lerp(young, (0.8 if on_arm else 0.15) * clampf(r / r_max * 1.8, 0.0, 1.0))
				add(at, c, rng.randf_range(0.6, 1.1) if on_arm else rng.randf_range(0.3, 0.6))
				if on_arm and rng.randf() < knots * 0.07:
					add(at, pink if rng.randf() < 0.55 else young, rng.randf_range(1.3, 2.2))
				if shape == "ring" and rng.randf() < knots * 0.06:
					add(at, pink, 1.8)
				if ring > 0.0 and spiral and rng.randf() < 0.05:
					var rr := r_max * rng.randfn(ring, 0.04)
					add(Vector3(cos(a) * rr, height, -sin(a) * rr), young, 1.3)
				if dust > 0.0 and spiral and on_arm and rng.randf() < dust * 0.35 and r > r_max * 0.22 and r < r_max * 0.85:
					# Dust gathers along the inner edge of each arm.
					var lag := arm_angle - spread * 1.1 + rng.randfn(0.0, spread * 0.3)
					dark.append(Vector3(cos(lag) * r, height * 0.5, -sin(lag) * r))
					dark_colors.append(Color(0.08, 0.05, 0.035, rng.randf_range(1.0, 2.2)))
				elif dust > 0.0 and not spiral and rng.randf() < dust * 0.1:
					dark.append(Vector3(cos(a) * r, height * 0.3, -sin(a) * r))
					dark_colors.append(Color(0.08, 0.05, 0.035, 1.5))
			if dust > 0.6 and bulge > 0.5:
				# An edge-on lane across a large bulge, as in the Sombrero Galaxy.
				for k in 6000:
					var a := rng.randf() * TAU
					var r := r_max * rng.randf_range(0.55, 0.85)
					dark.append(Vector3(cos(a) * r, rng.randfn(0.0, 0.01 * r_max), -sin(a) * r))
					dark_colors.append(Color(0.05, 0.03, 0.02, rng.randf_range(1.5, 2.5)))
	if value("jet", 0, 0.0) > 0.0:
		var length := r_max * 0.55 * value("jet", 0, 1.0)
		for k in 900:
			var t := pow(rng.randf(), 0.7)
			add(Vector3(rng.randfn(0.0, 0.006 * r_max), t * length, rng.randfn(0.0, 0.006 * r_max)), Color("cfe0ff"), rng.randf_range(0.4, 1.0))
	if value("outflow", 0, 0.0) > 0.0:
		for k in 5000:
			var up := rng.randf_range(0.05, 0.8) * r_max * (1.0 if rng.randf() < 0.5 else -1.0)
			var wide := absf(up) * 0.45
			add(Vector3(rng.randfn(0.0, wide), up, rng.randfn(0.0, wide * 0.6)), Color(1.0, 0.25, 0.3), rng.randf_range(0.6, 1.4))
	for k in mini(entries("companion").size(), 2):
		var center := Vector3(value("companion", 0, 0.0, k), value("companion", 1, 0.0, k), value("companion", 2, 0.0, k)) * r_max
		var size := value("companion", 3, 0.1, k) * r_max
		cloud(center, Vector3(size, size * 0.8, size) * 0.45, int(30000 * clampf(value("companion", 3, 0.1, k), 0.05, 0.4)), core.lerp(old, 0.3), 0.9)
	if has("here"):
		var r := value("here", 0, 0.5) * r_max
		here = Vector3(cos(2.3) * r, 0.0, -sin(2.3) * r)
		add(here, Color(1.0, 0.45, 0.38), 2.4)

	add_child(point_cloud(points, point_colors, GALAXY, {"size": 0.1, "brightness": 0.5 if shape != "dwarf" else 0.4}))
	if dark.size() > 0:
		# Dust is drawn after the stars so it can dim them.
		var lanes := point_cloud(dark, dark_colors, DUST, {"size": 0.22, "opacity": 0.16})
		(lanes.material_override as ShaderMaterial).render_priority = 1
		add_child(lanes)
	var halo := MeshInstance3D.new()
	var quad := QuadMesh.new()
	quad.size = Vector2.ONE
	halo.mesh = quad
	halo.scale = Vector3.ONE * r_max * (0.5 + bulge * 1.4 if shape != "dwarf" else 0.6)
	var glow := ShaderMaterial.new()
	glow.shader = CORONA
	glow.set_shader_parameter("color", core)
	glow.set_shader_parameter("strength", 0.35 if shape != "dwarf" else 0.12)
	halo.material_override = glow
	add_child(halo)
	spinner = null


func add(at: Vector3, c: Color, size: float) -> void:
	points.append(at)
	point_colors.append(Color(c.r, c.g, c.b, size))


func cloud(center: Vector3, spread: Vector3, count: int, c: Color, size: float) -> void:
	for k in count:
		var at := Vector3(rng.randfn(0.0, spread.x), rng.randfn(0.0, spread.y), rng.randfn(0.0, spread.z))
		add(center + at, c.lerp(OLD, rng.randf() * 0.3), size * rng.randf_range(0.6, 1.2))


func point_cloud(where: PackedVector3Array, colors: PackedColorArray, shader: Shader, params: Dictionary) -> MeshInstance3D:
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = where
	arrays[Mesh.ARRAY_COLOR] = colors
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_POINTS, arrays)
	var material := ShaderMaterial.new()
	material.shader = shader
	for key in params:
		material.set_shader_parameter(key, params[key])
	point_materials.append(material)
	var node := MeshInstance3D.new()
	node.mesh = mesh
	node.material_override = material
	node.extra_cull_margin = 64.0
	return node
