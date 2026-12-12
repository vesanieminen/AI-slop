import * as T from 'three'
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
    fragmentShader: `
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
        gl_FragColor=vec4((col+vec3(.02,.07,.08)*beam)*power,.88);
      }`,
  })
}
