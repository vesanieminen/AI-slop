varying vec3 P, N, albedo, light;
varying vec2 coord, lm;
varying vec4 surface;
uniform sampler2D steel, slab, signage, indirect, sunMap, environment, reflected;
uniform vec3 arcs[3], flash, beam;
uniform vec2 viewport;
uniform float mirror, torch, quality;
const vec3 sun=normalize(vec3(-1.,.437,-.68));
const vec3 warm=vec3(1.,.767,.471);
const vec3 sky=vec3(.52,.766,1.04);
const float PI=3.14159265;
float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p){return fract(52.982*.999*fract(dot(p,vec2(.06711056,.00583715))));}
float band(float x,float w){
 float dx=max(fwidth(x),.0001);
 return 1.-smoothstep(w-.48*dx,w+.48*dx,abs(x));
}

vec3 fog(vec3 col,float dist){
 float air=1.-exp(-dist*.011);
 return mix(col,sky*.159,air);
}
// Schlick Fresnel, Trowbridge-Reitz distribution and height-correlated Smith visibility.
vec3 fresnel(vec3 f,float h){return f+(1.-f)*pow(1.-h,5.);}
vec3 brdf(vec3 L,vec3 V,vec3 n,vec3 base,vec3 f,float rough){
 vec3 h=normalize(L+V);
 float nv=max(.01,dot(n,V)),nl=max(.0,dot(n,L)),nh=max(.0,dot(n,h));
 float a=rough*rough,a2=a*a;
 float d=nh*nh*(a2-1.)+1.;
 float ggx=a2/(d*d);
 float vis=.5/max(.001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
 return (base+fresnel(f,sat(dot(h,L)))*ggx*vis)*nl;
}
vec3 radiance(vec3 r,float rough){
 vec2 st=vec2(atan(r.z,r.x)/6.283185+.5,.5-asin(clamp(r.y,-1.,1.))/PI);
 vec3 c=textureLod(environment,st,rough*7.5).rgb;
 return c*c*8.;
}
void floorPaint(inout vec3 c,inout float rough,vec3 p,float grit){
 float x=abs(p.x),z=p.z;
 float edge=band(x-1.241,.046);
 float lane=band(x,1.195);
 float crossZ=min(abs(z-4.313),abs(z+4.91));
 float crosswalk=band(crossZ,1.239)*band(x,8.48);
 float bars=band(abs(fract(p.x*1.692)-.5),.31)*crosswalk*(1.-step(2.94,p.x)*step(-1.,z));
 float limit=band(crossZ-1.36,.044)*band(x,8.48);
 float stripe=band(x-1.54,.041)*(1.-crosswalk);
 vec2 a=vec2(x,mod(z+3.,6.)-3.);
 float arrow=max(band(a.x,.084)*band(a.y-.17,.303),band(a.x-a.y-.424,.12)*band(a.y+.231,.23))*(1.-crosswalk);
 float wear=smoothstep(.089,.34,grit);
 // Worn wheel tracks in the forklift aisle and a painted exclusion box under the test rig.
 float tire=abs(length((p.xz-vec2(-4.89,9.78))*vec2(.84,1.)) - 4.77);
 float scuff=band(tire-.55,.141)*band(x-5.,3.2);
 c*=1.-scuff*.278;
 rough-=scuff*.082;
 vec2 zone=abs(p.xz-vec2(4.79,2.38))-vec2(1.81,3.376);
 stripe=max(stripe,band(max(zone.x,zone.y),.046));
 float paint=lane*(1.-crosswalk);
 c=mix(c,vec3(.017,.225,.21),paint*wear);
 c=mix(c,vec3(.86,.824,.731),max(max(bars,edge*(1.-crosswalk)),arrow)*wear);
 c=mix(c,vec3(1.,.514,.009),max(stripe,limit)*wear);
 rough-=.092*max(paint,bars);
 vec2 joint=abs(fract(p.xz/3.+.5+vec2(.5,.12))-.5)*3.;
 c*=1.-.72*band(min(joint.x,joint.y),.008);
}
void main(){
 int kind=int(surface.z*255.+.5);
 bool floorTile=kind==1;
 vec3 eye=cameraPosition*vec3(1.,mirror,1.);
 vec3 V=eye-P;
 float dist=length(V);
 V/=dist;
 vec3 n=normalize(N), an=abs(n);
 vec3 tangent=an.y>.77?vec3(1.,0.,0.):normalize(vec3(n.z,0.,-n.x));
 tangent=normalize(tangent-n*dot(n,tangent));
 vec3 B=cross(n,tangent);
 vec2 uv=an.y>.77?P.xz*vec2(1.,-1.):vec2(an.x>an.z?-P.z:P.x,P.y);
 vec3 c=albedo;
 float rough=surface.y,metal=surface.x;

 vec4 m=texture2D(steel,uv*.466);
 vec3 l=lm.x<0.?light:texture2D(indirect,lm).rgb;
 vec2 bump=m.xy-.5;
 float scratched=sat(m.b*2.-1.);
 if(floorTile||kind==10){
  vec4 a=texture2D(slab,uv*.231);
  vec4 b=texture2D(slab,uv.yx*.067+.07);
  float grit=a.b+(b.b-.42)*.5;
  rough+=(a.a-.5)*.45+(b.b-.48)*.41-.079;
  if(floorTile)floorPaint(c,rough,P,grit);
  c*=clamp(grit*2.7-.13,.25,1.65);
  bump=(a.rg-.5)*.93+(b.gr-.5)*.43;
 }else if(kind==5){
  vec4 a=texture2D(signage,coord);
  #ifdef LETTERING
  if(a.a<.39)discard;
  #endif
  c=a.rgb*a.rgb*(.81+.63*m.b);
 }else if(kind==7||kind==8){
  float w=uv.x*(kind==8?47.:34.);
  float strength=1.-smoothstep(1.,3.,fwidth(w));
  bump.x+=strength*sin(w)*(kind==8?.83:.44);
  c*=(.78+.22*cos(w)*strength)*(.51+m.b*1.1);
 }else if(kind==6){
  vec4 a=texture2D(steel,vec2(uv.x*.27,uv.y*5.));
  bump=vec2(.14*bump.x,(a.b-.43)*.218);
  c*=.64+.744*a.b;
  rough+=.44*(a.b-.41);
  // Fine circumferential brushing fades below one pixel.
  float lines=P.y*1591.;
  float grain=sin(lines)*(1.-smoothstep(.85,5.,fwidth(lines)));
  c*=.81+.36*m.b+.126*grain;
  bump.y+=.018*grain;
  rough+=.044*(m.a-.35);
 }else{
  if(kind==4)c*=mix(.022,1.,step(.5,fract(uv.x*3.3-uv.y*2.74)));
  c*=.41+m.b*1.394;
  rough+=.61*(m.a-.49);
  if(metal>.24)c=mix(c,vec3(.57,.527,.42),scratched*.66);
 }
 n=normalize(n+bump.x*tangent+bump.y*B);
 rough=clamp(rough,.149,.93);
 float nv=sat(dot(n,V));
 vec3 f=mix(vec3(.042),c,metal), base=c*(1.-metal);
 vec3 R=reflect(-V,n);
 vec3 env=radiance(R,rough);
 if(floorTile && quality>0.){
  vec2 st=gl_FragCoord.xy/viewport;
  float lod=max(0.,rough*6.7+log2(viewport.y/900.));
  vec3 refl=textureLod(reflected,clamp(st+n.xz*.053,vec2(.001),vec2(.999)),lod).rgb;
  env=refl*refl*12.;
 }
 float amb=smoothstep(.0,.75,l.r);
 vec3 indirectDiffuse=sky*(.008+amb*.454)+warm*l.b*1.156;
 vec3 spec=(f+(max(vec3(1.-rough),f)-f)*pow(1.-nv,5.))*(1.-rough*rough*.701);
 vec3 col=base*indirectDiffuse+env*spec*min(.89,l.r*2.41);
 col+=brdf(sun,V,n,base,f,rough)*warm*(6.47*l.g);
 // Nearest overhead light bay.
 vec3 toLamp=vec3(6.*floor(P.x/6.)+3.,8.36,6.*floor(P.z/6.)+3.)-P;
 col+=brdf(normalize(toLamp),V,n,base,f,max(.27,rough))*sky*amb*8./(9.+dot(toLamp,toLamp));
 for(int i=0;i<3;i++){
   vec3 d=arcs[i]-P;
   float d2=dot(d,d);
   if(d2>53.)continue;
   vec3 energy=flash[i]*vec3(.13,.592,1.3);
   col+=energy*(brdf(normalize(d),V,n,base,f,max(.32,rough))*.487/(d2+.122)+.00043/(.000018+d2));
 }
 if(torch>0.){
  float spot=smoothstep(.845,.981,dot(beam,-V));
  col+=brdf(V,V,n,base,f,rough)*vec3(1.,.95,.821)*spot*29./(1.+dist*dist);
 }
 if(kind==3)col+=c*surface.w*15.94;
 if(kind==5)col+=c*.136;
 if(kind==2){
  float dirty=texture2D(slab,uv*.397).b;
  float pane=hash(floor(vec2(uv.x,(P.y-3.15)/1.16)));
  float bright=(P.x<-11.9?1.37:.73)*(.26+.32*pane+1.*dirty);
  col=mix(vec3(.639,.798,1.),vec3(1.,.9,.714),sat(-P.x/12.))*bright*(1.9+.38*(P.y-3.));
 }
 gl_FragColor=vec4(sqrt(max(vec3(.0),fog(col,dist))/12.),dist/52.);
}
