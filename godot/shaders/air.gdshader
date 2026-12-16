// A thin glowing shell around a body with an atmosphere, bright at the edge and on the day side.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_back;

uniform vec4 color : source_color = vec4(0.5, 0.7, 1.0, 1.0);
uniform float strength = 1.0;
uniform vec3 light_position;

varying vec3 world_position;

void vertex() {
	world_position = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec3 normal = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz);
	vec3 view = normalize(CAMERA_POSITION_WORLD - world_position);
	vec3 center = (MODEL_MATRIX * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
	vec3 to_light = normalize(light_position - center);
	float rim = pow(1.0 - clamp(dot(normal, view), 0.0, 1.0), 3.0);
	float day = smoothstep(-0.35, 0.4, dot(normal, to_light));
	ALBEDO = color.rgb * strength * rim * day * 1.4;
}
