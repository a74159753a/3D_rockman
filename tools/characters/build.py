"""Run with Blender 4.3 in background mode. Dimensions in the drawing space
are converted to metres once, at mesh/armature creation. X right, Y down,
Z towards the viewer, the origin on the centreline at the top of the sheet.
"""

import sys
from pathlib import Path
from math import tanh, pi, sin, cos, exp, radians, copysign, sqrt
from collections import defaultdict
import random
import bpy
import bmesh
from mathutils import Vector as V, Quaternion, Matrix

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "art/characters"
OUT.mkdir(parents=True, exist_ok=True)
TAU = 2 * pi
X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))


def point(p):
    return V((p[0], -p[2], floor - p[1])) * scale


def material(label, color, metal, rough, image=None, light=0):
    m = bpy.data.materials.new(label)
    m.use_nodes = True
    m.diffuse_color = (*color, 1)
    shader = m.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = m.diffuse_color
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = rough
    if image:
        node = m.node_tree.nodes.new("ShaderNodeTexImage")
        node.location = (-420, 240)
        node.image = bpy.data.images.load(str(image), check_existing=True)
        m.node_tree.links.new(node.outputs[0], shader.inputs["Base Color"])
    if light:
        shader.inputs["Emission Color"].default_value = m.diffuse_color
        shader.inputs["Emission Strength"].default_value = light
    return m


def palette():
    global paint, metal, steel, dark, cloth, trim, signal, hot, white, skin, face, atlas, hair, hair2, sole, scar, black
    paint = material(
        "Ceramic enamel", [(0.036, 0.089, 0.24), (0.24, 0.033, 0.037), (0.36, 0.025, 0.031)][k], 0.42, 0.46
    )
    black = material("Carbon armour", (0.036, 0.039, 0.052), 0.46, 0.39)
    metal = material("Titanium", (0.20, 0.22, 0.25), 0.83, 0.34)
    steel = material("Machined edge", (0.54, 0.54, 0.53), 0.85, 0.24)
    dark = material("Black oxide", (0.023, 0.028, 0.04), 0.71, 0.32)
    cloth = material("Ballistic weave", (0.021, 0.019, 0.025), 0.03, 0.82)
    sole = material("Elastomer", (0.011, 0.013, 0.017), 0.08, 0.63)
    trim = material("Brass", (0.62, 0.356, 0.15), 0.78, 0.32) if k == 1 else steel
    white = material("Porcelain", (0.87, 0.85, 0.77), 0.24, 0.41)
    signal = material("Power", [(0.001, 0.37, 1), (0.0, 0.48, 0.17), (1, 0.034, 0.012)][k], 0.12, 0.23, light=2)
    hot = material("Core", (0.61, 1, 0.88), 0, 0.24, light=4)
    skin = material("Skin", [(0.45, 0.22, 0.14), (0.53, 0.255, 0.146), (0.39, 0.177, 0.10)][k], 0.0, 0.61)
    face = material("Face", (1, 1, 1), 0, 0.65, ROOT / "public/faces.jpg")
    scar = material("Scarlet", (0.56, 0.008, 0.013), 0.4, 0.22)
    atlas = material(
        "Finish / " + name, (1, 1, 1), 0.29 if k != 2 else 0.14, 0.48, ROOT / "docs/concepts" / f"{name}.png"
    )
    hair = material("Roots", [(0.012, 0.008, 0.007), (0.076, 0.013, 0.007), (0.25, 0.24, 0.225)][k], 0.02, 0.65)
    hair2 = material("Strands", [(0.037, 0.022, 0.017), (0.18, 0.046, 0.018), (0.58, 0.556, 0.5)][k], 0.08, 0.55)


# Each region keeps its own mesh in Blender. Rigid parts carry exactly one
# joint weight; the flexible suit blends between adjacent joints.
def region(label):
    global verts, faces, uvs, weights, mats, part
    part = label
    verts = []
    faces = []
    uvs = []
    weights = defaultdict(list)
    mats = []


def vertex(p, bone, uv=(0, 0)):
    i = len(verts)
    verts.append(point(p))
    uvs.append(uv)
    if isinstance(bone, str):
        weights[bone, 1.0].append(i)
    else:
        for b, w in bone:
            if w > 0:
                weights[b, round(w, 5)].append(i)
    return i


def polygon(ids, m, smooth=True, uv=None):
    if m not in mats:
        mats.append(m)
    faces.append((ids, mats.index(m), smooth, uv))


def finish():
    if part in ("Expression", "Head"):
        # Seat the whole assembly just forward of the neck pivot. Apply the
        # fit in bind space with the dental arch 8 mm ahead of the liner.
        for p in verts:
            p.y -= (10 if part == "Expression" else 6) * scale
            p.z += ((floor - 68) * scale - p.z) * .075
    data = bpy.data.meshes.new(part)
    data.from_pydata(verts, [], [f[0] for f in faces])
    for m in mats:
        data.materials.append(m)
    layer = data.uv_layers.new(name="UVMap")
    for poly, (_, idx, smooth, uv) in zip(data.polygons, faces):
        poly.material_index = idx
        poly.use_smooth = smooth
        if uv is not None or mats[idx] in (face, atlas):
            for li, t in zip(poly.loop_indices, uv or [uvs[j] for j in poly.vertices]):
                layer.data[li].uv = t
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(data)
    bm.free()
    data.update()
    obj = bpy.data.objects.new(name + " / " + part, data)
    bpy.context.collection.objects.link(obj)
    obj.parent = rig
    for (label, w), indices in weights.items():
        group = obj.vertex_groups.get(label) or obj.vertex_groups.new(name=label)
        group.add(indices, w, "REPLACE")
    obj.modifiers.new("Armature", "ARMATURE").object = rig
    return obj


def bridge(rings, m, n, close=True, caps=True, smooth=True):
    for i, (a, b) in enumerate(zip(rings, rings[1:])):
        for j in range(n if close else n - 1):
            h = (j + 1) % n
            polygon([a[j], b[j], b[h], a[h]], m(i, j) if callable(m) else m, smooth)
    if caps:
        cap = dark if callable(m) else m
        polygon(rings[0], cap, False)
        polygon(rings[-1], cap, False)


def basis(axis):
    axis = V(axis).normalized()
    u = axis.cross(Z if abs(axis.z) < 0.91 else Y).normalized()
    return u, axis.cross(u)


def shaft(b, m, p, q, r, end=None, n=16, bevel=0.1):
    p = V(p)
    q = V(q)
    u, v = basis(q - p)
    if end is None:
        end = r
    t = min(bevel * min(r, end), (q - p).length * 0.24)
    f = t / (q - p).length
    rings = []
    for pos, rad in ([(0, r - t), (f, r), (1 - f, end), (1, end - t)] if t else [(0, r), (1, end)]):
        rings.append(
            [vertex(p.lerp(q, pos) + rad * (u * sin(j * TAU / n) + v * cos(j * TAU / n)), b) for j in range(n)]
        )
    bridge(rings, m, n)


def tube(b, m, points, r=1, n=8):
    points = list(map(V, points))
    rings = []
    u = basis(points[1] - points[0])[0]
    for i, p in enumerate(points):
        tangent = (points[min(len(points) - 1, i + 1)] - points[max(0, i - 1)]).normalized()
        v = tangent.cross(u).normalized()
        u = v.cross(tangent).normalized()
        rad = r[i] if isinstance(r, list) else r
        rings.append([vertex(p + (u * cos(a * TAU / n) + v * sin(a * TAU / n)) * rad, b) for a in range(n)])
    bridge(rings, m, n)


def box(b, m, c, d, bevel=1, orient=None):
    axes = orient if orient is not None else Matrix.Identity(3)
    x, y, z = V(d) * 0.5
    t = min(x * 0.48, y * 0.48, z * 0.48, bevel)
    rings = []
    for dz, h in [(-z, t), (-z + t, 0), (z - t, 0), (z, t)]:
        a = x - h
        w = y - h
        row = [
            (a - t, w),
            (-a + t, w),
            (-a, w - t),
            (-a, -w + t),
            (-a + t, -w),
            (a - t, -w),
            (a, -w + t),
            (a, w - t),
        ]
        rings.append([vertex(V(c) + axes @ V((dx, dy, dz)), b) for dx, dy in row])
    bridge(rings, m, 8, smooth=False)


def ball(b, m, c, r, n=16, h=9):
    rings = []
    for i in range(h + 1):
        a = (i / h - 0.5) * (pi - 0.025)
        rings.append(
            [
                vertex(
                    V(c) + V((r[0] * sin(j * TAU / n) * cos(a), r[1] * sin(a), r[2] * cos(j * TAU / n) * cos(a))),
                    b,
                )
                for j in range(n)
            ]
        )
    bridge(rings, m, n)


def signed(x, p):
    return copysign(abs(x) ** p, x)


