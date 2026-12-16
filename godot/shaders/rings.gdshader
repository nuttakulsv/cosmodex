// Flat rings in the body's equatorial plane, in up to four bands, with the body's shadow across them.
shader_type spatial;
render_mode unshaded, blend_mix, depth_draw_never, cull_disabled;

uniform vec4 bands[4]; // inner, outer in body radii, opacity, unused
uniform vec4 band_colors[4] : source_color;
uniform int band_count = 0;
uniform float outer = 2.5;
uniform float seed = 0.0;
uniform vec3 light_position;
uniform float body_radius = 1.0;

varying vec3 world_position;

float hash(float x) {
	return fract(sin(x * 127.1 + seed) * 43758.5453);
}

float stripes(float r) {
	float i = floor(r);
	float f = fract(r);
	return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f));
}

void vertex() {
	world_position = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	float r = length(UV - 0.5) * 2.0 * outer;
	vec4 sum = vec4(0.0);
	for (int k = 0; k < 4; k++) {
		if (k >= band_count) break;
		vec4 b = bands[k];
		if (r < b.x || r > b.y) continue;
		// Fine ringlets fade to their average where a pixel spans many of them, so they never shimmer.
		float fine = 0.6 + 0.4 * stripes(r * 90.0) * (0.6 + 0.4 * stripes(r * 17.0 + 5.0));
		fine = mix(fine, 0.84, clamp(fwidth(r) * 60.0, 0.0, 1.0));
		float edge = smoothstep(b.x, b.x + 0.01, r) * smoothstep(b.y, b.y - 0.01, r);
		sum = vec4(band_colors[k].rgb, clamp(b.z * fine * edge, 0.0, 1.0));
	}
	if (sum.a <= 0.001) discard;
	// The body casts its shadow on the rings behind it.
	vec3 center = (MODEL_MATRIX * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
	vec3 to_light = normalize(light_position - world_position);
	vec3 oc = world_position - center;
	float along = dot(oc, to_light);
	float miss = length(oc - along * to_light);
	float shade = (along < 0.0 && miss < body_radius) ? 0.12 : 1.0;
	ALBEDO = sum.rgb * shade;
	ALPHA = sum.a;
}
