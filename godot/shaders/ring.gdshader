// A ring of fixed screen size around the selected system, drawn over everything.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, depth_test_disabled, cull_disabled, skip_vertex_transform, shadows_disabled, fog_disabled;

uniform float pixel_angle = 0.001;
uniform float size_px = 36.0;
uniform vec4 color : source_color = vec4(1.0, 0.447, 0.384, 1.0);
uniform float pulse = 1.0;

void vertex() {
	vec3 center = (MODELVIEW_MATRIX * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
	float d = max(length(center), 0.001);
	VERTEX = center + vec3(VERTEX.xy * size_px * pixel_angle * d, 0.0);
}

void fragment() {
	float r = length(UV * 2.0 - 1.0);
	float ring = smoothstep(0.74, 0.82, r) * (1.0 - smoothstep(0.88, 0.96, r));
	ALBEDO = color.rgb;
	ALPHA = ring * color.a * mix(1.0, 0.7 + 0.3 * sin(TIME * 3.0), pulse);
}