def hull(b, m, rows, n=24, power=1, uv=None):
    # A row describes height, two radii, lateral and forward offsets.
    # Optional UV tuples locate the front/back centre and sampled halfwidth.
    rings = []
    for i, row in enumerate(rows):
        y, w, d, x, z = row
        joint = b(y) if callable(b) else b
        rings.append(
            [
                vertex(
                    (x + w * signed(sin(j * TAU / n), power), y, z + d * signed(cos(j * TAU / n), power)), joint
                )
                for j in range(n)
            ]
        )
    if uv is None:
        bridge(rings, m, n)
        return
    for i in range(len(rows) - 1):
        for j in range(n):
            back = cos((j + 0.5) * TAU / n) < 0
            ids = []
            coords = []
            for h, l in [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]:
                ids.append(rings[h][l % n])
                cx, bx, w, *opts = uv[h]
                off = signed(sin(l * TAU / n), power) * w
                px = bx - off if back else cx + off
                py = opts[0] if opts else rows[h][0]
                coords.append((px / 1536, 1 - py / 1024))
            polygon(ids, m, True, coords)
    for r in (rings[0], rings[-1]):
        polygon(r, dark, False)


def plate(b, m, rows, center, arc, n=14, edging=None):
    # Variable-thickness convex armour segments with independent border trim.
    bands = []
    borders = [[], []]
    for y, w, d, x, z, *options in rows:
        sweep, drop = (options + [1, 0])[:2]
        row = []
        outer = []
        for j in range(n + 1):
            u = 2 * j / n - 1
            a = center + arc * u * sweep
            p = V((x + w * sin(a), y + drop * abs(u), z + d * cos(a)))
            outer.append(p)
            row.append(vertex(p, b))
        for p in reversed(outer):
            row.append(vertex(V((x, p.y, z)).lerp(p, 0.9), b))
        bands.append(row)
        borders[0].append(outer[0])
        borders[1].append(outer[-1])
    bridge(bands, m, 2 * n + 2)
    if edging:
        for path in borders:
            tube(b, edging, path, 1.2)
        tube(b, edging, outer, 1.3)


def blend(y, b1, b2, center, r):
    w = max(0, min(1, (y - center + r) / (2 * r)))
    return [(b1, 1 - w), (b2, w)]


def skeleton():
    global rig, rest
    data = bpy.data.armatures.new(name + " • Skeleton")
    rig = bpy.data.objects.new(name.upper(), data)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")

    def joint(label, a, b, parent=None):
        bone = data.edit_bones.new(label)
        bone.head = point(a)
        bone.tail = point(b)
        if parent:
            bone.parent = data.edit_bones[parent]
        bone.align_roll(V((0, -1, 0)) if abs(b[1] - a[1]) > 3 else V((0, 0, 1)))

    joint("root", (0, floor, 0), (0, floor - 45, 0))
    joint("pelvis", (0, 443, 0), (0, 375, 0), "root")
    joint("spine", (0, 375, 0), (0, 291, 0), "pelvis")
    joint("chest", (0, 291, 0), (0, 171, 0), "spine")
    joint("neck", (0, 171, 0), (0, 119, 0), "chest")
    joint("head", (0, 119, 0), (0, 39, 0), "neck")
    for s, suffix in sides:
        hip, knee, ankle, shoulder, elbow, wrist, palm = coords(s)
        joint("clavicle" + suffix, (0, 182, 0), shoulder, "chest")
        joint("upper_arm" + suffix, shoulder, elbow, "clavicle" + suffix)
        joint("forearm" + suffix, elbow, wrist, "upper_arm" + suffix)
        joint("hand" + suffix, wrist, palm, "forearm" + suffix)
        joint("thigh" + suffix, hip, knee, "pelvis")
        joint("shin" + suffix, knee, ankle, "thigh" + suffix)
        joint("foot" + suffix, ankle, (ankle.x, floor - 23, 65), "shin" + suffix)
        joint("toe" + suffix, (ankle.x, floor - 23, 65), (ankle.x, floor - 22, 102), "foot" + suffix)
        if k == 0 and s < 0:
            joint("barrel", wrist, wrist + (palm - wrist) * 2, "forearm.R")
        else:
            for i, digit in enumerate(["index", "middle", "ring", "little", "thumb"]):
                a = palm + V((-s * 12, 0, 16)) if i == 4 else palm + V((0, 6, 15 - i * 10))
                mid = a + V((-s * 9, 13, 0))
                joint(digit + "1" + suffix, a, mid, "hand" + suffix)
                joint(digit + "2" + suffix, mid, mid + V((-s * 11, 4, 0)), digit + "1" + suffix)
            if k == 2 or (k == 1 and s < 0):
                joint("weapon" + suffix, palm, palm + V((0, 0, 52)), "hand" + suffix)
        if k == 2:
            joint("jet" + suffix, ankle + V((0, -90, -30)), ankle + V((0, -60, -30)), "shin" + suffix)
    bpy.ops.object.mode_set(mode="OBJECT")
    data.display_type = "OCTAHEDRAL"
    rest = {b.name: b.matrix_local.to_quaternion() for b in data.bones}


sides = [(-1, ".R"), (1, ".L")]


def coords(s):
    def pos(x, y, z=0):
        return V((s * x, y, z))

    return (
        pos([51, 48, 50][k], 440),
        pos([87, 79, 72][k], floor - 314, 9),
        pos([106, 97, 81][k], floor - 90, -5),
        pos([106, 87, 101][k], 204),
        pos([143, 116, 136][k], 332, -4),
        pos([170, 157, 169][k], 468, 14),
        pos([177, 164, 173][k], 506, 19),
    )


def torso():
    region("Body")
    # Traced half-widths of chest, waist and hip. Depth comes from the profile.
    profiles = [
        [
            (152, 26, 31),
            (163, 49, 44),
            (178, 81, 51),
            (208, 105, 72),
            (242, 96, 85),
            (271, 88, 78),
            (299, 77, 67),
            (338, 65, 55),
            (361, 69, 58),
            (388, 81, 62),
            (419, 86, 66),
            (447, 76, 67),
            (473, 54, 53),
            (484, 27, 36),
        ],
        [
            (159, 26, 31),
            (169, 34, 38),
            (188, 78, 50),
            (208, 87, 63),
            (244, 79, 79),
            (266, 76, 74),
            (289, 67, 57),
            (318, 58, 51),
            (345, 54, 49),
            (360, 59, 53),
            (384, 73, 60),
            (406, 86, 70),
            (436, 92, 75),
            (468, 63, 61),
            (487, 42, 46),
        ],
        [
            (153, 27, 31),
            (164, 50, 44),
            (179, 81, 51),
            (210, 104, 69),
            (237, 100, 77),
            (268, 90, 72),
            (302, 79, 61),
            (343, 68, 55),
            (374, 70, 56),
            (397, 81, 60),
            (419, 84, 66),
            (452, 89, 71),
            (484, 64, 59),
            (506, 32, 38),
        ],
    ][k]

    def weight(y):
        return blend(y, "chest", "spine", 301, 38) if y < 343 else blend(y, "spine", "pelvis", 376, 32)

    rows = [(y, w, d, 0, 8 if k == 1 and 210 < y < 280 else 0) for y, w, d in profiles]
    uv = [
        (front, back, w * (0.88 if y > 170 else 0.73), max(y, 170 if k != 1 else 185)) for y, w, d in profiles
    ]
    hull(weight, atlas, rows, 48, 0.87, uv)
    # A soft neck seal can turn with the pilot. The rigid gorget stays with
    # the chest and scoops down at the throat to leave room for the chin.
    hull(
        "neck", sole, [(93, 26, 29, 0, 0), (122, 27, 33, 0, 0), (143, 26, 29, 0, 0), (169, 37, 43, 0, 1)], 40
    )
    for s, _ in sides:
        for dz in (-12, 0, 12):
            tube(
                "neck", black, [(s * 24, 112, dz + 3), (s * 24, 139, dz), (s * 33, 162, dz - 5)], [2, 2.5, 3]
            )
    # The inside lip, flange and clavicle bevel follow one continuous profile.
    offset = [0, 5, 1][k]
    rings = []
    sections = [
        (146, 29, 34, 9, sole),
        (133, 30, 36, 18, metal),
        (131, 34, 39, 18, trim),
        (132, 36, 41, 18, black),
        (136, 37, 42, 18, paint),
        (151, 48, 53, 15, paint),
        (162, 65, 64, 17, dark),
        (164, 67, 66, 17, metal),
        (166, 68, 67, 17, black),
        (169, 69, 67, 16, black),
        (184, 64, 53, 13, black),
        (194, 57, 49, 9, black),
    ]
    for y, w, d, drop, _ in sections:
        band = []
        for i in range(80):
            a = TAU * i / 80
            rise = max(0, cos(a)) ** 2
            band.append(
                vertex(
                    (
                        w * sin(a) * [1, 0.88, 1][k],
                        y + offset + drop * rise + 4 * rise**6,
                        d * cos(a) * (1 if cos(a) > 0 else 0.86) - 2,
                    ),
                    "chest",
                )
            )
        rings.append(band)

    def collar_color(i, j):
        color = sections[i][-1]
        edge = min(j, 79 - j)
        if color == paint and (edge == 4 or edge == 18):
            return metal
        if color == paint and ((k == 2 and j >= 40) or edge < 4):
            return black
        return color

    bridge(rings, collar_color, 80, caps=False)
    # Flush clasp at the throat, on the slope of the collar.
    for mat, width, height, lift in [(dark, 10, 9, 1), (trim, 8, 7, 2), (signal, 5, 3, 3)]:
        box("chest", mat, (0, 171 + offset, 50 + lift), (width * 2, height, 3), 1, rot(41))

    for s, _ in sides:
        for i in range(3):
            y = 292 + i * 21
            plate(
                "spine" if i else "chest",
                black if k != 1 else paint,
                [
                    (y, 84 - 5 * i - 10 * (k == 1), 66 - i * 4, 0, 0, 0.76, 5),
                    (y + 14, 82 - 5 * i - 10 * (k == 1), 62 - i * 4, 0, 0, 1, 3),
                    (y + 25, 79 - 5 * i - 10 * (k == 1), 61 - i * 4, 0, 0, 0.81, 1),
                ],
                s * 1.59,
                0.45,
                edging=dark,
            )
    if k == 0:
        for s, _ in sides:
            tube(
                "chest", signal, [(s * 72, 225, 59), (s * 43, 239, 77), (s * 37, 251, 82), (s * 43, 268, 71)], 1.55
            )
        box("chest", dark, (0, 249, -81), (37, 75, 14), 4)
        for i in range(7):
            box("chest", signal if i % 2 else metal, (0, 222 + i * 9, -90), (23, 4, 7))
        plate(
            "pelvis",
            paint,
            [
                (380, 42, 65, 0, 0),
                (395, 41, 70, 0, 0),
                (469, 21, 56, 0, 0, 0.74, -5),
                (479, 15, 46, 0, 0, 0.54, -4),
            ],
            0,
            0.76,
        )
    if k == 1:
        for i in range(10):
            y = 194 + i * 18
            z = -min(profiles, key=lambda p: abs(p[0] - y))[2] + (8 if 210 < y < 280 else 0)
            b = "chest" if i < 6 else "spine"
            box(b, dark, (0, y, z), (26, 21, 14), 3)
            box(b, trim, (0, y, z - 8), (18, 14, 9), 3)
            box(b, metal, (0, y, z - 13), (8, 10, 4))
        for a in (0, pi):
            plate(
                "pelvis",
                paint,
                [
                    (404, 67, 73, 0, 0, 1, -7),
                    (448, 73, 84, 0, 0),
                    (550, 65, 88, 0, 0),
                    (590 if not a else 555, 60, 85, 0, 0, 0.92, -29),
                ],
                a,
                0.54,
                edging=trim,
            )
    if k == 2:
        hull(
            "pelvis",
            dark,
            [(376, 75, 60, 0, 0), (378, 77, 62, 0, 0), (404, 86, 66, 0, 0), (406, 83, 63, 0, 0)],
            power=0.84,
        )
        for x in [-52, -22, 44]:
            box("pelvis", steel, (x, 391, 64 - abs(x) * 0.19), (20, 25, 7), 2)
            box("pelvis", dark, (x, 391, 68 - abs(x) * 0.19), (14, 17, 4))
    finish()


