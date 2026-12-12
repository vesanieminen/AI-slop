import * as T from 'three'
import { weather } from './atmosphere.js'
import { interiors } from './interior.js'
import { sunlight } from './sun.js'
import { radiometry, brdf } from './optics.js'

const air =
  radiometry +
  brdf +
  weather +
  /* glsl */ `
  uniform sampler2D horizon,satellite;
  uniform float district;
  uniform vec3 lightAxis;
  uniform vec3 haze;
  uniform float t,flash,day,night,sight,wet;
  vec3 sky(vec3 d) {
    float heading=atan(d.x,-d.z);
    float longitude=heading*.307+.5+sign(heading)*.03552*smoothstep(1.7,PI,abs(heading));
    // Only the cloud field is in the skydome. All silhouettes below it
    // are physical buildings in the city, even on a long telephoto shot.
    vec2 p=vec2(longitude,asin(clamp(d.y,-.999,.999))*.651+.411);
    vec3 base=textureLod(horizon,vec2(p.x,clamp(p.y,.409,.999)),.45).rgb;
    base=mix(base,vec3(.043,.079,.153),smoothstep(.65,.94,d.y));
    float l=dot(base,vec3(.23,.66,.11));
    vec3 moonlight=vec3(.08,.38,.63)*l+vec3(.02,.04,.06);
    base=mix(base,moonlight,night);
    base=mix(base,vec3(1.,.51,.19)*l+vec3(.28,.11,.08),day*.86);
    if(district==2.)base=mix(base,vec3(.39,.17,.56)*l+vec3(.125,.036,.16),.49*(1.-day));

    vec3 sunTint=mix(vec3(.69,.75,.98),vec3(1.,.51,.21),day);
    if(d.y>-.11){
      vec2 uv=vec2(heading,d.y);
      base=highAir(uv,base,sunTint,t,flash,-.42+.69*fract(eventId*.721),wet);
      base+=night*specks(uv,t)*smoothstep(.097,.36,d.y);
      float sun=length(d-lightAxis);
      if(day>.1){
        float disc=1.-smoothstep(.015,.021,sun);
        base+=vec3(1.,.53,.14)*day*(exp(-sun*4.2)*.49+exp(-sun*19.)*.56+disc*2.);
      }
      if(district==1.&&d.z<-.43){
        vec2 delta=d.xy/(-d.z)-vec2(-.237,.283);
        vec2 q=delta/.086;
        vec2 src=(vec2(630.,941.-97.)+q*94.)/vec2(1672.,941.);
        float r=length(q);
        vec3 moon=textureLod(satellite,clamp(src,0.,1.),.29).rgb;
        float veil=textureLod(vapor,delta*1.41-.017*t,0.).x;
        float cover=(1.-smoothstep(.5,.93,veil)*.37)*night;
        base+=vec3(.09,.4,.59)*exp(-r*r*.32)*cover;
        base=mix(base,moon*1.18,(1.-smoothstep(.968,1.008,r))*cover);
      }
    }
    base=mix(haze,base,smoothstep(-.17,.145,d.y));
    return base+vec3(.55,.72,1.)*flash;
  }
  // Integrate an inverse-quadratic density profile between the lens and
  // the first opaque surface. Sample the cloud texture at the median of
  // the optical depth, keeping each bank stationary as the eye moves.
  vec3 inversion(vec3 col,vec3 p,vec3 d,float distance){
    bool sea=district==3.;
    float level=sea?176.:(district==1.?43.:(district==0.?125.:162.));
    float height=sea?35.:(district==1.?14.:22.);
    vec2 h=(vec2(cameraPosition.y,p.y)-level)/height;
    if(min(abs(h.x),abs(h.y))>5.&&h.x*h.y>0.)return col;
    vec2 theta=atan(h);
    float dy=h.y-h.x;
    float avg=abs(dy)<.03?1./(1.+h.x*h.x):(theta.y-theta.x)/dy;
    float center=abs(dy)<.03?.5:clamp((tan((theta.y+theta.x)*.5)-h.x)/dy,0.,1.);
    vec3 loc=mix(cameraPosition,p,center);
    vec2 uv=loc.xz*.0023;
    float wind=t*.0036;
    vec2 clouds=textureLod(vapor,uv-vec2(wind,wind*.28),.53).rg;
    float noise=textureLod(vapor,uv*3.23-wind*vec2(4.,.96)+.147*clouds,.21).r;
    float detail=textureLod(vapor,uv*8.74-wind*vec2(9.,2.)+.213*noise,.46).r;
    float density=clouds.x*.61+noise*.26+detail*.13;
    float mist=smoothstep(.22,.71,density);
    float altitude=smoothstep(.02,1.56,min(h.x,h.y));
    float layerMix=1.-.86*altitude;
    float mass=min(distance,770.)*avg*(.16+mist*1.04)*layerMix;
    mass*=1.-smoothstep(4.,5.,min(h.x,h.y));
    float alpha=(1.-exp(-mass*(sea?.0094:.0043)))*(sea?.83:.79);
    vec3 silver=vec3(.39,.55,.72)+vec3(.17,-.08,.087)*sin(loc.x*.028);
    vec3 sunlit=mix(vec3(.46,.29,.247),vec3(.926,.732,.535),.15+.93*density);
    vec3 color=mix(silver,sunlit,day);
    color=mix(color,haze,night*.54);
    color+=vec3(.55,.72,1.)*flash;
    color*=.87+.28*detail;
    return mix(col,color,alpha*smoothstep(28.,94.,distance));
  }
  vec3 scatter(vec3 col,vec3 p,vec3 d,vec3 sun,float range,float type) {
    vec3 fog=haze+vec3(.53,.69,.97)*flash;
    float density=mix(1.,.49,smoothstep(1300.,5300.,sight));
    float extinction=1.-exp(-range*(.00086+wet*.00027)*density);
    if(type==9.)extinction*=mix(.32,1.,smoothstep(600.,1150.,range));
    float mist=exp(-abs(p.y-105.)*.013);
    extinction+=.252*mist*smoothstep(118.,520.,range);
    fog+=vec3(.063,.093,.162)*mist;
    fog+=vec3(.109,.015,.066)*exp(-abs(p.y-154.)*.019);
    fog+=vec3(.22,.111,.065)*pow(max(0.,dot(d,sun)),12.)*(.52+day);
    col+=flash*vec3(.3,.52,.73)*(.17+.55*smoothstep(0.,330.,p.y));
    col=mix(col,fog,min(.98,extinction));
    #ifndef ECONOMY
    if(range>28.)col=inversion(col,p,d,range);
    #else
    if(district==3.&&range>70.)col=inversion(col,p,d,range);
    #endif
    if(range>sight*.64)col=mix(col,sky(d),smoothstep(sight*.64,sight,range));
    return col;
  }`

