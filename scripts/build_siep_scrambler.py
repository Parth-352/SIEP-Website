"""
SIEP E-Bike Challenge (Self-Manufactured Class) — Audit-Fixed Double-Cradle Scrambler
Units: 1 Blender Unit = 1 Meter | Forward: +Y | Origin: Ground Midpoint of Wheelbase (0,0,0)
Zero-Blue Studio Palette | Clean Quad Topology | Hollow 36mm OD Main / 25mm Brace Tubes
"""

import math
import os
import struct
import zlib
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

# ==============================================================================
# HARD ENGINEERING & RULEBOOK CONSTANTS (ALL METERS)
# ==============================================================================
WHEELBASE = 1.400          # Exact 1.40 m (allowed 1.22 - 1.57 m)
FRONT_Y = WHEELBASE * 0.5  # +0.700 m (+Y forward)
REAR_Y = -WHEELBASE * 0.5  # -0.700 m

FRONT_RIM_R = 0.2286       # 18" spoked rim
FRONT_TIRE_R = 0.308       # 616 mm OD
FRONT_TIRE_W = 0.115

REAR_RIM_R = 0.2159        # 17" spoked rim
REAR_TIRE_R = 0.305        # 610 mm OD
REAR_TIRE_W = 0.146

FRONT_AXLE = Vector((0.0, FRONT_Y, FRONT_TIRE_R))
REAR_AXLE = Vector((0.0, REAR_Y, REAR_TIRE_R))

RAKE_DEG = 27.0
RAKE_RAD = math.radians(RAKE_DEG)
FORK_UP = Vector((0.0, -math.sin(RAKE_RAD), math.cos(RAKE_RAD))).normalized()
FORK_FWD = Vector((0.0, math.cos(RAKE_RAD), math.sin(RAKE_RAD))).normalized()

MAIN_OD = 0.036            # 36 mm OD main pipes
MAIN_R = MAIN_OD * 0.5     # 18 mm radius
BRACE_OD = 0.025           # 25 mm OD braces / subframe
BRACE_R = BRACE_OD * 0.5   # 12.5 mm radius
TUBE_WALL = 0.001          # 1 mm hollow wall
FRAME_INNER_HALF_W = 0.110 # 0.22 m inner width around battery
FRAME_X = FRAME_INNER_HALF_W + MAIN_R  # 0.128 m pipe centerline
SWINGARM_PIVOT = Vector((0.0, -0.200, 0.315))
CHAIN_X = -0.075           # Clear between Hub_Rear (-0.065) and Swingarm_Arm_L inner (-0.088)

# 5x7 crisp bitmap font for rulebook stickers
FONT_5X7 = {
    'A': ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    'C': ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    'E': ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    'G': ["01111", "10000", "10000", "10111", "10001", "10001", "01110"],
    'H': ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    'I': ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
    'K': ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    'L': ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    'O': ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    'P': ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    'R': ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    'S': ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    'T': ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    'V': ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    'W': ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
    ' ': ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
    '!': ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
}


def write_png_rgb(filepath, width, height, rgb_bytes):
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = b"".join(b"\x00" + rgb_bytes[y * width * 3 : (y + 1) * width * 3] for y in range(height))
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw, 6)) + chunk(b"IEND", b"")
    with open(filepath, "wb") as f:
        f.write(png)


def make_label_png_material(name, lines, bg=(250, 200, 12), fg=(16, 16, 18), border=(16, 16, 18)):
    w, h = 256, 128
    buf = bytearray([bg[0], bg[1], bg[2]] * (w * h))

    def set_px(x, y, c):
        if 0 <= x < w and 0 <= y < h:
            idx = (y * w + x) * 3
            buf[idx], buf[idx + 1], buf[idx + 2] = c

    # Crisp border frame
    for x in range(w):
        for y in range(h):
            if x < 6 or x >= w - 6 or y < 6 or y >= h - 6:
                set_px(x, y, border)

    scale = 4 if len(lines) == 1 else 3
    line_h = 7 * scale + 10
    total_h = len(lines) * line_h - 10
    start_y = (h - total_h) // 2

    for li, text in enumerate(lines):
        text_w = len(text) * 6 * scale - scale
        sx = (w - text_w) // 2
        sy = start_y + li * line_h
        for ci, ch in enumerate(text):
            glyph = FONT_5X7.get(ch.upper(), FONT_5X7[' '])
            for gy, row in enumerate(glyph):
                for gx, bit in enumerate(row):
                    if bit == '1':
                        for dy in range(scale):
                            for dx in range(scale):
                                set_px(sx + ci * 6 * scale + gx * scale + dx, sy + gy * scale + dy, fg)

    tmp_path = f"/tmp/{name}.png"
    write_png_rgb(tmp_path, w, h, bytes(buf))
    img = bpy.data.images.load(tmp_path, check_existing=True)
    img.pack()

    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.25
    bsdf.inputs["Metallic"].default_value = 0.04
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.extension = 'CLIP'
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def apply_planar_uv(obj, axis='+X'):
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_layer = mesh.uv_layers.active.data
    verts = mesh.vertices
    xs = [v.co.x for v in verts]
    ys = [v.co.y for v in verts]
    zs = [v.co.z for v in verts]
    dx = max(1e-5, max(xs) - min(xs))
    dy = max(1e-5, max(ys) - min(ys))
    dz = max(1e-5, max(zs) - min(zs))
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            co = verts[mesh.loops[li].vertex_index].co
            if axis == '+Z_SWAP':
                u = (co.y - min(ys)) / dy
                v = 1.0 - (co.x - min(xs)) / dx
            elif axis == '+Z':
                u = (co.x - min(xs)) / dx
                v = (co.y - min(ys)) / dy
            elif axis == '+X':
                u = (co.y - min(ys)) / dy
                v = (co.z - min(zs)) / dz
            elif axis == '-X':
                u = 1.0 - (co.y - min(ys)) / dy
                v = (co.z - min(zs)) / dz
            else:
                u = (co.x - min(xs)) / dx
                v = (co.z - min(zs)) / dz
            uv_layer[li].uv = (u, v)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0


def get_col(name):
    col = bpy.data.collections.get(name)
    if col is None:
        col = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(col)
    return col


def attach_obj(obj, col, mat=None):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    if mat:
        if obj.data.materials:
            obj.data.materials[0] = mat
        else:
            obj.data.materials.append(mat)
    if obj.type == 'MESH':
        for p in obj.data.polygons:
            p.use_smooth = True
    return obj


def make_pbr(name, color, metallic=0.0, roughness=0.4, emission=None, em_strength=0.0, coat=0.0):
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = coat
        if emission is not None and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = em_strength
    return mat


def init_materials():
    powder_mat = make_pbr("Mat_Frame_PowderCoat", (0.032, 0.032, 0.035), metallic=0.16, roughness=0.52)
    nt = powder_mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 140.0
    noise.inputs["Detail"].default_value = 6.0
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.44, 0.44, 0.44, 1.0)
    ramp.color_ramp.elements[1].color = (0.58, 0.58, 0.58, 1.0)
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Roughness"])

    return {
        "frame_powder": powder_mat,
        "weld_bead": make_pbr("Mat_Weld_Powder", (0.055, 0.055, 0.058), metallic=0.25, roughness=0.40),
        "alloy": make_pbr("Mat_Machined_Alloy", (0.74, 0.75, 0.76), metallic=0.95, roughness=0.20),
        "gunmetal": make_pbr("Mat_Anodized_Gunmetal", (0.14, 0.145, 0.155), metallic=0.86, roughness=0.28),
        "panel_side": make_pbr("Mat_BatteryPanel_Angular", (0.11, 0.115, 0.125), metallic=0.55, roughness=0.32, coat=0.25),
        "chrome": make_pbr("Mat_Fork_Chrome", (0.92, 0.92, 0.92), metallic=1.0, roughness=0.05),
        "gold_fork": make_pbr("Mat_Fork_Gold", (0.78, 0.55, 0.14), metallic=0.94, roughness=0.20),
        "brass": make_pbr("Mat_Brass_Nipple", (0.78, 0.58, 0.20), metallic=0.96, roughness=0.22),
        "chain_gold": make_pbr("Mat_Drive_Chain", (0.62, 0.46, 0.16), metallic=0.92, roughness=0.28),
        "orange_accent": make_pbr("Mat_RidersBay_Orange", (0.95, 0.38, 0.04), metallic=0.35, roughness=0.22, coat=0.35),
        "orange_hv": make_pbr("Mat_HV_Cable_Orange", (0.98, 0.32, 0.02), metallic=0.02, roughness=0.38),
        "tire_rubber": make_pbr("Mat_Knobby_Tire", (0.025, 0.025, 0.028), metallic=0.0, roughness=0.70),
        "nylon_black": make_pbr("Mat_Nylon_Polymer", (0.045, 0.045, 0.050), metallic=0.0, roughness=0.48),
        "seat_vinyl": make_pbr("Mat_Seat_Leather", (0.065, 0.042, 0.032), metallic=0.02, roughness=0.52),
        "seat_piping": make_pbr("Mat_Seat_Piping_Orange", (0.92, 0.42, 0.08), metallic=0.05, roughness=0.42),
        "battery_box": make_pbr("Mat_BatteryBox_Coat", (0.18, 0.185, 0.195), metallic=0.45, roughness=0.36),
        "motor_cast": make_pbr("Mat_Motor_Housing", (0.12, 0.125, 0.13), metallic=0.78, roughness=0.36),
        "rotor_solid": make_pbr("Mat_Brake_Rotor_Solid", (0.72, 0.73, 0.74), metallic=0.96, roughness=0.18),
        "caliper_orange": make_pbr("Mat_Caliper_Anodized", (0.94, 0.36, 0.04), metallic=0.88, roughness=0.22),
        "kill_red": make_pbr("Mat_KillSwitch_Red", (0.86, 0.04, 0.04), metallic=0.08, roughness=0.28),
        "sticker_swap": make_label_png_material("Mat_Sticker_SwapArea", ["SWAP AREA"]),
        "sticker_hv": make_label_png_material("Mat_Sticker_HighVoltage", ["HIGH", "VOLTAGE"]),
        "sticker_kill": make_label_png_material("Mat_Sticker_KillSwitch", ["KILL", "SWITCH"]),
        "plate_white": make_pbr("Mat_NumberPlate_White", (0.90, 0.89, 0.86), metallic=0.05, roughness=0.30),
        "led_warm": make_pbr("Mat_Headlight_Warm", (1.0, 0.96, 0.88), metallic=0.0, roughness=0.08, emission=(1.0, 0.96, 0.88), em_strength=2.2),
        "tail_red": make_pbr("Mat_Tail_Red_LED", (0.95, 0.05, 0.04), metallic=0.0, roughness=0.12, emission=(0.95, 0.05, 0.04), em_strength=4.5),
        "dash_amber": make_pbr("Mat_Dash_Display", (0.98, 0.62, 0.12), metallic=0.0, roughness=0.15, emission=(0.98, 0.62, 0.12), em_strength=2.4),
        "copper": make_pbr("Mat_Copper_Bus", (0.86, 0.42, 0.20), metallic=0.96, roughness=0.20),
        "floor_gloss": make_pbr("Mat_Glossy_Dark_Floor", (0.024, 0.024, 0.027), metallic=0.06, roughness=0.30),
    }


