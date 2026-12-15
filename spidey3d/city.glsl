varying vec3 w, n;
varying vec4 coating;
varying vec2 tile;
uniform sampler2D facade;
uniform sampler2D noiseMap;
uniform vec3 sun;
uniform float dusk;

void main(){
  vec3 v=cameraPosition-w;
  float dist=length(v);
  v/=dist;
  float face=max(0.,dot(n,sun));
  float height=smoothstep(-18.,58.,w.y);
  vec3 base=coating.rgb;
  float type=coating.a;
  vec3 light=mix(vec3(.44,.451,.676),vec3(.113,.148,.367),dusk)*(.45+.56*height);
  light+=face*mix(vec3(1.48,.76,.36),vec3(.28,.447,.83),dusk)*(.41+.62*height);
  light+=max(0.,dot(n,vec3(.73,.65,.25)))*vec3(.118,.136,.213);
  vec3 color=base*light;
  vec3 rim=mix(vec3(1.,.51,.243),vec3(.3,.57,1.),dusk);
  float glare=max(0.,dot(sun,-v));
  float spec=max(0.,dot(reflect(-v,n),sun));
  if (type>.5 && type<2.5) {
    vec4 mask=texture2D(facade,tile/16.);
    // The red and green channels hold different mullion patterns. Blue
    // encodes the brightness of each office, with blinds and a ceiling lamp.
    float glass=type>1.5 ? mask.g : mask.r;
    vec3 pane=mix(vec3(.105,.081,.178),vec3(.021,.028,.091),dusk);
    pane+=mix(vec3(.51,.414,.49),vec3(.1,.197,.47),dusk)*
      (.47+v.y*.44)*(.36+.77*height)*(.61+mask.a*.72);
    pane+=pow(spec,14.)*rim*(.36+mask.a*.47)+pow(spec,137.)*rim*1.24;
    pane+=pow(1.-abs(dot(v,n)),4.)*vec3(.24,.15,.23);
    vec3 interior=mix(vec3(1.,.676,.296),vec3(.45,.802,1.),smoothstep(.59,.641,mask.a));
    pane+=interior*mask.b*mix(.59,1.26,dusk);
    color=mix(color,pane,glass);
    color*=.85+.22*mask.a;
    color+=rim*.22*glare*glare*step(.01,face)*height;
  } else if (type>2.5 && type<3.5) {
    color=base*(.79+.41*dusk);
  } else if(type>3.5) {
    vec2 p=w.xz;
    float grit=texture2D(noiseMap,p*.59).r;
    float stain=texture2D(noiseMap,p*.021).r;
    vec2 seam=abs(fract(p*vec2(.52,.81))-.5);
    float gap=smoothstep(.486,.5,max(seam.x,seam.y))*(1.-smoothstep(3.,14.,dist));
    color*=.71+.27*stain+grit*.33-gap*.34;
    color+=vec3(.28,.235,.49)*pow(1.-abs(v.y),3.)*(grit+stain)*.6;
    if(type<4.5) {
      // Violet and amber light spilled from the shop fronts on wet asphalt.
      float edge=pow(clamp(abs(p.x)*.089,0.,1.),2.);
      color+=mix(vec3(.55,.14,.12),vec3(.083,.31,.58),step(.0,p.x))*
        edge*(.34+stain)*(.74+grit*.47);
    }
  }
  float depth=1.-exp(-dist*mix(.0068,.0076,dusk));
  vec3 haze=mix(vec3(.879,.439,.418),vec3(.149,.154,.394),dusk);
  haze+=glare*glare*mix(vec3(.212,.163,.1),vec3(.121,.106,.183),dusk);
  color=mix(color,haze,depth*.96);
  color+=rim*pow(glare,17.)*min(1.,dist*.017)*(.46-.29*dusk);
  gl_FragColor=vec4(color,1.);
}
