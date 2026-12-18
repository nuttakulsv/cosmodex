// Paints a whole body once into an equirectangular map: color in RGB, height in alpha.
// Every setting comes from the body's look code, read by look.gd.
shader_type canvas_item;
render_mode blend_disabled, unshaded;

uniform int form = 0; // 0 rock, 1 gas
uniform vec3 colors[5];
uniform int color_count = 2;
uniform float scale = 2.0;
uniform float warp = 0.3;
uniform float seed = 0.0;
uniform vec2 craters = vec2(0.0, 6.0); // amount, cells across the body
uniform vec4 crater_list[4]; // direction xyz, angular radius
uniform int crater_count = 0;
uniform vec4 cracks = vec4(0.0); // rgb, amount
uniform vec4 dots = vec4(0.0); // rgb, amount
uniform float dot_size = 2.0; // degrees
uniform vec4 sea = vec4(0.0, 0.0, 0.0, -1.0); // rgb, level
uniform vec4 caps = vec4(1.0, 1.0, 1.0, 99.0); // rgb, latitude in degrees
uniform vec4 clouds = vec4(1.0, 1.0, 1.0, 0.0); // rgb, cover
uniform vec4 haze = vec4(1.0, 1.0, 1.0, 0.0); // rgb, amount
uniform float bands = 8.0;
uniform vec4 spots[8]; // latitude, longitude, size in radians, stretch
uniform vec4 spot_colors[8]; // rgb, softness
uniform int spot_count = 0;
// A photographic map in simple cylindrical projection, east longitude increasing to the right.
uniform sampler2D map : filter_linear, repeat_enable;
uniform bool has_map = false;
uniform float map_left = -0.5; // longitude at the map's left edge, in turns
uniform float map_color = 1.0; // 1 keeps the map's colors, 0 turns it gray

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

float fbm(vec3 p, int octaves) {
	float sum = 0.0;
	float amplitude = 0.5;
	for (int k = 0; k < 8; k++) {
		if (k >= octaves) break;
		sum += amplitude * noise(p);
		p = p * 2.03 + vec3(1.7, 9.2, 3.1);
		amplitude *= 0.5;
	}
	return sum;
}

vec3 palette(float h) {
	float x = clamp(h, 0.0, 1.0) * float(color_count - 1);
	int k = int(floor(x));
	if (k >= color_count - 1) return colors[color_count - 1];
	return mix(colors[k], colors[k + 1], smoothstep(0.0, 1.0, fract(x)));
}

vec3 direction(float lat, float lon) {
	return vec3(cos(lat) * cos(lon), sin(lat), -cos(lat) * sin(lon));
}

// A bowl with a raised rim, for a distance d from the center of a crater of radius r.
float crater(float d, float r) {
	float x = d / r;
	if (x > 1.8) return 0.0;
	float rim = exp(-pow((x - 1.0) * 5.0, 2.0)) * 0.3;
	return x < 1.0 ? (x * x - 1.0) * 0.55 + rim : rim * smoothstep(1.8, 1.0, x);
}

float crater_field(vec3 p, float cells, float amount) {
	vec3 q = p * cells;
	vec3 i = floor(q);
	float h = 0.0;
	for (int x = -1; x <= 1; x++)
	for (int y = -1; y <= 1; y++)
	for (int z = -1; z <= 1; z++) {
		vec3 cell = i + vec3(float(x), float(y), float(z));
		vec3 r = hash3(cell + seed) * 0.5 + 0.5;
		if (r.x > amount) continue;
		vec3 center = cell + 0.5 + 0.35 * hash3(cell * 1.7 + 4.1 + seed);
		float radius = 0.08 + 0.4 * r.y * r.y;
		h += crater(length(q - center), radius) * (0.6 + 0.4 * r.z);
	}
	return h;
}

// Distance from a spot's center in units of its size, stretched east to west.
float spot_distance(vec3 p, vec4 s) {
	vec3 c = direction(s.x, s.y);
	vec3 east = vec3(-sin(s.y), 0.0, -cos(s.y));
	vec3 north = cross(c, east);
	float angle = acos(clamp(dot(p, c), -1.0, 1.0));
	float bearing = atan(dot(p, north), dot(p, east));
	return angle * sqrt(pow(cos(bearing) / max(s.w, 0.05), 2.0) + pow(sin(bearing), 2.0)) / s.z;
}

