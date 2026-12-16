extends SceneTree
## Writes the notices of Godot Engine and the components built into it to the file named after "--".


func _initialize() -> void:
	var out := PackedStringArray(["Godot Engine", Engine.get_license_text(), "", "Components built into Godot Engine"])
	for component in Engine.get_copyright_info():
		out.append("")
		out.append(component["name"])
		for part in component["parts"]:
			for line in part["copyright"]:
				out.append("  Copyright " + line)
			out.append("  License: " + part["license"])
	var info := Engine.get_license_info()
	for name in info:
		out.append("")
		out.append("License: " + name)
		out.append(info[name])
	var file := FileAccess.open(OS.get_cmdline_user_args()[0], FileAccess.WRITE)
	file.store_string("\n".join(out) + "\n")
	quit()
