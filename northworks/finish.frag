uniform sampler2D hdr,mist;
uniform vec2 viewport;
varying vec2 coord;
vec3 gather(vec2 st,float lod){
 vec3 x=textureLod(hdr,st,lod).rgb;
 return x*x*12.;
}
vec3 glow(float level){
 vec2 a=vec2(1.,1.)*exp2(level)/viewport*.81;
 vec2 b=vec2(a.x,-a.y);
 return (gather(coord+a,level)+gather(coord-a,level)+gather(coord+b,level)+gather(coord-b,level))*.25;
}
void main(){
 // Preserve specular energy for the diffusion pass before the filmic shoulder.
 vec3 c=gather(coord,0.);
 // Depth-weighted upsampling keeps the thin shafts behind the forklift cage.
 float depth=texture2D(hdr,coord).a;
 vec2 grid=vec2(textureSize(mist,0));
 vec2 q=coord*grid-.5;
 float total=0.,shafts=0.;
 for(int i=0;i<4;i++){
   vec2 tap=floor(q)+vec2(i%2,i/2);
   vec2 value=textureLod(mist,(tap+.5)/grid,0.).rg;
   vec2 f=1.-abs(q-tap);
   float weight=f.x*f.y/(.00007+pow(abs(depth-value.y),2.));
   total+=weight;
   shafts+=weight*value.x*min(1.,depth/max(.001,value.y));
 }
 shafts/=max(total,.0001);
 c+=shafts*shafts*vec3(1.,.744,.427);
 float l=log2(viewport.y/800.);
 c+=glow(2.+l)*.069+glow(4.2+l)*.085+glow(5.9+l)*.047;
 vec2 off=coord-.5;
 c*=1.002*(1.-dot(off,off)*1.19);
 c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
 c=pow(c,vec3(.4545));
 c=mix(vec3(dot(c,vec3(.24,.68,.08))),c,1.083);
 c+=vec3(-.013,.002,.013)*(1.-c);
 float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 gl_FragColor=vec4(c+(noise-.5)*.021,1.);
}