export function skyMesh(uniforms) {
  const mesh = new T.Mesh(
    new T.SphereGeometry(6200, 44, 28),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader:
        air +
        `
      varying vec3 vDir;
      void main(){gl_FragColor=vec4(radiance(sky(normalize(vDir))),1.);}`,
    }),
  )
  mesh.renderOrder = 2
  return mesh
}

// Both levels of detail use the same local coordinates and depth calculation.
// Keep material IDs, room seeds and normals constant across a triangle. Even
// tiny interpolation errors can otherwise select a different hashed room.
const buildingSurface = /* glsl */ `
  varying vec2 st;
  varying vec3 localPos,eye;
  flat varying vec3 light,plane;
  flat varying float surface,rnd,level;
`
const buildingVertex = /* glsl */ `
  ${buildingSurface}
  uniform float t;
  attribute float kind, phase;
  attribute vec3 tint;
  void main() {
    localPos=position;
    if(kind>46.5){
      float bend=kind>48.5?1.-uv.y:uv.y;
      localPos.xz+=bend*vec2(.12,.22)*sin(t*1.6+position.y*.48+phase);
    }
    st=uv;
    surface=kind;
    rnd=phase;
    level=floor(position.y-uv.y+.5);
    light=tint;
    plane=normal;
    vec4 view=modelViewMatrix*vec4(localPos,1.);
    eye=view.xyz*mat3(viewMatrix);
    gl_Position=projectionMatrix*view;
  }`

