"""Model and pack the Kestrel. Run with blender -b --factory-startup -P tools/kestrel.py.

Model coordinates are metres, +Y up, -Z forward. Keep symmetry in X. Blender's
bmesh handles the machined bevels. A hemisphere BVH bake shadows panel gaps.
Only indexed positions, normals, occlusion and material slots go to the browser.
"""

import gzip
import os
import time
from math import cos, sin, sqrt, tau
from pathlib import Path
from struct import pack

import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT = Path(__file__).resolve().parents[1] / "public" / "assets"
(
    ALLOY,
    BASALT,
    RUBBER,
    CHROME,
    GLASS,
    ORANGE,
    STOP,
    ION,
    HEAD,
    RUBY,
    TEXT,
    MESH,
    STEEL,
    AMBER,
    COPPER,
    CORE,
    PLATE,
    BADGE,
    SIDE,
    FAN,
    COCKPIT,
    DASH,
    ROTOR,
) = range(23)
V, F, N, M = [], [], [], []


def part(mat, pts, faces, bevel=0, smooth=True):
    """Add an isolated, closed part. Normals are area weighted across small chamfers."""
    bm = bmesh.new()
    verts = [bm.verts.new(p) for p in pts]
    for f in faces:
        bm.faces.new([verts[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if bevel > 0 and lod == 0:
        bm.normal_update()
        edges = [e for e in bm.edges if e.is_manifold and e.calc_face_angle(0) > 0.42]
        if edges:
            bmesh.ops.bevel(
                bm,
                geom=edges,
                offset=bevel,
                segments=3 if bevel > 0.009 else 2,
                clamp_overlap=True,
                affect="EDGES",
                profile=0.55,
            )
    bmesh.ops.triangulate(bm, faces=list(bm.faces), quad_method="BEAUTY")
    bm.normal_update()
    bm.verts.index_update()
    cache = {}
    areas = {f: max(0.000002, f.calc_area()) ** 0.38 for f in bm.faces}

    # The bevel operator may enumerate its output in a different order each
    # run. Sort triangles within each part while preserving their winding.
    def triangle(face):
        loops = list(face.loops)
        first = min(range(3), key=lambda i: tuple(loops[i].vert.co))
        return loops[first:] + loops[:first]

    def by_position(loops):
        return tuple(tuple(loop.vert.co) for loop in loops)

    triangles = (triangle(face) for face in bm.faces if face.calc_area() >= 1e-10)
    for loops in sorted(triangles, key=by_position):
        indices = []
        for lp in loops:
            vert = lp.vert
            n = lp.face.normal
            if smooth:
                # A broad shoulder should reflect a continuous strip of city,
                # while a folded edge keeps its own normal on either side.
                cutoff = 0.45 if lod == 0 else 0.7
                n = sum(
                    (
                        f.normal * areas[f] * max(0.05, l.calc_angle())
                        for l in vert.link_loops
                        for f in [l.face]
                        if f.normal.dot(n) > cutoff
                    ),
                    Vector(),
                ).normalized()
            key = (vert.index, *(round(a * 127) for a in n))
            if key not in cache:
                cache[key] = len(V)
                V.append(vert.co.copy())
                N.append(n.copy())
                M.append(mat)
            indices.append(cache[key])
        F.append(tuple(indices))
    bm.free()


def loft(mat, rings, bevel=0.01, smooth=True):
    n = len(rings[0])
    faces = [tuple(range(n - 1, -1, -1))]
    for j in range(len(rings) - 1):
        for i in range(n):
            l = j * n + i
            r = j * n + (i + 1) % n
            faces.append((l, r, r + n, l + n))
    start = (len(rings) - 1) * n
    faces.append(tuple(range(start, start + n)))
    part(mat, [v for ring in rings for v in ring], faces, bevel, smooth)


def swept(mat, slices, shape, bevel=0.01, smooth=True):
    # section = fore/aft position, centre line, height centre, half width, half height
    loft(
        mat, [[(x + dx * w, y + dy * h, z) for dx, dy in shape] for z, x, y, w, h in slices], bevel, smooth
    )


RECT = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
CHAMFER = [(-0.78, -1), (0.78, -1), (1, -0.38), (1, 0.58), (0.86, 1), (-0.86, 1), (-1, 0.58), (-1, -0.38)]


def box(mat, x, y, z, w, h, d, b=0.006, rx=0, ry=0, rz=0):
    def point(a, c, e):
        a, c = a * w * 0.5, c * h * 0.5
        a, c = a * cos(rz) - c * sin(rz), a * sin(rz) + c * cos(rz)
        c, e = c * cos(rx) - e * sin(rx), c * sin(rx) + e * cos(rx)
        a, e = a * cos(ry) + e * sin(ry), e * cos(ry) - a * sin(ry)
        return x + a, y + c, z + e

    loft(mat, [[point(a, c, e) for a, c in RECT] for e in (-d * 0.5, d * 0.5)], b)


def panel(mat, contour, thickness, bevel=0.003):
    loft(
        mat,
        [contour, [(x + thickness[0], y + thickness[1], z + thickness[2]) for x, y, z in contour]],
        bevel,
    )


def lathe(mat, x, y, profile, n=48, vertical=False, arc=(0, tau), b=0):
    # Closed revolved profile, used for the hollow annular nozzle hardware.
    n = max(8, int(n * (0.45 if lod else 1))) if arc[1] == tau else n
    m = len(profile)

    def p(depth, r, a):
        u, v = r * cos(a), r * sin(a)
        return (x + u, depth, y + v) if vertical else (x + u, y + v, depth)

    full = arc[1] == tau
    pts = [
        p(z, r, arc[0] + (arc[1] - arc[0]) * i / n) for i in range(n if full else n + 1) for z, r in profile
    ]
    faces = []
    for i in range(n):
        for j in range(m):
            u, v = i * m + j, i * m + (j + 1) % m
            faces.append((u, v, (v + m) % len(pts), (u + m) % len(pts)))
    if not full:
        faces.extend([tuple(range(m)), tuple(range(n * m, n * m + m))])
    part(mat, pts, faces, b)


def annulus(mat, x, y, z, inner, outer, depth, n=48, **kw):
    lathe(mat, x, y, [(z - depth, inner), (z - depth, outer), (z, outer), (z, inner)], n, **kw)


def chassis():
    # Black structural tub, front splitter, sill, and the long, tapering clamshell.
    swept(
        RUBBER,
        [
            (-3.45, 0, -0.106, 1.53, 0.042),
            (-3.26, 0, -0.135, 1.76, 0.112),
            (-1.78, 0, -0.19, 1.85, 0.18),
            (0.05, 0, -0.23, 1.64, 0.18),
            (1.6, 0, -0.176, 1.91, 0.236),
            (2.84, 0, -0.133, 1.62, 0.21),
            (3.036, 0, -0.15, 1.3, 0.157),
        ],
        CHAMFER,
        0.045,
    )
    body = [
        (-0.85, -1),
        (0.85, -1),
        (1, -0.04),
        (0.976, 0.58),
        (0.84, 0.9),
        (0.59, 0.98),
        (0, 1),
        (-0.59, 0.98),
        (-0.84, 0.9),
        (-0.976, 0.58),
        (-1, -0.04),
    ]
    swept(
        ALLOY,
        [
            (-3.38, 0, 0.006, 1.49, 0.117),
            (-3.1, 0, 0.026, 1.745, 0.165),
            (-2.23, 0, 0.053, 1.855, 0.247),
            (-1.65, 0, 0.076, 1.818, 0.28),
            (-0.18, 0, 0.093, 1.668, 0.33),
            (0.57, 0, 0.083, 1.685, 0.35),
            (1.46, 0, 0.075, 1.848, 0.39),
            (2.72, 0, 0.075, 1.69, 0.39),
            (3.016, 0, 0.099, 1.46, 0.354),
        ],
        body,
        0.027,
    )
    # Continuous glasshouse, lower weather strip, roof cap and rear sail panels.
    canopy = [
        (-1, -1),
        (1, -1),
        (0.968, -0.39),
        (0.795, 0.69),
        (0.703, 0.92),
        (0.49, 0.985),
        (0, 1),
        (-0.49, 0.985),
        (-0.703, 0.92),
        (-0.795, 0.69),
        (-0.968, -0.39),
    ]
    shell = [
        (-2.276, 0, 0.283, 1.16, 0.048),
        (-2.04, 0, 0.346, 1.255, 0.074),
        (-1.29, 0, 0.548, 1.296, 0.235),
        (-0.71, 0, 0.652, 1.278, 0.332),
        (-0.34, 0, 0.683, 1.265, 0.365),
        (0.52, 0, 0.688, 1.295, 0.362),
        (0.93, 0, 0.678, 1.313, 0.321),
        (1.303, 0, 0.635, 1.377, 0.271),
        (2.39, 0, 0.451, 1.412, 0.108),
        (2.706, 0, 0.428, 1.345, 0.052),
    ]
    swept(GLASS, shell, canopy, 0.022)
    swept(
        BASALT,
        [
            (-0.71, 0, 0.977, 0.84, 0.019),
            (-0.39, 0, 1.04, 0.893, 0.024),
            (0.41, 0, 1.049, 0.941, 0.024),
            (0.87, 0, 1.003, 0.974, 0.023),
        ],
        [(-1, -1), (1, -1), (0.91, 0.42), (0.67, 0.88), (0, 1), (-0.67, 0.88), (-0.91, 0.42)],
        0.012,
    )
    # Shallow, dark rear service window and three independent aerodynamic louvers.
    swept(RUBBER, [(1.18, 0, 0.918, 0.862, 0.049), (2.663, 0, 0.498, 1.073, 0.047)], CHAMFER, 0.012)
    for i in range(3):
        z = 1.4 + i * 0.411
        y = 0.938 - i * 0.117
        w = 0.843 + i * 0.066
        swept(
            BASALT,
            [
                (z - 0.067, 0, y + 0.024, w - 0.04, 0.022),
                (z + 0.182, 0, y + 0.015, w, 0.035),
                (z + 0.238, 0, y + 0.002, w, 0.022),
            ],
            CHAMFER,
            0.011,
        )
        if not lod:
            box(STEEL, 0, y + 0.031, z + 0.236, 1.83 * w, 0.007, 0.012, 0.002)
            for s in (-1, 1):
                box(STEEL, s * (w - 0.087), y - 0.048, z + 0.145, 0.051, 0.101, 0.092, 0.008)
    for s in (-1, 1):
        # Tapered silver C pillars curve out over the engine bay.
        arch = [(-1, -1), (1, -1), (0.82, -0.15), (-0.45, 0.96), (-1, 1)]
        swept(
            ALLOY,
            [
                (0.396, s * 1.126, 0.666, s * 0.18, 0.304),
                (0.916, s * 1.136, 0.686, s * 0.205, 0.306),
                (1.22, s * 1.177, 0.67, s * 0.234, 0.287),
                (1.85, s * 1.24, 0.576, s * 0.228, 0.188),
                (2.42, s * 1.28, 0.465, s * 0.206, 0.125),
                (2.73, s * 1.25, 0.408, s * 0.168, 0.067),
            ],
            arch,
            0.021,
        )
        swept(
            CHROME,
            [
                (1.07, s * 0.908, 0.975, 0.013, 0.012),
                (1.7, s * 0.989, 0.809, 0.014, 0.018),
                (2.686, s * 1.094, 0.508, 0.013, 0.009),
            ],
            RECT,
            0.005,
        )
        # A pillars and the thin chrome belt tracing the windows.
        swept(
            BASALT,
            [
                (-2.203, s * 1.075, 0.345, 0.056, 0.021),
                (-1.32, s * 0.959, 0.758, 0.05, 0.024),
                (-0.717, s * 0.868, 0.973, 0.047, 0.03),
                (-0.3, s * 0.873, 1.031, 0.055, 0.034),
                (0.42, s * 0.92, 1.032, 0.052, 0.023),
                (0.83, s * 0.959, 0.988, 0.047, 0.031),
            ],
            CHAMFER,
            0.011,
        )
        swept(
            RUBBER,
            [
                (-2.218, s * 1.152, 0.325, 0.025, 0.02),
                (-1.514, s * 1.288, 0.362, 0.024, 0.021),
                (-0.48, s * 1.275, 0.423, 0.023, 0.024),
                (0.52, s * 1.302, 0.44, 0.021, 0.022),
            ],
            RECT,
            0.009,
        )
        # Door blades and the deep side intake ducts.
        swept(
            BASALT,
            [
                (-2.39, s * 1.767, 0.008, s * 0.099, 0.146),
                (-1.66, s * 1.803, 0.002, s * 0.154, 0.262),
                (-0.33, s * 1.737, -0.013, s * 0.15, 0.265),
                (0.57, s * 1.767, 0.007, s * 0.1, 0.237),
            ],
            CHAMFER,
            0.025,
        )
        swept(
            ALLOY,
            [
                (-1.82, s * 1.757, 0.241, s * 0.134, 0.057),
                (-0.41, s * 1.626, 0.2, s * 0.232, 0.155),
                (0.318, s * 1.611, 0.21, s * 0.169, 0.183),
            ],
            CHAMFER,
            0.028,
        )
        swept(
            STEEL,
            [
                (-2.09, s * 1.83, -0.239, 0.057, 0.063),
                (-1.3, s * 1.84, -0.323, 0.104, 0.074),
                (0.696, s * 1.85, -0.327, 0.13, 0.084),
                (1.35, s * 1.926, -0.291, 0.07, 0.092),
            ],
            CHAMFER,
            0.019,
        )
        box(MESH, s * 1.915, -0.015, -1.23, 0.053, 0.428, 0.85, 0.025, rx=0.27, ry=-s * 0.036)
        for k in range(4):
            box(
                STEEL,
                s * 1.954,
                -0.192 + k * 0.102,
                -1.19 - k * 0.036,
                0.045,
                0.024,
                0.791,
                0.007,
                rz=-s * 0.27,
            )
        if not lod:
            box(ORANGE, s * 1.952, -0.268, -0.421, 0.028, 0.023, 1.86, 0.006)
            box(AMBER, s * 1.958, 0.014, -1.851, 0.024, 0.04, 0.205, 0.003)
            box(BASALT, s * 1.361, 0.444, -1.247, 0.273, 0.058, 0.099, 0.022)
            box(STEEL, s * 1.578, 0.476, -1.21, 0.25, 0.082, 0.226, 0.038)
            box(GLASS, s * 1.595, 0.482, -1.091, 0.161, 0.044, 0.021, 0.008)
            box(HEAD, s * 1.68, 0.481, -1.227, 0.061, 0.022, 0.118, 0.008)
            for k in range(6):
                box(RUBBER, s * (1.297 - k * 0.038), 0.465, 2.857, 0.017, 0.024, 0.121, 0.005)


def nacelle(s):
    # Machined rings are centred at x=±1.746 m and align with the vector jets.
    x = s * 1.746
    y = 0.04
    oval = [(cos(a * tau / 20), sin(a * tau / 20)) for a in range(20)]
    swept(
        STEEL,
        [
            (0.10, s * 1.724, 0.013, 0.21, 0.23),
            (0.76, x, 0.004, 0.326, 0.344),
            (1.84, x, 0.034, 0.447, 0.441),
            (2.704, x, y, 0.432, 0.426),
            (2.972, x, y, 0.42, 0.42),
        ],
        oval,
        0.02,
    )
    # The cast fairing. Cut away a narrow band at the exhaust to expose the metal.
    shape = [
        (-1, -0.38),
        (-0.83, -0.93),
        (-0.29, -1),
        (0.42, -0.95),
        (0.97, -0.45),
        (1, -0.12),
        (0.985, 0.31),
        (0.768, 0.723),
        (0.411, 0.945),
        (0.02, 1),
        (-0.4, 0.91),
        (-0.91, 0.598),
    ]
    swept(
        ALLOY,
        [
            (-0.095, s * 1.659, 0.021, s * 0.196, 0.254),
            (0.41, s * 1.681, 0.019, s * 0.335, 0.334),
            (0.94, s * 1.738, 0.027, s * 0.422, 0.418),
            (1.72, s * 1.752, 0.037, s * 0.472, 0.484),
            (2.31, s * 1.753, 0.041, s * 0.475, 0.483),
            (2.871, x, y, s * 0.45, 0.45),
        ],
        shape,
        0.025,
    )
    swept(
        BASALT,
        [
            (0.903, s * 1.658, 0.351, s * 0.21, 0.086),
            (1.256, s * 1.694, 0.426, s * 0.257, 0.075),
            (1.87, s * 1.712, 0.473, s * 0.271, 0.067),
            (2.334, s * 1.726, 0.44, s * 0.255, 0.093),
        ],
        [(-1, -1), (1, -1), (0.84, 0.34), (0.41, 0.89), (-0.07, 1), (-0.6, 0.81), (-1, 0.52)],
        0.009,
    )
    # Main rear collar and segmented blue ion chamber.
    lathe(
        STEEL,
        x,
        y,
        [
            (2.82, 0.38),
            (2.836, 0.45),
            (2.91, 0.452),
            (2.926, 0.436),
            (3.094, 0.423),
            (3.125, 0.395),
            (3.126, 0.368),
            (3.079, 0.346),
            (2.94, 0.343),
        ],
    )
    annulus(RUBBER, x, y, 3.015, 0.035, 0.352, 0.057)
    annulus(CHROME, x, y, 3.106, 0.394, 0.406, 0.067)
    annulus(CHROME, x, y, 3.091, 0.331, 0.35, 0.056)
    if lod:
        annulus(ION, x, y, 3.077, 0.266, 0.319, 0.035, 28)
    else:
        annulus(RUBBER, x, y, 2.978, 0.421, 0.447, 0.041)
        annulus(CHROME, x, y, 2.912, 0.439, 0.456, 0.014)
        annulus(CHROME, x, y, 3.071, 0.422, 0.433, 0.009)
        annulus(COPPER, x, y, 3.052, 0.32, 0.334, 0.021)
        annulus(FAN, x, y, 3.045, 0.261, 0.322, 0.03)
        for k in range(48):
            a = k * tau / 48
            annulus(ION, x, y, 3.064, 0.264, 0.316, 0.025, 2, arc=(a, a + 0.093))
        for k in range(24):
            a = k * tau / 24
            lathe(
                FAN,
                x,
                y,
                [(3.019, 0.111), (3.018, 0.251), (3.058, 0.257), (3.118, 0.113)],
                3,
                arc=(a + 0.011, a + 0.158),
            )
            if k % 2 == 0:
                u, v = x + 0.381 * cos(a), y + 0.381 * sin(a)
                annulus(CHROME, u, v, 3.133, 0.008, 0.015, 0.013, 8)
                box(STEEL, x + 0.442 * cos(a), y + 0.442 * sin(a), 2.991, 0.015, 0.055, 0.089, 0.003, rz=a)
        annulus(STEEL, x, y, 3.074, 0.243, 0.263, 0.035)
        annulus(CHROME, x, y, 3.088, 0.239, 0.242, 0.067)
        annulus(COPPER, x, y, 3.105, 0.141, 0.15, 0.043)
        annulus(CORE, x, y, 3.165, 0.091, 0.106, 0.017)
        # Paint stencil panel, stripe, exposed fasteners and ribbed heat sinks.
        box(BADGE, x, 0.547, 1.782, 0.316, 0.008, 0.174, 0.001, rx=-0.042)
        panel(
            ORANGE,
            [
                (s * 1.575, 0.529, 2.102),
                (s * 1.809, 0.541, 2.102),
                (s * 1.783, 0.535, 2.171),
                (s * 1.623, 0.484, 2.66),
            ],
            (0, 0.006, 0),
            0.001,
        )
        for k in range(4):
            box(
                STEEL, s * (2.076 + k * 0.013), 0.036, 0.63 + k * 0.06, 0.018, 0.291, 0.033, 0.004, rx=0.365
            )
            box(
                AMBER,
                s * (2.202 - k * 0.003),
                0.014,
                1.32 + k * 0.07,
                0.015,
                0.076,
                0.027,
                0.002,
                rx=-0.317,
            )
        for k in range(7):
            box(RUBBER, s * 1.656, 0.397, 0.618 + k * 0.041, 0.275, 0.023, 0.021, 0.005, rx=-0.13)
        swept(
            RUBBER,
            [
                (0.287, s * 1.958, 0.013, 0.014, 0.025),
                (0.99, s * 2.166, 0.021, 0.012, 0.02),
                (1.72, s * 2.219, 0.027, 0.011, 0.021),
                (2.86, s * 2.19, 0.037, 0.008, 0.017),
            ],
            RECT,
            0.005,
        )
    lathe(
        CHROME,
        x,
        y,
        [(3.028, 0.051), (3.039, 0.123), (3.106, 0.128), (3.174, 0.081), (3.18, 0.065), (3.157, 0.054)],
        32,
    )
    annulus(RUBBER, x, y, 3.162, 0.01, 0.062, 0.025, 24)
    annulus(CORE, x, y, 3.169, 0.01, 0.041, 0.018, 24)


def rear():
    # Brake light lens, rub strip, recessed registration and the rear diffuser.
    swept(
        BASALT,
        [(2.888, 0, 0.074, 1.446, 0.353), (3.058, 0, 0.074, 1.416, 0.354)],
        [(-0.793, -1), (0.793, -1), (0.972, 0.38), (1, 1), (-1, 1), (-0.972, 0.38)],
        0.019,
    )
    box(RUBY, 0, 0.316, 3.061, 2.799, 0.142, 0.054, 0.017)
    box(STOP, 0, 0.323, 3.095, 2.704, 0.033, 0.024, 0.009)
    box(STEEL, 0, 0.431, 2.997, 2.85, 0.042, 0.183, 0.013)
    box(MESH, 0, 0.091, 3.063, 2.219, 0.223, 0.026, 0.008)
    box(STEEL, 0, 0.012, 3.079, 0.934, 0.394, 0.03, 0.027)
    box(CHROME, 0, 0.034, 3.097, 0.704, 0.199, 0.043, 0.012)
    box(PLATE, 0, 0.034, 3.121, 0.677, 0.174, 0.011, 0.004)
    for s in (-1, 1):
        if not lod:
            box(HEAD, s * 0.186, 0.146, 3.13, 0.098, 0.012, 0.042, 0.003)
            box(STOP, s * 1.334, 0.32, 3.096, 0.049, 0.048, 0.019, 0.005)
            box(RUBY, s * 0.872, 0.298, 3.089, 0.95, 0.012, 0.008, 0.003)
            for x in [0.315, 1.154]:
                annulus(CHROME, s * x, 0.034, 3.13, 0.004, 0.008, 0.012, 8)
        # Secondary radiator inlets and bumper.
        box(STEEL, s * 0.898, -0.077, 3.093, 0.622, 0.058, 0.081, 0.013)
        box(ORANGE, s * 0.908, -0.057, 3.134, 0.535, 0.019, 0.01, 0.004)
        box(BASALT, s * 0.562, -0.138, 3.092, 0.194, 0.071, 0.074, 0.009, rz=s * 0.88)
        box(BASALT, s * 1.251, -0.203, 3.041, 0.41, 0.068, 0.106, 0.009, rz=-s * 0.835)
    swept(
        RUBBER,
        [(2.41, 0, -0.331, 1.549, 0.106), (3.069, 0, -0.366, 1.418, 0.055)],
        [(-1, -1), (1, -1), (0.8, 1), (-0.8, 1)],
        0.014,
    )
    for i in range(-4, 5):
        h = 0.174 if abs(i) < 3 else 0.266
        panel(
            STEEL,
            [
                (i * 0.264, -0.12, 2.7),
                (i * 0.264, -0.16, 3.068),
                (i * 0.278, -0.32 - h, 3.213),
                (i * 0.278, -0.389, 2.383),
            ],
            (0.029, 0, 0),
            0.006,
        )
    if not lod:
        for i in range(-10, 11):
            box(STEEL, i * 0.092, -0.325, 2.961, 0.014, 0.159, 0.217, 0.002, rx=0.42)


def prow():
    swept(
        BASALT,
        [
            (-3.48, 0, -0.142, 1.541, 0.03),
            (-3.316, 0, -0.217, 1.601, 0.041),
            (-2.504, 0, -0.292, 1.851, 0.053),
        ],
        CHAMFER,
        0.02,
    )
    swept(BASALT, [(-3.432, 0, 0.014, 1.498, 0.107), (-3.291, 0, 0.026, 1.631, 0.114)], CHAMFER, 0.025)
    box(MESH, 0, -0.084, -3.411, 2.807, 0.187, 0.041, 0.012)
    for s in (-1, 1):
        swept(
            ALLOY,
            [
                (-3.396, s * 1.332, 0.042, s * 0.283, 0.104),
                (-3.121, s * 1.434, 0.062, s * 0.39, 0.168),
                (-2.352, s * 1.533, 0.09, s * 0.418, 0.237),
                (-1.75, s * 1.519, 0.094, s * 0.398, 0.253),
                (-1.418, s * 1.56, 0.128, s * 0.33, 0.235),
            ],
            CHAMFER,
            0.029,
        )
        swept(
            BASALT,
            [(-3.454, s * 1.119, 0.061, 0.469, 0.074), (-3.262, s * 1.166, 0.083, 0.526, 0.082)],
            CHAMFER,
            0.012,
        )
        box(HEAD, s * 1.116, 0.069, -3.459, 0.806, 0.026, 0.021, 0.004)
        box(HEAD, s * 1.424, 0.033, -3.459, 0.192, 0.019, 0.019, 0.003)
        box(AMBER, s * 1.56, 0.054, -3.453, 0.047, 0.045, 0.026, 0.005)
        box(STEEL, s * 0.704, -0.102, -3.395, 0.064, 0.272, 0.091, 0.012, rz=-s * 0.273)
        if not lod:
            box(BASALT, s * 1.536, 0.319, -2.324, 0.335, 0.043, 0.59, 0.018, rx=-0.121)
            for j in range(6):
                box(
                    STEEL,
                    s * 1.541,
                    0.346 + j * 0.007,
                    -2.498 + j * 0.069,
                    0.298,
                    0.029,
                    0.041,
                    0.005,
                    rx=0.308,
                )
            swept(
                RUBBER,
                [
                    (-3.344, s * 1.078, 0.151, 0.009, 0.014),
                    (-2.911, s * 1.169, 0.229, 0.011, 0.011),
                    (-2.154, s * 1.25, 0.335, 0.011, 0.011),
                ],
                RECT,
                0.002,
            )
            for k in range(4):
                box(CHROME, s * (0.791 + k * 0.18), 0.036, -3.456, 0.008, 0.024, 0.014, 0.002)


def underframe():
    # Four vector-lift pods sit proud of the lowest point of the tub.
    # Split the rotor faces from their cages to drive them independently.
    for s in (-1, 1):
        for z in (-2.217, 1.713):
            x = s * 1.173
            annulus(STEEL, x, z, -0.459, 0.314, 0.499, -0.213, 40, vertical=True)
            annulus(ION, x, z, -0.467, 0.392, 0.418, -0.046, 40, vertical=True)
            if lod:
                continue
            annulus(RUBBER, x, z, -0.449, 0.019, 0.364, -0.078, 36, vertical=True)
            annulus(CHROME, x, z, -0.469, 0.464, 0.481, -0.023, 36, vertical=True)
            annulus(CHROME, x, z, -0.477, 0.349, 0.365, -0.028, 36, vertical=True)
            annulus(COPPER, x, z, -0.489, 0.078, 0.115, -0.047, 20, vertical=True)
            annulus(CHROME, x, z, -0.502, 0.009, 0.071, -0.034, 20, vertical=True)
            for k in range(12):
                annulus(
                    ROTOR,
                    x,
                    z,
                    -0.477,
                    0.108,
                    0.334,
                    -0.015,
                    3,
                    arc=(k * tau / 12, k * tau / 12 + 0.31),
                    vertical=True,
                )
            for k in range(6):
                a = k * tau / 6
                box(BASALT, x + 0.237 * cos(a), -0.496, z + 0.237 * sin(a), 0.302, 0.018, 0.021, 0, ry=-a)
                annulus(
                    CHROME,
                    x + 0.439 * cos(a),
                    z + 0.439 * sin(a),
                    -0.466,
                    0.003,
                    0.013,
                    -0.012,
                    6,
                    vertical=True,
                )
            box(STEEL, x, -0.246, z, 0.68, 0.318, 0.71, 0.038)
    if lod:
        return
    # Central power bus, sealed inspection covers and thermal vanes.
    swept(
        STEEL,
        [
            (-3.008, 0, -0.183, 0.661, 0.068),
            (-2.307, 0, -0.307, 0.762, 0.093),
            (-1.453, 0, -0.371, 0.816, 0.086),
            (1.389, 0, -0.369, 0.814, 0.094),
            (2.611, 0, -0.346, 0.671, 0.075),
        ],
        CHAMFER,
        0.024,
    )
    for k in range(5):
        z = -1.693 + 0.792 * k
        box(BASALT, 0, -0.457, z, 1.14, 0.033, 0.753, 0.016)
        box(STEEL, 0, -0.474, z, 0.312, 0.023, 0.341, 0)
        for s in (-1, 1):
            box(STEEL, s * 0.454, -0.476, z, 0.052, 0.025, 0.594, 0.005)
            box(ORANGE, s * 0.349, -0.479, z - 0.216, 0.131, 0.011, 0.05, 0)
    for s in (-1, 1):
        box(RUBBER, s * 1.124, -0.391, -0.227, 0.77, 0.1, 2.77, 0.029)
        for a in range(10):
            box(STEEL, s * 1.144, -0.449, -1.066 + 0.181 * a, 0.457, 0.053, 0.069, 0.004, rx=0.34)
        for k in range(3):
            box(
                COPPER if k == 1 else STEEL,
                s * (0.617 + 0.068 * k),
                -0.449,
                0.091,
                0.043,
                0.039,
                3.862,
                0.012,
            )
        box(AMBER, s * 1.447, -0.457, -0.442, 0.025, 0.014, 0.61, 0)
        box(HEAD, s * 0.331, -0.358, -2.841, 0.29, 0.013, 0.034, 0)


def cockpit():
    # Self-driving two-seat cabin. All its elements are true geometry, seen
    # through the laminated canopy from the front and both sides.
    box(COCKPIT, 0, 0.444, -0.12, 2.139, 0.093, 2.408, 0.034)
    box(BASALT, 0, 0.503, -1.178, 2.006, 0.103, 0.38, 0.034, rx=0.078)
    box(STEEL, 0, 0.499, -0.14, 0.279, 0.143, 1.519, 0.024)
    box(GLASS, 0, 0.589, -0.432, 0.236, 0.086, 0.416, 0.012, rx=0.23)
    box(DASH, 0, 0.646, -0.432, 0.204, 0.014, 0.31, 0, rx=0.23)
    box(COCKPIT, 0, 0.561, 0.8, 2.033, 0.279, 0.249, 0.022)
    for s in (-1, 1):
        x = s * 0.532
        box(COCKPIT, x, 0.562, -0.121, 0.674, 0.141, 0.682, 0.043)
        box(COCKPIT, x, 0.709, 0.226, 0.669, 0.387, 0.152, 0.058, rx=0.205)
        box(BASALT, x, 0.913, 0.256, 0.373, 0.151, 0.142, 0.037, rx=0.146)
        box(ORANGE, x, 0.945, 0.18, 0.351, 0.012, 0.014, 0, rx=0.146)
        box(COCKPIT, s * 1.021, 0.535, -0.209, 0.103, 0.132, 1.164, 0.018)
        box(DASH, s * 1.022, 0.606, -0.291, 0.029, 0.007, 0.963, 0)
        for side in (-1, 1):
            box(ORANGE, x + side * 0.263, 0.701, 0.131, 0.015, 0.326, 0.012, 0, rx=0.205)
            box(COCKPIT, x + side * 0.305, 0.656, 0.049, 0.097, 0.325, 0.216, 0.026, rx=0.242)
        for k in range(3):
            box(BASALT, x, 0.62 + k * 0.061, 0.122 + k * 0.014, 0.439, 0.018, 0.033, 0)
        box(BASALT, x, 0.582, -1.074, 0.607, 0.121, 0.056, 0.017, rx=0.254)
        for k in range(7):
            box(DASH, x + (k - 3) * 0.07, 0.59, -1.032, 0.053, 0.012 + 0.004 * (k % 4), 0.008, 0)


def coachwork():
    for s in (-1, 1):
        # Exposed latches, service cover seams and serial numbers.
        box(BASALT, s * 1.746, 0.547, 1.5, 0.319, 0.007, 0.035, 0, rx=-0.042)
        box(ORANGE, s * 1.746, 0.554, 1.5, 0.139, 0.009, 0.027, 0, rx=-0.042)
        box(STEEL, s * 1.721, 0.511, 2.395, 0.233, 0.015, 0.031, 0, rx=0.075)
        box(BASALT, s * 1.622, 0.416, 0.574, 0.38, 0.024, 0.044, 0.005)
        box(ORANGE, s * 1.612, 0.431, 0.575, 0.161, 0.019, 0.039, 0)
        for i in range(3):
            box(STEEL, s * (1.053 + i * 0.062), 0.449, 2.828, 0.018, 0.031, 0.13, 0, rx=0.085)
        for z, y in ((-0.336, 0.377), (0.08, 0.38)):
            box(RUBBER, s * 1.735, y, z, 0.139, 0.021, 0.019, 0, rz=-s * 0.443)
        box(BASALT, s * 1.291, 0.393, -1.389, 0.042, 0.026, 0.172, 0.003)
        box(STEEL, s * 1.157, 0.092, 3.097, 0.037, 0.223, 0.021, 0.005)
        for k in range(2):
            box(STEEL, s * (0.902 + 0.098 * k), 0.092, 3.087, 0.015, 0.234, 0.013, 0.003)
        box(AMBER, s * 1.238, -0.04, 3.108, 0.049, 0.024, 0.015, 0.002)
        for k in range(4):
            box(BASALT, s * (1.636 - 0.043 * k), 0.281, -2.67, 0.019, 0.024, 0.077, 0, rx=-0.126)
        box(STEEL, s * 0.56, 0.129, -3.284, 0.026, 0.02, 0.181, 0, rx=-0.141)
        # Exposed carbon fibre section of the front bumper.
        box(CHROME, s * 0.942, -0.13, -3.443, 0.517, 0.013, 0.022, 0)
        box(ORANGE, s * 1.487, -0.124, -3.447, 0.099, 0.022, 0.03, 0.004)
        box(CHROME, s * 1.06, 0.512, -1.777, 0.063, 0.029, 0.19, 0.004, rx=-0.412)
        # Segmented grille and orange positioning light below the headlamps.
        for k in range(10):
            box(STEEL, s * (0.1 + k * 0.132), -0.06, -3.436, 0.012, 0.12, 0.021, 0, rz=-s * 0.13)
    for k in range(3):
        box(ORANGE, (k - 1) * 0.059, 0.192, -3.084, 0.034, 0.01, 0.111, 0, rx=-0.097, ry=0.41)


def bake(samples):
    if not samples:
        return [255] * len(V)
    # Cosine-weighted hemisphere, double-sided blockers, short-range falloff.
    tree = BVHTree.FromPolygons(V, F, all_triangles=True)
    rays = []
    for j in range(samples):
        r = sqrt((j + 0.5) / samples)
        a = j * 2.39996323
        rays.append((cos(a) * r, sin(a) * r, sqrt(1 - r * r)))
    values = []
    for v, n in zip(V, N):
        t = n.orthogonal().normalized()
        b = n.cross(t)
        start = v + n * 0.0028
        occ = 0
        for a, beta, c in rays:
            dist = tree.ray_cast(start, t * a + b * beta + n * c, 0.55)[3]
            if dist is not None:
                occ += 1 - dist / 0.55
        values.append(round(255 * max(0.16, 1 - 0.94 * occ / samples)))
    return values


def export(name, samples):
    ao = bake(samples)
    data = bytearray(pack("<4sII", b"KST1", len(V), len(F) * 3))
    for v, n, m, oc in zip(V, N, M, ao):
        data += pack("<hhhbbbBBB", *(round(p * 8000) for p in v), *(round(p * 127) for p in n), m, oc, 0)
    fmt = "<HHH" if len(V) < 65536 else "<III"
    for face in F:
        data += pack(fmt, *face)
    data = gzip.compress(data, compresslevel=7, mtime=0)
    (OUT / name).write_bytes(data)
    print(f"{name} {len(V)} vertices, {len(F)} triangles, {len(data)} bytes")


for lod in [1, 0]:
    V.clear()
    N.clear()
    F.clear()
    M.clear()
    begin = time.monotonic()
    chassis()
    for side in (-1, 1):
        nacelle(side)
    rear()
    prow()
    underframe()
    if not lod:
        cockpit()
        coachwork()
    export("courier.bin" if lod else "kestrel.bin", 0 if lod else int(os.getenv("AO_SAMPLES", "64")))
    print(f"{time.monotonic() - begin:.1f} seconds")
