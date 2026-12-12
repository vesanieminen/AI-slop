import * as T from 'three'
import { vertex, dispose } from './world.js'

const air = /* glsl */ `
  uniform sampler2D horizon;
  uniform vec3 haze;
  uniform float t,flash,day,night;
  vec3 sky(vec3 d) {
    vec2 p=vec2(atan(d.x,-d.z)*.305+.5,asin(clamp(d.y,-.999,.999))*.79+.246);
    vec3 base=texture2D(horizon,vec2(p.x,clamp(p.y,.001,.999))).rgb;
    float l=dot(base,vec3(.23,.66,.11));
    vec3 moonlight=vec3(.08,.38,.63)*l+vec3(.02,.04,.06);
    base=mix(base,moonlight,night);
    base=mix(base,vec3(1.,.51,.19)*l+vec3(.28,.11,.08),day*.86);
    base+=vec3(.3,.18,.04)*day*pow(max(0.,dot(d,normalize(vec3(-.2,.23,-1.)))),12.);
    base=mix(haze,base,smoothstep(.002,.18,p.y));
    return base+vec3(.55,.72,1.)*flash;
  }`
export function skyMesh(uniforms) {
  const mesh = new T.Mesh(
    new T.SphereGeometry(1950, 44, 28),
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
      void main(){gl_FragColor=vec4(sky(normalize(vDir)),1.);}`,
    }),
  )
  mesh.renderOrder = 2
  return mesh
}

export function cityMaterial(uniforms) {
  return new T.ShaderMaterial({
    side: T.FrontSide,
    uniforms,
    vertexShader: `
      attribute float kind, phase;
      attribute vec3 tint;
      varying vec3 vPos,light;
      varying vec2 st;
      varying float surface,rnd;
      void main() {
        vPos=position;
        st=uv;
        surface=kind;
        rnd=phase;
        light=tint;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:
      air +
      /* glsl */ `
      uniform sampler2D walls,posters,banners,mirror;
      uniform float reflecting;
      uniform vec2 resolution;
      varying vec3 vPos,light;
      varying vec2 st;
      varying float surface,rnd;
      float hash(vec2 p){
        vec3 p3=fract(vec3(p.xyx)*.1031);
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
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
      vec3 highway(){
        float x=st.x-19.;
        float lane=fract(abs(x)/4.3);
        float wet=texture2D(walls,vec2(st.x*.002,st.y*.06)).r;
        float dash=step(.976,lane)*step(.45,fract(st.y*.086));
        float lines=step(17.,abs(x))+step(abs(x),.41);
        float stripe=sin(lane*3.14159);
        vec3 c=vec3(.045,.056,.091)+vec3(.046,.036,.03)*wet;
        vec3 lamp=mix(vec3(.92,.10,.018),vec3(.35,.76,1.),step(0.,x));
        c+=lamp*stripe*(.12+wet*.38)*(.68+.32*cos(st.y*.15+x));
        return c+vec3(.21,.23,.26)*dash+vec3(.56,.46,.31)*lines;
      }
      void main(){
        if(reflecting>0. && vPos.y<26.2)discard;
        vec3 eye=vPos-cameraPosition;
        float range=length(eye);
        vec3 d=eye/range;
        vec3 n=normalize(cross(dFdx(vPos),dFdy(vPos)));
        vec3 reflection=reflect(d,n);
        float rim=pow(1.-abs(dot(n,d)),3.);
        vec3 sun=normalize(vec3(-.37,.19,-1.));
        float up=smoothstep(0.,330.,vPos.y);
        vec3 col;
        float type=floor(surface+.5);
        if(type<4.){
          // Choose a strip on the wall atlas. Gradients are taken before
          // wrapping so the floor seams remain sharp at long distances.
          vec2 uv=st*vec2(.025,.00625);
          vec2 sampleUv=vec2((type+.016+fract(uv.x+rnd)*.968)*.25,fract(uv.y));
          vec3 a=textureGrad(walls,sampleUv,dFdx(uv)*vec2(.25,1.),dFdy(uv)*vec2(.25,1.)).rgb;
          float b=max(a.r,max(a.g,a.b));
          float side=.38+.21*n.x+.33*up;
          float lit=smoothstep(.24,.76,b);
          vec3 glass=vec3(.018,.056,.097)*(.6+.4*sin(vPos.y*.086+rnd));
          vec3 mood=mix(vec3(.56,.76,1.),vec3(1.,.57,.25),day);
          vec2 grid=vec2(floor(st.x*.261),floor(st.y*.236));
          float rand=hash(grid+rnd);
          float detail=smoothstep(.865,.92,rand)*step(.44,fract(st.y*.236))*step(.26,fract(st.x*.261));
          vec3 window=mix(vec3(.49,.8,1.),vec3(1.,.69,.34),hash(grid.yx-rnd));
          col=a*light*side+lit*a*1.35+window*detail*(.09+.54*rand)*smoothstep(110.,260.,range);
          col+=glass*rim+vec3(.014,.028,.051)*up;
          float spec=pow(max(0.,dot(reflection,sun)),8.)*(.25+day*.55);
          col+=spec*vec3(.86,.43,.34)*(.24+a);
          col+=mood*(.03+.09*day)*max(0.,dot(n,sun))*up;
          float glow=pow(max(0.,sin(vPos.y*.037+rnd)),5.);
          vec3 spill=mix(vec3(.08,.26,.61),vec3(.64,.02,.23),step(.4,fract(rnd)));
          col+=glow*spill*(.08+rim*.43);
        }else if(type==4.){
          col=light*(.32+.25*n.x+.17*up)+vec3(.026,.06,.12)*rim;
        }else if(type==5.){
          col=light*(.92+.08*sin(rnd+t));
        }else if(type==6.){
          col=highway();
        }else if(type==7.){
          vec3 roof=texture2D(walls,vPos.xz*vec2(.008,.009)).rgb;
          col=roof*.34+light*.23+vec3(.03,.04,.08)*rim+day*vec3(.26,.12,.02);
        }else if(type==8.){
          float pane=step(.16,fract(st.x*.25))*step(.91,st.y)*step(st.y,3.7);
          col=light*.34+pane*vec3(.8,.45,.17)*(.32+.68*hash(vec2(floor(st.x*.25),rnd)));
        }else if(type==9.){
          vec2 ripple=vec2(vPos.x*.14+t*.71,vPos.z*.38+t*1.4);
          float v=sin(ripple.x+sin(ripple.y)*2.6)+sin(ripple.y*1.72+ripple.x*.88);
          vec2 uv=gl_FragCoord.xy/resolution;
          float wave=(hash(floor(ripple*vec2(.7,1.)))-.5)*.045;
          vec3 ref=texture2D(mirror,vec2(uv.x+.005*v,1.-uv.y+.012*v+wave)).rgb;
          col=ref*vec3(.59,.8,1.1)*(.87+.22*v);
          col+=vec3(.01,.04,.06);
        }else{
          col=advert(type-10.);
        }
        vec3 fog=haze+vec3(.53,.69,.97)*flash;
        float extinction=1.-exp(-range*.00118);
        if(type==9.)extinction*=.32;
        float mist=exp(-abs(vPos.y-105.)*.013);
        extinction+=.25*mist*smoothstep(50.,490.,range);
        fog+=vec3(.044,.094,.1)*mist;
        fog+=vec3(.22,.111,.065)*pow(max(0.,dot(d,sun)),12.)*(.52+day);
        col+=flash*vec3(.3,.52,.73)*(.17+.55*up);
        col=mix(col,fog,min(.96,extinction));
        if(range>830.)col=mix(col,sky(d),smoothstep(830.,1410.,range));
        gl_FragColor=vec4(col,1.);
      }`,
  })
}