def leg(s, suf):
    region("Leg" + suf)
    hip, knee, ankle, *_ = coords(s)
    thigh = "thigh" + suf
    shin = "shin" + suf
    boot = "foot" + suf
    c = black if k == 2 and s < 0 else paint
    ky = knee.y

    def pivot(y):
        return hip.lerp(knee, (y - 440) / (ky - 440)) if y <= ky else knee.lerp(ankle, (y - ky) / (ankle.y - ky))

    def rings(seq):
        return [(y, w, d, pivot(y).x, pivot(y).z) for y, w, d in seq]

    sizes = [
        [(399, 38, 49), (423, 46, 61), (470, 54, 67), (524, 54, 63), (569, 47, 55), (596, 42, 49), (626, 35, 41)],
        [(407, 39, 50), (446, 45, 62), (490, 48, 66), (535, 44, 58), (590, 35, 45), (621, 30, 38), (645, 27, 32)],
        [(403, 40, 54), (438, 50, 62), (490, 54, 65), (545, 49, 61), (576, 46, 53), (613, 41, 47), (640, 34, 41)],
    ][k]

    def legUV(y, w):
        # Keep UV islands inside the painted silhouette, especially the
        # boot openings, where the back and front plates are offset.
        x = abs(pivot(y).x)
        if y < ky:
            if k == 2 and y < 480:
                x = min(x, 46)
            if k == 1:
                x -= 1
            return (front + s * x, back - s * x - (6 if k == 2 else 0), w * (0.51 if k != 2 or y < 480 else 0.60))
        front_x = [[94, 97, 99, 102, 106, 109], [86, 86, 91, 94, 98, 100], [73, 75, 78, 78, 83, 86]][k]
        back_x = [[79, 85, 90, 92, 99, 101], [77, 80, 83, 87, 90, 92], [67, 69, 71, 74, 77, 80]][k]
        i = [29, 50, 92, 124, 175, 207].index(int(y - ky))
        return (
            front + s * front_x[i],
            back - s * back_x[i] - (8 if k == 2 else 0),
            w * 0.40,
            min(y + 9, floor - 120),
        )

    hull(
        lambda y: blend(y, "pelvis", thigh, 422, 40),
        atlas,
        rings(sizes),
        28,
        0.92,
        [legUV(y, w) for y, w, d in sizes],
    )
    if k == 1:
        for i in range(3):
            y = 379 + i * 41
            plate(
                thigh,
                paint,
                [
                    (y, 38, 52, s * 46, 0, 0.8, 7),
                    (y + 20, 57, 73, s * (50 + i * 5), 0, 1, 3),
                    (y + 59 + (i == 2) * 88, 64, 83, s * (54 + i * 7), 0, 0.98, -18 - (i == 2) * 45),
                ],
                s * 1.54,
                1.26,
                edging=trim,
            )
    elif k == 2:
        for y in (480, 556):
            hull(thigh, dark, rings([(y, 58, 69), (y + 17, 57, 69)]), power=0.86)
            box(thigh, metal, (pivot(y).x + s * 43, y + 8, 40), (19, 23, 10))
        box(thigh, black, (s * 118, 533, 0), (22, 114, 59), 5)
        box(thigh, metal, (s * 129, 499, 0), (12, 39, 43), 3)
        box(thigh, dark, (s * 132, 499, 0), (9, 29, 32), 3)
    else:
        plate(
            thigh,
            c,
            rings([(445, 50, 62), (489, 58, 68), (548, 55, 64), (582, 50, 57)]),
            s * 1.7,
            0.52,
            edging=metal,
        )
    shaft(thigh, sole, knee - Y * 50, knee, 32)
    ball(shin, sole, knee, (32, 39, 35))
    shaft(shin, black, knee, knee + Y * 53, 30, 32)

    for t in [-1, 1]:
        for rad, off, m in [(24, 33, dark), (20, 37, trim), (15, 40, metal), (8, 42, dark)]:
            shaft(shin, m, knee + X * (t * (off - 6)), knee + X * (t * off), rad, n=12)
    plate(
        shin,
        c if k != 1 else metal,
        [
            (ky - 35, 26, 39, knee.x, 9, 0.68, 5),
            (ky - 16, 35, 48, knee.x, 10),
            (ky + 18, 32, 46, knee.x, 10),
            (ky + 41, 26, 37, knee.x, 8, 0.66, -8),
        ],
        0,
        1.0,
        edging=dark,
    )
    shaft(shin, dark, knee, ankle, 27, 22)
    for offset in [-1, 1]:
        a = knee + V((offset * 18, 18, -23))
        b = ankle + V((offset * 13, -10, -23))
        shaft(shin, metal, a, b, 6)
        shaft(shin, black, a.lerp(b, 0.27), a.lerp(b, 0.78), 9)
    plate(
        shin,
        black if k == 2 else metal,
        [
            (ky - 24, 19, 41, knee.x, 14, 0.82, 6),
            (ky - 11, 22, 48, knee.x, 15),
            (ky + 15, 20, 47, knee.x, 15),
            (ky + 28, 16, 42, knee.x, 14, 0.86, -6),
        ],
        0,
        0.91,
    )

    factor = [1, 0.72, 0.83][k]
    lower = [
        (ky + 29, 41, 39),
        (ky + 50, 51, 53),
        (ky + 92, 50, 56),
        (ky + 124, 42, 47),
        (ky + 175, 35, 38),
        (ky + 207, 33, 35),
    ]
    lower = [(y, w * factor, d * factor) for y, w, d in lower]
    hull(shin, atlas, rings(lower), 24, 0.79, [legUV(y, w) for y, w, d in lower])
    for t in (-1, 1):
        plate(
            shin,
            c,
            rings(
                [
                    (ky + 45, 48 * factor, 49 * factor),
                    (ky + 88, 54 * factor, 59 * factor),
                    (ky + 147, 42 * factor, 45 * factor),
                    (ky + 201, 34 * factor, 34 * factor),
                ]
            ),
            t * 1.69,
            0.61,
            edging=trim if k == 1 else dark,
        )
    for t in (-1, 1):
        rail = [
            pivot(ky + y) + V((t * dx * factor, 0, z * factor))
            for y, dx, z in [(53, 47, 22), (88, 52, 19), (120, 47, 10), (184, 36, 9)]
        ]
        tube(shin, dark, rail, 3)
        tube(shin, signal if k == 0 else trim, [p + X * t * 2 for p in rail], 1.5)
    if k == 1:
        plate(
            shin,
            paint,
            rings([(ky + 36, 34, 34), (ky + 83, 41, 45), (ky + 144, 34, 39), (ky + 201, 29, 31)]),
            pi,
            0.98,
            edging=trim,
        )
    if k == 2:
        plate(
            shin,
            black if s < 0 else paint,
            rings([(ky + 33, 35, 36), (ky + 82, 46, 52), (ky + 137, 37, 43), (ky + 196, 31, 34)]),
            pi,
            0.98,
            edging=dark,
        )
        jet = "jet" + suf
        loc = ankle + V((s * 29, -68, -21))
        for r, dy, dy2, m in [
            (15, -50, 31, metal),
            (16, -42, -33, trim),
            (18, 10, 23, dark),
            (14, 28, 40, steel),
            (10, 39, 44, signal),
        ]:
            shaft(jet, m, loc + Y * dy, loc + Y * dy2, r)
    shaft(shin, metal, ankle - Y * 31, ankle + Y * 19, 23)
    ball(boot, sole, ankle, (26, 30, 28))
    x = ankle.x
    for t in (-1, 1):
        shaft(boot, trim, ankle + X * (t * 22), ankle + X * (t * 28), 15, n=10)
    w = [39, 29, 37][k]

    def foot(seq):
        return [(floor - y, w * r, d, x, z) for y, r, d, z in seq]

    hull(boot, sole, foot([(25, 0.98, 69, 30), (21, 1, 72, 30), (5, 1, 73, 30), (0, 0.95, 70, 30)]), 24, 0.48)
    hull(
        boot,
        c,
        foot([(99, 0.72, 31, 0), (80, 0.85, 38, 1), (54, 0.9, 51, 12), (42, 0.92, 67, 28), (24, 0.99, 70, 30)]),
        24,
        0.63,
    )
    for i in range(3):
        box(
            boot,
            metal if i == 0 else dark,
            (x, floor - 72 + i * 11, 34 + i * 13),
            (w * 1.41, 8, 18),
            2,
            Matrix.Rotation(0.48, 3, "X"),
        )
    box("toe" + suf, black, (x, floor - 24, 97), (w * 1.4, 25, 14), 4)
    for j in range(3):
        shaft(boot, dark, ankle - Y * (10 + j * 5), ankle - Y * (14 + j * 5), 25)
    for j in range(6):
        box(boot, dark, (x, floor - 8, -26 + j * 22), (w * 2.1, 14, 12), 2)
    for j in (-1, 1):
        tube(
            boot,
            metal if k != 1 else trim,
            [
                (x + j * w * 0.74, floor - 79, -5),
                (x + j * w * 0.92, floor - 40, 41),
                (x + j * w * 0.92, floor - 32, 68),
            ],
            3,
        )
    box(boot, black, (x, floor - 45, -33), (w * 1.4, 43, 13), 4)
    box(boot, trim, (x, floor - 48, -40), (w, 7, 4), 1)

    finish()