export function cityMaterial(uniforms, capture = false, lite = false) {
  return new T.ShaderMaterial({
    defines: capture ? { CAPTURE: 1 } : lite ? { ECONOMY: 1 } : {},
    side: T.FrontSide,
    uniforms,
    vertexShader: buildingVertex,
    fragmentShader:
      air +
      /* glsl */ `
      ${sunlight}
      ${interiors}
      uniform sampler2D finishes,placards,leaves;
      uniform sampler2D walls,posters,banners,mirror;
      float sunExposure;
      uniform float reflecting;
      uniform mat4 mirrorMatrix;
      uniform vec4 clipSurface;
      uniform float hasMirror;
      uniform sampler2D wave;
      ${buildingSurface}
      vec3 vPos;
      float hash(vec2 p){
        vec3 p3=fract(vec3(p.xyx)*.1031);
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      uniform samplerCube probe;
      uniform float tier,probeLod;
      uniform vec3 origin,flux[8];
      uniform vec4 sources[8];

      float noise(vec2 p) {
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
          mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
      }
      vec3 display(vec3 c){
        c=max(c,vec3(0.));
        return sqrt(1.135*c/(1.+c));
      }
      vec3 environment(vec3 dir,float rough) {
        #ifndef CAPTURE
        if(probeLod>0.){
          // Reproject onto the street's local reflection volume. Rough lobes
          // sample a wider cone from the mipmapped environment.
          vec3 pos=vPos-origin;
          vec3 corrected=dir+pos/(121.+length(pos));
          return textureLod(probe,corrected,rough*probeLod).rgb;
        }
        #endif
        return mix(radiance(haze)*.17,radiance(sky(dir)),smoothstep(-.19,.4,dir.y));
      }
      vec3 bounce(vec3 n,vec3 r,float gloss,float range) {
        vec3 result=vec3(0.);
        #ifndef CAPTURE
        if(range<325.){
          for(int i=0;i<8;i++){
            vec3 delta=sources[i].xyz-vPos;
            float radius=sources[i].w;
            float d2=dot(delta,delta)+.01;
            float fall=radius*radius/(radius*radius+d2);
            vec3 l=delta*inversesqrt(d2);
            float spec=pow(max(0.,dot(r,l)),12.+68.*gloss);
            float lambert=max(.11,abs(dot(n,l)));
            result+=flux[i]*flux[i]*fall*fall*(lambert*.37+spec*(.5+gloss));
          }
          result*=1.-smoothstep(185.,325.,range);
        }
        #endif
        return result;
      }

      // Each glazed bay has a shallow interior. Offset a back wall with
      // the view ray so partitions, louvres and ceiling strips show parallax.
      vec3 rooms(vec3 d,vec3 n,vec2 pane,float range,float coverage){
        vec2 cell=floor(pane)+rnd;
        float key=hash(cell);
        float power=smoothstep(.745,.91,key);
        vec2 window=fract(pane);
        vec3 right=vec3(n.z,0.,-n.x);
        vec2 ray=vec2(dot(d,right),d.y)/max(.29,-dot(d,n));
        vec2 inner=window+ray*.38;
        vec2 edge=min(window,1.-window);
        float jamb=smoothstep(.018,.049,edge.x)*smoothstep(.119,.226,edge.y);
        float split=step(.075,fract(3.*window.x));
        float shade=.56+.44*step(fract(inner.y*6.),.79);
        float partitions=step(.21,fract(inner.x*.67+key));
        float strip=smoothstep(.67,.74,inner.y)*(1.-smoothstep(.77,.85,inner.y));
        float inside=(.19+.57*strip+.084*partitions+.058*hash(floor(inner*3.1)+cell))*shade*split;
        float grainy=.28+key*.28;
        inside=mix(inside,grainy,smoothstep(129.,330.,range));
        vec3 c=mix(vec3(.4,.69,1.),vec3(1.,.559,.225),smoothstep(.16,.76,hash(cell.yx)));
        float span=max(length(dFdx(pane)),length(dFdy(pane)));
        return c*mix(jamb*power*inside,.042,smoothstep(.22,.85,span))*coverage;
      }
      // Also used for the curtain walls of the larger landmarks. The main
      // facade atlas takes over once a window occupies only a few pixels.
      vec3 apartments(vec3 col, vec3 d,vec3 n,vec2 bay,float range,inout float glass,bool lobby) {
        vec2 cell=floor(bay)+vec2(0.,level);
        float seed=hash(cell+floor(rnd*119.)+.4);
        vec2 span=vec2(length(dFdx(bay)),length(dFdy(bay)));
        float footprint=max(span.x,span.y)*2.;
        // A curtain wall must retain the same textured rooms in the simplified
        // mesh and reflections. Fade to the mip-filtered facade at long range.
        #ifdef CAPTURE
        if(!lobby)return col;
        float activity=0.;
        #else
        float activity=(1.-smoothstep(.034,.12,footprint))*(1.-smoothstep(127.,265.,range));
        #endif
        float strength=lobby?1.:smoothstep(.59,.65,seed);
        if(strength>.01 && range<(lobby?1200.:510.)) {
          vec2 pos=(fract(bay)-.5)*2.;
          vec2 ray=vec2(dot(d,vec3(n.z,0.,-n.x)),d.y)/max(.16,-dot(d,n));
          vec3 inside=room(pos,ray,seed,footprint,activity,t);
          inside*=lobby?(.91+.39*seed):(.49+.85*fract(seed*18.31));
          float edge=max(abs(pos.x),abs(pos.y));
          float coverage=1.-smoothstep(.77,.87,edge);
          coverage*=1.-smoothstep(.61,.74,abs(pos.y));
          float fade=(1.-smoothstep(211.,510.,range))*(1.-smoothstep(.33,.86,footprint));
          float reveal=fade*strength*coverage;
          if(lobby)reveal=(1.-smoothstep(610.,1200.,range))*(1.-smoothstep(.41,1.08,footprint));
          col=mix(col,inside,reveal);
          glass=mix(glass,.78,reveal);
        }
        return col;
      }
      vec3 facade(float type,vec3 n,vec3 d,float range,float up,float rim,vec3 sun){
        vec2 uv=st*vec2(.030,.0075);
        vec2 coord=vec2((mod(type,4.)+.016+fract(uv.x+rnd)*.968)*.25,fract(uv.y));
        vec2 dx=dFdx(uv)*vec2(.25,1.), dy=dFdy(uv)*vec2(.25,1.);
        vec3 a=textureGrad(walls,coord,dx,dy).rgb;
        float intensity=hottest(a);
        float lamp=smoothstep(.255,.83,intensity);
        float glass=clamp(.19+(a.b-a.r)*6.,.09,.92);
        float ao=smoothstep(.017,.168,intensity);
        vec2 pane=(uv+vec2(rnd,0.))*vec2(6.,30.);
        float dark=hash(floor(pane)+rnd);
        vec3 tone=light*(.49+.28*n.x+.34*up+.15*day);
        vec3 col=a*tone*(.72+.28*ao);
        col+=a*lamp*(1.22+.42*fract(rnd));
        col+=rooms(d,n,pane,range,glass*(type==2.?1.29:.84));
        vec2 bay=st/vec2(8.9,5.);
        if(type!=26.)bay+=vec2(rnd,0.);
        col=apartments(col,d,n,bay,range,glass,type==26.);
        if(type==26.)ao=.82;
        #ifndef CAPTURE
        #ifdef ECONOMY
        vec3 r=reflect(d,n);
        vec3 spec=vec3(.068,.135,.185)*glass*max(0.,r.y);
        spec+=mix(vec3(.13,.25,.6),vec3(.61,.065,.185),step(.4,fract(rnd)))*rim*.28;
        col+=spec;
        #else
        if(range<565.) {
          // Atlas relief at two spatial frequencies plus a very slight
          // variation of normal and gloss from pane to pane.
          vec3 right=vec3(n.z,0.,-n.x);
          vec3 upVec=cross(n,right);
          vec2 b=vec2(0.);
          if(tier>=1.&&range<213.){
            b=vec2(textureGrad(walls,coord+vec2(.0009,0.),dx,dy).g,
                  textureGrad(walls,coord+vec2(0.,.0009),dx,dy).g)-a.g;
            b*=.49*(1.-lamp);
          }
          b+=(vec2(dark,fract(137.*dark))-.5)*glass*.026;
          vec3 m=normalize(n+b.x*right+b.y*upVec);
          vec3 r=reflect(d,m);
          float gloss=glass*(.83+wet*.13);
          float rough=.64-.52*gloss+.07*(dark-.5);
          float nv=clamp(-dot(m,d),0.,1.);
          vec3 F=envBRDF(vec3(.038,.062,.1)+vec3(.039)*gloss,rough,nv);
          vec3 reflectance=environment(r,rough)*F*(.27+.94*gloss);
          vec3 direct=bounce(m,r,gloss,range);
          vec3 flare=highlight(m,-d,sun,vec3(.1),max(.17,rough));
          reflectance+=sunExposure*flare*vec3(1.26,.461,.148)*(.19+day);
          reflectance+=direct*(.46+.76*glass);
          float fade=(1.-smoothstep(325.,565.,range))*(.36+.64*ao);
          col=display(radiance(col)+reflectance*fade);
        }
        #endif
        #endif
        col+=vec3(.056,.076,.114)*rim*(.17+.83*glass);
        col+=mix(vec3(.034,.051,.097),vec3(.255,.149,.051),day)*max(0.,dot(n,sun))*up;
        return col;
      }
      vec3 cladding(float type,vec3 n,vec3 d,float range,vec3 sun) {
        vec2 uv=mix(vec2(dot(localPos.xz,vec2(n.z,-n.x)),localPos.y),localPos.xz,abs(n.y));
        vec2 cell=uv*vec2(.46,.22);
        vec2 edge=abs(fract(cell)-.5);
        // Reduce contrast as individual panel joints become subpixel.
        float span=max(length(dFdx(cell)),length(dFdy(cell)));
        float filtered=smoothstep(.09,.74,span);
        float seam=mix(1.-.32*smoothstep(.472,.5,max(edge.x,edge.y)),.982,filtered);
        float stains=texture2D(walls,uv*.012).r;
        float patina=mix(hash(floor(cell)),.5,filtered);
        float material=.81+.18*patina+stains*.34;
        float lacquer=step(.45,light.r)*(1.-step(.095,light.g));
        vec3 base=light*material*seam;
        if(type>=27.&&type<=30.){
          float id=type-27.;
          vec2 period=id==2.?vec2(24.,20.):(id==3.?vec2(21.,18.):vec2(18.,18.));
          vec2 unit=st/period;
          vec2 inset=vec2(mod(id,2.),1.-floor(id*.5))*.5+.005+.49*fract(unit);
          vec3 skin=textureGrad(finishes,inset,dFdx(unit)*.49,dFdy(unit)*.49).rgb;
          float relief=smoothstep(.04,.49,hottest(skin));
          base=skin*(.78+.63*relief)*light*material;
          stains=relief;
          if(id>=2.)base+=skin*vec3(.51,.21,.076);
          if(skin.r>.69 && skin.r>skin.b*1.6)base+=skin*skin.r;
        }
        if(type==7.)base=base*.66+stains*vec3(.22,.31,.51);
        vec3 diffuse=base*(.38+.14*n.x+.26*max(n.y,0.)+.19*day);
        #if !defined(CAPTURE) && !defined(ECONOMY)
        if(range<405.){
          vec3 r=reflect(d,n);
          float rough=clamp(.43+.225*stains-.12*wet-.188*lacquer,.17,.76);
          vec3 spec=envBRDF(vec3(.038)+.29*base*base,rough,max(0.,dot(n,-d)));
          vec3 reflected=environment(r,rough)*spec;
          reflected+=sunExposure*highlight(n,-d,sun,vec3(.075),rough)*mix(vec3(.72,.76,1.3),vec3(1.84,.76,.223),day);
          reflected+=bounce(n,r,1.-rough,range)*(.44+.37*stains);
          reflected*=seam*(1.-smoothstep(240.,405.,range))*(.39+.29*wet);
          diffuse=display(radiance(diffuse)+reflected);
        }
        #endif
        return diffuse+base*max(0.,dot(n,sun))*(.21+.44*day);
      }
      vec3 advert(float id){
        vec2 uv=clamp(st,.007,.993);
        float beam=exp(-abs(fract(t*.27+rnd)-uv.y)*27.);
        vec3 art;
        if(id>=8.){
          vec2 offset=vec2(mod(id,4.),1.-floor((id-8.)*.25));
          art=texture2D(posters,(offset+uv)*vec2(.25,.5)).rgb;
        }else{
          vec2 offset=vec2(mod(id,2.),3.-floor(id*.5));
          art=texture2D(banners,(offset+uv)*vec2(.5,.25)).rgb;
        }
        return art*(.91+.24*beam+.03*sin(t*16.+rnd)+.077*sin(gl_FragCoord.y*3.14))+vec3(.012,.024,.05);
      }
      vec3 reflectGround(vec2 distortion,vec3 fallback,float weight){
        #ifndef CAPTURE
        if(hasMirror>0.&&weight>0.){
          vec4 projected=mirrorMatrix*vec4(vPos,1.);
          vec2 uv=projected.xy/projected.w*.5+.5+distortion;
          vec2 edge=min(uv,1.-uv);
          float strength=weight*smoothstep(0.,.048,min(edge.x,edge.y));
          return mix(fallback,texture2D(mirror,uv).rgb,strength);
        }
        #endif
        return fallback;
      }
      // Two offset populations of circular impacts. The leading rim and
      // following capillary waves perturb the reflection rather than simply
      // adding pale circles on top of the surface.
      vec2 impacts(vec2 p,float range){
        vec2 slope=vec2(0.);
        #ifndef CAPTURE
        if(wet>.04&&range<157.) {
          for(int i=0;i<2;i++){
            vec2 grid=p*(i==0?1.26:1.75)+float(i)*.428;
            vec2 cell=floor(grid);
            float key=hash(cell);
            float phase=fract(t*(1.17+.54*key)+key*119.);
            vec2 center=vec2(key,fract(key*111.));
            vec2 q=fract(grid)-.27-.46*center;
            float radius=length(q);
            float band=radius-.282*phase;
            float wave=sin(band*167.)*exp(-abs(band)*45.);
            slope+=q/max(radius,.001)*wave*(1.-phase)*step(key,wet);
          }
        }
        #endif
        return slope*(1.-smoothstep(66.,157.,range));
      }
      vec3 harbor(vec3 eye,float range){
        vec2 uv=vPos.xz*.011;
        vec2 a=texture2D(wave,uv+vec2(.004,.009)*t).rg-.5;
        vec2 b=texture2D(wave,mat2(1.54,-1.03,1.72,1.475)*uv-vec2(.013,.029)*t).gr-.5;
        vec2 small=texture2D(wave,uv*4.9+vec2(.001,.071)*t).rg-.5;
        vec2 slope=(a+b*.67+small*.31)*(1.+wet*.82)+impacts(vPos.xz,range)*.85;
        vec3 n=normalize(vec3(slope.x*.19,1.,slope.y*.22));
        vec3 r=reflect(eye,n);
        float nv=clamp(dot(n,-eye),0.,1.);
        float F=.042+.86*fifth(1.-nv);
        vec2 warp=slope*vec2(.056,.118)*(1.-.66*smoothstep(150.,740.,range));
        vec3 city=reflectGround(warp,environment(r,.24),1.);
        vec3 water=vec3(.001,.013,.024)*(.76+a.x*.36);
        vec3 gleam=sunExposure*highlight(n,-eye,sunDirection,vec3(.034),.22);
        return display(water+city*(.165+.76*F)*vec3(.68,.92,1.12)+gleam*vec3(3.,1.4,.74)*day);
      }
      vec3 highway(vec3 r,float range,float rim){
        float x=st.x-19.;
        float lane=fract(abs(x)/4.3);
        float roughness=texture2D(wave,st*.074).b;
        float dash=step(.957,lane)*step(.45,fract(st.y*.086));
        float lines=step(17.,abs(x))+step(abs(x),.41);
        float stripe=sin(lane*3.14159);
        vec3 c=vec3(.054,.068,.103)+vec3(.067,.041,.035)*roughness;
        vec3 lamp=mix(vec3(.92,.10,.018),vec3(.35,.76,1.),step(0.,x));
        c+=lamp*stripe*(.11+roughness*.29)*(.64+.36*cos(st.y*.15+x));
        #ifndef CAPTURE
        vec2 slope=texture2D(wave,st*vec2(.13,.027)).rg-.5+impacts(st,range);
        float puddle=smoothstep(.22,.62,noise(st*vec2(.35,.086))*.72+wet*.38);
        #ifdef ECONOMY
        vec3 city=haze*haze*.54;
        #else
        vec3 city=reflectGround(slope*vec2(.011,.044),environment(r,.38),1.-smoothstep(80.,415.,range));
        #endif
        float coat=(.055+.48*rim)*(.26+.69*puddle+.21*wet);
        c=display(radiance(c)+coat*city);
        float streetGlow=exp(-abs(abs(x)-16.)*.72)*pow(max(0.,cos(st.y*.19635)),6.);
        c+=vec3(.68,.3,.09)*streetGlow;
        #endif
        return c+vec3(.24,.26,.29)*dash+vec3(.56,.46,.31)*lines;
      }
      void main(){
        vPos=cameraPosition+eye;
        #ifdef CAPTURE
        if(reflecting>0. && (surface==6.||surface==9.||dot(clipSurface,vec4(vPos,1.))<.03))discard;
        #endif
        float range=length(eye);
        vec3 d=eye/range;
        vec3 n=plane;
        vec3 reflection=reflect(d,n);
        float rim=pow(max(0.,1.-abs(dot(n,d))),3.);
        vec3 sun=sunDirection;
        float up=smoothstep(0.,330.,vPos.y);
        vec3 col;
        float type=floor(surface+.5);
        sunExposure=1.;
        #ifndef CAPTURE
        if((type<10.||type>=26.)&&type!=5.&&range<650.)sunExposure=sunVisibility(vPos,n);
        #endif
        if(type<4.||type==26.){
          col=facade(type,n,d,range,up,rim,sun);
        }else if(type==4.||(type>=27.&&type<=30.)){
          col=cladding(type,n,d,range,sun);
        }else if(type==5.){
          col=light*(1.30+.047*sin(rnd+t));
        }else if(type==6.){
          col=highway(reflection,range,rim);
        }else if(type==7.){
          col=cladding(type,n,d,range,sun);
        }else if(type==8.){
          float pane=step(.16,fract(st.x*.25))*step(.91,st.y)*step(st.y,3.7);
          col=light*.34+pane*vec3(.8,.45,.17)*(.32+.68*hash(vec2(floor(st.x*.25),rnd)));
        }else if(type==9.){
          #ifdef CAPTURE
          col=vec3(.045,.127,.21)+sky(reflection)*.21;
          #else
          col=harbor(d,range);
          #endif
        }else{
          if(type>=47.){
            vec4 patchColor=texture2D(leaves,vec2((type-47.+clamp(st.x,.004,.996))/3.,st.y));
            if(patchColor.a<.32) discard;
            float transmission=.5+.4*abs(dot(n,sun))+.23*day;
            col=light*patchColor.rgb*transmission;
            col+=light*light*patchColor.r*patchColor.r*.27;
          }else if(type>=31.){
            float id=type-31.;
            vec2 tile=vec2(mod(id,4.),3.-floor(id*.25));
            vec2 uv=clamp(st,.007,.993);
            vec3 paint=texture2D(placards,(tile+uv)*.25).rgb;
            float scan=sin(t*1.33+rnd), flicker=.12*step(.977,sin(t*4.3+rnd))*step(.34,sin(t*39.));
            if(id<8.)col=paint*(1.15+.12*scan-flicker+.18*exp(-abs(fract(.09*t+rnd)-uv.y)*21.));
            else col=paint*vec3(.69,.78,.85)*(.72+.27*day+.24*uv.y);
          }else col=advert(type-10.)*1.25;
        }
        #ifndef CAPTURE
        // Preserve the emission of lights and ads when a wall moves into shade.
        if((type<9.||(type>=27.&&type<31.))&&type!=5.&&sunTexel>0.){
          float lit=max(0.,dot(n,sun));
          float diffuse=(.56+.44*day)*(1.-night*.86)*(1.-smoothstep(320.,610.,range));
          col*=1.-(1.-sunExposure)*diffuse*(.14+.16*lit);
          col+=vec3(.143,.069,.038)*lit*sunExposure*diffuse;
        }
        #endif
        col=scatter(col,vPos,d,sun,range,type);
        if(type==5.)col+=light*.16*(1.-smoothstep(80.,387.,range));
        gl_FragColor=vec4(radiance(col),1.);
      }`,
  })
}

