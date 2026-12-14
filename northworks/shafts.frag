varying vec2 coord;
uniform sampler2D hdr,sunMap;
uniform mat4 rayMatrix;
uniform vec3 origin;
void main(){
 vec3 ray=normalize((rayMatrix*vec4(coord*2.-1.,1.,1.)).xyz);
 float dist=textureLod(hdr,coord,0.).a*52.;
 float j=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec3 start=vec3((origin.z-.68*origin.x)/54.+.5,(origin.y+.437*origin.x+9.)/28.,(origin.x+13.)/26.);
 vec3 stepRay=vec3((ray.z-.68*ray.x)/54.,(ray.y+.437*ray.x)/28.,ray.x/26.)*dist/48.;
 float lit=0.;
 for(int i=0;i<48;i++){
   vec3 p=start+stepRay*(float(i)+j);
   lit+=smoothstep(-.006,.006,texture2D(sunMap,p.xy).r-p.z);
 }
 float phase=pow(max(0.,dot(ray,normalize(vec3(-1.,.437,-.68)))),6.);
 float intensity=(.077+.371*phase)*lit*(1.-exp(-dist*.011))/3.;
 gl_FragColor=vec4(sqrt(intensity),dist/52.,0.,1.);
}