# ==============================================================================
# CLEAN QUAD-TOPOLOGY GEOMETRY HELPERS
# ==============================================================================
def eval_catmull_rom(pts, samples_per_seg=8):
    vecs = [Vector(p) for p in pts]
    if len(vecs) < 2:
        return vecs
    if len(vecs) == 2:
        return [vecs[0].lerp(vecs[1], i / samples_per_seg) for i in range(samples_per_seg + 1)]
    ext = [vecs[0] + (vecs[0] - vecs[1])] + vecs + [vecs[-1] + (vecs[-1] - vecs[-2])]
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        n = samples_per_seg
        for s in range(n + (1 if i == len(ext) - 3 else 0)):
            t = s / n
            t2, t3 = t * t, t * t * t
            pos = 0.5 * (
                (2.0 * p1)
                + (-p0 + p2) * t
                + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
            )
            out.append(pos)
    return out


def build_hollow_quad_tube(name, ctrl_pts, outer_r, wall_thickness, col, mat, radial_segs=24, samples_per_seg=8, open_end=False):
    path = eval_catmull_rom(ctrl_pts, samples_per_seg)
    inner_r = max(0.0008, outer_r - wall_thickness)
    bm = bmesh.new()

    t0 = (path[1] - path[0]).normalized()
    ref = Vector((1, 0, 0)) if abs(t0.x) < 0.85 else Vector((0, 0, 1))
    n_vec = t0.cross(ref).normalized()
    b_vec = t0.cross(n_vec).normalized()

    outer_rings, inner_rings = [], []
    for idx, pos in enumerate(path):
        if idx == 0:
            tangent = (path[1] - path[0]).normalized()
        elif idx == len(path) - 1:
            tangent = (path[-1] - path[-2]).normalized()
        else:
            tangent = (path[idx + 1] - path[idx - 1]).normalized()

        rot_q = t0.rotation_difference(tangent)
        n_vec = (rot_q @ n_vec).normalized()
        b_vec = tangent.cross(n_vec).normalized()
        t0 = tangent

        ring_o, ring_i = [], []
        for k in range(radial_segs):
            ang = (k / radial_segs) * 2.0 * math.pi
            dir_r = n_vec * math.cos(ang) + b_vec * math.sin(ang)
            ring_o.append(bm.verts.new(pos + dir_r * outer_r))
            ring_i.append(bm.verts.new(pos + dir_r * inner_r))
        outer_rings.append(ring_o)
        inner_rings.append(ring_i)

    for i in range(len(path) - 1):
        for k in range(radial_segs):
            kn = (k + 1) % radial_segs
            bm.faces.new((outer_rings[i][k], outer_rings[i][kn], outer_rings[i + 1][kn], outer_rings[i + 1][k]))
            bm.faces.new((inner_rings[i + 1][k], inner_rings[i + 1][kn], inner_rings[i][kn], inner_rings[i][k]))

    for k in range(radial_segs):
        kn = (k + 1) % radial_segs
        bm.faces.new((inner_rings[0][k], inner_rings[0][kn], outer_rings[0][kn], outer_rings[0][k]))
        bm.faces.new((outer_rings[-1][k], outer_rings[-1][kn], inner_rings[-1][kn], inner_rings[-1][k]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    attach_obj(obj, col, mat)
    if open_end:
        bev = obj.modifiers.new("Bevel", 'BEVEL')
        bev.width = 0.00025
        bev.segments = 2
        bev.limit_method = 'ANGLE'
    return obj


def make_weld_collar(name, center, axis_vec, tube_r, col, mat):
    axis = Vector(axis_vec).normalized()
    rot = axis.to_track_quat('Z', 'Y').to_euler()
    bpy.ops.mesh.primitive_torus_add(
        major_segments=24, minor_segments=10,
        major_radius=tube_r + 0.0018, minor_radius=0.0038,
        location=center, rotation=rot,
    )
    obj = bpy.context.active_object
    obj.name = name
    return attach_obj(obj, col, mat)


def make_quad_box(name, center, size, col, mat, rotation=(0, 0, 0), bevel=0.003, uv_axis=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=center, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if uv_axis:
        apply_planar_uv(obj, axis=uv_axis)
    if bevel > 0:
        b = obj.modifiers.new("Bevel", 'BEVEL')
        b.width = bevel
        b.segments = 2
        b.limit_method = 'ANGLE'
    return attach_obj(obj, col, mat)


def make_quad_cyl(name, p1, p2, radius, col, mat, segs=24, bevel=0.0015):
    v1, v2 = Vector(p1), Vector(p2)
    diff = v2 - v1
    mid = (v1 + v2) * 0.5
    rot = diff.normalized().to_track_quat('Z', 'Y').to_euler()
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=segs, radius=radius, depth=diff.length, location=mid, rotation=rot, end_fill_type='NGON'
    )
    obj = bpy.context.active_object
    obj.name = name
    if bevel > 0:
        b = obj.modifiers.new("Bevel", 'BEVEL')
        b.width = bevel
        b.segments = 2
        b.limit_method = 'ANGLE'
    return attach_obj(obj, col, mat)


def make_hex_bolt_nut(name, pos, axis_dir, length, col, mat_bolt, r=0.0045):
    ax = Vector(axis_dir).normalized()
    p1 = Vector(pos) - ax * (length * 0.5)
    p2 = Vector(pos) + ax * (length * 0.5)
    rot = ax.to_track_quat('Z', 'Y').to_euler()
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=r * 1.75, depth=r * 1.2, location=p1, rotation=rot)
    head = bpy.context.active_object
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=r, depth=length, location=pos, rotation=rot)
    shaft = bpy.context.active_object
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=r * 1.75, depth=r * 1.4, location=p2 - ax * (r * 0.6), rotation=rot)
    nut = bpy.context.active_object
    bpy.ops.object.select_all(action='DESELECT')
    head.select_set(True)
    shaft.select_set(True)
    nut.select_set(True)
    bpy.context.view_layer.objects.active = head
    bpy.ops.object.join()
    head.name = name
    return attach_obj(head, col, mat_bolt)


def make_helix(name, p1, p2, coil_r, wire_r, turns, col, mat):
    v1, v2 = Vector(p1), Vector(p2)
    axis = v2 - v1
    z_dir = axis.normalized()
    x_dir = z_dir.orthogonal().normalized()
    y_dir = z_dir.cross(x_dir).normalized()
    steps = turns * 18
    pts = []
    for i in range(steps + 1):
        t = i / steps
        ang = t * turns * 2.0 * math.pi
        pts.append(v1 + z_dir * (t * axis.length) + (x_dir * math.cos(ang) + y_dir * math.sin(ang)) * coil_r)
    return build_hollow_quad_tube(name, pts, wire_r, wire_r * 0.5, col, mat, radial_segs=10, samples_per_seg=1)


