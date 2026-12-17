// Stars of a galaxy drawn as soft points that keep a size in space; alpha in the color sets that size.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled;

uniform float pixel_scale = 800.0;
uniform float brightness = 1.0;
uniform float size = 0.05;
// Seen from inside a galaxy, near stars would swell into blurs; this caps their size on screen.
uniform float max_size = 28.0;

varying float fade;

void vertex() {
	vec4 view = MODELVIEW_MATRIX * vec4(VERTEX, 1.0);
	float pixels = COLOR.a * size * pixel_scale / max(-view.z, 0.01);
	POINT_SIZE = clamp(pixels, 1.5, max_size);
	// A point smaller than its drawn size gives up brightness instead, so the galaxy keeps its total light.
	fade = clamp(pixels / 1.5, 0.08, 1.0);
}

void fragment() {
	float d = length(POINT_COORD - 0.5) * 2.0;
	float a = 1.0 - smoothstep(0.0, 1.0, d);
	ALBEDO = COLOR.rgb * a * a * brightness * fade;
}
