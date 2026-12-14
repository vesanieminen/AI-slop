// Camera dolly tracks. Each key contains eye XYZ, target XYZ and vertical FOV.
// Shots stay in the open volume of the hall, independent of the walking camera.
const shots = [
  [
    [0.11, 1.66, 12.58, 0, 2.4, -5, 59],
    [0.48, 1.48, 8.35, -1.7, 2.18, -4, 60],
  ],
  [
    [-0.11, 1.38, 6.09, -4.12, 1.31, 4.59, 47],
    [-1.01, 2.22, 8.15, -4.36, 1.26, 4.94, 43],
  ],
  [
    [-2.85, 1.57, 2.25, -4.29, 1.28, -0.3, 45],
    [-5.27, 1.359, 1.57, -4.37, 1.282, -0.41, 42],
  ],
  [
    [3.71, 1.31, 7.53, 4.45, 1.81, 4.39, 53],
    [1.59, 2.13, 5.643, 4.56, 1.7, 3.68, 63],
  ],
  [
    [1.89, 5.65, 8.83, -0.44, 2.53, -0.2, 62],
    [-1.62, 4.01, 4.86, 0.48, 2.16, -3.94, 65],
  ],
]
export const duration = shots.length * 6
export function track(camera, t) {
  const [a, b] = shots[Math.min(shots.length - 1, Math.floor(t / 6))]
  const u = (t % 6) / 6
  const k = u * u * (3 - 2 * u)
  const [x, y, z, tx, ty, tz, fov] = a.map((v, i) => v + (b[i] - v) * k)
  camera.position.set(x, y, z)
  camera.lookAt(tx, ty, tz)
  camera.fov = Math.min(fov + Math.max(0, 1.42 - camera.aspect) * 37, 96)
  camera.updateProjectionMatrix()
}