def arm(s, suf):
    region("Arm" + suf)
    *_, a, e, w, p = coords(s)
    upper = "upper_arm" + suf
    lower = "forearm" + suf
    c = black if k == 2 and s < 0 else paint

    def armrow(y, r, ratio=1.15):
        d = a.lerp(e, (y - a.y) / (e.y - a.y)) if y <= e.y else e.lerp(w, (y - e.y) / (w.y - e.y))
        return (y, r, r * ratio, d.x, d.z)

    size = [1, 0.76, 0.94][k]
    widths = [
        (184, 29),
        (218, 41),
        (262, 34),
        (295, 32),
        (318, 27),
        (334, 26),
        (352, 29),
        (379, 32),
        (415, 25),
        (449, 19),
        (472, 18),
    ]
    cannon = k == 0 and s < 0
    if cannon:
        shaft(upper, dark, a, e, 29, 19)
        for dx, dz in [(-17, 6), (14, 11), (3, -19)]:
            u = a + V((dx, 30, dz))
            v = e + V((dx, 6, dz))
            shaft(upper, metal, u, v, 11, 8)
            shaft(upper, steel, u.lerp(v, 0.35), v, 7)
            shaft(upper, dark, u.lerp(v, 0.29), u.lerp(v, 0.44), 12)
        ball(lower, metal, e, (26, 26, 27))
    else:
        rows = [armrow(y, size * r) for y, r in widths]
        uv = [(front + x, back - x, r * 0.79) for y, r, d, x, z in rows]
        hull(lambda y: blend(y, upper, lower, 332, 28), cloth if k != 2 or s < 0 else paint, rows, 20)
        for frac in [0.68, 0.74, 0.8, 0.86]:
            u = a.lerp(e, frac)
            shaft(upper, black, u, u + (e - a) * 0.035, (35 - 5 * (frac - 0.68) / 0.18) * size)
        plate(
            lower,
            c,
            [armrow(y, r * size) for y, r in [(362, 35), (387, 36), (441, 24)]],
            0,
            0.8,
            edging=trim if k == 1 else black,
        )
        tube(
            lower,
            trim if k == 1 else metal,
            [e.lerp(w, t) + V((0, 0, d * size)) for t, d in [(0.26, 41), (0.4, 42), (0.78, 30)]],
            2.2,
        )
        ball(lower, sole, e, (29 * size, 32 * size, 32 * size))
        if k == 2:
            plate(
                upper, c, [armrow(y, r) for y, r in [(245, 38), (265, 37), (305, 33)]], 1.42 * s, 0.81, edging=dark
            )
        plate(
            lower,
            c,
            [armrow(y, size * r) for y, r in [(347, 31), (378, 36), (421, 27), (458, 22)]],
            s * 1.53,
            0.7,
            edging=trim if k == 1 else dark,
        )
        shaft(lower, dark, w + (e - w) * 0.08, w + Y * 6, 21 * size)
        shaft(lower, trim, w + (e - w) * 0.12, w + (e - w) * 0.085, 22 * size)
    for side in [-1, 1]:
        shaft(lower, dark, e + X * side * 19 * size, e + X * side * 27 * size, 16 * size)
        shaft(lower, trim, e + X * side * 26 * size, e + X * side * 29 * size, 10 * size)
    if k != 1:
        # Articulated pads beneath the primary pauldron.
        plate(upper, c, [armrow(y, r) for y, r in [(215, 41), (241, 47), (259, 44)]], s * 1.5, 0.92, edging=dark)
    for i in reversed(range(3 if k == 1 else 1)):
        start = [158, 176, 174][k] + i * 36
        widths = [(0, 11), (6, 28), (23, 46), (49, 52), (68, 49)]
        rows = [armrow(start + y, r * size * (1 - 0.09 * i), 1.22) for y, r in widths]
        uv = [(front + x, back - x, r * 0.6, max(y, start + 14)) for y, r, d, x, z in rows]
        hull(upper, atlas, rows, 24, 0.87, uv)
        plate(
            upper,
            c,
            [(y, r + 3, d + 3, x, z, 1, (-12 if j == 4 else 0)) for j, (y, r, d, x, z) in enumerate(rows[1:])],
            s * 1.54,
            1.04,
            edging=trim if k == 1 else dark,
        )
        y, r, d, x, z = rows[-2]
        for side in [-1, 1]:
            pos = V((x + s * r * 0.91, y - 4, z + d * side * 0.46))
            shaft(upper, trim, pos - X * s * 4, pos + X * s * 3, 3, n=8)
        if not i:
            pos = V((x + s * (r + 1), y + 3, z))
            for radius, out, mat in [(12, 3, dark), (9, 5, trim), (7, 6, black), (3, 7, metal)]:
                shaft(upper, mat, pos - X * s * 3, pos + X * s * out, radius, n=12)
        if not i and ((k == 2) == (s > 0)):
            for j in (-1, 1):
                tube(
                    upper,
                    white,
                    [
                        (x + s * (r - 4), y - 11 + j * 4, z + 28 + j * 5),
                        (x + s * (r + 1), y + 3 + j * 4, z + 24 + j * 5),
                    ],
                    2.4,
                )

    finish()


def profile(y, rows):
    for (a, v), (b, w) in zip(rows, rows[1:]):
        if y <= b:
            return v + (w - v) * max(0, (y - a) / (b - a))
    return rows[-1][1]


