import { Vector3, Quaternion, Euler, MathUtils } from 'three'

export const vec = (x=0, y=0, z=0) => new Vector3(x,y,z)
export const up = vec(0,1,0)
export const right = vec(1,0,0)
export const forward = vec(0,0,1)
export const rad = Math.PI / 180
export const mix = MathUtils.lerp
export const clamp = (x, a=0, b=1) => Math.max(a,Math.min(x,b))
export const rot = (pitch, yaw=0, bank=0) =>
  new Quaternion().setFromEuler(new Euler(pitch*rad,yaw*rad,bank*rad,'YXZ'))
export const offset = (center, q, x, y, z) => vec(x,y,z).applyQuaternion(q).add(center)
export const blend = (a,b,u) => a.clone().slerp(b,u)
export const between = (a,b,u) => a.clone().lerp(b,u)
export const cross = (a,b) => vec().crossVectors(a,b)
export function ease(a,b,x) {
  const u = clamp((x-a)/(b-a))
  return u*u*(3-2*u)
}
export function randomSeed(seed) {
  return (a=0,b=1) => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
    return mix(a,b,seed/4294967296)
  }
}

// Monotone cubic Hermite splines. At a reversal the tangent goes through zero,
// so even a hard head turn can settle without jumping between key poses.
export function track(keys) {
  const slopes = keys.map((row,i) => row.map((v,j) => {
    if (!i || i===keys.length-1) return 0
    const a=keys[i-1], b=keys[i+1]
    const before=(v-a[j])/(row[0]-a[0])
    const after=(b[j]-v)/(b[0]-row[0])
    return before*after>0 ? 2*before*after/(before+after) : 0
  }))
  return t => {
    let i=0
    while (i<keys.length-2 && t>keys[i+1][0]) i++
    const a=keys[i], b=keys[i+1], dt=b[0]-a[0]
    const u=clamp((t-a[0])/dt), s=u*u*(3-2*u)
    return a.slice(1).map((v,k) => {
      const j=k+1
      return mix(v,b[j],s)+u*(1-u)*dt*((1-u)*slopes[i][j]-u*slopes[i+1][j])
    })
  }
}

// Place a joint on the circle where two fixed-length bones can reach the target.
// The pole gives the outward direction of the kneecap or elbow.
export function solve(start,target,pole,upper,lower) {
  const axis=target.clone().sub(start)
  const d=clamp(axis.length(),Math.abs(upper-lower)+.002,upper+lower-.00025)
  axis.normalize()
  const along=(upper*upper-lower*lower+d*d)/(2*d)
  const height=Math.sqrt(Math.max(0,upper*upper-along*along))
  const normal=pole.clone().addScaledVector(axis,-pole.dot(axis))
  if (normal.lengthSq()<1e-8) normal.crossVectors(axis,right)
  const mid=start.clone().addScaledVector(axis,along).addScaledVector(normal.normalize(),height)
  return [start,mid,start.clone().addScaledVector(axis,d)]
}
