import * as T from 'three'
import { radiometry } from './optics.js'
import { vertex, random } from './world.js'

let atlas
export async function makeSigns() {
  if (atlas) return atlas
  // Use Vaadin's vector artwork as a mask for the projected light.
  const svg = await (await fetch('./assets/vaadin.svg')).text()
  const logo = new Image()
  logo.src =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(svg.replaceAll('#1C1C1C', '#d2ffff').replaceAll('#007BFF', '#82edff'))
  await Promise.all([
    logo.decode(),
    document.fonts.load('700 48px "Space Grotesk"'),
    document.fonts.load('800 32px Orbitron'),
  ])
  const sheet = document.createElement('canvas')
  sheet.width = 2048
  sheet.height = 1024
  const ctx = sheet.getContext('2d')
  const rand = random(3871)
  for (let i = 0; i < 8; i++) {
    ctx.save()
    ctx.translate((i % 2) * 1024, Math.floor(i / 2) * 256)
    ctx.beginPath()
    ctx.rect(0, 0, 1024, 256)
    ctx.clip()
    const tint = ['#5ceeff', '#57e3fc', '#fe4974', '#fe9b51', '#55aaff', '#ff338c', '#ffc488', '#40ffea'][i]
    const bg = ctx.createRadialGradient(512, 110, 3, 512, 110, 600)
    bg.addColorStop(0, tint + '55')
    bg.addColorStop(1, tint + '12')
    ctx.fillStyle = '#020916'
    ctx.fillRect(0, 0, 1024, 256)
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 1024, 256)
    ctx.strokeStyle = tint
    ctx.lineWidth = 4
    ctx.strokeRect(4, 4, 1016, 248)
    ctx.fillStyle = tint
    for (let k = 0; k < 200; k++) {
      ctx.globalAlpha = rand() * 0.45
      const x = Math.floor(rand() * 80) * 13
      ctx.fillRect(x, rand() * 256, 2, rand() * 19)
    }
    ctx.globalAlpha = 1
    ctx.shadowColor = tint
    ctx.shadowBlur = 22
    ctx.textAlign = 'center'
    if (i < 2) {
      ctx.drawImage(logo, 195, 17, 634, 146)
      ctx.font = '700 39px "Space Grotesk"'
      ctx.letterSpacing = '8px'
      ctx.fillStyle = '#acffff'
      ctx.fillText(i === 0 ? 'BUILD THE WEB IN JAVA' : 'JAVA  //  IN THE FLOW', 512, 219)
      for (let j = 0; j < 3; j++) {
        ctx.fillRect(24 + 15 * j, 24, 7, 30)
        ctx.fillRect(962 + 15 * j, 200, 7, 30)
      }
    } else {
      ctx.fillStyle = tint
      ctx.font = '800 116px Orbitron'
      ctx.fillText(['', '', 'AKARI', 'ORBITAL', 'NEXUS', 'NIGHT FM', 'KAIROS', 'HALO'][i], 512, 149)
      ctx.letterSpacing = '10px'
      ctx.font = '700 35px "Space Grotesk"'
      ctx.fillStyle = '#fff'
      ctx.fillText(
        [
          '',
          '',
          'IN TRANSIT',
          'AERO SYSTEMS',
          'SECTOR  09',
          '98.3  //  ON AIR',
          'SKY HOTEL',
          'NEURAL LABS',
        ][i],
        512,
        211,
      )
    }
    ctx.restore()
  }
  atlas = new T.CanvasTexture(sheet)
  atlas.anisotropy = 4
  return atlas
}

export function hologram(atlas, index, power = 1) {
  return new T.ShaderMaterial({
    uniforms: {
      sheet: { value: atlas },
      id: { value: index },
      time: { value: 0 },
      power: { value: power },
    },
    vertexShader: vertex,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    fragmentShader:
      radiometry +
      `
      uniform sampler2D sheet;
      uniform float time,id,power;
      varying vec2 vUv;
      void main(){
        vec2 st=vUv;
        float scan=fract(time*.18+id*.23);
        float beam=exp(-abs(st.y-scan)*22.);
        float glitch=step(.987,sin(time*1.6+id*3.))*step(.6,sin(time*130.+floor(st.y*13.)));
        st.x+=glitch*.009;
        vec2 tile=vec2(mod(id,2.),3.-floor(id*.5));
        vec3 col=texture2D(sheet,(tile+clamp(st,.007,.993))*vec2(.5,.25)).rgb;
        float cycle=mod(time,10.);
        float fade=time<.22?1.:smoothstep(0.,.21,min(cycle,10.-cycle));
        float gain=(.96+.04*sin(time*21.)+.28*beam)*(.26+.74*fade);
        col*=gain*(.9+.1*sin(gl_FragCoord.y*3.14));
        gl_FragColor=vec4(radiance((col+vec3(.02,.07,.08)*beam)*power*1.16),.88);
      }`,
  })
}

