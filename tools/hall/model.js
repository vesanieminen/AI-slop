import { details } from './detail.js'
import { pi, half } from './kit.js'

import { exportScene } from './kit.js'
import { hall, rail, sign } from './building.js'
import { tank, pallet, forklift } from './machines.js'
import { rack, cart, lockers, booth, office } from './workshop.js'

hall()
tank(4.79, 2.38, -0.085, 'V-421')
tank(6.78, -10.65, -half, 'V-505')
forklift(-4.52, 5.08, 2.394)
pallet(-2.87, 3.352, 2.394, 2)
booth(-4.29, -0.32)
booth(-8.88, -0.32)
booth(5.56, -4.51)
sign(-5.91, 0.039, '03', 'WELDING', 3.887, 0, 3.72)
sign(5.061, -1.257, '04', 'HYDRO TEST', 4.189, 0, 3.756)
sign(-6.516, -9.6, '01', 'RECEIVING', 5.094, 0, 4.092)
sign(3.12, 12.31, '05', 'RELEASE', 3, pi)
rack(-4.813, -12.618, 0, '02', 0)
rack(-9.306, -12.618, 0, '01', 1)
rack(-10.905, -6, half, '03', 2)
rack(10.994, 2.342, -half, '04', 1)
rack(11, -8.891, -half, '05', 2)
rack(-10.98, 7.838, half, '06', 1)
rack(-7.11, 14.18, pi, '07', 2)
office()
for (const x of [-7.184, -5.62]) {
  pallet(x, -9.41, 0, 1)
  pallet(x, -15.86, 0, 2)
}
for (const z of [-6.081, -4.59]) pallet(-6.507, z, 0.085, 2)
for (let i = 0; i < 3; i++) pallet(4.595 + i * 1.521, -14.921, 0.08, (i % 2) + 1)
for (let i = 0; i < 3; i++) pallet(-8.2, 3.263 + i * 1.491, 0, (i % 2) + 1)
for (const x of [3.69, 5.671, 7.48]) pallet(x, 9.69, 0, 1)
cart(5.812, 6.372, -0.49)
cart(-7.074, 0.832, 0.25)
cart(3.284, -8.198, -0.14)
cart(-3.62, -8.427, 0)
lockers(-5.319, 12.598, pi)
lockers(-10.99, -1.358, half)
lockers(10.97, 6.589, -half)
rail(-8.35, 7.439, 3.61)
rail(7.617, -7.59, 3.6)
rail(6.292, 8.205, 4.63)
rail(-5.876, -7.746, 2.6)
for (const z of [9.23, 12.861]) {
  for (const x of [-8.44, -6.84]) pallet(x, z, 0.1, 1)
}
details()
exportScene(process.argv[2])