def sculpt_face(fy):
    """Concentric sections in drawing units (~2 mm), tied to the head joint."""
    region("Expression")
    cavity = material("Oral cavity", (0.032, 0.003, 0.005), 0, 0.92)
    enamel = material("Incisors", (0.52, 0.42, 0.34), 0, 0.48)
    tongue = material("Tongue", (0.105, 0.017, 0.021), 0, 0.55)
    # Keep the eyes about one eye-width apart. Change the cheekbones,
    # mandibular angle and chin separately, rather than scaling the head.
    widths = [
        (35, 30),
        (54, 39),
        (73, 40),
        (88, 39),
        (96, [39, 38, 40][k]),
        (104, [37.8, 36, 39][k]),
        (112, [36, 34, 38][k]),
        (121, [33.6, 30, 36][k]),
        (126, [31.8, 27, 34][k]),
        (131, [28.8, 24, 31][k]),
        (137, [24, 20, 26][k]),
        (141, [19, 16, 21][k]),
        (144, [14, 12, 16][k]),
        (146, 9),
    ]
    depths = [
        (35, 32),
        (54, 46),
        (73, 51),
        (79, 51),
        (87, 48),
        (99, 49),
        (108, 49),
        (114, 50),
        (121, 51),
        (128, 49),
        (131, 48),
        (137, 47),
        (142, 44),
        (146, 40),
    ]
    # Atlas landmarks measured independently, including the asymmetric smile.
    eye = [245, 260, 241][k]
    nose = [469, 482, 462][k]
    lip = [
        [574, 575, 572, 569, 571, 574, 571, 569, 572, 575, 574],
        [577, 579, 578, 577, 578, 580, 578, 577, 578, 579, 576],
        [554, 560, 561, 560, 559, 559, 555, 548, 541, 535, 519],
    ][k]
    center = [368, 368, 371][k]
    lip_span = [106, 104, 131][k]
    n = 192
    seam = 121
    corners = [11, 12, 12][k]
    shapes = {s: {} for s in ("Open", "Round", "Spread", "Blink")}
    rings = []
    levels = [35, 44, 52, 59, 65, 69, 72] + list(range(74, 122)) + list(range(121, 147))
    for row, y in enumerate(levels):
        bottom = row > levels.index(seam)
        width = profile(y, widths)
        depth = profile(y, depths)
        ring = {}
        for j in range(-n // 2, n // 2):
            t = j * TAU / n
            front = max(0, cos(t))
            x = width * sin(t)
            ax = abs(x)

            def field(xc, yc, rx, ry):
                return exp(-(((ax - xc) / rx) ** 2) - ((y - yc) / ry) ** 2)

            # Brow, orbit, corneal bulge, lower lid, cheek and hollow.
            eye_y = 87.5 - 0.15 * (ax - 15.7)
            orbit = exp(-(((ax - 15.7) / 7.4) ** 2) - ((y - eye_y) / 4.4) ** 2)
            eye_mask = exp(-(((ax - 15.7) / 8.3) ** 4))
            z = (depth if front else 51) * signed(cos(t), 0.77)
            z += front * (
                3.1 * field(15, 79, 13, 4)
                - 4.1 * field(16, 87, 10, 6)
                + 4.8 * orbit
                + 1.45 * field(16, 91, 8, 1.7)
                + 3.1 * field(22, 98, 10, 7)
                - 0.55 * field(26, 113, 8, 8)
                # Nasal bridge, tip, nostril wings, columella, philtrum.
                + 5.1 * field(0, 96, 4.9, 14)
                + [7.1, 6.6, 7.7][k] * field(0, 105, 5.3, 4.8)
                + 4.6 * field(5.6, 107, 3.2, 3.3)
                - 1.8 * field(4.3, 109, 1.9, 1.3)
                + 1.15 * field(0, 110, 1.7, 2.7)
                + 0.58 * field(2, 114, 1, 3.6)
                # Paired upper lip peaks, rounded lower lip and chin pad.
                + 2.6 * field(3.2, 118.7, 6.3, 2.1)
                + 3.2 * field(0, 123.3, 9.5, 2.1)
                - 1.1 * field(0, 129, 9, 2.3)
                + 1.25 * field(0, 137, 12, 5)
            )
            jaw = max(0, (y - 101) / 45) ** 1.45 * (1 - front)
            yy = y - 21 * jaw
            # Ease the underside back into the neck with a rounded chin.
            if y > 128:
                yy -= 0.009 * ax * ax * ((y - 128) / 18) ** 1.7
            if y > 137:
                yy -= 0.051 * (y - 137) ** 2
            if y > 119:
                blend_jaw = ((y - 119) / 27) ** 2
                z += blend_jaw * (32 - z) * (0.95 - front * 0.92) - 0.125 * max(0, y - 139) ** 2
            # Map the features to their actual shape on the sculpt. Avoid
            # pulling the chin/neck or an ear into the side of a cheek.
            u = max(-1, min(1, j / corners))
            lip_y = profile(u, [(i / 5 - 1, v) for i, v in enumerate(lip)])
            around = exp(-(((y - seam) / 10) ** 2))
            px = center + x * 9.25
            px += (u * lip_span - x * 9.25) * around * exp(-((ax / 17) ** 6))
            # Preserve cheek texel density at grazing angles. The UV
            # boundary bends away from the hair, ears and chin.
            outer = max(0, min(1, (abs(t) - 0.58) / 1.03))
            extent = profile(
                y, [(45, 208), (68, 231), (85, 277), (102, 276), (117, 250), (129, 221), (144, 133)]
            )
            px = px * (1 - outer) + outer * (center + copysign(extent, x))
            if abs(px - center) > 198:
                limit = [58, 42, 60][k]
                px = center + copysign(198 + limit * tanh((abs(px - center) - 198) / limit), x)
            py = profile(
                y,
                [
                    (35, 23),
                    (59, 61),
                    (77, 160),
                    (87.5, eye),
                    (108, nose),
                    (seam, lip_y),
                    (127, lip_y + 47),
                    (145, 723),
                ],
            )
            py -= 2.05 * (y-87.5) * eye_mask * exp(-(((y-87.5)/6)**2))
            py += eye_mask * (ax - 15.7) * 1.35 * exp(-(((y - 87.5) / 6) ** 2))
            py = min(719, max(4, py))
            py += outer * (395 - py) * 0.35
            if y == seam and bottom and abs(j) >= corners:
                ring[j] = rings[-1][j]
                continue
            gap = max(0, 1 - u * u) ** 0.72
            yy += around * front * ((lip_y - lip[5]) * 0.058)
            if y == seam:
                yy += (0.08 if bottom else -0.08) * gap
            i = vertex((x, yy + fy, z), "head", ((k + px / 724) / 3, 1 - py / 724))
            ring[j] = i
            if front <= 0:
                continue
            if y >= 109:
                if bottom:
                    chin = min(1, (y - seam) / 10)
                    drop = 6.35 * gap * (1 - chin) + 4.9 * front * chin
                    shapes["Open"][i] = (0, drop, -drop * 0.21)
                else:
                    shapes["Open"][i] = (0, -1.45 * gap * around, 0.26 * gap * around)
                lips = exp(-(((y - seam) / 7.5) ** 2) - (ax / 16) ** 4)
                shapes["Round"][i] = (-x * 0.31 * lips, 0, 3.2 * lips)
                shapes["Spread"][i] = (x * 0.16 * lips, -0.85 * lips * abs(u), -0.38 * lips)
            if 77 <= y <= 96:
                # Two lids converge toward the lower edge of the iris.
                dy = max(-1.7, min(3.9, 89.3 - y))
                fall = min(1, (y - 77) / 7, (96 - y) / 5)
                shapes["Blink"][i] = (0, dy * fall * eye_mask, 1.2 * fall * eye_mask)
        rings.append(ring)
    for r, (a, b) in enumerate(zip(rings, rings[1:])):
        if levels[r] == levels[r + 1]:
            continue
        for j in range(-n // 2, n // 2):
            h = j + 1 if j + 1 < n // 2 else -n // 2
            polygon([a[j], b[j], b[h], a[h]], face if abs(j + 0.5) < n * 0.26 else skin)
    for ring in [rings[0], rings[-1]]:
        polygon(list(ring.values()), skin, False)

    # Fold the lip rims inward, then bridge the two independent boundaries
    # through the dental arch, shaded oral vault and lower tongue.
    top = rings[levels.index(seam)]
    base = rings[levels.index(seam) + 1]
    prev = top
    for fraction, recess, mat in [
        (0.04, 2.4, cavity),
        (0.1, 2.6, cavity),
        (0.36, 2.7, enamel),
        (0.41, 5.4, cavity),
        (0.74, 5.8, cavity),
        (0.90, 3.1, tongue),
        (1, 0, cavity),
    ]:
        section = {}
        for j in range(-corners, corners + 1):
            a, b = top[j], base[j]
            if fraction == 1 or a == b:
                section[j] = b
                continue
            fade = 1 - (j / corners) ** 2
            pt = verts[a].lerp(verts[b], fraction)
            i = vertex((pt.x / scale, floor - pt.z / scale, -pt.y / scale - recess * fade), "head")
            section[j] = i
            for key in ("Open", "Round", "Spread"):
                delta = V(shapes[key][a]).lerp(V(shapes[key][b]), fraction)
                if mat == enamel:
                    delta.y -= 0.17 * abs(sin(j * 0.84)) * fade
                shapes[key][i] = delta
        for j in range(-corners, corners):
            ids = list(dict.fromkeys([prev[j], section[j], section[j + 1], prev[j + 1]]))
            if len(ids) >= 3:
                polygon(ids, mat)
        prev = section
    obj = finish()
    obj.shape_key_add(name="Basis")
    for label, offsets in shapes.items():
        key = obj.shape_key_add(name=label, from_mix=False)
        for i, (dx, dy, dz) in offsets.items():
            key.data[i].co += V((dx, -dz, -dy)) * scale


def helmet(fy):
    """A continuous liner from the brow down behind the jaw hinge."""
    b = "head"
    azure = material("Ion blue", (0.026, 0.32, 0.57), 0.44, 0.29) if k == 0 else trim
    lens = material("Ruby lens", (0.64, 0.006, 0.011), 0.31, 0.21, light=0.19) if k == 0 else signal
    # From the temple to the mandibular angle. The forward seam follows the
    # cheek instead of crossing the mouth. Run the last two bands under it.
    rows = [
        (44, 43, 55, 0.87, 0),
        (75, 46, 58, 0.96, 0),
        (92, 44, 57, 1.095, 0),
        (106, 43, 55, 1.16, -1),
        (115, 41, 54, 1.09, -2),
        (123, 38, 52, 0.985, -5),
        (130, 34, 51, 0.871, -9),
        (137, 28, 47, 0.675, -13),
        (142, 17, 40, 0.45, -15),
        (140, 9, 36, 0.21, -17),
    ]
    if k == 0:
        rows[0] = (52, 38, 45, 0.87, 0)
    for s, _ in sides:
        color = black if k == 2 and s < 0 else paint
        bands = []
        for y, w, d, start, tilt in rows:
            band = []
            for j in range(27):
                # Recess the first few mm of the rim into the face.
                t = (0, 0.027, 0.068, 0.105)[j] if j < 4 else 0.105 + (pi - start - 0.105) * (j - 3) / 23
                a = start + t
                r = (0.78, 1, 1.015, 1.02)[min(3, j)]
                z = d * signed(cos(a), 0.83) * r
                band.append(vertex((s * w * sin(a) * r, y + fy + tilt * min(1, t), z), b))
            bands.append(band)

        def casing(i, j):
            if j == 0 or i >= 7:
                return sole
            if j == 1:
                return metal
            if j == 2:
                return azure if k != 2 else scar
            if i <= 4 and j < 12:
                return color
            return black

        bridge(bands, casing, 27, close=False, caps=False)

    if k == 0:
        # The front arch dips only between the eyes. The lower rim wraps
        # past both ears into the occipital plate without exposing the scalp.
        edge = [
            (0, 1.46),
            (0.15, 1.326),
            (0.39, 1.268),
            (0.65, 1.27),
            (0.96, 1.34),
            (1.2, 1.42),
            (1.48, 1.7),
            (1.92, 1.85),
            (2.4, 2.01),
            (pi, 2.06),
        ]
        shell = []
        for f, r in [(i / 25, 1) for i in range(1, 24)] + [
            (0.95, 1),
            (0.975, 1),
            (1, 0.99),
            (1, 0.94),
            (1.012, 0.915),
            (1.012, 0.71),
        ]:
            band = []
            for j in range(96):
                a = j * TAU / 96
                t = profile(min(a, TAU - a), edge) * f
                band.append(
                    vertex(
                        (
                            53 * r * sin(t) * sin(a),
                            86 - 81 * r * cos(t),
                            (64 if cos(a) > 0 else 63) * r * sin(t) * cos(a) - 3,
                        ),
                        b,
                    )
                )
            shell.append(band)

        def shell_finish(i, j):
            if i >= 26:
                return dark
            if i == 25:
                return metal
            if i >= 19 and min(j, 95 - j) < 20:
                return azure
            return paint

        bridge(shell, shell_finish, 96, caps=False)
        polygon(shell[0], paint)

        # Recessed central rail, curved along the dome, with a faceted lens.
        def crest(rows, mat):
            rails = []
            for y, w, z, ridge in rows:
                rails.append(
                    [vertex((w * u, y, z + ridge * (1 - abs(u))), b) for u in (-1, -0.88, 0, 0.88, 1)]
                    + [vertex((w * u, y, z - 8), b) for u in (1, -1)]
                )
            bridge(rails, mat, 7, smooth=False)

        crest(
            [
                (5, 8, 4, 1),
                (9, 12, 22, 2),
                (18, 15, 36, 4),
                (34, 18, 49, 5),
                (49, 17, 58, 4),
                (63, 11, 63, 4),
                (78, 1, 64, 1),
            ],
            paint,
        )
        crest([(24, 4, 45, 2), (34, 14, 53, 4), (49, 13, 62, 4), (61, 9, 65, 4), (74, 0.6, 66, 1)], dark)
        crest([(27, 4, 48, 1), (35, 11, 56, 4), (49, 10.6, 65, 4), (61, 7, 68, 3), (70, 0.6, 68, 1)], lens)

    elif k == 2:
        # An angular graphite brow guard tucks under the hairline.
        plate(
            b,
            black,
            [(34, 34, 34, 0, 0), (47, 41, 47, 0, 0), (56, 44, 54, 0, 0, 1, -4), (63, 45, 55, 0, 0, 1, -5)],
            0,
            1.29,
            n=28,
        )
        plate(b, scar, [(58, 45, 55, 0, 0, 1, -4), (60, 45, 55.6, 0, 0, 1, -4)], 0, 1.17, n=28)
    for s, _ in sides:
        color = black if k == 2 and s < 0 else paint
        # Fit a shallow ear cup through the shell into the underseal.
        p = V((0, 88 + fy, 5))
        size = [1, 0.84, 0.79][k]
        for x, end, r, m in [
            (34, 50, 29, sole),
            (46, 54, 27.6, color),
            (52, 56, 25, trim),
            (55, 57, 22.8, metal),
            (56.5, 58, 19.5, black),
            (57.5, 59, 15, dark),
            (58.5, 59.6, 12, metal),
            (59, 60, 10, lens),
            (60, 60.5, 7, lens),
        ]:
            shaft(b, m, p + X * s * x, p + X * s * end, r * size, n=40)
        for j in range(6):
            a = j * TAU / 6
            center = p + V((58 * s, 16.7 * size * sin(a), 16.7 * size * cos(a)))
            shaft(b, metal, center, center + X * s * 0.6, 1.1, n=8)
        # A radial index on each receiver makes it readable in silhouette.
        for j in range(3):
            y = 84 + fy + j * 4
            box(b, trim, (s * 58.2, y, 5 - 17 * size), (0.7, 1.1, 3), 0.25)


def head():
    fy = [-1, 5, 0][k]
    sculpt_face(fy)
    region("Head")
    b = "head"
    helmet(fy)
    if k == 0:
        finish()
        return
    # A cap under the swept tufts prevents exposed seams when viewed from above.
    cap = []
    for i in range(14):
        row = []
        for j in range(48):
            t = j * TAU / 48
            h = cos(t)
            a = 0.03 + (1.43 - 0.49 * h - 0.09 * abs(h)) * i / 13
            row.append(vertex((50 * sin(a) * sin(t), 80 + fy - 66 * cos(a), 62 * sin(a) * h - 4), b))
        cap.append(row)
    bridge(cap, hair, 48, caps=False)
    polygon(cap[0], hair, False)
    ball(b, hair, (0, 67 + fy, -11), (47, 49, 51), 32, 14)
    rng = random.Random(72)
    for i in range(237 if k != 2 else 322):
        t = (i * 0.618034 % 1) * TAU
        v = (i + 1) / (237 if k != 2 else 322)
        a = (0.07 + 0.91 * sqrt(v)) * (1.34 - 0.46 * cos(t))

        def lockpos(theta, lift, ang):
            return V(
                (
                    (48 + lift) * sin(ang) * sin(theta),
                    80 + fy - (64 + lift) * cos(ang),
                    (58 + lift) * sin(ang) * cos(theta) - 4,
                )
            )

        drift = [0.13, -0.51, 0.05][k] + rng.uniform(-0.18, 0.18)
        curl = rng.uniform(0.6, 1.13)
        length = [0.28, 0.47, 0.32][k] * curl
        depth = [4, 12, 17][k] * curl
        sweep = 1 if k != 2 else (-1 if a < 1.25 else 1)
        start = lockpos(t, 0, a - 0.14 * sweep)
        mid = lockpos(t + drift * 0.3, depth * 0.52, a + 0.075 * sweep)
        end = lockpos(t + drift, depth if k == 2 else 1, a + length * sweep)
        if k == 2 and end.z > -15:
            end.y = min(end.y, 67)
        if end.z > 27 and end.y > 77 + fy:
            end.y = 68 + fy + rng.random() * 7
        r = [4, 5, 3.6][k] * curl
        tube(
            b,
            hair if i % 4 else hair2,
            [start, start.lerp(mid, 0.55) + V((0, -3, 0)), mid, mid.lerp(end, 0.55), end],
            [r * 0.6, r, r * 0.92, r * 0.67, 0.38],
            7,
        )
    if k == 2:
        # Sweep the front locks up and back from underneath the slim visor.
        for j in range(-10, 11):
            a = 0.096 * j
            lift = rng.uniform(-4, 8)
            sweep = rng.uniform(4, 13)

            def tuft(w, y, d):
                return (w * sin(a) + sweep * (52 - y) / 52, y + abs(j) * 0.48, d * cos(a) + lift * 0.38)

            tube(
                b,
                hair2 if j % 3 else hair,
                [
                    tuft(40, 52, 48),
                    tuft(47, 44, 53),
                    tuft(50, 31, 49),
                    tuft(47, 18, 36),
                    tuft(38, 4 - lift, 8),
                ],
                [2.1, 4.1, 4.8, 3.3, 0.2],
                9,
            )
    if k == 1:
        for i in range(9):
            t = i * 0.1
            tube(
                b,
                hair if i % 3 else hair2,
                [
                    (21 - 19 * t, 38, 21),
                    (-14, 36 + 17 * t, 52),
                    (-32, 51 + 15 * t, 48 - i),
                    (-43, 66 + 13 * t, 38 - i),
                    (-43 + i, 88 + 18 * t, 30 - i),
                ],
                [3, 6, 5, 3, 0.4],
            )
    finish()


def weapon(s, suf):
    *_, e, w, p = coords(s)
    if k == 0 and s < 0:
        region("Charge cannon")
        axis = (w - e).normalized()

        def ring(b, m, start, end, r, r2=None):
            shaft(b, m, e + axis * start, e + axis * end, r, r2, n=32, bevel=0.055)

        for m, a, z, r, r2 in [
            (dark, 2, 69, 38, 46),
            (trim, 8, 24, 46, 47),
            (black, 25, 45, 48, 48),
            (metal, 42, 64, 45, 47),
            (paint, 51, 153, 49, 52),
            (dark, 150, 171, 51, 50),
            (paint, 164, 191, 50, 46),
            (signal, 189, 193, 45, 45),
            (steel, 193, 217, 46, 43),
            (dark, 216, 219, 36, 36),
        ]:
            ring("forearm.R", m, a, z, r, r2)
        u, v = basis(axis)
        for j in range(8):
            radial = u * sin(j * pi / 4) + v * cos(j * pi / 4)
            for r, m, a, z, x in [
                (48, dark, 60, 146, 6),
                (52, metal, 74, 128, 2.4),
                (52, signal, 103, 130, 1.7),
                (45, black, 194, 213, 1.5),
            ]:
                shaft("forearm.R", m, e + axis * a + radial * r, e + axis * z + radial * r, x, n=8)
        for m, a, z, r in [
            (metal, 202, 223, 32),
            (dark, 223, 226, 26),
            (signal, 226, 228, 22),
            (dark, 228, 230, 18),
            (signal, 230, 231, 13),
            (hot, 231, 232, 8),
        ]:
            ring("barrel", m, a, z, r)
        finish()
        return
    region("Gauntlet" + suf)
    b = "hand" + suf
    shaft(b, black, w - Y * 5, p + Y * 9, 17, 19)
    ball(b, dark, p, (17, 18, 23))
    box(b, black if k == 2 and s < 0 else paint, p + s * X * 14 - Y * 9, (10, 31, 39), 4)
    for i, digit in enumerate(["index", "middle", "ring", "little", "thumb"]):
        u = p + V((-s * 12, 0, 16)) if i == 4 else p + V((0, 6, 15 - i * 10))
        v = u + V((-s * 9, 13, 0))
        end = v + V((-s * 11, 4, 0))
        b1 = digit + "1" + suf
        b2 = digit + "2" + suf
        ball(b1, metal, u, (6, 7, 6), 10, 6)
        shaft(b1, dark, u, v, 6, n=10)
        ball(b2, black, v, (6, 6, 6), 10, 6)
        shaft(b2, black, v, end, 5, 4, n=10)
    finish()
    if k == 0 or (k == 1 and s > 0):
        return
    region("Saber" if k == 1 else "Pistol" + suf)
    b = "weapon" + suf
    if k == 1:
        axis = V((-0.31, 0.78, 0.54)).normalized()

        def along(t):
            return p + axis * t

        for m, u, v, r in [
            (dark, -61, 65, 10),
            (trim, -62, -50, 13),
            (steel, -48, -44, 12),
            (trim, 26, 42, 14),
            (metal, 42, 61, 12),
            (signal, 45, 49, 13),
            (trim, 58, 63, 17),
        ]:
            shaft(b, m, along(u), along(v), r, n=20)
        shaft(b, signal, along(63), along(385), 8.7, 4.7)
        shaft(b, signal, along(385), along(473), 4.7, 0.22)
        for side in [-1, 1]:
            tube(b, hot, [along(64) + X * 7.5 * side, along(385) + X * 4.4 * side, along(462)], [1.9, 1.3, 0.2])
    else:
        # Barrel axis local +Y, grip along -Z. Muzzle points down in rest pose.
        box(b, dark, p + Z * 9, (21, 26, 58), 3)
        box(b, black, p + V((0, 40, 31)), (24, 147, 29), 3)
        box(b, metal, p + V((0, 46, 45)), (25, 125, 11), 2)
        box(b, dark, p + V((0, 55, 16)), (19, 85, 15), 2)
        for side in (-1, 1):
            box(b, signal, p + V((side * 12, 53, 33)), (2, 42, 3))
            for j in range(5):
                box(b, sole, p + V((side * 12, -24 + j * 7, 38)), (2.5, 3, 14))
        for m, r, y1, y2 in [
            (metal, 11, 108, 121),
            (steel, 12, 117, 122),
            (dark, 9, 122, 124),
            (signal, 4, 124, 125),
        ]:
            shaft(b, m, p + V((0, y1, 33)), p + V((0, y2, 33)), r)
        box(b, dark, p + V((0, 91, 54)), (5, 10, 9))
    finish()


def rot(x=0, y=0, z=0):
    return (
        Quaternion((0, 0, 1), radians(z)) @ Quaternion((0, 1, 0), radians(y)) @ Quaternion((1, 0, 0), radians(x))
    )


# 60 Hz key poses. Distances use drawing units, angles use degrees.
# frame, advance, sink, pelvis yaw, chest yaw, lean, arm raise, elbow flex,
# arm sweep, blade pitch, blade yaw. Keep the tip trailing the shoulder on
# entry, then extend through contact before the body brakes.
REST = (0, 0, 0, 0, 0, 0, 0, 0, -54, -30)
RISING = [
    (1, *REST),
    (9, -28, 42, 15, 34, 14, -36, 28, -30, -35, -136),
    (15, -30, 78, 21, 46, 23, -51, 29, -42, -25, -153),
    (19, 34, 87, -6, 13, 24, -18, 32, -34, -52, -91),
    (22, 102, 75, -25, -22, 18, 38, 33, -10, -37, -24),
    (24, 137, 59, -32, -42, 10, 76, 21, 4, 4, 0),
    (28, 155, 43, -34, -56, -6, 121, 24, 20, 80, 12),
    (34, 150, 41, -30, -51, -10, 129, 34, 25, 106, 24),
    (42, 131, 47, -26, -41, -3, 119, 33, 16, 86, 14),
    (55, 91, 42, -14, -18, 6, 49, 34, -9, 5, -20),
    (68, 19, 21, 2, 6, 3, -7, 7, -14, -57, -42),
    (79, *REST),
]
# Contacts at 0.13, 0.41, 0.75, 1.07 and 1.52 s of the game's combo.
COMBO = [
    (1, *REST),
    (5, -11, 33, 13, 29, -9, 112, 59, -30, 116, -27),
    (7, 49, 41, -9, 0, 3, 106, 29, -14, 75, -15),
    (9, 97, 56, -25, -37, 17, 66, 16, 4, 1, 0),
    (13, 110, 71, -29, -55, 24, 25, 22, 21, -42, 26),
    (18, 73, 57, -21, -47, 11, 45, 49, 68, -14, 76),
    (22, 60, 53, -29, -58, 9, 54, 56, 79, 2, 108),
    (26, 101, 59, -15, -33, 14, 58, 21, 6, 4, 0),
    (30, 90, 67, 17, 32, 15, 40, 35, -81, 1, -102),
    (36, 32, 62, 27, 62, 18, -30, 27, -87, -13, -159),
    (40, 26, 86, 19, 45, 24, -43, 33, -48, -23, -148),
    (43, 79, 92, -7, 4, 23, -2, 32, -24, -48, -73),
    (46, 139, 66, -31, -43, 9, 75, 23, 6, 4, 0),
    (50, 154, 46, -34, -56, -7, 123, 28, 21, 87, 12),
    (55, 146, 44, -29, -46, -6, 119, 34, 26, 102, 16),
    (61, 68, 57, -8, 14, 8, 52, 37, -64, 23, -92),
    (65, 112, 65, -27, -40, 13, 61, 22, 4, 2, 0),
    (70, 136, 69, -38, -78, 16, 62, 36, 86, 8, 106),
    (75, 87, 58, -23, -58, 7, 87, 42, 64, 51, 82),
    (83, 30, 52, 13, 29, -15, 126, 57, -24, 132, -14),
    (88, 52, 58, 18, 38, -18, 135, 52, -34, 147, -25),
    (91, 111, 73, -14, -1, 1, 112, 32, -12, 89, -12),
    (93, 170, 95, -32, -46, 24, 59, 13, 4, -3, 0),
    (97, 184, 107, -39, -65, 32, 31, 15, 24, -40, 19),
    (104, 172, 101, -35, -60, 28, 27, 20, 28, -42, 27),
    (118, 112, 63, -20, -32, 13, 23, 29, 7, -21, -12),
    (134, 14, 15, 3, 6, 3, -12, 12, -14, -53, -45),
    (145, *REST),
]


def sample(rows, frame):
    # Monotone cubic Hermite interpolation avoids overshooting a planted
    # foot or pausing at intermediate keys in the middle of a strike.
    i = next(i for i in range(len(rows) - 1) if frame <= rows[i + 1][0])
    a, b = rows[i : i + 2]
    dt = b[0] - a[0]
    t = (frame - a[0]) / dt

    def slope(i, j):
        if not 0 < i < len(rows) - 1:
            return 0
        l, m, r = rows[i - 1 : i + 2]
        u = (m[j] - l[j]) / (m[0] - l[0])
        v = (r[j] - m[j]) / (r[0] - m[0])
        return 2 * u * v / (u + v) if u * v > 0 else 0

    return [
        a[j]
        + (b[j] - a[j]) * t * t * (3 - 2 * t)
        + dt * t * (1 - t) * ((1 - t) * slope(i, j) - t * slope(i + 1, j))
        for j in range(1, len(a))
    ]


def blade_motion(key, rows, steps):
    blade = V((-0.31, -0.54, -0.78)).normalized()
    forward = V((0, -1, 0))
    for f in range(1, rows[-1][0] + 1):
        travel, sink, hip, twist, lean, arm, bend, sweep, pitch, yaw = sample(rows, f)
        stride, lift = sample(steps, f)
        weight = min(1, sink / 30)
        pelvis = rot(0, 0, hip)
        spine = rot(lean * 0.45, 0, (twist - hip) * 0.48)
        chest = rot(lean * 0.55, 0, (twist - hip) * 0.52)
        body = pelvis @ spine @ chest
        # Solve the arm in world space. Let shoulder travel with the chest
        # while keeping the live edge aimed through the impact plane.
        upper = rot(-arm, 0, sweep)
        elbow = rot(-bend)
        desired = rot(-pitch, 0, yaw) @ blade.rotation_difference(forward)
        wrist = (upper @ elbow).inverted() @ desired
        grip = rot().slerp(wrist, 0.43)
        d = {
            "pelvis": pelvis,
            "spine": spine,
            "chest": chest,
            "neck": body.inverted().slerp(rot(), 0.65),
            "head": body.inverted().slerp(rot(), 0.51),
            "upper_arm.R": body.inverted() @ upper,
            "forearm.R": elbow,
            "hand.R": grip,
            "weapon.R": grip.inverted() @ wrist,
            "upper_arm.L": rot(35 * weight - twist * 0.4, -17 * weight, 0),
            "forearm.L": rot(-52 * weight),
        }
        delta = V((0, -travel, -sink))
        for s, suf in sides:
            # Analytic two-link leg IK. Keep rear boot planted and aim
            # both knees forward while pelvis turns over the lead foot.
            h, n, a = [point(v) / scale for v in coords(s)[:3]]
            base = V((0, 0, floor - 443))
            origin = base + delta + pelvis @ (h - base)
            goal = a + (V((-stride * 0.12, -stride, lift)) if s < 0 else V())
            axis = goal - origin
            l1, l2 = (n - h).length, (a - n).length
            dist = min(axis.length, l1 + l2 - 0.01)
            axis.normalize()
            mid = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
            pole = V((s * 0.22, -1, 0))
            normal = (pole - axis * pole.dot(axis)).normalized()
            knee = origin + axis * mid + normal * sqrt(max(0, l1 * l1 - mid * mid))
            thigh = (n - h).rotation_difference(knee - origin)
            shin = (a - n).rotation_difference(goal - knee)
            d["thigh" + suf] = pelvis.inverted() @ thigh
            d["shin" + suf] = thigh.inverted() @ shin
            d["foot" + suf] = shin.inverted()
        key(f, d, -sink, advance=travel)


def animate():
    # Rotation deltas are authored in the character's reference frame then
    # converted to local bone space. The same names work for all three rigs.
    scene = bpy.context.scene
    scene.render.fps = 60 if k == 1 else 30
    scene.frame_start = 1
    scene.frame_end = 181 if k == 1 else 91
    rig.animation_data_create()
    driven = ["pelvis", "chest", "neck", "head", "spine"]
    driven += [
        p.name
        for p in rig.pose.bones
        if p.name.startswith(
            ("upper_arm", "forearm", "hand", "weapon", "barrel", "clavicle", "thigh", "shin", "foot", "jet")
        )
    ]

    def start(label):
        action = bpy.data.actions.new(label)
        action.use_fake_user = True
        rig.animation_data.action = action
        return action

    def key(frame, changes, lift=0, recoil=0, advance=0):
        for label in driven:
            pb = rig.pose.bones[label]
            pb.rotation_mode = "QUATERNION"
            q = rest[label].inverted() @ changes.get(label, rot()) @ rest[label]
            if frame > 1 and q.dot(pb.rotation_quaternion) < 0:
                q.negate()
            pb.rotation_quaternion = q
            pb.keyframe_insert("rotation_quaternion", frame=frame, group=label)
        for label, delta in [("pelvis", V((0, -advance, lift))), ("barrel", V((0, 0, recoil)))]:
            if label in rest:
                pb = rig.pose.bones[label]
                pb.location = rest[label].inverted() @ delta * scale
                pb.keyframe_insert("location", frame=frame, group=label)

    idle = start("Idle")
    for f, t in [(1, 0), (22, 1), (46, 0), (68, -0.55), (91, 0)]:
        key(
            2 * f - 1 if k == 1 else f,
            {
                "chest": rot(-1.55 * t),
                "neck": rot(1 * t),
                "head": rot(0.55 * t, 0, -2 * t),
                "upper_arm.R": rot(1.7 * t),
                "upper_arm.L": rot(1.7 * t),
            },
            2.1 * t,
        )
    action = start(["Charge", "RisingCut", "HoverFire"][k])
    if k == 0:
        for f, w, kick in [
            (1, 0, 0),
            (11, 0.74, 0),
            (19, 1, 0),
            (39, 1, 0),
            (41, 1, 1),
            (47, 1, 0),
            (55, 0.89, 0),
            (73, 0, 0),
        ]:
            key(
                f,
                {
                    "spine": rot(6 * w - 8 * kick, 0, 9 * w),
                    "chest": rot(0, 0, 5 * w),
                    "head": rot(-6 * w, 0, -14 * w),
                    "upper_arm.R": rot(-72 * w, -10 * w, -14 * w),
                    "forearm.R": rot(-18 * w - 6 * kick),
                    "upper_arm.L": rot(23 * w),
                    "forearm.L": rot(-70 * w),
                    "thigh.L": rot(-12 * w),
                    "shin.L": rot(20 * w),
                    "foot.L": rot(-8 * w),
                },
                -7 * w,
                10 * kick,
            )
    elif k == 1:
        blade_motion(
            key,
            RISING,
            [
                (1, 0, 0),
                (13, 0, 0),
                (17, 87, 49),
                (22, 227, 0),
                (51, 227, 0),
                (60, 120, 40),
                (69, 0, 0),
                (79, 0, 0),
            ],
        )
        start("FiveCuts")
        blade_motion(
            key,
            COMBO,
            [
                (1, 0, 0),
                (5, 105, 44),
                (9, 207, 0),
                (81, 207, 0),
                (87, 236, 37),
                (92, 310, 0),
                (111, 310, 0),
                (122, 151, 62),
                (134, 0, 0),
                (145, 0, 0),
            ],
        )
    else:
        for f, w, h, kick in [
            (1, 0, 0, 0),
            (10, 0.45, 0, 0),
            (20, 1, 95, 0),
            (29, 1, 121, 1),
            (33, 1, 122, 0),
            (38, 1, 122, -1),
            (43, 1, 121, 0),
            (56, 1, 94, 0),
            (69, 0.33, 6, 0),
            (78, 0, 0, 0),
        ]:
            d = {
                "spine": rot(6 * w),
                "head": rot(-17 * w),
                "thigh.R": rot(-43 * w),
                "shin.R": rot(75 * w),
                "foot.R": rot(-11 * w),
                "thigh.L": rot(7 * w),
                "shin.L": rot(24 * w),
            }
            for s, suf in sides:
                d["upper_arm" + suf] = rot((-76 - 15 * s) * w, 11 * s * w)
                d["forearm" + suf] = rot((-28 + 15 * s) * w)
                d["hand" + suf] = rot(-15 * max(0, -s * kick))
                d["jet" + suf] = rot(-20 * w)
            key(f, d, h)
    # Resolve boot contact from the actual skinned sole vertices. Bake a
    # pelvis offset per sample without flattening the intentional hover arc.
    for clip in list(bpy.data.actions):
        rig.animation_data.action = clip
        correction = []
        for frame in range(1, int(clip.frame_range[1]) + 1):
            scene.frame_set(frame)
            graph = bpy.context.evaluated_depsgraph_get()
            minimum = min(
                corner[2]
                for obj in rig.children
                if " / Leg." in obj.name
                for corner in obj.evaluated_get(graph).bound_box
            )
            pb = rig.pose.bones["pelvis"]
            dz = -minimum if k != 2 or clip == idle else max(0, -minimum)
            correction.append(pb.location.copy() + rest["pelvis"].inverted() @ V((0, 0, dz)))
        for f, offset in enumerate(correction, 1):
            pb.location = offset
            pb.keyframe_insert("location", frame=f, group="pelvis")
    rig.animation_data.action = idle
    scene.frame_set(1)


def build(index):
    global k, name, floor, front, back, scale
    k = index
    name = ["ray", "edge", "kite"][k]
    floor = [968, 974, 978][k]
    front = [323, 337, 315][k]
    back = [1218, 1200, 1222][k]
    scale = [1.9, 1.78, 1.85][k] / (floor - 14)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    palette()
    skeleton()
    torso()
    head()
    for s, suf in sides:
        leg(s, suf)
        arm(s, suf)
        weapon(s, suf)
    animate()
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            view = area.spaces.active
            view.region_3d.view_distance = 3.35
            view.region_3d.view_location = (0, 0, 0.94)
            view.region_3d.view_rotation = rot(87, 0, -16)
            view.shading.color_type = "TEXTURE"
            view.overlay.show_floor = False
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / (name + ".blend")), compress=True)
    # glTF skin transforms are driven by joints. Detach the identity
    # parent only for export to avoid a redundant transform on every mesh.
    for obj in list(rig.children):
        obj.parent = None
    bpy.context.view_layer.update()
    bpy.ops.export_scene.gltf(
        filepath=str(OUT / (name + ".glb")),
        export_format="GLB",
        export_animations=True,
        export_skins=True,
        export_animation_mode="ACTIONS",
        export_force_sampling=True,
        export_yup=True,
        export_materials="EXPORT",
    )


if __name__ == "__main__":
    for key in sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else ["ray", "edge", "kite"]:
        build(["ray", "edge", "kite"].index(key))