// A single rooftop installation in Sky Shrine. The antlers are Vaadin's
// original ASCII illustration. Preserve the individual glyphs when zoomed.
export async function shrineProjection() {
  const loader = new T.TextureLoader()
  const [ink, mark] = await Promise.all([
    loader.loadAsync('./assets/reindeer.webp'),
    loader.loadAsync('./assets/vaadin-symbol.svg'),
  ])
  const shader = new T.ShaderMaterial({
    uniforms: { ink: { value: ink }, mark: { value: mark }, time: { value: 0 } },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: vertex,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform sampler2D ink,mark;
      uniform float time;
      void main(){
        float x=vUv.x-.5, y=vUv.y;
        float scan=fract(.72+time*.21);
        vec2 uv=vec2(.5+x*1.22,(y-.213-.011*sin(time*1.4))*1.325);
        float mask=step(0.,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
        float sig=texture2D(ink,uv,-.43).g*mask;
        float soft=textureLod(ink,uv,4.6).g*mask;
        float head=max(sig,soft*.26);
        float sweep=exp(-abs(uv.y-scan)*31.);
        float pulse=.89+.08*sin(time*8.)+.03*sin(time*24.);
        float dotMatrix=.86+.14*sin(y*631.-time*2.);
        vec3 hue=mix(vec3(.1,2.1,3.8),vec3(.07,3.9,3.4),smoothstep(.15,.83,uv.y));
        vec3 col=hue*head*pulse*dotMatrix*(3.65+sweep*2.35);
        vec2 plaque=vec2(x/.195,(y-.088)/.115)+.5;
        float crest=texture2D(mark,clamp(plaque,0.,1.)).a;
        crest*=step(0.,min(min(plaque.x,plaque.y),min(1.-plaque.x,1.-plaque.y)));
        col+=vec3(.022,1.96,4.9)*crest*pulse;
        float rise=max(0.,y-.189);
        float cone=x/(rise+.074);
        float fan=exp(-3.9*abs(cone)-4.3*rise)*smoothstep(.18,.2,y);
        float ray=pow(max(0.,sin(cone*82.+time*.8)),6.);
        col+=vec3(.008,.225,.45)*fan*(.43+.58*ray);
        float line=exp(-abs(x)*16.-abs(y-.185)*264.);
        col+=vec3(.27,4.5,9.)*line;
        gl_FragColor=vec4(col,1.);
      }`,
  })
  shader.addEventListener('dispose', () => {
    ink.dispose()
    mark.dispose()
  })
  return shader
}

// A projection floats above each district's signal tower. The curved sheet
// catches an angled view of the volumetric display as the flight passes by.
export function signal(tower, atlas, clock) {
  const { size, x, y, z, yaw, id, tint } = tower
  const mesh = new T.Mesh(
    new T.PlaneGeometry(size * 1.07, size * 1.35, 28, 2),
    new T.ShaderMaterial({
      uniforms: {
        sheet: { value: atlas },
        time: clock,
        id: { value: id },
        tint: { value: new T.Vector3(...tint) },
      },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        varying float dist;
        void main(){
          vUv=uv;
          vec3 pos=position;
          pos.z-=pow(abs(uv.x-.5),2.)*17.;
          vec4 view=modelViewMatrix*vec4(pos,1.);
          dist=length(view.xyz);
          gl_Position=projectionMatrix*view;
        }`,
      fragmentShader:
        radiometry +
        /* glsl */ `
        uniform sampler2D sheet;
        uniform float time,id;
        uniform vec3 tint;
        varying vec2 vUv;
        varying float dist;
        float hash(vec2 p){
          vec3 d=fract(.1031*p.xyx);d+=dot(d,d.zxy+31.13);
          return fract((d.x+d.y)*d.z);
        }
        void main(){
          float strength=1.-smoothstep(178.,536.,dist);
          if(strength<.001)discard;
          vec2 uv=vec2(vUv.x,(vUv.y-.187)*1.31-.018*sin(time*.89));
          vec2 tile=vec2(mod(id,2.),1.-floor(id*.5));
          float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
          vec3 color=texture2D(sheet,.5*(tile+clamp(uv,.004,.996))).rgb;
          color*=smoothstep(.0,.034,edge);
          float scan=exp(-abs(fract(time*.21)-vUv.y)*48.);
          float h=hottest(color);
          float pitch=min(.12,.12/max(1.,fwidth(uv.y)*426.));
          float lines=1.+pitch*cos(vUv.y*1570.+time*4.5);
          float dots=hash(floor(uv*vec2(211.,263.))+floor(time*9.));
          float k=1.09+scan*.39+.04*sin(time*4.+id)+.16*(dots-.5);
          vec3 lamp=radiance(color*lines*k)*1.15;
          float y=vUv.y;
          float slope=(vUv.x-.5)/(.143+y);
          float ray=pow(max(0.,cos(slope*145.+time*1.74)),9.);
          float beam=exp(-abs(3.2*slope)-y*3.1)*(.72+ray*.75);
          float star=hash(floor(vec2(vUv.x,y-time*.036)*149.));
          beam+=step(.993,star)*(.63+.36*sin(star*3287.+time*3.))*max(0.,1.-1.9*abs(slope));
          float base=exp(-abs(y)*74.-abs(slope)*3.1);
          lamp+=tint*tint*(.26*beam+10.*base+h*h*.27);
          float fade=smoothstep(.0,.066,min(min(vUv.x,1.-vUv.x),1.-y));
          float alpha=clamp(.65*sqrt(h)+beam*.51+base,0.,.92);
          gl_FragColor=vec4(lamp,alpha*fade*strength);
        }`,
    }),
  )
  mesh.position.set(x, y + size * 0.675, z)
  mesh.rotation.y = yaw
  mesh.layers.enable(1)
  mesh.renderOrder = 3
  return mesh
}
