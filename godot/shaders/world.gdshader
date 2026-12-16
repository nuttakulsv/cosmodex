// A planet or moon: the painted map from surface.gdshader, lit by its star, with relief from the height in alpha.
shader_type spatial;
render_mode unshaded;

uniform sampler2D surface : source_color, filter_linear, repeat_enable;
uniform vec2 texel = vec2(0.001, 0.002);
uniform vec3 light_position;
uniform float relief = 0.5;
uniform float sea_level = -1.0;
uniform vec4 glow : source_color = vec4(0.0);
uniform float lumps = 0.0;
uniform float seed = 0.0;
uniform float self_lit = 0.0;

varying vec3 local;
varying vec3 world_position;

vec3 hash3(vec3 p) {
	p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
	return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
}

float noise(vec3 p) {
	vec3 i = floor(p);
	vec3 f = fract(p);
	vec3 u = f * f * (3.0 - 2.0 * f);
	return mix(
		mix(mix(dot(hash3(i), f), dot(hash3(i + vec3(1, 0, 0)), f - vec3(1, 0, 0)), u.x),
			mix(dot(hash3(i + vec3(0, 1, 0)), f - vec3(0, 1, 0)), dot(hash3(i + vec3(1, 1, 0)), f - vec3(1, 1, 0)), u.x), u.y),
		mix(mix(dot(hash3(i + vec3(0, 0, 1)), f - vec3(0, 0, 1)), dot(hash3(i + vec3(1, 0, 1)), f - vec3(1, 0, 1)), u.x),
			mix(dot(hash3(i + vec3(0, 1, 1)), f - vec3(0, 1, 1)), dot(hash3(i + vec3(1, 1, 1)), f - vec3(1, 1, 1)), u.x), u.y), u.z);
}

void vertex() {
	local = normalize(VERTEX);
	if (lumps > 0.0) {
		// Small moons and asteroids are lumpy rather than round.
		float bump = noise(local * 1.6 + seed) * 0.9 + noise(local * 3.4 + seed + 7.0) * 0.4;
		VERTEX *= 1.0 + lumps * bump;
	}
	world_position = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec3 p = normalize(local);
	float lon = atan(-p.z, p.x);
	float lat = asin(clamp(p.y, -1.0, 1.0));
	vec2 uv = vec2(fract(lon / TAU), 0.5 - lat / PI);
	vec4 s = textureLod(surface, uv, 0.0);
	float dx = textureLod(surface, uv + vec2(texel.x, 0.0), 0.0).a - textureLod(surface, uv - vec2(texel.x, 0.0), 0.0).a;
	float dy = textureLod(surface, uv - vec2(0.0, texel.y), 0.0).a - textureLod(surface, uv + vec2(0.0, texel.y), 0.0).a;
	vec3 east = normalize(vec3(-sin(lon), 0.0, -cos(lon)) + vec3(1e-5));
	vec3 north = cross(p, east);
	vec3 n = normalize(p - relief * 6.0 * (dx * east / max(cos(lat), 0.15) + dy * north));
	vec3 normal = normalize((MODEL_MATRIX * vec4(n, 0.0)).xyz);
	vec3 to_light = normalize(light_position - world_position);
	float facing = dot(normal, to_light);
	float sphere = dot(normalize((MODEL_MATRIX * vec4(p, 0.0)).xyz), to_light);
	// The terminator follows the round body; relief only shades within the lit side.
	float light = max(facing, 0.0) * smoothstep(-0.12, 0.08, sphere);
	vec3 color = s.rgb * (light * 1.08 + 0.015 + self_lit);
	if (s.a < sea_level) {
		vec3 view = normalize(CAMERA_POSITION_WORLD - world_position);
		vec3 half_way = normalize(to_light + view);
		color += vec3(0.55, 0.5, 0.45) * pow(max(dot(normal, half_way), 0.0), 70.0) * step(0.0, sphere);
	}
	if (glow.a > 0.0) {
		float hot = 1.0 - smoothstep(0.05, 0.35, s.a);
		color += glow.rgb * glow.a * hot * (1.0 - 0.6 * clamp(sphere * 3.0, 0.0, 1.0));
	}
	ALBEDO = color;
}