# ==============================================================================
# 1. DOUBLE-CRADLE FRAME (36mm MAIN PIPES, 25mm BRACES, 0.22m INNER WIDTH)
#    Clean Swingarm Clevis Clearance | Unobstructed Open 1mm-Wall Inspection Stub
# ==============================================================================
def build_frame(mats):
    col = get_col("01_Chassis_DoubleCradle")

    head_bot = FRONT_AXLE + FORK_UP * 0.440 - FORK_FWD * 0.038
    head_top = FRONT_AXLE + FORK_UP * 0.640 - FORK_FWD * 0.038
    build_hollow_quad_tube("Frame_HeadTube", [head_bot, head_top], 0.028, 0.004, col, mats["frame_powder"], radial_segs=28, samples_per_seg=2)

    # Nylon Steering Stops on lower head tube area
    for side, s in [("L", -1.0), ("R", 1.0)]:
        stop_pos = head_bot + FORK_FWD * 0.030 + Vector((s * 0.027, 0.0, 0.008))
        make_quad_box(f"SteeringStop_Nylon_{side}", stop_pos, (0.014, 0.018, 0.020), col, mats["nylon_black"], rotation=(RAKE_RAD, 0, s * 0.25), bevel=0.002)

    for side, s in [("L", -1.0), ("R", 1.0)]:
        fx = s * FRAME_X  # 0.128 m centerline -> 0.220 m clear inner width around battery

        # 1) Upper Main Pipe (36 mm OD)
        upper_pts = [
            (s * 0.024, head_top.y - 0.016, head_top.z - 0.028),
            (fx * 0.72, 0.300, 0.785),
            (fx, 0.160, 0.715),
            (fx, -0.040, 0.685),
            (fx, -0.210, 0.680),
        ]
        build_hollow_quad_tube(f"Frame_MainPipe_{side}", upper_pts, MAIN_R, TUBE_WALL, col, mats["frame_powder"], 24, 7)

        # 2) Lower Cradle Main Pipe (36 mm OD)
        cradle_pts = [
            (s * 0.024, head_bot.y - 0.012, head_bot.z + 0.020),
            (fx * 0.78, 0.375, 0.440),
            (fx, 0.285, 0.215),
            (fx, 0.060, 0.200),
            (fx, -0.155, 0.210),
            (fx, -0.215, 0.320),
            (fx, -0.210, 0.680),
        ]
        build_hollow_quad_tube(f"Frame_Cradle_{side}", cradle_pts, MAIN_R, TUBE_WALL, col, mats["frame_powder"], 24, 7)

        # 25 mm OD Side Truss Braces visibly separating & bracing the two main pipes per side
        side_braces = [
            (f"Frame_SideBrace_Front_{side}", (fx * 0.84, 0.265, 0.755), (fx * 0.88, 0.345, 0.365)),
            (f"Frame_SideBrace_Rear_{side}", (fx, -0.060, 0.685), (fx, -0.210, 0.365)),
        ]
        for bname, p1, p2 in side_braces:
            build_hollow_quad_tube(bname, [p1, p2], BRACE_R, TUBE_WALL, col, mats["frame_powder"], 20, 2)
            make_weld_collar(f"WeldBead_{bname}_A", p1, Vector(p2) - Vector(p1), BRACE_R, col, mats["weld_bead"])
            make_weld_collar(f"WeldBead_{bname}_B", p2, Vector(p2) - Vector(p1), BRACE_R, col, mats["weld_bead"])

        # Triangulated Rear Subframe (25 mm OD)
        sub_top_pts = [
            (fx, -0.210, 0.680),
            (fx * 0.94, -0.450, 0.695),
            (fx * 0.86, -0.680, 0.725),
        ]
        build_hollow_quad_tube(f"Frame_Subframe_Upper_{side}", sub_top_pts, BRACE_R, TUBE_WALL, col, mats["frame_powder"], 20, 4)

        sub_low_p1 = (fx, -0.215, 0.345)
        sub_low_p2 = (fx * 0.86, -0.650, 0.718)
        build_hollow_quad_tube(f"Frame_Subframe_Lower_{side}", [sub_low_p1, sub_low_p2], BRACE_R, TUBE_WALL, col, mats["frame_powder"], 20, 2)

        sub_mid_p1 = (fx * 0.96, -0.370, 0.485)
        sub_mid_p2 = (fx * 0.94, -0.450, 0.695)
        build_hollow_quad_tube(f"Frame_Subframe_TriBrace_{side}", [sub_mid_p1, sub_mid_p2], BRACE_R * 0.85, TUBE_WALL, col, mats["frame_powder"], 16, 2)

        # Swingarm Pivot Boss Plate OUTSIDE Swingarm_Arm (X = +-0.132, Swingarm inside at X = +-0.106)
        make_quad_box(f"Frame_SwingarmPivotPlate_{side}", (s * 0.134, -0.200, 0.338), (0.012, 0.088, 0.145), col, mats["frame_powder"], bevel=0.003)

        # Weld Beads at ALL tube junctions
        make_weld_collar(f"WeldBead_HeadTop_{side}", (s * 0.026, head_top.y - 0.018, head_top.z - 0.028), (s * 0.4, -1.0, -0.2), MAIN_R, col, mats["weld_bead"])
        make_weld_collar(f"WeldBead_HeadBot_{side}", (s * 0.026, head_bot.y - 0.014, head_bot.z + 0.020), (s * 0.4, -0.6, -1.0), MAIN_R, col, mats["weld_bead"])
        make_weld_collar(f"WeldBead_MainRear_{side}", (fx, -0.210, 0.680), (0.0, 0.0, 1.0), MAIN_R, col, mats["weld_bead"])
        make_weld_collar(f"WeldBead_SubLowerA_{side}", sub_low_p1, Vector(sub_low_p2) - Vector(sub_low_p1), BRACE_R, col, mats["weld_bead"])
        make_weld_collar(f"WeldBead_SubLowerB_{side}", sub_low_p2, Vector(sub_low_p2) - Vector(sub_low_p1), BRACE_R, col, mats["weld_bead"])
        make_weld_collar(f"WeldBead_TriMidA_{side}", sub_mid_p1, Vector(sub_mid_p2) - Vector(sub_mid_p1), BRACE_R * 0.85, col, mats["weld_bead"])
        make_weld_collar(f"WeldBead_TriMidB_{side}", sub_mid_p2, Vector(sub_mid_p2) - Vector(sub_mid_p1), BRACE_R * 0.85, col, mats["weld_bead"])

    # Unobstructed Open 1mm-Wall Inspection Stub on Left Subframe (extends laterally -X cleanly!)
    build_hollow_quad_tube(
        "Frame_InspectionEnd_OpenWall_L",
        [(-FRAME_X, -0.210, 0.680), (-FRAME_X - 0.048, -0.210, 0.680)],
        MAIN_R,
        TUBE_WALL,
        col,
        mats["frame_powder"],
        radial_segs=32,
        samples_per_seg=2,
        open_end=True,
    )
    make_weld_collar("WeldBead_InspectStub_L", (-FRAME_X - 0.012, -0.210, 0.680), (1, 0, 0), MAIN_R, col, mats["weld_bead"])

    # Rear Subframe Kick-Up Hoop
    hoop_pts = [
        (-FRAME_X * 0.86, -0.675, 0.724),
        (-FRAME_X * 0.72, -0.745, 0.745),
        (0.0, -0.770, 0.755),
        (FRAME_X * 0.72, -0.745, 0.745),
        (FRAME_X * 0.86, -0.675, 0.724),
    ]
    build_hollow_quad_tube("Frame_RearLoop", hoop_pts, BRACE_R, TUBE_WALL, col, mats["frame_powder"], 20, 5)

    # 25 mm OD Cross-Braces (including Front Seat Support Crossbar at Y=-0.145)
    crosses = [
        ("Frame_CrossBrace_Front", (-FRAME_X, 0.285, 0.215), (FRAME_X, 0.285, 0.215)),
        ("Frame_CrossBrace_MotorF", (-FRAME_X, 0.060, 0.200), (FRAME_X, 0.060, 0.200)),
        ("Frame_CrossBrace_MotorR", (-FRAME_X, -0.165, 0.218), (FRAME_X, -0.165, 0.218)),
        ("Frame_CrossBrace_SeatFront", (-FRAME_X, -0.145, 0.682), (FRAME_X, -0.145, 0.682)),
        ("Frame_CrossBrace_ShockTop", (-FRAME_X, -0.210, 0.680), (FRAME_X, -0.210, 0.680)),
        ("Frame_CrossBrace_SubMid", (-FRAME_X * 0.94, -0.450, 0.695), (FRAME_X * 0.94, -0.450, 0.695)),
    ]
    for cname, p1, p2 in crosses:
        build_hollow_quad_tube(cname, [p1, p2], BRACE_R, TUBE_WALL, col, mats["frame_powder"], 20, 2)
        make_weld_collar(f"WeldBead_{cname}_L", p1, (1, 0, 0), BRACE_R, col, mats["weld_bead"])
        make_weld_collar(f"WeldBead_{cname}_R", p2, (1, 0, 0), BRACE_R, col, mats["weld_bead"])

    # Swingarm Pivot Shaft + Lock Nuts
    make_quad_cyl("Frame_SwingarmPivot", (-0.152, SWINGARM_PIVOT.y, SWINGARM_PIVOT.z), (0.152, SWINGARM_PIVOT.y, SWINGARM_PIVOT.z), 0.014, col, mats["alloy"], 24)
    make_hex_bolt_nut("Fastener_SwingarmPivot", (0.0, SWINGARM_PIVOT.y, SWINGARM_PIVOT.z), (1, 0, 0), 0.312, col, mats["alloy"], r=0.011)

    # Welded Frame Mounting Tabs + Fasteners
    tabs = [
        ("MountTab_Battery_FL", (-0.114, 0.260, 0.362), (0.024, 0.032, 0.024)),
        ("MountTab_Battery_FR", (0.114, 0.260, 0.362), (0.024, 0.032, 0.024)),
        ("MountTab_Battery_RL", (-0.114, 0.040, 0.362), (0.024, 0.032, 0.024)),
        ("MountTab_Battery_RR", (0.114, 0.040, 0.362), (0.024, 0.032, 0.024)),
        ("MountTab_Motor_L", (-0.112, -0.055, 0.245), (0.024, 0.062, 0.052)),
        ("MountTab_Motor_R", (0.112, -0.055, 0.245), (0.024, 0.062, 0.052)),
        ("MountTab_FuseHolder", (FRAME_X, -0.080, 0.665), (0.030, 0.052, 0.022)),
        ("MountTab_KillSwitch_Side", (FRAME_X + 0.016, 0.160, 0.700), (0.024, 0.046, 0.046)),
    ]
    for tname, pos, sz in tabs:
        make_quad_box(tname, pos, sz, col, mats["frame_powder"], bevel=0.002)
        make_hex_bolt_nut(f"Fastener_{tname}", pos, (1, 0, 0), sz[0] + 0.014, col, mats["alloy"], r=0.004)


