attribute vec3 paint;
attribute vec4 finish;
attribute vec3 baked;
attribute vec2 chart;
attribute float mapped;
varying vec3 P, N, albedo, light;
varying vec2 coord, lm;
varying vec4 surface;
uniform float mirror;
void main(){
 P=position;
 N=normal;
 albedo=paint*paint;
 surface=finish;
 light=baked;
 coord=uv;
 lm=mapped>0.0?chart:vec2(-1.);
 gl_Position=projectionMatrix*viewMatrix*vec4(position.x,position.y*mirror,position.z,1.);
}
