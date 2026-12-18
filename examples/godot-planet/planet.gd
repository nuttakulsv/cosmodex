extends Node3D
## Draws a planet or moon from CosmoDex: its baked texture or real map, wrapped on a sphere at its axial tilt.
## Pick the body here or on the command line: godot --path . -- id=moons/europa

@export var id := "planets/saturn"
const API := "https://cosmodex.nuttakul-sv.workers.dev"

var globe := MeshInstance3D.new()


func _ready() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("id="):
			id = arg.substr(3)
	var camera := Camera3D.new()
	camera.position = Vector3(0, 0, 1.8)
	RenderingServer.set_default_clear_color(Color.BLACK)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-20, 50, 0)
	globe.mesh = SphereMesh.new()
	add_child(camera)
	add_child(sun)
	add_child(globe)
	var look: Dictionary = await fetch_json(API + "/v1/" + id + "/look")
	if look.is_empty():
		return
	print(look.name, ": ", look.look)
	for setting in look.settings:
		if setting.key == "tilt":
			rotation_degrees.z = float(setting.values[0])
	# texture_url is a painted color map; map_url, when there is one, is the real NASA or USGS map.
	var url = look.texture_url if look.texture_url != null else look.map_url
	var material := StandardMaterial3D.new()
	if url != null:
		var bytes := await fetch(url)
		var image := Image.new()
		if not bytes.is_empty() and image.load_jpg_from_buffer(bytes) == OK:
			material.albedo_texture = ImageTexture.create_from_image(image)
	globe.material_override = material


func _process(delta: float) -> void:
	globe.rotate_y(delta * 0.2)


func fetch(url: String) -> PackedByteArray:
	var request := HTTPRequest.new()
	add_child(request)
	request.request(url)
	var response: Array = await request.request_completed
	request.queue_free()
	if response[0] != HTTPRequest.RESULT_SUCCESS or response[1] != 200:
		push_error("Could not load " + url)
		return PackedByteArray()
	return response[3]


func fetch_json(url: String) -> Dictionary:
	var data = JSON.parse_string((await fetch(url)).get_string_from_utf8())
	return data if data is Dictionary else {}