void fragment() {
	float lon = UV.x * TAU;
	float lat = (0.5 - UV.y) * PI;
	vec3 p = direction(lat, lon);
	vec3 o = vec3(seed * 0.137, seed * 0.071, seed * 0.193);
	vec3 color;
	float height = 0.5;
	if (form == 1) {
		// Bands of cloud that follow latitude, stirred by turbulence.
		float stir = fbm(p * vec3(3.0, 9.0, 3.0) + o, 5) * warp;
		float band = lat * bands + stir * 1.2;
		float v = 0.5 + 0.45 * sin(band * 2.0 + seed) * (0.6 + 0.4 * noise(vec3(lat * bands * 0.7, seed, 0.0)));
		v += 0.18 * fbm(p * vec3(6.0, 24.0, 6.0) + o + stir, 4);
		color = palette(v);
	} else {
		vec3 q = p + warp * vec3(fbm(p * scale + o, 4), fbm(p * scale + o + 5.2, 4), fbm(p * scale + o + 9.7, 4));
		height = 0.5 + fbm(q * scale + o, 7) * 1.1;
		if (craters.x > 0.0) {
			height += 0.22 * crater_field(p, craters.y, craters.x);
			height += 0.12 * crater_field(p, craters.y * 2.7, craters.x * 0.8);
			height += 0.06 * crater_field(p, craters.y * 6.5, craters.x * 0.6);
		}
		for (int k = 0; k < 4; k++) {
			if (k >= crater_count) break;
			height += 0.35 * crater(acos(clamp(dot(p, crater_list[k].xyz), -1.0, 1.0)), crater_list[k].w);
		}
		if (sea.w > 0.0) {
			float land = (height - sea.w) / (1.0 - sea.w);
			color = land < 0.0 ? mix(sea.rgb, sea.rgb * 1.6 + 0.04, smoothstep(-0.25, 0.0, land)) : palette(land * 1.15);
		} else {
			color = palette(height);
		}
		if (cracks.a > 0.0) {
			float line = 1.0 - abs(noise(q * scale * 3.0 + o * 2.0));
			line = smoothstep(1.0 - 0.05 * cracks.a, 1.0, line) + 0.6 * smoothstep(1.0 - 0.03 * cracks.a, 1.0, 1.0 - abs(noise(q * scale * 7.0 + o)));
			color = mix(color, cracks.rgb, clamp(line, 0.0, 1.0) * min(cracks.a * 1.4, 1.0));
			height -= 0.25 * clamp(line, 0.0, 1.0);
		}
	}
	for (int k = 0; k < 8; k++) {
		if (k >= spot_count) break;
		float d = spot_distance(p, spots[k]) + 0.25 * fbm(p * 7.0 + o + float(k), 4);
		float soft = max(spot_colors[k].a, 0.02);
		float mask = 1.0 - smoothstep(1.0 - soft, 1.0, d);
		color = mix(color, spot_colors[k].rgb * (0.96 + 0.08 * noise(p * 30.0 + o)), mask);
		height = mix(height, 0.5 + 0.03 * noise(p * 40.0 + o), mask);
	}
	if (dots.a > 0.0) {
		vec3 q = p * (90.0 / dot_size);
		vec3 cell = floor(q);
		vec3 r = hash3(cell + seed) * 0.5 + 0.5;
		if (r.x < dots.a * 0.6) {
			float d = length(q - cell - 0.5 - 0.25 * hash3(cell + 3.3));
			color = mix(color, dots.rgb, (1.0 - smoothstep(0.12, 0.32, d * (0.8 + r.y))) * 0.9);
		}
	}
	if (abs(lat) > radians(caps.w - 6.0)) {
		float edge = radians(caps.w) + 0.06 * fbm(p * 6.0 + o, 4);
		float mask = smoothstep(edge - 0.02, edge + 0.02, abs(lat));
		color = mix(color, caps.rgb, mask);
		height = mix(height, 0.75, mask);
	}
	if (has_map) {
		// Brightness stands in for height, so relief shades the map's own craters and ridges.
		vec3 m = texture(map, vec2(UV.x - map_left, UV.y)).rgb;
		float lum = dot(m, vec3(0.3, 0.59, 0.11));
		m = mix(vec3(lum), m, map_color);
		float h = 0.5 + (lum - 0.5) * 0.6;
		float water = 0.0;
		if (sea.w > 0.0) {
			// Dark blue is open water, which takes the sea color and the sun's glint below sea level.
			// Near-black counts too: deep ocean is darker than any land.
			water = max(smoothstep(0.02, 0.08, m.b - max(m.r, m.g)) * (1.0 - smoothstep(0.25, 0.4, lum)), 1.0 - smoothstep(0.03, 0.07, lum));
			h = mix(max(h, sea.w + 0.05), sea.w - 0.1, water);
			m = mix(m, sea.rgb, water);
		}
		// Black marks ground no spacecraft saw; the painting from the rest of the code fills it.
		// Water counts as seen, since a map's open ocean can be nearly black.
		float seen = max(smoothstep(0.01, 0.035, lum), water);
		color = mix(color, m, seen);
		height = mix(height, h, seen);
	}
	if (clouds.a > 0.0) {
		float c = fbm(p * vec3(2.5, 4.0, 2.5) + o * 3.0 + fbm(p * 4.0 + o, 3), 6) + 0.5;
		float cover = smoothstep(1.0 - clouds.a, 1.15 - clouds.a * 0.5, c);
		color = mix(color, clouds.rgb, cover * 0.92);
		height = mix(height, 1.0, cover);
	}
	color = mix(color, haze.rgb, haze.a);
	COLOR = vec4(color, clamp(height, 0.0, 1.0));
}
