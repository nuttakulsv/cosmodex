# Paints the equirectangular color map of each listed look to a JPEG, the same paint the explorer wraps around
# a globe, for games that would rather load a texture than read a look code. Run by scripts/bake-textures.mjs.
extends SceneTree


func _initialize() -> void:
	var args := {}
	for arg in OS.get_cmdline_user_args():
		var pair := arg.split("=", true, 1)
		args[pair[0]] = pair[1] if pair.size() > 1 else ""
	var Look: GDScript = load("res://look.gd")
	# Surface maps come from disk here rather than over HTTP.
	for file in DirAccess.get_files_at(args.maps):
		if file.ends_with(".jpg"):
			Look.map_files[file.get_basename()] = FileAccess.get_file_as_bytes(args.maps.path_join(file))
	for line in FileAccess.get_file_as_string(args.list).split("\n", false):
		var parts := line.split("\t")
		var node: Node3D = Look.new()
		root.add_child(node)
		node.show_code(parts[1], int(args.size))
		# A fresh viewport paints on one of the frames after it enters the tree; until then every pixel is clear.
		var image: Image
		for attempt in 60:
			for k in 4:
				await process_frame
			image = node.viewport.get_texture().get_image()
			if not image.is_invisible():
				break
			node.viewport.render_target_update_mode = SubViewport.UPDATE_ONCE
		if image.is_invisible():
			push_error("Nothing painted for " + parts[0])
			quit(1)
			return
		image.convert(Image.FORMAT_RGB8)
		# The paint starts at 0° longitude; a texture starts at 180° west, like the NASA maps, so swap the halves.
		var w := image.get_width()
		var h := image.get_height()
		var shifted := Image.create(w, h, false, Image.FORMAT_RGB8)
		shifted.blit_rect(image, Rect2i(w / 2, 0, w / 2, h), Vector2i(0, 0))
		shifted.blit_rect(image, Rect2i(0, 0, w / 2, h), Vector2i(w / 2, 0))
		image = shifted
		image.save_jpg(args.out.path_join(parts[0] + ".jpg"), 0.85)
		root.remove_child(node)
		node.free()
	quit()