// Quarter-resolution separable bloom for neon signs and stop lights.
export function postProcessing() {
  const frame = new T.WebGLRenderTarget(1, 1)
  const a = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const b = a.clone()
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2))
  scene.add(quad)
  const uniforms = {
    source: { value: null },
    picture: { value: frame.texture },
    delta: { value: new T.Vector2() },
  }
  const blur = new T.ShaderMaterial({
    uniforms,
    vertexShader: vertex,
    fragmentShader: `
    varying vec2 vUv;
    uniform sampler2D source;
    uniform vec2 delta;
    vec3 sampleLight(vec2 p) {
      vec3 col=texture2D(source,p).rgb;
      if(delta.x>0.) col*=smoothstep(.42,.91,max(col.r,max(col.g,col.b)));
      return col;
    }
    void main() {
      vec3 c=sampleLight(vUv)*.22;
      c+=.25*(sampleLight(vUv+delta*1.3)+sampleLight(vUv-delta*1.3));
      c+=.11*(sampleLight(vUv+delta*3.3)+sampleLight(vUv-delta*3.3));
      c+=.03*(sampleLight(vUv+delta*5.2)+sampleLight(vUv-delta*5.2));
      gl_FragColor=vec4(c,1.);
    }`,
  })
  const compose = new T.ShaderMaterial({
    uniforms,
    vertexShader: vertex,
    fragmentShader: `
    varying vec2 vUv;
    uniform sampler2D source,picture;
    void main(){
      vec2 xy=vUv-.5;
      vec3 c=texture2D(picture,vUv).rgb;
      vec3 bloom=texture2D(source,vUv).rgb;
      c+=bloom*.84*(1.-c*.6);
      c=(c-.21)*1.17+.21;
      c*=1.-.53*dot(xy,xy);
      gl_FragColor=vec4(c,1.);
    }`,
  })
  return {
    render(renderer, world, cam, w, h) {
      const x = Math.ceil(w / 4),
        y = Math.ceil(h / 4)
      frame.setSize(w, h)
      a.setSize(x, y)
      b.setSize(x, y)
      renderer.setRenderTarget(frame)
      renderer.render(world, cam)
      quad.material = blur
      uniforms.source.value = frame.texture
      uniforms.delta.value.set(1 / x, 0)
      renderer.setRenderTarget(a)
      renderer.render(scene, camera)
      uniforms.source.value = a.texture
      uniforms.delta.value.set(0, 1 / y)
      renderer.setRenderTarget(b)
      renderer.render(scene, camera)
      uniforms.source.value = b.texture
      quad.material = compose
      renderer.setRenderTarget(null)
      renderer.render(scene, camera)
    },
    dispose() {
      dispose(scene)
      blur.dispose()
      frame.dispose()
      a.dispose()
      b.dispose()
    },
  }
}
