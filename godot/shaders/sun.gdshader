// The visible surface of a star: boiling granules, darker edges and a few spots.
shader_type spatial;
render_mode unshaded;

uniform vec4 color : source_color = vec4(1.0, 0.95, 0.85, 1.0);
uniform float cells = 1.0;
uniform float spots = 0.1;
uniform float seed = 0.0;

varying vec3 local;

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
}

void fragment() {
	vec3 p = normalize(local);
	vec3 o = vec3(seed * 0.13, seed * 0.07, seed * 0.19);
	float t = TIME * 0.04;
	// Giants and supergiants have far larger convection cells than the Sun.
	float size = cells > 0.0 ? 28.0 / cells : 0.0;
	float grain = 0.0;
	if (size > 0.0) {
		grain = 1.0 - abs(noise(p * size + o + vec3(t, -t, t)));
		grain = grain * 0.7 + 0.3 * (1.0 - abs(noise(p * size * 2.3 + o - vec3(t))));
	}
	float spot = 0.0;
	if (spots > 0.0) {
		float s = noise(p * 3.0 + o * 2.0) + 0.5 * noise(p * 9.0 + o);
		spot = smoothstep(0.62 - spots, 0.75 - spots, s) * step(abs(p.y), 0.6);
	}
	float mu = clamp(dot(NORMAL, VIEW), 0.0, 1.0);
	float limb = 0.35 + 0.65 * pow(mu, 0.45);
	// Big cells on giants show stronger contrast between hot rising gas and cooler sinking lanes.
	float contrast = 0.3 + 0.08 * min(cells, 6.0);
	vec3 base = color.rgb * (1.0 - contrast * 0.6 + contrast * grain) * limb;
	base = mix(base, base * vec3(0.35, 0.22, 0.15), spot);
	ALBEDO = base * 1.15;
}
