import * as T from 'three'

// Roof-mounted lamps scatter in the rain and low cloud. The projector is
// the apex. A shell intersection supplies the optical path across the cone,
// with depth testing against architecture and the aircraft.
export function searchlights(scene, blocks, u) {
  const geometry = new T.ConeGeometry(1, 1, 24, 1, true)
  geometry.rotateX(Math.PI)
  geometry.translate(0, 0.5, 0)
  const shader = new T.ShaderMaterial({
    uniforms: { clock: u.t, field: u.vapor, wet: u.wet, day: u.day },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.FrontSide,
    vertexShader: /*glsl*/ `
    varying vec3 local,eye,hue,radial,world;
    void main(){
      local=position;hue=instanceColor;
      vec4 p=instanceMatrix*vec4(position,1.);
      radial=mat3(instanceMatrix)*vec3(position.x,0.,position.z);
      world=p.xyz;
      eye=cameraPosition-p.xyz;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,
    fragmentShader: /*glsl*/ `
    uniform sampler2D field;
    uniform float clock,wet,day;
    varying vec3 local,eye,hue,radial,world;
    void main(){
      vec3 v=normalize(eye);
      float y=clamp(local.y,0.,1.);
      float through=abs(dot(v,normalize(radial)));
      float end=1.-smoothstep(.19,1.,y);
      float core=.31*exp(-9.1*y)+.053*exp(-1.61*y);
      float rays=sin(atan(local.x,local.z)*27.+clock*.36);
      float mist=texture2D(field,world.xy*.015+vec2(-.024,.007)*clock).r;
      float distanceFade=1.-smoothstep(291.,493.,length(eye));
      float coverage=through*through*distanceFade*end;
      float power=(.68+mist*.74+.049*rays)*(.85+.69*wet)*(1.-.61*day);
      gl_FragColor=vec4((hue*hue+.077)*power*core,coverage);
    }`,
  })
  const lights = new T.InstancedMesh(geometry, shader, 72)
  lights.frustumCulled = false
  lights.instanceMatrix.setUsage(T.DynamicDrawUsage)
  lights.renderOrder = 1
  scene.add(lights)
  const pose = new T.Object3D(),
    axis = new T.Vector3(),
    Y = new T.Vector3(0, 1, 0),
    color = new T.Color()
  return (camera, time) => {
    let n = 0
    for (const part of blocks.values()) {
      for (const light of part.beams) {
        if (n >= 72 || light.point.distanceToSquared(camera.position) > 510 ** 2) continue
        const a = light.phase + time * (0.21 + 0.11 * Math.cos(light.phase))
        axis
          .set(
            -light.side * 0.46 + Math.cos(a) * 0.35,
            0.72 + 0.22 * Math.sin(a),
            Math.sin(a * 0.84) * 0.93,
          )
          .normalize()
        pose.position.copy(light.point)
        pose.quaternion.setFromUnitVectors(Y, axis)
        const height = 107 + 51 * Math.cos(light.phase * 17)
        pose.scale.set(height * 0.072, height, height * 0.072)
        pose.updateMatrix()
        lights.setMatrixAt(n, pose.matrix)
        lights.setColorAt(n++, color.setRGB(...light.tint))
      }
    }
    lights.count = n
    lights.visible = n > 0
    lights.instanceMatrix.needsUpdate = true
    if (lights.instanceColor) lights.instanceColor.needsUpdate = true
  }
}
