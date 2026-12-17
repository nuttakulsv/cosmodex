// Galaxies of the Local Group view as soft points. UV.x holds each galaxy's radius in scene units,
// so a point grows with the galaxy's real size and never shrinks below a few pixels.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled;

uniform float pixel_scale = 800.0;

varying float fade;

void vertex() {
	vec4 view = MODELVIEW_MATRIX * vec4(VERTEX, 1.0);
	float pixels = 2.0 * UV.x * pixel_scale / max(-view.z, 0.001);
	POINT_SIZE = clamp(pixels, 6.0, 40.0);
	// Once a galaxy is drawn star by star up close, its point fades out of the way.
	fade = clamp(pixels / 6.0, 0.45, 1.0) * (1.0 - smoothstep(24.0, 40.0, pixels));
}

void fragment() {
	float d = length(POINT_COORD - 0.5) * 2.0;
	float a = 1.0 - smoothstep(0.0, 1.0, d);
	ALBEDO = COLOR.rgb * a * a * fade;
}
