// Dark dust lanes in a galaxy: soft points that dim what lies behind them.
shader_type spatial;
render_mode unshaded, blend_mix, depth_draw_never, cull_disabled;

uniform float pixel_scale = 800.0;
uniform float size = 0.3;
uniform float opacity = 0.2;
uniform float max_size = 28.0;

void vertex() {
	vec4 view = MODELVIEW_MATRIX * vec4(VERTEX, 1.0);
	POINT_SIZE = clamp(COLOR.a * size * pixel_scale / max(-view.z, 0.01), 1.0, max_size * 1.4);
}

void fragment() {
	float d = length(POINT_COORD - 0.5) * 2.0;
	ALBEDO = COLOR.rgb;
	ALPHA = (1.0 - smoothstep(0.2, 1.0, d)) * opacity;
}
