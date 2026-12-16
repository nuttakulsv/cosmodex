// Every star system as one camera-facing quad. Size and brightness follow luminosity over distance squared,
// so nearby and luminous stars stand out as they would to the eye. Instance alpha holds log10 luminosity.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, skip_vertex_transform, shadows_disabled, fog_disabled;

uniform float pixel_angle = 0.001;
uniform float exposure = 200.0;
uniform float warp = 0.0;
uniform float saturation = 1.35;
// Raised when the camera pulls far back, so distant systems stay visible as a cloud.
uniform float floor_strength = 0.15;

varying vec3 tint;
varying float strength;

void vertex() {
	vec3 center = (MODELVIEW_MATRIX * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
	float d = max(length(center), 0.001);
	float lum = pow(10.0, COLOR.a * 10.0 - 4.0);
	float flux = exposure * lum / (d * d);
	float px = clamp(1.8 + 5.0 * pow(flux, 0.25), 1.8, 34.0);
	strength = clamp(floor_strength + 0.9 * sqrt(flux), floor_strength, 1.0);
	// During a jump, stars stretch away from the point the ship flies toward.
	vec2 dir = center.xy / max(-center.z, 0.001);
	float r = length(dir);
	vec2 ax = r > 0.0001 ? dir / r : vec2(1.0, 0.0);
	vec2 ay = vec2(-ax.y, ax.x);
	float stretch = 1.0 + warp * 16.0 * min(r, 1.5);
	vec2 offset = (ax * VERTEX.x * stretch + ay * VERTEX.y) * px * pixel_angle * d;
	VERTEX = center + vec3(offset, 0.0);
	vec3 c = pow(COLOR.rgb, vec3(2.2));
	float grey = dot(c, vec3(0.299, 0.587, 0.114));
	tint = max(mix(vec3(grey), c, saturation), vec3(0.0));
}

void fragment() {
	vec2 p = UV * 2.0 - 1.0;
	float r2 = dot(p, p);
	float core = exp(-r2 * 16.0);
	float halo = exp(-r2 * 3.2) * 0.4;
	ALBEDO = mix(tint, vec3(1.0), core * 0.55);
	ALPHA = clamp((core + halo) * strength, 0.0, 1.0);
}