# ==============================================================================
# 2. WHEELS, FORKS, SWINGARM (CLEAR OF PIVOT/CHAIN), CALIPER MOUNTS & FENDERS
# ==============================================================================
def build_wheel_and_solid_brake(prefix, axle, rim_r, tire_r, tire_w, disc_r, disc_side, col, mats):
    ax = Vector(axle)
    tube_r = (tire_r - rim_r) * 0.54
    major_r = tire_r - tube_r

    bpy.ops.mesh.primitive_torus_add(
        major_segments=56, minor_segments=18,
        major_radius=major_r, minor_radius=tube_r,
        location=ax, rotation=(0.0, math.pi / 2.0, 0.0),
    )
    tire = bpy.context.active_object
    tire.scale = (1.0, 1.0, tire_w / (tube_r * 2.0))
    bpy.ops.object.transform_apply(scale=True)

    bm = bmesh.new()
    for i in range(36):
        ang = (i / 36) * 2.0 * math.pi
        cy = ax.y + math.cos(ang) * (tire_r - 0.008)
        cz = ax.z + math.sin(ang) * (tire_r - 0.008)
        rot_q = Vector((0.0, math.cos(ang), math.sin(ang))).to_track_quat('Z', 'X').to_matrix().to_4x4()
        offsets = [0.0, -tire_w * 0.26, tire_w * 0.26] if i % 2 == 0 else [-tire_w * 0.14, tire_w * 0.14]
        for ox in offsets:
            m = Matrix.Translation((ax.x + ox, cy, cz)) @ rot_q @ Matrix.Diagonal((tire_w * 0.24, 0.032, 0.012, 1.0))
            bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    tm = bpy.data.meshes.new(f"{prefix}_TreadMesh")
    bm.to_mesh(tm)
    bm.free()
    to = bpy.data.objects.new(f"{prefix}_TreadTmp", tm)
    bpy.context.scene.collection.objects.link(to)
    bpy.ops.object.select_all(action='DESELECT')
    tire.select_set(True)
    to.select_set(True)
    bpy.context.view_layer.objects.active = tire
    bpy.ops.object.join()
    tire.name = f"Tire_{prefix}_Knobby"
    attach_obj(tire, col, mats["tire_rubber"])

    bpy.ops.mesh.primitive_torus_add(
        major_segments=56, minor_segments=14,
        major_radius=rim_r - 0.012, minor_radius=0.022,
        location=ax, rotation=(0.0, math.pi / 2.0, 0.0),
    )
    rim = bpy.context.active_object
    rim.name = f"Rim_{prefix}"
    rim.scale = (1.0, 1.0, 1.55)
    bpy.ops.object.transform_apply(scale=True)
    attach_obj(rim, col, mats["gunmetal"])

    make_quad_cyl(f"Hub_{prefix}", (ax.x - 0.065, ax.y, ax.z), (ax.x + 0.065, ax.y, ax.z), 0.044, col, mats["alloy"], 28)

    bm_sp, bm_np = bmesh.new(), bmesh.new()
    for i in range(36):
        side = 1.0 if i % 2 == 0 else -1.0
        cross = 1.0 if (i // 2) % 2 == 0 else -1.0
        ar = (i / 36) * 2.0 * math.pi
        ah = ar + cross * 0.42
        p_rim = Vector((ax.x + side * 0.008, ax.y + math.cos(ar) * (rim_r - 0.024), ax.z + math.sin(ar) * (rim_r - 0.024)))
        p_hub = Vector((ax.x + side * 0.046, ax.y + math.cos(ah) * 0.038, ax.z + math.sin(ah) * 0.038))
        diff = p_rim - p_hub
        rot_m = diff.normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4()
        bmesh.ops.create_cone(bm_sp, cap_ends=False, segments=6, radius1=0.0022, radius2=0.0022, depth=diff.length, matrix=Matrix.Translation((p_rim + p_hub) * 0.5) @ rot_m)
        bmesh.ops.create_cone(bm_np, cap_ends=True, segments=6, radius1=0.0038, radius2=0.0038, depth=0.014, matrix=Matrix.Translation(p_rim - diff.normalized() * 0.011) @ rot_m)
    sm = bpy.data.meshes.new(f"{prefix}_SpokesMesh")
    bm_sp.to_mesh(sm)
    bm_sp.free()
    attach_obj(bpy.data.objects.new(f"Spokes_{prefix}", sm), col, mats["chrome"])
    nm = bpy.data.meshes.new(f"{prefix}_NipplesMesh")
    bm_np.to_mesh(nm)
    bm_np.free()
    attach_obj(bpy.data.objects.new(f"SpokeNipples_{prefix}", nm), col, mats["brass"])

    # SOLID Hydraulic Brake Disc (Front 280mm vs Rear 220mm)
    dx = ax.x + disc_side * 0.064
    make_quad_cyl(f"BrakeDisc_{prefix}_Solid", (dx - 0.003, ax.y, ax.z), (dx + 0.003, ax.y, ax.z), disc_r, col, mats["rotor_solid"], 48, bevel=0.0005)
    make_quad_cyl(f"BrakeCarrier_{prefix}", (dx - 0.004, ax.y, ax.z), (dx + 0.004, ax.y, ax.z), disc_r * 0.55, col, mats["gunmetal"], 32, bevel=0.0005)

    ang = math.radians(145 if prefix == "Front" else 72)
    cpos = Vector((dx, ax.y + math.cos(ang) * (disc_r - 0.018), ax.z + math.sin(ang) * (disc_r - 0.018)))
    make_quad_box(f"BrakeCaliper_{prefix}", cpos, (0.044, 0.068, 0.088), col, mats["caliper_orange"], rotation=(ang, 0, 0), bevel=0.005)
    return cpos


def build_curved_fender(name, axle, clearance, half_w, ang_start_deg, ang_end_deg, col, mat):
    r_arc = (FRONT_TIRE_R if axle == FRONT_AXLE else REAR_TIRE_R) + clearance
    bm = bmesh.new()
    rings = []
    steps = 12
    for i in range(steps + 1):
        a = math.radians(ang_start_deg + (ang_end_deg - ang_start_deg) * (i / steps))
        cy = axle.y + math.cos(a) * r_arc
        cz = axle.z + math.sin(a) * r_arc
        radial = Vector((0.0, math.cos(a), math.sin(a)))
        row = []
        for s in (-1.0, -0.5, 0.0, 0.5, 1.0):
            drop = (s * s) * 0.016
            row.append(bm.verts.new(Vector((s * half_w, cy, cz)) - radial * drop))
        rings.append(row)
    for r in range(len(rings) - 1):
        for c in range(4):
            bm.faces.new((rings[r][c], rings[r][c + 1], rings[r + 1][c + 1], rings[r + 1][c]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.modifiers.new("Solidify", 'SOLIDIFY').thickness = 0.004
    obj.modifiers.new("Bevel", 'BEVEL').width = 0.0012
    return attach_obj(obj, col, mat)


def build_suspension_fenders_and_brakes(mats):
    col = get_col("02_Wheels_Suspension_Brakes")

    # Front Telescopic Fork (27 deg rake, kept!)
    for cname, s_len in [("TripleClamp_Lower", 0.440), ("TripleClamp_Upper", 0.640)]:
        pos = FRONT_AXLE + FORK_UP * s_len - FORK_FWD * 0.016
        make_quad_box(cname, pos, (0.245, 0.082, 0.024), col, mats["alloy"], rotation=(RAKE_RAD, 0, 0), bevel=0.004)
    make_quad_cyl("SteeringStem_Nut", FRONT_AXLE + FORK_UP * 0.655 - FORK_FWD * 0.038, FRONT_AXLE + FORK_UP * 0.670 - FORK_FWD * 0.038, 0.018, col, mats["alloy"], 6, bevel=0.001)

    for side, sx in [("L", -0.098), ("R", 0.098)]:
        p0 = FRONT_AXLE + Vector((sx, 0, 0))
        p_mid = p0 + FORK_UP * 0.28
        p_top = p0 + FORK_UP * 0.665
        make_quad_cyl(f"Fork_LowerSlider_{side}", p0, p_mid + FORK_UP * 0.04, 0.022, col, mats["chrome"], 24)
        make_quad_cyl(f"Fork_UpperTube_{side}", p_mid, p_top, 0.026, col, mats["gold_fork"], 24)
        make_quad_box(f"Fork_AxleLug_{side}", p0, (0.034, 0.052, 0.062), col, mats["alloy"], rotation=(RAKE_RAD, 0, 0), bevel=0.003)

    make_quad_cyl("Axle_Front", FRONT_AXLE + Vector((-0.118, 0, 0)), FRONT_AXLE + Vector((0.118, 0, 0)), 0.012, col, mats["alloy"], 18)
    make_hex_bolt_nut("Fastener_AxleFront", FRONT_AXLE, (1, 0, 0), 0.244, col, mats["alloy"], r=0.010)

    # Rear Swingarm INSIDE Pivot Plates (X = +-0.106 -> inner +-0.088 clears CHAIN_X=-0.075 & Tire=+-0.073!)
    for side, s in [("L", -1.0), ("R", 1.0)]:
        sx = s * 0.106
        build_hollow_quad_tube(
            f"Swingarm_Arm_{side}",
            [(sx, SWINGARM_PIVOT.y, SWINGARM_PIVOT.z), (sx, -0.45, 0.310), (sx, REAR_AXLE.y - 0.015, REAR_AXLE.z)],
            0.018, 0.003, col, mats["alloy"], 16, 4
        )
        # Pivot Spacer & Rear Chain Adjuster Block
        make_quad_cyl(f"Swingarm_PivotSpacer_{side}", (s * 0.106, SWINGARM_PIVOT.y, SWINGARM_PIVOT.z), (s * 0.128, SWINGARM_PIVOT.y, SWINGARM_PIVOT.z), 0.018, col, mats["alloy"], 16)
        make_quad_box(f"Rear_ChainAdjuster_{side}", (sx, REAR_AXLE.y - 0.018, REAR_AXLE.z), (0.024, 0.052, 0.042), col, mats["gunmetal"], bevel=0.002)

    make_quad_box("Swingarm_CrossBridge", (0.0, -0.280, 0.315), (0.205, 0.095, 0.044), col, mats["alloy"], bevel=0.004)
    make_quad_cyl("Axle_Rear", REAR_AXLE + Vector((-0.128, 0, 0)), REAR_AXLE + Vector((0.128, 0, 0)), 0.012, col, mats["alloy"], 18)
    make_hex_bolt_nut("Fastener_AxleRear", REAR_AXLE, (1, 0, 0), 0.264, col, mats["alloy"], r=0.010)

    # Proper Top & Bottom Clevis Shock Mounts + Hex Through-Bolts + Mono-Shock
    sh_bot = Vector((0.0, -0.285, 0.342))
    sh_top = Vector((0.0, -0.210, 0.668))
    sh_dir = (sh_top - sh_bot).normalized()
    for sx in (-0.022, 0.022):
        lbl = 'L' if sx < 0 else 'R'
        make_quad_box(f"ShockMount_Top_Clevis_{lbl}", (sx, sh_top.y, sh_top.z + 0.005), (0.008, 0.036, 0.044), col, mats["frame_powder"], bevel=0.002)
        make_quad_box(f"ShockMount_Bottom_Clevis_{lbl}", (sx, sh_bot.y, sh_bot.z - 0.004), (0.008, 0.038, 0.042), col, mats["alloy"], bevel=0.002)
    make_hex_bolt_nut("Fastener_ShockTop", sh_top, (1, 0, 0), 0.062, col, mats["alloy"], r=0.005)
    make_hex_bolt_nut("Fastener_ShockBottom", sh_bot, (1, 0, 0), 0.062, col, mats["alloy"], r=0.005)

    make_quad_cyl("RearShock_Body", sh_top - sh_dir * 0.145, sh_top, 0.024, col, mats["gunmetal"], 24)
    make_quad_cyl("RearShock_Shaft", sh_bot, sh_top - sh_dir * 0.10, 0.010, col, mats["chrome"], 16)
    make_helix("RearShock_Spring", sh_bot + sh_dir * 0.042, sh_top - sh_dir * 0.048, 0.036, 0.0075, 7, col, mats["caliper_orange"])

    # Wheels + Solid Brake Discs + Caliper Mounting Brackets!
    f_cal = build_wheel_and_solid_brake("Front", FRONT_AXLE, FRONT_RIM_R, FRONT_TIRE_R, FRONT_TIRE_W, 0.140, -1.0, col, mats)
    r_cal = build_wheel_and_solid_brake("Rear", REAR_AXLE, REAR_RIM_R, REAR_TIRE_R, REAR_TIRE_W, 0.110, 1.0, col, mats)

    # Front Brake Caliper Adapter Bracket connecting Fork_AxleLug_L (-0.098, 0.700, 0.308) to BrakeCaliper_Front
    make_quad_cyl("BrakeCaliper_Bracket_Front", (-0.092, FRONT_AXLE.y, FRONT_AXLE.z), (-0.076, f_cal.y + 0.015, f_cal.z - 0.010), 0.012, col, mats["alloy"], 14)
    # Rear Brake Caliper Torque Carrier Plate connecting Axle_Rear / Swingarm_Arm_R (+0.106) to BrakeCaliper_Rear
    make_quad_cyl("BrakeCaliper_Bracket_Rear", (0.096, REAR_AXLE.y, REAR_AXLE.z), (0.078, r_cal.y, r_cal.z - 0.012), 0.012, col, mats["alloy"], 14)

    # Curved Front & Rear Fenders (35 mm clearance) + Fork/Subframe Brackets
    build_curved_fender("Mudguard_Front", FRONT_AXLE, 0.035, 0.072, 42.0, 128.0, col, mats["nylon_black"])
    for side, sx in [("L", -0.098), ("R", 0.098)]:
        p_fork = FRONT_AXLE + FORK_UP * 0.22 + Vector((sx, 0, 0))
        p_fend = Vector((sx * 0.72, FRONT_AXLE.y + 0.030, FRONT_AXLE.z + 0.334))
        make_quad_cyl(f"Mudguard_Front_Bracket_{side}", p_fork, p_fend, 0.0055, col, mats["alloy"], 12)
        make_hex_bolt_nut(f"Fastener_FrontFender_{side}", p_fork, (1, 0, 0), 0.024, col, mats["alloy"], r=0.0035)

    build_curved_fender("Mudguard_Rear", REAR_AXLE, 0.035, 0.082, 42.0, 128.0, col, mats["nylon_black"])
    for side, s in [("L", -1.0), ("R", 1.0)]:
        p_sub = (s * FRAME_X * 0.90, -0.560, 0.708)
        p_rfend = (s * 0.072, REAR_AXLE.y + math.cos(math.radians(82)) * 0.336, REAR_AXLE.z + math.sin(math.radians(82)) * 0.336)
        make_quad_cyl(f"Mudguard_Rear_Bracket_{side}", p_sub, p_rfend, 0.0055, col, mats["alloy"], 12)

    # Hydraulic Brake Lines (Front routes cleanly from Caliper -> Fork Clamp -> MasterCylinder_Front_RH!)
    build_hollow_quad_tube(
        "BrakeLine_Front",
        [(f_cal.x, f_cal.y, f_cal.z + 0.035), (-0.095, 0.56, 0.58), (-0.055, 0.44, 0.84), (0.215, 0.386, 0.945)],
        0.004, 0.001, col, mats["gunmetal"], 10, 5
    )

    # Footpegs, Rear Brake Pedal Pivot, Rear Master Cylinder & Rear Brake Line
    for side, s in [("L", -1.0), ("R", 1.0)]:
        make_quad_box(f"Footpeg_Bracket_{side}", (s * (FRAME_X + 0.014), -0.215, 0.258), (0.020, 0.038, 0.036), col, mats["frame_powder"], bevel=0.002)
        make_quad_box(f"Footpeg_{side}", (s * 0.205, -0.215, 0.258), (0.105, 0.032, 0.022), col, mats["alloy"], bevel=0.003)
        make_hex_bolt_nut(f"Fastener_Footpeg_{side}", (s * (FRAME_X + 0.018), -0.215, 0.258), (0, 1, 0), 0.044, col, mats["alloy"], r=0.004)

    make_quad_cyl("BrakePedal_Pivot_R", (0.145, -0.205, 0.258), (0.188, -0.205, 0.258), 0.008, col, mats["alloy"], 14)
    make_quad_box("BrakePedal_Rear_Foot", (0.182, -0.145, 0.270), (0.032, 0.135, 0.015), col, mats["alloy"], rotation=(0.14, 0, 0), bevel=0.002)
    make_quad_box("RearMasterCylinder", (0.155, -0.235, 0.310), (0.026, 0.045, 0.048), col, mats["gunmetal"], bevel=0.003)
    make_quad_cyl("BrakePedal_Pushrod", (0.172, -0.212, 0.262), (0.155, -0.228, 0.292), 0.004, col, mats["chrome"], 10)
    build_hollow_quad_tube("BrakeLine_Rear", [(r_cal.x, r_cal.y, r_cal.z + 0.025), (0.115, -0.45, 0.335), (0.155, -0.235, 0.310)], 0.004, 0.001, col, mats["gunmetal"], 10, 4)


# ==============================================================================
# 3. BATTERY (0.30 x 0.20 x 0.25m, SHELF BRACKETS, CLEAR TOP LID, OUTER PORT/HV)
#    MOTOR + OUTPUT SHAFT + SPROCKET CARRIER + MOTOR CONTROLLER + SCATTER SHIELD
# ==============================================================================
def build_battery_and_powertrain(mats):
    col = get_col("03_Battery_Powertrain")

    # Battery Box exact size: 0.30 m (Y) x 0.20 m (X) x 0.25 m (Z)
    bat_c = Vector((0.0, 0.150, 0.495))  # X[-0.10, +0.10], Y[0.00, 0.30], Z[0.37, 0.62]
    make_quad_box("BatteryBox", (bat_c.x, bat_c.y, bat_c.z), (0.200, 0.300, 0.250), col, mats["battery_box"], bevel=0.008)

    # Welded/Bolted Battery Support Shelf Rails connecting BatteryBox squarely to MountTab_Battery_*
    for side, s in [("L", -1.0), ("R", 1.0)]:
        make_quad_box(f"Battery_MountShelf_{side}", (s * 0.108, 0.150, 0.362), (0.024, 0.290, 0.016), col, mats["alloy"], bevel=0.002)

    # Top Hinged Lid (clear above side panels!) + Yellow "SWAP AREA" Sticker
    make_quad_box("BatteryBox_TopLid", (bat_c.x, bat_c.y, bat_c.z + 0.132), (0.208, 0.308, 0.018), col, mats["gunmetal"], bevel=0.004)
    for sx in (-0.065, 0.065):
        make_quad_cyl(f"BatteryBox_Hinge_{'L' if sx<0 else 'R'}", (sx - 0.018, bat_c.y - 0.150, bat_c.z + 0.130), (sx + 0.018, bat_c.y - 0.150, bat_c.z + 0.130), 0.007, col, mats["alloy"], 14)
    make_quad_box("BatteryBox_FrontLatch", (0.0, bat_c.y + 0.156, bat_c.z + 0.122), (0.044, 0.014, 0.026), col, mats["alloy"], bevel=0.002)
    make_quad_box("Sticker_SwapArea_Yellow", (bat_c.x, bat_c.y, bat_c.z + 0.143), (0.072, 0.140, 0.003), col, mats["sticker_swap"], bevel=0.001, uv_axis='+Z_SWAP')

    # Angular Side Panels clear of Top Lid (inner X = +-0.112, top Z = 0.610 < Lid Z=0.618)
    for side, s in [("L", -1.0), ("R", 1.0)]:
        bm_p = bmesh.new()
        px_in = s * 0.112
        px_out = s * 0.144
        slices = [
            (0.320, px_in, px_out * 0.90, 0.420, 0.595),
            (0.240, px_in, px_out, 0.378, 0.610),
            (0.050, px_in, px_out, 0.378, 0.608),
            (-0.020, px_in, px_out * 0.90, 0.425, 0.592),
        ]
        rings_p = []
        for py, xi, xo, zb, zt in slices:
            rings_p.append([
                bm_p.verts.new((xi, py, zb)),
                bm_p.verts.new((xo, py, zb + 0.024)),
                bm_p.verts.new((xo, py, zt - 0.024)),
                bm_p.verts.new((xi, py, zt)),
            ])
        for r in range(len(rings_p) - 1):
            for c in range(4):
                cn = (c + 1) % 4
                bm_p.faces.new((rings_p[r][c], rings_p[r][cn], rings_p[r + 1][cn], rings_p[r + 1][c]))
        bm_p.faces.new(rings_p[0][::-1])
        bm_p.faces.new(rings_p[-1])
        bmesh.ops.recalc_face_normals(bm_p, faces=bm_p.faces)
        pm = bpy.data.meshes.new(f"BatterySidePanelMesh_{side}")
        bm_p.to_mesh(pm)
        bm_p.free()
        po = bpy.data.objects.new(f"Battery_SidePanel_{side}", pm)
        bpy.context.scene.collection.objects.link(po)
        po.modifiers.new("Bevel", 'BEVEL').width = 0.004
        attach_obj(po, col, mats["panel_side"])

        make_quad_box(f"Battery_PanelStripe_{side}", (px_out + s * 0.001, 0.145, 0.545), (0.004, 0.215, 0.018), col, mats["orange_accent"], rotation=(0.05, 0, 0), bevel=0.0015)

    # Accessible Charging Port & Readable "HIGH VOLTAGE" Stickers on OUTER Panel Faces!
    make_quad_cyl("Battery_ChargingPort", (-0.143, 0.220, 0.465), (-0.158, 0.220, 0.465), 0.018, col, mats["caliper_orange"], 20)
    make_quad_box("Sticker_HighVoltage_L", (-0.146, 0.110, 0.465), (0.003, 0.088, 0.048), col, mats["sticker_hv"], bevel=0.001, uv_axis='-X')
    make_quad_box("Sticker_HighVoltage_R", (0.146, 0.110, 0.465), (0.003, 0.088, 0.048), col, mats["sticker_hv"], bevel=0.001, uv_axis='+X')

    # Mid-Drive Motor Casing + Output Shaft + Flush Bolted Mount Brackets
    motor_c = Vector((0.0, -0.055, 0.285))
    make_quad_cyl("Motor", (motor_c.x - 0.072, motor_c.y, motor_c.z), (motor_c.x + 0.072, motor_c.y, motor_c.z), 0.076, col, mats["motor_cast"], 32, bevel=0.004)
    for i in range(6):
        fx = motor_c.x - 0.05 + i * 0.02
        make_quad_cyl(f"Motor_Fin_{i+1}", (fx - 0.002, motor_c.y, motor_c.z), (fx + 0.002, motor_c.y, motor_c.z), 0.082, col, mats["alloy"], 32, bevel=0.0005)
    for side, s in [("L", -1.0), ("R", 1.0)]:
        # Bridge continuously from Motor end-bell (+-0.072) to MountTab_Motor (+-0.104)
        make_quad_box(f"Motor_MountBracket_{side}", (s * 0.088, motor_c.y, 0.262), (0.034, 0.098, 0.068), col, mats["alloy"], bevel=0.002)

    # Compact Motor Controller / Inverter bolted behind battery above motor
    make_quad_box("Motor_Controller", (0.0, -0.075, 0.435), (0.140, 0.095, 0.052), col, mats["gunmetal"], bevel=0.004)
    for cx_f in (-0.045, -0.015, 0.015, 0.045):
        make_quad_box(f"Controller_Fin_{int(cx_f*1000)}", (cx_f, -0.125, 0.435), (0.006, 0.010, 0.046), col, mats["alloy"], bevel=0.001)

    # HV Fuse Holder with copper terminal lugs
    make_quad_box("FuseHolder_ClassT", (FRAME_X, -0.080, 0.688), (0.036, 0.072, 0.034), col, mats["nylon_black"], bevel=0.003)
    make_quad_box("FuseHolder_CopperBus", (FRAME_X, -0.080, 0.690), (0.014, 0.088, 0.014), col, mats["copper"], bevel=0.001)

    # Chain Drive at CHAIN_X = -0.075 (zero intersection with Swingarm_Arm_L at -0.106 / inner -0.088!)
    make_quad_cyl("Motor_OutputShaft", (-0.070, motor_c.y, motor_c.z), (CHAIN_X - 0.008, motor_c.y, motor_c.z), 0.014, col, mats["alloy"], 18)
    make_quad_cyl("Drive_Sprocket_Front", (CHAIN_X - 0.005, motor_c.y, motor_c.z), (CHAIN_X + 0.005, motor_c.y, motor_c.z), 0.038, col, mats["gunmetal"], 20)
    make_quad_cyl("Drive_Sprocket_RearCarrier", (-0.064, REAR_AXLE.y, REAR_AXLE.z), (CHAIN_X + 0.004, REAR_AXLE.y, REAR_AXLE.z), 0.044, col, mats["alloy"], 24)
    make_quad_cyl("Drive_Sprocket_Rear", (CHAIN_X - 0.005, REAR_AXLE.y, REAR_AXLE.z), (CHAIN_X + 0.005, REAR_AXLE.y, REAR_AXLE.z), 0.112, col, mats["gunmetal"], 40)

    chain_pts = [
        (CHAIN_X, motor_c.y, motor_c.z + 0.038),
        (CHAIN_X, REAR_AXLE.y, REAR_AXLE.z + 0.111),
        (CHAIN_X, REAR_AXLE.y - 0.111, REAR_AXLE.z),
        (CHAIN_X, REAR_AXLE.y, REAR_AXLE.z - 0.111),
        (CHAIN_X, motor_c.y, motor_c.z - 0.038),
        (CHAIN_X, motor_c.y + 0.038, motor_c.z),
        (CHAIN_X, motor_c.y, motor_c.z + 0.038),
    ]
    build_hollow_quad_tube("Drive_Chain", chain_pts, 0.0085, 0.004, col, mats["chain_gold"], 10, 4)

    # Full-Length Rigid Scatter Shield (covers motor to rear sprocket Y=-0.75, mounted to Swingarm_Arm_L!)
    sh_pts = [
        (CHAIN_X, motor_c.y + 0.015, motor_c.z + 0.056),
        (CHAIN_X, -0.35, 0.398),
        (CHAIN_X, REAR_AXLE.y + 0.03, REAR_AXLE.z + 0.128),
        (CHAIN_X, REAR_AXLE.y - 0.06, REAR_AXLE.z + 0.120),
    ]
    bm_sh = bmesh.new()
    rings_sh = []
    for sx, sy, sz in sh_pts:
        rings_sh.append([bm_sh.verts.new((sx - 0.012, sy, sz - 0.016)), bm_sh.verts.new((sx - 0.012, sy, sz + 0.008)), bm_sh.verts.new((sx + 0.012, sy, sz + 0.008)), bm_sh.verts.new((sx + 0.012, sy, sz - 0.016))])
    for r in range(len(rings_sh) - 1):
        for c in range(3):
            bm_sh.faces.new((rings_sh[r][c], rings_sh[r][c + 1], rings_sh[r + 1][c + 1], rings_sh[r + 1][c]))
    shm = bpy.data.meshes.new("ScatterShieldMesh")
    bm_sh.to_mesh(shm)
    bm_sh.free()
    sho = bpy.data.objects.new("ScatterShield", shm)
    bpy.context.scene.collection.objects.link(sho)
    sho.modifiers.new("Solidify", 'SOLIDIFY').thickness = 0.004
    attach_obj(sho, col, mats["alloy"])
    make_quad_box("ScatterShield_SwingarmMount", (-0.094, -0.45, 0.355), (0.030, 0.024, 0.082), col, mats["alloy"], bevel=0.002)


# ==============================================================================
# 4. CONTOURED TAPERED SEAT, TAIL, HEADLIGHT/DASH BRACKETS, STAND & 7mm CABLES
# ==============================================================================
def build_tapered_seat_and_tail(col, mats):
    # Seat spans Y = -0.130 m (front) to Y = -0.710 m (rear) -> exact 0.580 m length, clears BatteryBox_TopLid cleanly!
    seat_slices = [
        (-0.130, 0.100, 0.706, 0.750), # 0.20 m front
        (-0.250, 0.112, 0.708, 0.762),
        (-0.410, 0.128, 0.714, 0.774),
        (-0.570, 0.135, 0.722, 0.785), # 0.27 m rear
        (-0.655, 0.132, 0.730, 0.808), # Kick-up tail rise
        (-0.710, 0.105, 0.742, 0.818), # 0.58 m total length
    ]

    bm_c = bmesh.new()
    rings_c = []
    n_arc = 16
    for sy, hw, zb, zt in seat_slices:
        row = []
        for i in range(n_arc):
            ang = (i / n_arc) * 2.0 * math.pi
            x = math.sin(ang) * hw
            cz = math.cos(ang)
            z = zb + (zt - zb) * ((0.45 + 0.55 * cz) if cz >= 0 else (0.45 + 0.45 * cz))
            row.append(bm_c.verts.new((x, sy, z)))
        rings_c.append(row)
    for r in range(len(rings_c) - 1):
        for c in range(n_arc):
            cn = (c + 1) % n_arc
            bm_c.faces.new((rings_c[r][c], rings_c[r][cn], rings_c[r + 1][cn], rings_c[r + 1][c]))
    bm_c.faces.new(rings_c[0][::-1])
    bm_c.faces.new(rings_c[-1])
    bmesh.ops.recalc_face_normals(bm_c, faces=bm_c.faces)
    cm = bpy.data.meshes.new("SeatCushionMesh")
    bm_c.to_mesh(cm)
    bm_c.free()
    co = bpy.data.objects.new("Seat_Cushion", cm)
    bpy.context.scene.collection.objects.link(co)
    co.modifiers.new("Subsurf", 'SUBSURF').levels = 1
    attach_obj(co, col, mats["seat_vinyl"])

    bm_p = bmesh.new()
    rings_p = []
    for sy, hw, zb, _ in seat_slices:
        rings_p.append([
            bm_p.verts.new((-hw * 0.96, sy, zb + 0.006)),
            bm_p.verts.new((-hw * 0.85, sy, zb - 0.014)),
            bm_p.verts.new((hw * 0.85, sy, zb - 0.014)),
            bm_p.verts.new((hw * 0.96, sy, zb + 0.006)),
        ])
    for r in range(len(rings_p) - 1):
        for c in range(4):
            cn = (c + 1) % 4
            bm_p.faces.new((rings_p[r][c], rings_p[r][cn], rings_p[r + 1][cn], rings_p[r + 1][c]))
    bm_p.faces.new(rings_p[0][::-1])
    bm_p.faces.new(rings_p[-1])
    bmesh.ops.recalc_face_normals(bm_p, faces=bm_p.faces)
    pm = bpy.data.meshes.new("SeatPanMesh")
    bm_p.to_mesh(pm)
    bm_p.free()
    po = bpy.data.objects.new("Seat_Pan", pm)
    bpy.context.scene.collection.objects.link(po)
    po.modifiers.new("Bevel", 'BEVEL').width = 0.003
    attach_obj(po, col, mats["nylon_black"])

    pipe_pts = [(-hw * 0.98, sy, zb + 0.010) for sy, hw, zb, _ in seat_slices] + [(hw * 0.98, sy, zb + 0.010) for sy, hw, zb, _ in reversed(seat_slices)]
    pipe_pts.append(pipe_pts[0])
    build_hollow_quad_tube("Seat_Piping", pipe_pts, 0.0045, 0.002, col, mats["seat_piping"], 10, 3)

    make_quad_box("Tail_Light", (0.0, -0.772, 0.742), (0.120, 0.022, 0.022), col, mats["tail_red"], rotation=(-0.18, 0, 0), bevel=0.003)
    make_quad_box("Tail_NumberPlate_Bracket", (0.0, -0.790, 0.675), (0.095, 0.012, 0.095), col, mats["frame_powder"], rotation=(-0.48, 0, 0), bevel=0.002)
    make_quad_box("Tail_NumberPlate", (0.0, -0.818, 0.635), (0.165, 0.005, 0.115), col, mats["plate_white"], rotation=(-0.48, 0, 0), bevel=0.003)


def build_safety_cockpit_and_cables(mats):
    col = get_col("04_Safety_Cockpit_Seat")

    # Side Stand ONLY — with welded clevis bracket, return spring, and flat floor footpad (Z = 0.000)
    make_quad_box("SideStand_Clevis", (-FRAME_X, -0.155, 0.205), (0.024, 0.032, 0.030), col, mats["frame_powder"], bevel=0.002)
    make_hex_bolt_nut("Fastener_SideStand", (-FRAME_X, -0.155, 0.205), (0, 1, 0), 0.040, col, mats["alloy"], r=0.004)
    make_quad_cyl("SideStand_Leg", (-FRAME_X, -0.155, 0.205), (-0.235, -0.245, 0.008), 0.011, col, mats["gunmetal"], 14)
    make_quad_box("SideStand_FootPad", (-0.240, -0.250, 0.005), (0.044, 0.058, 0.010), col, mats["alloy"], bevel=0.002)
    make_helix("SideStand_Spring", (-FRAME_X + 0.01, -0.140, 0.212), (-0.185, -0.200, 0.115), 0.008, 0.002, 8, col, mats["alloy"])

    build_tapered_seat_and_tail(col, mats)

    # Handlebar, Risers, Grips, RH Front Lever, Dashboard (+ Stay Bracket!), Headlight (+ Fork Ears!)
    bar_c = FRONT_AXLE + FORK_UP * 0.685 - FORK_FWD * 0.012
    for side, sx in [("L", -0.055), ("R", 0.055)]:
        make_quad_cyl(f"Handlebar_Riser_{side}", bar_c - FORK_UP * 0.045 + Vector((sx, 0, 0)), bar_c + Vector((sx, 0, 0)), 0.015, col, mats["alloy"], 16)

    bar_pts = [
        (-0.375, bar_c.y - 0.065, bar_c.z + 0.030),
        (-0.200, bar_c.y - 0.015, bar_c.z + 0.020),
        (0.0, bar_c.y, bar_c.z),
        (0.200, bar_c.y - 0.015, bar_c.z + 0.020),
        (0.375, bar_c.y - 0.065, bar_c.z + 0.030),
    ]
    build_hollow_quad_tube("Handlebar", bar_pts, 0.0115, 0.002, col, mats["gunmetal"], 18, 6)
    make_quad_cyl("Handlebar_CrossBrace", (-0.175, bar_c.y - 0.012, bar_c.z + 0.022), (0.175, bar_c.y - 0.012, bar_c.z + 0.022), 0.0065, col, mats["alloy"], 14)

    for side, s in [("L", -1.0), ("R", 1.0)]:
        make_quad_cyl(f"HandleGrip_{side}", (s * 0.245, bar_c.y - 0.028, bar_c.z + 0.024), (s * 0.375, bar_c.y - 0.065, bar_c.z + 0.030), 0.017, col, mats["nylon_black"], 18)
    make_quad_box("MasterCylinder_Front_RH", (0.215, bar_c.y + 0.008, bar_c.z + 0.036), (0.042, 0.036, 0.028), col, mats["gunmetal"], bevel=0.003)
    make_quad_cyl("BrakeLever_Front_RH", (0.215, bar_c.y + 0.024, bar_c.z + 0.022), (0.345, bar_c.y + 0.005, bar_c.z + 0.022), 0.006, col, mats["alloy"], 12)

    # Kept Headlight + NEW Fork Mounting Ear Brackets!
    hl_pos = FRONT_AXLE + FORK_UP * 0.500 + FORK_FWD * 0.105
    hl_rot = (-(math.pi / 2.0 - RAKE_RAD), 0.0, 0.0)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.085, location=hl_pos)
    hl = bpy.context.active_object
    hl.name = "Headlight_Housing"
    hl.scale = (1.0, 0.78, 1.0)
    hl.rotation_euler = (RAKE_RAD, 0, 0)
    bpy.ops.object.transform_apply(scale=True)
    attach_obj(hl, col, mats["gunmetal"])
    bpy.ops.mesh.primitive_torus_add(major_segments=36, minor_segments=10, major_radius=0.078, minor_radius=0.009, location=hl_pos + FORK_FWD * 0.056, rotation=hl_rot)
    attach_obj(bpy.context.active_object, col, mats["alloy"]).name = "Headlight_Bezel"
    make_quad_cyl("Headlight_Lens_Warm", hl_pos + FORK_FWD * 0.044, hl_pos + FORK_FWD * 0.058, 0.068, col, mats["led_warm"], 28)
    for ang_deg in (45, -45):
        rad = math.radians(ang_deg)
        d = Vector((math.cos(rad), 0.0, math.sin(rad))) * 0.078
        m_rot = Euler((RAKE_RAD, 0.0, 0.0)).to_matrix()
        gr_pos = hl_pos + FORK_FWD * 0.072
        make_quad_cyl(f"Headlight_Guard_{ang_deg}", gr_pos + m_rot @ d, gr_pos - m_rot @ d, 0.0028, col, mats["alloy"], 10, bevel=0.0)

    for side, sx in [("L", -0.098), ("R", 0.098)]:
        p_fork_ear = FRONT_AXLE + FORK_UP * 0.500 + Vector((sx, 0, 0))
        p_hl_side = hl_pos + Vector((sx * 0.84, 0, 0))
        make_quad_cyl(f"Headlight_ForkBracket_{side}", p_fork_ear, p_hl_side, 0.008, col, mats["alloy"], 12)
        make_hex_bolt_nut(f"Fastener_Headlight_{side}", p_hl_side, (1, 0, 0), 0.022, col, mats["alloy"], r=0.0035)

    # Dashboard + Stay Bracket anchored to TripleClamp_Upper!
    dash_pos = bar_c + FORK_FWD * 0.042 + FORK_UP * 0.022
    make_quad_box("Dashboard", dash_pos, (0.160, 0.024, 0.095), col, mats["gunmetal"], rotation=(RAKE_RAD + 0.45, 0, 0), bevel=0.004)
    make_quad_box("Dashboard_Screen", dash_pos - FORK_UP * 0.002 + FORK_FWD * 0.011, (0.138, 0.004, 0.075), col, mats["dash_amber"], rotation=(RAKE_RAD + 0.45, 0, 0), bevel=0.001)
    make_quad_cyl("Dashboard_Bracket", FRONT_AXLE + FORK_UP * 0.640, dash_pos - FORK_UP * 0.025, 0.009, col, mats["alloy"], 12)

    # Two Red Mushroom Kill Switches + Readable "KILL SWITCH" Stickers
    make_quad_box("KillSwitch_Handlebar_Base", (0.215, bar_c.y - 0.020, bar_c.z + 0.032), (0.038, 0.038, 0.034), col, mats["sticker_kill"], bevel=0.003, uv_axis='Z')
    make_quad_cyl("KillSwitch_Handlebar", (0.215, bar_c.y - 0.020, bar_c.z + 0.048), (0.215, bar_c.y - 0.020, bar_c.z + 0.066), 0.014, col, mats["kill_red"], 20)
    make_quad_box("Sticker_KillSwitch_Frame", (FRAME_X + 0.031, 0.160, 0.700), (0.004, 0.062, 0.044), col, mats["sticker_kill"], bevel=0.001, uv_axis='+X')
    make_quad_cyl("KillSwitch_Frame", (FRAME_X + 0.032, 0.160, 0.700), (FRAME_X + 0.054, 0.160, 0.700), 0.016, col, mats["kill_red"], 20)

    # 7 mm Diameter Orange HV Cables (r=0.0035m) clamped along frame -> FuseHolder -> Motor_Controller -> Motor
    hv_r = 0.0035
    hv_pos_pts = [(0.088, 0.150, 0.595), (FRAME_X - 0.005, 0.090, 0.672), (FRAME_X, -0.080, 0.688), (0.075, -0.080, 0.450)]
    hv_neg_pts = [(0.072, 0.150, 0.595), (FRAME_X - 0.016, 0.080, 0.660), (FRAME_X - 0.012, -0.080, 0.662), (0.055, -0.080, 0.440)]
    build_hollow_quad_tube("HVCable_Pos_7mm", hv_pos_pts, hv_r, 0.0012, col, mats["orange_hv"], 12, 5)
    build_hollow_quad_tube("HVCable_Neg_7mm", hv_neg_pts, hv_r, 0.0012, col, mats["orange_hv"], 12, 5)

    # Three phase leads from Motor_Controller directly into Motor top
    for idx, px in enumerate((-0.028, 0.0, 0.028)):
        build_hollow_quad_tube(f"HVCable_Phase_{['U','V','W'][idx]}_7mm", [(px, -0.075, 0.410), (px * 1.15, -0.065, 0.360)], hv_r, 0.0012, col, mats["orange_hv"], 10, 3)

    for idx, cpos in enumerate([
        (FRAME_X - 0.008, 0.085, 0.666),
        (FRAME_X - 0.005, -0.010, 0.672),
        (0.095, -0.080, 0.545),
    ]):
        make_quad_box(f"CableClamp_Metal_{idx+1}", cpos, (0.024, 0.014, 0.020), col, mats["alloy"], bevel=0.002)
        make_hex_bolt_nut(f"CableClamp_Bolt_{idx+1}", (cpos[0] + 0.008, cpos[1], cpos[2]), (1, 0, 0), 0.018, col, mats["alloy"], r=0.0028)


# ==============================================================================
# 5. STUDIO HDRI, SOFTBOX KEY, RIM LIGHT, GLOSSY DARK FLOOR (0.3), 70mm CAM, AgX, CYCLES 256
# ==============================================================================
def setup_studio_and_cycles(mats):
    col = get_col("05_Studio_Cycles")
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 256
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 1066

    try:
        scene.view_settings.view_transform = 'AgX'
        scene.view_settings.look = 'AgX - Medium High Contrast'
    except Exception as e:
        print("ViewSettings note:", e)

    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        scene.cycles.device = 'GPU'
    except Exception:
        scene.cycles.device = 'CPU'

    bpy.ops.mesh.primitive_plane_add(size=28.0, location=(0.0, 0.0, 0.0))
    floor = bpy.context.active_object
    floor.name = "Studio_Floor"
    attach_obj(floor, col, mats["floor_gloss"])

    world = bpy.data.worlds.new("StudioHDRI_World")
    scene.world = world
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.85
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (0.025, 0.025, 0.027, 1.0)
    mid = ramp.color_ramp.elements.new(0.45)
    mid.color = (0.09, 0.088, 0.085, 1.0)
    ramp.color_ramp.elements[-1].position = 0.92
    ramp.color_ramp.elements[-1].color = (0.48, 0.46, 0.43, 1.0)
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    def add_area(name, loc, target, energy, color, size_x, size_y):
        ld = bpy.data.lights.new(name, type='AREA')
        ld.shape = 'RECTANGLE'
        ld.size = size_x
        ld.size_y = size_y
        ld.energy = energy
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        col.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (Vector(target) - Vector(loc)).normalized().to_track_quat('-Z', 'Y').to_euler()

    add_area("Light_Softbox_Key", (2.8, 2.2, 2.5), (0.0, 0.05, 0.46), 460.0, (1.0, 0.97, 0.93), 4.2, 2.6)
    add_area("Light_Rim", (-2.2, -2.8, 1.6), (0.0, 0.0, 0.50), 340.0, (1.0, 0.78, 0.48), 2.4, 1.4)
    add_area("Light_Fill_Soft", (-3.0, 2.0, 1.4), (0.0, 0.0, 0.45), 110.0, (0.94, 0.93, 0.91), 3.6, 2.2)

    cam_d = bpy.data.cameras.new("Camera_70mm_LowFront3Q")
    cam_d.lens = 70.0
    cam_d.dof.use_dof = True
    cam_d.dof.focus_distance = 3.85
    cam_d.dof.aperture_fstop = 5.6
    cam_o = bpy.data.objects.new("Camera_70mm_LowFront3Q", cam_d)
    col.objects.link(cam_o)
    cam_loc = Vector((2.80, 2.65, 0.54))
    cam_tgt = Vector((0.0, 0.00, 0.47))
    cam_o.location = cam_loc
    cam_o.rotation_euler = (cam_tgt - cam_loc).normalized().to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam_o


def verify_rulebook_bounds():
    bike_cols = ["01_Chassis_DoubleCradle", "02_Wheels_Suspension_Brakes", "03_Battery_Powertrain", "04_Safety_Cockpit_Seat"]
    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    min_frame_z = 1e9
    for cname in bike_cols:
        col = bpy.data.collections.get(cname)
        if not col:
            continue
        for o in col.objects:
            if o.type != 'MESH':
                continue
            for corner in o.bound_box:
                w = o.matrix_world @ Vector(corner)
                min_v.x = min(min_v.x, w.x)
                min_v.y = min(min_v.y, w.y)
                min_v.z = min(min_v.z, w.z)
                max_v.x = max(max_v.x, w.x)
                max_v.y = max(max_v.y, w.y)
                max_v.z = max(max_v.z, w.z)
                if cname in ("01_Chassis_DoubleCradle", "03_Battery_Powertrain"):
                    min_frame_z = min(min_frame_z, w.z)

    length = max_v.y - min_v.y
    width = max_v.x - min_v.x
    height = max_v.z - min_v.z
    print(f"SIEP_FIXED_DIMS => Length={length:.3f}m (<=2.03), Width={width:.3f}m (<=1.02), Height={height:.3f}m (<=1.52), Wheelbase={WHEELBASE:.3f}m, MinUnderClearance={min_frame_z:.3f}m (>=0.127)")


def main():
    clear_scene()
    mats = init_materials()
    build_frame(mats)
    build_suspension_fenders_and_brakes(mats)
    build_battery_and_powertrain(mats)
    build_safety_cockpit_and_cables(mats)
    setup_studio_and_cycles(mats)
    verify_rulebook_bounds()


if __name__ == "__main__":
    main()
