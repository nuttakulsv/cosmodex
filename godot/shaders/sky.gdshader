// The Milky Way as seen from near the Sun. The galactic plane is y = 0 and the galactic center lies along +x.
shader_type sky;

uniform vec3 band_color : source_color = vec3(0.62, 0.62, 0.82);
uniform float brightness = 0.32;

float hash(vec3 p) {
	p = fract(p * 0.3183099 + 0.1);
	p *= 17.0;
	return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 x) {
	vec3 i = floor(x);
	vec3 f = fract(x);
	f = f * f * (3.0 - 2.0 * f);
	return mix(
		mix(mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
		mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
		f.z);
}

void sky() {
	vec3 d = normalize(EYEDIR);
	float toward = 0.5 + 0.5 * d.x;
	float width = 0.1 + 0.1 * toward;
	float band = exp(-(d.y * d.y) / (width * width));
	float clouds = noise(d * 7.0) * 0.6 + noise(d * 17.0) * 0.3 + noise(d * 41.0) * 0.1;
	float glow = band * (0.3 + 0.7 * pow(toward, 3.0)) * (0.45 + 0.55 * clouds);
	COLOR = vec3(0.006, 0.009, 0.026) + band_color * glow * brightness;
}