// The far district shares the same addresses, facades and aerial perspective.
// At sub-window scales a single mip-filtered facade sample is sufficient.
export function distantMaterial(uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader: buildingVertex,
    fragmentShader:
      air +
      /*glsl*/ `
    ${buildingSurface}
    uniform sampler2D walls;
    uniform vec3 sunDirection;
    void main(){
      vec3 vPos=cameraPosition+eye;
      float range=length(eye);
      vec3 d=eye/range;
      float type=floor(surface+.5);
      vec3 n=plane;
      vec3 col=light*.44;
      if(type<4.||type==26.){
        vec2 uv=st*vec2(.03,.0075);
        vec2 coord=vec2((mod(type,4.)+.016+fract(uv.x+rnd)*.968)*.25,fract(uv.y));
        vec3 a=textureGrad(walls,coord,dFdx(uv)*vec2(.25,1.),dFdy(uv)*vec2(.25,1.)).rgb;
        float lamp=smoothstep(.15,.43,hottest(a));
        col=a*light*(.67+.28*n.x+1.23*lamp+.12*day);
      }else if(type==5.)col=light*1.35;
      else if(type==6.||type==9.)col=haze*.54;
      else if(type>=10.)col*=.45;
      col+=vec3(.143,.069,.038)*max(dot(n,sunDirection),0.)*(day+.28);
      col=scatter(col,vPos,d,sunDirection,range,type);
      gl_FragColor=vec4(radiance(col),1.);
    }`,
  })
}
