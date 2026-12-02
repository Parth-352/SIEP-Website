"""
SIEP E-Bike Challenge (Self-Manufactured Class) — PASS 2: Powertrain with CHAIN DRIVE
Builds cleanly onto Pass 1 (build_siep_pass1.py) and adds:
- Boxy battery enclosure = separate inner container + outer casing, top-loading hinged lid,
  bolted brackets w/ lock nuts, forced-air inlet & outlet (no liquid cooling),
  yellow "BATTERY SWAP" sticker, reachable side charging port
- Closed IP67 motor housing (no radial fins) bolted low below battery w/ leg shields,
  rear offset gear nose placing 15T output sprocket near swingarm pivot
- Left-side 520 chain drive (15T -> 75T, ~5:1) with chain slider, swingarm axle adjusters,
  lower adjustable chain tensioner, and rigid scatter shield bolted ONLY to motor mount & swingarm
- Controller box (between battery & motor), visible MCB, Class-T fuse holder on rigid bracket,
  clamped 7mm orange HV cables (no zip ties), and "HIGH VOLTAGE" stickers on battery, controller & motor
"""

import math
import os
import struct
import sys
import zlib
import bpy
import bmesh
from mathutils import Vector, Matrix

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import build_siep_pass1 as p1

CHAIN_X = -0.087         # Left-side 520 chain line (clear of 152mm tire -0.075 & rear swingarm -0.1015)
SWINGARM_REAR_X = 0.120  # Bowed rear swingarm width clearing left 520 chain & 75T sprocket

FONT_5X7 = {
    'A': ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    'B': ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    'C': ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    'D': ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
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
    'U': ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    'V': ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    'W': ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
    'Y': ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    ' ': ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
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

    for x in range(w):
        for y in range(h):
            if x < 6 or x >= w - 6 or y < 6 or y >= h - 6:
                set_px(x, y, border)

    scale = 3 if max(len(t) for t in lines) > 8 else 4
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
    img = bpy.data.images.load(tmp_path, check_existing=False)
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


def make_uv_box(name, center, size, col, mat, rotation=(0, 0, 0), bevel=0.002, uv_axis='+X'):
    obj = p1.make_quad_box(name, center, size, col, mat, rotation=rotation, bevel=bevel)
    apply_planar_uv(obj, axis=uv_axis)
    return obj


def init_pass2_materials():
    mats = p1.init_materials()
    mats.update({
        "casing_dark": p1.make_mat("Mat_BatteryCasing", (0.14, 0.14, 0.15), metallic=0.35, roughness=0.42),
        "container_pack": p1.make_mat("Mat_BatteryContainer", (0.42, 0.43, 0.44), metallic=0.80, roughness=0.32),
        "panel_side": p1.make_mat("Mat_TankPanel_Dark", (0.11, 0.11, 0.12), metallic=0.32, roughness=0.40),
        "orange_hv": p1.make_mat("Mat_HV_Orange", (0.94, 0.28, 0.02), metallic=0.0, roughness=0.36),
        "orange_accent": p1.make_mat("Mat_Accent_Orange", (0.86, 0.34, 0.05), metallic=0.72, roughness=0.28),
        "motor_ip67": p1.make_mat("Mat_Motor_IP67Cast", (0.16, 0.16, 0.17), metallic=0.86, roughness=0.34),
        "copper": p1.make_mat("Mat_CopperBus", (0.82, 0.42, 0.18), metallic=0.98, roughness=0.20),
        "chain_gold": p1.make_mat("Mat_Chain_520", (0.58, 0.44, 0.16), metallic=0.92, roughness=0.26),
        "sprocket_steel": p1.make_mat("Mat_Sprocket_HardSteel", (0.19, 0.19, 0.21), metallic=0.88, roughness=0.30),
        "mcb_red": p1.make_mat("Mat_MCB_ToggleRed", (0.76, 0.05, 0.04), metallic=0.0, roughness=0.34),
        "sticker_swap": make_label_png_material("Mat_Sticker_BatterySwap", ["BATTERY", "SWAP"]),
        "sticker_hv": make_label_png_material("Mat_Sticker_HighVoltage", ["HIGH", "VOLTAGE"]),
    })
    return mats


def make_toothed_sprocket(name, center_x, center_yz, pitch_r, teeth, thickness, col, mat, hole_r=0.016):
    """Build a geared sprocket wheel in YZ plane at X = center_x with real trapezoidal teeth."""
    cy, cz = center_yz
    tooth_h = 0.0055
    r_root = pitch_r - tooth_h * 0.45
    r_tip = pitch_r + tooth_h * 0.55
    bm = bmesh.new()
    front_outer, back_outer = [], []
    front_inner, back_inner = [], []
    hx = thickness * 0.5

    steps = teeth * 4
    for i in range(steps):
        ang = (i / steps) * 2.0 * math.pi
        phase = i % 4
        r = r_root if phase in (0, 3) else r_tip
        y = cy + math.cos(ang) * r
        z = cz + math.sin(ang) * r
        front_outer.append(bm.verts.new((center_x + hx, y, z)))
        back_outer.append(bm.verts.new((center_x - hx, y, z)))
        yi = cy + math.cos(ang) * hole_r
        zi = cz + math.sin(ang) * hole_r
        front_inner.append(bm.verts.new((center_x + hx, yi, zi)))
        back_inner.append(bm.verts.new((center_x - hx, yi, zi)))

    for i in range(steps):
        inext = (i + 1) % steps
        bm.faces.new((front_outer[i], front_outer[inext], back_outer[inext], back_outer[i]))
        bm.faces.new((back_inner[i], back_inner[inext], front_inner[inext], front_inner[i]))
        bm.faces.new((front_inner[i], front_inner[inext], front_outer[inext], front_outer[i]))
        bm.faces.new((back_outer[i], back_outer[inext], back_inner[inext], back_inner[i]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    p1.assign_box_projected_uvs(bm, metric_scale=2.0)
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj = p1.attach_obj(obj, col, mat)
    es = obj.modifiers.new("EdgeSplit", 'EDGE_SPLIT')
    es.split_angle = math.radians(30)
    return obj


# ==============================================================================
# BATTERY ENCLOSURE (SEPARATE CONTAINER + CASING, FORCED AIR, SWAP LID, HV STICKERS)
# ==============================================================================
def build_battery_system(col, mats):
    # Separate Outer Casing (tucked cleanly behind Frame_SideBrace_Front!)
    # Lower casing cradle footprint: Y[-0.020, +0.250], top lid Z=0.654..0.672 (clear of Frame_MainPipe Z=0.755+)
    bm_c = bmesh.new()
    # Hollow box outer casing formed as U/box walls (4mm wall) so separate inner container shows at top edge!
    casing_slices = [
        (0.242, 0.104, 0.402, 0.560),  # Front face sloped back to clear Frame_SideBrace_Front
        (0.185, 0.104, 0.402, 0.652),
        (-0.020, 0.104, 0.402, 0.652),
    ]
    rings = []
    for cy, hw, zb, zt in casing_slices:
        rings.append([
            bm_c.verts.new((-hw, cy, zb)),
            bm_c.verts.new((hw, cy, zb)),
            bm_c.verts.new((hw, cy, zt)),
            bm_c.verts.new((-hw, cy, zt)),
        ])
    for r in range(len(rings) - 1):
        for c in range(4):
            cn = (c + 1) % 4
            bm_c.faces.new((rings[r][c], rings[r][cn], rings[r + 1][cn], rings[r + 1][c]))
    bm_c.faces.new(rings[0][::-1])
    bm_c.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm_c, faces=bm_c.faces)
    p1.assign_box_projected_uvs(bm_c, metric_scale=2.0)
    cm = bpy.data.meshes.new("BatteryCasingMesh")
    bm_c.to_mesh(cm)
    bm_c.free()
    co = bpy.data.objects.new("Battery_Casing_Body", cm)
    bpy.context.scene.collection.objects.link(co)
    co.modifiers.new("Bevel", 'BEVEL').width = 0.006
    p1.attach_obj(co, col, mats["casing_dark"])

    # Four Bolted L-Brackets w/ Prominent Lock Nuts fastening Battery_Casing directly onto MountTab_Battery_* (Z=0.390)
    for tag, sx, sy in [("FL", -1.0, 0.225), ("FR", 1.0, 0.225), ("RL", -1.0, 0.020), ("RR", 1.0, 0.020)]:
        p1.make_quad_box(f"Battery_MountBracket_{tag}", (sx * 0.108, sy, 0.404), (0.026, 0.032, 0.028), col, mats["alloy"], bevel=0.002)
        p1.make_hex_bolt_nut(f"Fastener_BatteryBracket_{tag}", (sx * 0.112, sy, 0.388), (0, 0, 1), 0.034, col, mats["alloy"], r=0.0048)

    # Separate Removable Inner Battery Container (visible rim & handles inside casing, swaps from TOP!)
    p1.make_quad_box("Battery_Container_Inner", (0.0, 0.082, 0.538), (0.184, 0.192, 0.236), col, mats["container_pack"], bevel=0.005)
    for side, sx in [("L", -0.070), ("R", 0.070)]:
        p1.make_quad_cyl(f"Battery_SwapHandle_{side}", (sx, 0.040, 0.658), (sx, 0.125, 0.658), 0.005, col, mats["orange_accent"], 12)

    # Top-Loading Hinged Lid + Dual Hinges + Front Quick-Latch + Yellow "BATTERY SWAP" Sticker
    p1.make_quad_box("Battery_TopLid", (0.0, 0.082, 0.665), (0.214, 0.214, 0.018), col, mats["gunmetal"], bevel=0.004)
    for side, sx in [("L", -0.068), ("R", 0.068)]:
        p1.make_quad_cyl(f"Battery_LidHinge_{side}", (sx - 0.018, -0.024, 0.662), (sx + 0.018, -0.024, 0.662), 0.007, col, mats["alloy"], 14)
    p1.make_quad_box("Battery_LidLatch", (0.0, 0.192, 0.656), (0.044, 0.016, 0.028), col, mats["alloy"], bevel=0.002)
    make_uv_box("Sticker_BatterySwap_Yellow", (0.0, 0.082, 0.676), (0.080, 0.148, 0.003), col, mats["sticker_swap"], bevel=0.001, uv_axis='+Z_SWAP')

    # Angular Tank-Style Side Panels (clear of Battery_MountBracket_RL/RR & revealing outer casing + inner container lip!)
    for side, s in [("L", -1.0), ("R", 1.0)]:
        bm_p = bmesh.new()
        xi = s * 0.106
        xo = s * 0.144
        slices_p = [
            (0.205, xi, xo * 0.88, 0.436, 0.595),
            (0.155, xi, xo, 0.422, 0.618),
            (0.025, xi, xo, 0.422, 0.618),
            (-0.008, xi, xo * 0.88, 0.440, 0.598),
        ]
        rings_p = []
        for py, x_i, x_o, zb, zt in slices_p:
            rings_p.append([
                bm_p.verts.new((x_i, py, zb)),
                bm_p.verts.new((x_o, py, zb + 0.022)),
                bm_p.verts.new((x_o, py, zt - 0.022)),
                bm_p.verts.new((x_i, py, zt)),
            ])
        for r in range(len(rings_p) - 1):
            for c in range(4):
                cn = (c + 1) % 4
                bm_p.faces.new((rings_p[r][c], rings_p[r][cn], rings_p[r + 1][cn], rings_p[r + 1][c]))
        bm_p.faces.new(rings_p[0][::-1])
        bm_p.faces.new(rings_p[-1])
        bmesh.ops.recalc_face_normals(bm_p, faces=bm_p.faces)
        p1.assign_box_projected_uvs(bm_p, metric_scale=2.0)
        pm = bpy.data.meshes.new(f"BatterySidePanelMesh_{side}")
        bm_p.to_mesh(pm)
        bm_p.free()
        po = bpy.data.objects.new(f"Battery_SidePanel_{side}", pm)
        bpy.context.scene.collection.objects.link(po)
        po.modifiers.new("Bevel", 'BEVEL').width = 0.004
        p1.attach_obj(po, col, mats["panel_side"])
        p1.make_quad_box(f"Battery_PanelStripe_{side}", (xo + s * 0.001, 0.090, 0.568), (0.004, 0.145, 0.016), col, mats["orange_accent"], bevel=0.0015)

    # Forced-Air Cooling ONLY (Front Intake Fan Duct + Louvers -> Rear Warm-Air Exhaust Louvers)
    p1.make_quad_box("Battery_AirInlet_Duct", (0.0, 0.242, 0.485), (0.125, 0.056, 0.095), col, mats["gunmetal"], rotation=(-0.18, 0, 0), bevel=0.004)
    p1.make_quad_cyl("Battery_AirInlet_FanShroud", (0.0, 0.264, 0.482), (0.0, 0.276, 0.480), 0.038, col, mats["alloy"], 24)
    for lz in (0.456, 0.472, 0.488, 0.504):
        p1.make_quad_box(f"Battery_AirInlet_Louver_{int(lz*1000)}", (0.0, 0.276, lz), (0.068, 0.008, 0.005), col, mats["nylon_black"], rotation=(0.35, 0, 0), bevel=0.001)

    p1.make_quad_box("Battery_AirOutlet_Duct", (0.0, -0.036, 0.590), (0.122, 0.036, 0.072), col, mats["gunmetal"], rotation=(0.18, 0, 0), bevel=0.003)
    for lz in (0.568, 0.584, 0.600, 0.614):
        p1.make_quad_box(f"Battery_AirOutlet_Louver_{int(lz*1000)}", (0.0, -0.052, lz), (0.092, 0.008, 0.005), col, mats["nylon_black"], rotation=(-0.35, 0, 0), bevel=0.001)

    # Reachable Side Charging Port on Left Side + Weather Cap
    p1.make_quad_cyl("Battery_ChargingPort", (-0.143, 0.132, 0.495), (-0.160, 0.132, 0.495), 0.017, col, mats["orange_accent"], 20)
    p1.make_quad_cyl("Battery_ChargingPortCap", (-0.158, 0.132, 0.495), (-0.166, 0.132, 0.495), 0.013, col, mats["nylon_black"], 18)

    # "HIGH VOLTAGE" Stickers on Battery Side Panels
    make_uv_box("Sticker_HV_Battery_L", (-0.146, 0.068, 0.495), (0.003, 0.086, 0.046), col, mats["sticker_hv"], bevel=0.001, uv_axis='-X')
    make_uv_box("Sticker_HV_Battery_R", (0.146, 0.068, 0.495), (0.003, 0.086, 0.046), col, mats["sticker_hv"], bevel=0.001, uv_axis='+X')


# ==============================================================================
# CLOSED IP67 MOTOR, CHAIN DRIVE (15T->75T), TENSIONER, SLIDER & SCATTER SHIELD
# ==============================================================================
def build_motor_and_chain_drive(col, mats):
    # Closed IP67 Motor Housing (ZERO fins!) bolted low below battery, with offset reduction case near swingarm pivot
    chain_x = -0.092
    motor_c = Vector((0.0, -0.072, 0.295))
    p1.make_quad_cyl("Motor_Housing_IP67", (motor_c.x - 0.072, motor_c.y, motor_c.z), (motor_c.x + 0.076, motor_c.y, motor_c.z), 0.070, col, mats["motor_ip67"], 32, bevel=0.005)
    for side, s, x0, x1 in [("L", -1.0, -0.070, -0.080), ("R", 1.0, 0.075, 0.086)]:
        p1.make_quad_cyl(f"Motor_EndBell_IP67_{side}", (x0, motor_c.y, motor_c.z), (x1, motor_c.y, motor_c.z), 0.064, col, mats["alloy"], 28, bevel=0.003)
        sx_in = x1 - s * 0.002
        sx_out = x1 + s * 0.004
        for ang_deg in range(0, 360, 60):
            a = math.radians(ang_deg)
            by = motor_c.y + math.cos(a) * 0.052
            bz = motor_c.z + math.sin(a) * 0.052
            p1.make_quad_cyl(f"Motor_CapScrew_{side}_{ang_deg}", (sx_in, by, bz), (sx_out, by, bz), 0.0035, col, mats["chrome"], 8, bevel=0.0005)

    # Sealed IP67 Top Terminal Junction + 3 Brass Glands (rearward shoulder clear of tray)
    p1.make_quad_box("Motor_TerminalBox_IP67", (0.0, -0.105, 0.370), (0.086, 0.044, 0.026), col, mats["gunmetal"], bevel=0.003)
    for idx, gx in enumerate((-0.024, 0.0, 0.024)):
        p1.make_quad_cyl(f"Motor_CableGland_{['U','V','W'][idx]}", (gx, -0.128, 0.372), (gx, -0.144, 0.372), 0.007, col, mats["brass"], 12)

    # Rear Countershaft Transfer Nose bringing 15T Sprocket close to SWINGARM_PIVOT (Y=-0.220, Z=0.335)!
    sprocket_f_y = -0.168
    sprocket_f_z = 0.328  # Only 52 mm ahead of swingarm pivot for near-constant chain tension!
    p1.make_quad_box("Motor_GearboxNose", (-0.052, -0.120, 0.312), (0.054, 0.114, 0.070), col, mats["motor_ip67"], rotation=(0.24, 0, 0), bevel=0.006)
    p1.make_quad_cyl("Motor_OutputShaft", (-0.078, sprocket_f_y, sprocket_f_z), (chain_x - 0.008, sprocket_f_y, sprocket_f_z), 0.015, col, mats["alloy"], 20)

    # Bollet Billet Motor Mount Plates + Lock Bolts to MountTab_Motor_L/R
    for side, s in [("L", -1.0), ("R", 1.0)]:
        p1.make_quad_box(f"Motor_MountPlate_{side}", (s * 0.098, -0.085, 0.256), (0.026, 0.122, 0.058), col, mats["alloy"], bevel=0.003)
        p1.make_hex_bolt_nut(f"Fastener_MotorMount_F_{side}", (s * 0.112, -0.065, 0.246), (1, 0, 0), 0.036, col, mats["alloy"], r=0.005)
        p1.make_hex_bolt_nut(f"Fastener_MotorMount_R_{side}", (s * 0.105, -0.155, 0.236), (0, 0, 1), 0.036, col, mats["alloy"], r=0.005)
        # Rider Leg Heat/Pinch Shield flanking motor & sprocket bay w/ 4 corner cap screws
        p1.make_quad_box(f"Motor_LegShield_{side}", (s * 0.118, -0.080, 0.300), (0.005, 0.165, 0.115), col, mats["alloy"], bevel=0.005)
        for ci, (cy_s, cz_s) in enumerate([(-0.148, 0.256), (-0.012, 0.256), (-0.148, 0.344), (-0.012, 0.344)]):
            p1.make_quad_cyl(f"Fastener_LegShield_{side}_{ci+1}", (s * 0.115, cy_s, cz_s), (s * 0.123, cy_s, cz_s), 0.0035, col, mats["chrome"], 6)

    # "HIGH VOLTAGE" Stickers on Motor Leg Shields (strictly clear of MountTab_Motor_L/R!)
    make_uv_box("Sticker_HV_Motor_R", (0.1225, -0.072, 0.305), (0.003, 0.078, 0.042), col, mats["sticker_hv"], bevel=0.001, uv_axis='+X')
    make_uv_box("Sticker_HV_Motor_L", (-0.1225, -0.075, 0.305), (0.003, 0.078, 0.042), col, mats["sticker_hv"], bevel=0.001, uv_axis='-X')

    # CHAIN DRIVE: 15T Motor Sprocket -> 75T Ring Sprocket w/ Co-Planar 5-Spoke Spider (~5:1) on Left Side
    r_front = 0.034  # ~15T (clear of SwingarmPivot!)
    r_rear = 0.175   # ~75T (~5:1)
    make_toothed_sprocket("Drive_Sprocket_15T", chain_x, (sprocket_f_y, sprocket_f_z), r_front, 15, 0.006, col, mats["sprocket_steel"], hole_r=0.015)
    make_toothed_sprocket("Drive_Sprocket_75T", chain_x, (p1.REAR_AXLE.y, p1.REAR_AXLE.z), r_rear, 75, 0.006, col, mats["sprocket_steel"], hole_r=r_rear - 0.027)

    # Rear Sprocket Hub Carrier (flush to sprocket back face) + 5 Co-Planar Machined Spider Arms + Bolts
    p1.make_quad_cyl("Drive_Sprocket_RearCarrier", (-0.063, p1.REAR_AXLE.y, p1.REAR_AXLE.z), (chain_x + 0.003, p1.REAR_AXLE.y, p1.REAR_AXLE.z), 0.072, col, mats["alloy"], 28)
    for idx_s in range(5):
        ang_s = math.radians(idx_s * 72)
        p_in = (chain_x + 0.002, p1.REAR_AXLE.y + math.cos(ang_s) * 0.064, p1.REAR_AXLE.z + math.sin(ang_s) * 0.064)
        p_out = (chain_x + 0.002, p1.REAR_AXLE.y + math.cos(ang_s) * (r_rear - 0.020), p1.REAR_AXLE.z + math.sin(ang_s) * (r_rear - 0.020))
        p1.make_quad_cyl(f"Drive_Sprocket_Spider_{idx_s+1}", p_in, p_out, 0.0065, col, mats["sprocket_steel"], 12)
        b_out_y = p1.REAR_AXLE.y + math.cos(ang_s) * (r_rear - 0.021)
        b_out_z = p1.REAR_AXLE.z + math.sin(ang_s) * (r_rear - 0.021)
        p1.make_hex_bolt_nut(f"Fastener_SprocketRing_{idx_s+1}", (chain_x, b_out_y, b_out_z), (1, 0, 0), 0.010, col, mats["alloy"], r=0.0032)
    for i in range(6):
        a = math.radians(i * 60)
        by = p1.REAR_AXLE.y + math.cos(a) * 0.056
        bz = p1.REAR_AXLE.z + math.sin(a) * 0.056
        p1.make_hex_bolt_nut(f"Fastener_RearSprocket_{i+1}", (chain_x + 0.012, by, bz), (1, 0, 0), 0.022, col, mats["alloy"], r=0.004)

    # Exact Linear-Tangent + True-Circle 520 Chain Path (ZERO Catmull-Rom overshoot!)
    c1 = Vector((sprocket_f_y, sprocket_f_z))
    c2 = Vector((p1.REAR_AXLE.y, p1.REAR_AXLE.z))
    d_vec = c2 - c1
    dist = d_vec.length
    base_ang = math.atan2(d_vec.y, d_vec.x)
    alpha = math.acos(-(r_rear - r_front) / dist)  # true external tangent offset angle (> 90 deg when r_rear > r_front!)
    ang_top_r = base_ang - alpha
    ang_bot_r = base_ang + alpha

    chain_loop = []
    for k in range(20):
        a = ang_bot_r + (ang_top_r + 2 * math.pi - ang_bot_r) * (k / 20.0)
        chain_loop.append(Vector((chain_x, c1.x + math.cos(a) * r_front, c1.y + math.sin(a) * r_front)))
    p_top_f = Vector((chain_x, c1.x + math.cos(ang_top_r) * r_front, c1.y + math.sin(ang_top_r) * r_front))
    p_top_r = Vector((chain_x, c2.x + math.cos(ang_top_r) * r_rear, c2.y + math.sin(ang_top_r) * r_rear))
    for k in range(24):
        chain_loop.append(p_top_f.lerp(p_top_r, k / 24.0))
    for k in range(44):
        a = ang_top_r + (ang_bot_r - ang_top_r) * (k / 44.0)
        chain_loop.append(Vector((chain_x, c2.x + math.cos(a) * r_rear, c2.y + math.sin(a) * r_rear)))
    p_bot_r = Vector((chain_x, c2.x + math.cos(ang_bot_r) * r_rear, c2.y + math.sin(ang_bot_r) * r_rear))
    p_bot_f = Vector((chain_x, c1.x + math.cos(ang_bot_r) * r_front, c1.y + math.sin(ang_bot_r) * r_front))
    for k in range(24):
        chain_loop.append(p_bot_r.lerp(p_bot_f, k / 24.0))

    bm_ch = bmesh.new()
    uv_ch = bm_ch.loops.layers.uv.verify()
    ring_verts = []
    arc_len = [0.0]
    n_pts = len(chain_loop)
    for i in range(n_pts):
        p_prev = chain_loop[(i - 1) % n_pts]
        p_curr = chain_loop[i]
        p_next = chain_loop[(i + 1) % n_pts]
        if i > 0:
            arc_len.append(arc_len[-1] + (p_curr - chain_loop[i - 1]).length)
        tang = (p_next - p_prev).normalized()
        rad_out = tang.cross(Vector((1.0, 0.0, 0.0))).normalized()  # lies in YZ plane pointing radially outward
        hw, hh = 0.0068, 0.0072
        prof = [
            Vector((hw, 0, 0)) + rad_out * hh,
            Vector((-hw, 0, 0)) + rad_out * hh,
            Vector((-hw, 0, 0)) - rad_out * hh,
            Vector((hw, 0, 0)) - rad_out * hh,
        ]
        ring_verts.append([bm_ch.verts.new(p_curr + off) for off in prof])
    tot_len = arc_len[-1] + (chain_loop[0] - chain_loop[-1]).length
    face_u_bands = [(0.15, 0.35), (0.35, 0.65), (0.65, 0.85), (0.85, 1.15)]
    for i in range(n_pts):
        inext = (i + 1) % n_pts
        v0 = arc_len[i] * 2.0
        v1 = (arc_len[inext] if inext > 0 else tot_len) * 2.0
        for s in range(4):
            sn = (s + 1) % 4
            ua, ub = face_u_bands[s]
            f = bm_ch.faces.new((ring_verts[i][s], ring_verts[i][sn], ring_verts[inext][sn], ring_verts[inext][s]))
            f.loops[0][uv_ch].uv = (ua, v0)
            f.loops[1][uv_ch].uv = (ub, v0)
            f.loops[2][uv_ch].uv = (ub, v1)
            f.loops[3][uv_ch].uv = (ua, v1)
    bmesh.ops.recalc_face_normals(bm_ch, faces=bm_ch.faces)
    ch_mesh = bpy.data.meshes.new("Drive_Chain_520_Mesh")
    bm_ch.to_mesh(ch_mesh)
    bm_ch.free()
    ch_obj = bpy.data.objects.new("Drive_Chain_520", ch_mesh)
    bpy.context.scene.collection.objects.link(ch_obj)
    p1.attach_obj(ch_obj, col, mats["chain_gold"])

    # Chain Slider on Swingarm Nose (stops ahead of CrossBridge & behind PivotSpacer)
    p1.make_quad_box("Swingarm_ChainSlider", (-0.095, -0.300, 0.342), (0.026, 0.116, 0.028), col, mats["nylon_black"], bevel=0.004)

    # Adjustable Rear Axle Chain Tensioner Bolts + Lock Nuts + Index Plates on Swingarm
    for side, s in [("L", -1.0), ("R", 1.0)]:
        sx = s * SWINGARM_REAR_X
        p1.make_quad_box(f"Swingarm_ChainAdjusterPlate_{side}", (sx, p1.REAR_AXLE.y - 0.042, p1.REAR_AXLE.z), (0.026, 0.010, 0.042), col, mats["alloy"], bevel=0.002)
        p1.make_hex_bolt_nut(f"Fastener_ChainAdjuster_{side}", (sx, p1.REAR_AXLE.y - 0.054, p1.REAR_AXLE.z), (0, 1, 0), 0.032, col, mats["alloy"], r=0.004)

    # Spring-Loaded Lower Adjustable Chain Tensioner (roller strictly tangent below bottom chain run!)
    p_bot_f = Vector((c1.x + math.cos(ang_bot_r) * r_front, c1.y + math.sin(ang_bot_r) * r_front))
    p_bot_r = Vector((c2.x + math.cos(ang_bot_r) * r_rear, c2.y + math.sin(ang_bot_r) * r_rear))
    t_bot = (-0.382 - p_bot_f.x) / (p_bot_r.x - p_bot_f.x)
    z_bot_chain = p_bot_f.y + t_bot * (p_bot_r.y - p_bot_f.y)
    roller_z = z_bot_chain - 0.0076 - 0.017 - 0.0003  # 0.3mm kiss tangent clearance below chain tube!
    p1.make_quad_box("ChainTensioner_MountBracket", (-0.114, -0.340, 0.292), (0.022, 0.036, 0.044), col, mats["alloy"], bevel=0.002)
    p1.make_quad_cyl("ChainTensioner_Arm", (-0.112, -0.340, 0.285), (-0.106, -0.382, roller_z), 0.006, col, mats["gunmetal"], 12)
    p1.make_quad_cyl("ChainTensioner_Roller", (chain_x - 0.008, -0.382, roller_z), (chain_x + 0.008, -0.382, roller_z), 0.017, col, mats["nylon_black"], 20)
    p1.make_hex_bolt_nut("Fastener_ChainTensioner", (-0.112, -0.340, 0.285), (1, 0, 0), 0.028, col, mats["alloy"], r=0.004)

    # RIGID SCATTER SHIELD (Strictly outboard of Rear Tire X=-0.0748 and behind Motor_Housing / Controller_MountTray!)
    sh_pts = [
        (chain_x, -0.150, 0.376),
        (chain_x, -0.168, 0.398),
        (chain_x, -0.235, 0.412),
        (chain_x, -0.450, 0.458),
        (chain_x, -0.675, 0.508),
        (chain_x, -0.790, 0.488),
        (chain_x, -0.858, 0.432),
    ]
    bm_sh = bmesh.new()
    rings_sh = []
    for sx, sy, sz in sh_pts:
        rings_sh.append([
            bm_sh.verts.new((sx - 0.014, sy, sz - 0.005)),
            bm_sh.verts.new((sx - 0.014, sy, sz + 0.011)),
            bm_sh.verts.new((sx + 0.012, sy, sz + 0.011)),
            bm_sh.verts.new((sx + 0.012, sy, sz - 0.005)),
        ])
    for r in range(len(rings_sh) - 1):
        for c in range(3):
            bm_sh.faces.new((rings_sh[r][c], rings_sh[r][c + 1], rings_sh[r + 1][c + 1], rings_sh[r + 1][c]))
    bmesh.ops.recalc_face_normals(bm_sh, faces=bm_sh.faces)
    p1.assign_box_projected_uvs(bm_sh, metric_scale=2.0)
    shm = bpy.data.meshes.new("ScatterShieldMesh")
    bm_sh.to_mesh(shm)
    bm_sh.free()
    sho = bpy.data.objects.new("ScatterShield_Chain", shm)
    bpy.context.scene.collection.objects.link(sho)
    sol = sho.modifiers.new("Solidify", 'SOLIDIFY')
    sol.thickness = 0.003
    sol.offset = 1.0  # Keep inner boundary <= -0.079 (4.2 mm clear of Tire_Rear X=-0.0748!)
    sho.modifiers.new("Bevel", 'BEVEL').width = 0.0012
    p1.attach_obj(sho, col, mats["alloy"])

    # Scatter Shield Mounting Brackets (Front -> Motor_MountPlate_L below Frame_BatteryRail_L; Mid & Rear flush under TopArm!)
    p1.make_quad_box("ScatterShield_MotorMount", (-0.104, -0.155, 0.318), (0.016, 0.026, 0.112), col, mats["alloy"], bevel=0.002)
    p1.make_hex_bolt_nut("Fastener_Scatter_Motor", (-0.104, -0.155, 0.368), (1, 0, 0), 0.026, col, mats["alloy"], r=0.0038)
    p1.make_quad_box("ScatterShield_SwingarmMount_Mid", (-0.114, -0.435, 0.395), (0.018, 0.024, 0.128), col, mats["alloy"], bevel=0.002)
    p1.make_quad_box("ScatterShield_SwingarmTopArm_Mid", (-0.101, -0.435, 0.464), (0.032, 0.024, 0.012), col, mats["alloy"], bevel=0.002)
    p1.make_hex_bolt_nut("Fastener_Scatter_SwMid", (-0.104, -0.435, 0.464), (0, 0, 1), 0.022, col, mats["alloy"], r=0.0038)
    p1.make_quad_box("ScatterShield_SwingarmMount_Rear", (-0.114, -0.640, 0.410), (0.018, 0.024, 0.186), col, mats["alloy"], bevel=0.002)
    p1.make_quad_box("ScatterShield_SwingarmTopArm_Rear", (-0.101, -0.640, 0.506), (0.032, 0.024, 0.012), col, mats["alloy"], bevel=0.002)
    p1.make_hex_bolt_nut("Fastener_Scatter_SwRear", (-0.104, -0.640, 0.506), (0, 0, 1), 0.022, col, mats["alloy"], r=0.0038)


# ==============================================================================
# CONTROLLER, VISIBLE MCB, RIGID FUSE HOLDER & CLAMPED ORANGE HV CABLES
# ==============================================================================
def build_controller_hv_protection_and_cables(col, mats):
    # Controller Mount Tray bridged across Frame_BatteryRail_L/R (between battery & motor)
    p1.make_quad_box("Controller_MountTray", (0.0, -0.082, 0.398), (0.228, 0.115, 0.012), col, mats["alloy"], bevel=0.002)
    for side, sx in [("L", -0.104), ("R", 0.104)]:
        p1.make_hex_bolt_nut(f"Fastener_CtrlTray_{side}", (sx, -0.082, 0.392), (0, 0, 1), 0.024, col, mats["alloy"], r=0.004)

    # Sealed Controller Box between Battery (Y>=-0.020) and Motor (Z<=0.388)
    p1.make_quad_box("Controller_Box", (0.0, -0.082, 0.440), (0.148, 0.108, 0.068), col, mats["gunmetal"], bevel=0.004)
    for cy_f in (-0.115, -0.095, -0.075, -0.055):
        p1.make_quad_box(f"Controller_HeatRib_{int(abs(cy_f)*1000)}", (0.0, cy_f, 0.476), (0.076, 0.006, 0.008), col, mats["alloy"], bevel=0.001)

    # "HIGH VOLTAGE" Stickers on Controller Box
    make_uv_box("Sticker_HV_Controller_R", (0.076, -0.082, 0.440), (0.003, 0.078, 0.042), col, mats["sticker_hv"], bevel=0.001, uv_axis='+X')
    make_uv_box("Sticker_HV_Controller_L", (-0.076, -0.082, 0.440), (0.003, 0.078, 0.042), col, mats["sticker_hv"], bevel=0.001, uv_axis='-X')

    # Visible HV MCB Breaker on Right Upper Frame (mounted on rigid welded bracket, 100% unobstructed)
    mcb_pos = Vector((p1.FRAME_X + 0.018, -0.042, 0.708))
    p1.make_quad_box("MCB_MountBracket", (p1.FRAME_X + 0.002, -0.042, 0.715), (0.032, 0.066, 0.072), col, mats["frame_powder"], bevel=0.002)
    p1.make_hex_bolt_nut("Fastener_MCB_Bracket", (p1.FRAME_X + 0.002, -0.042, 0.715), (1, 0, 0), 0.040, col, mats["alloy"], r=0.004)
    p1.make_quad_box("HV_MCB_Breaker", mcb_pos, (0.038, 0.054, 0.068), col, mats["nylon_black"], bevel=0.003)
    p1.make_quad_box("HV_MCB_Toggle", mcb_pos + Vector((0.022, 0.0, 0.006)), (0.016, 0.022, 0.014), col, mats["mcb_red"], rotation=(0, -0.35, 0), bevel=0.002)

    # Class-T HV Fuse Holder on Rigid Bracket (mounted on Frame_SideBrace_Rear_R at t=0.42, cleanly visible!)
    fuse_pos = Vector((p1.FRAME_X + 0.018, -0.118, 0.595))
    p1.make_quad_box("FuseHolder_RigidBracket", (p1.FRAME_X + 0.002, -0.122, 0.595), (0.030, 0.056, 0.078), col, mats["alloy"], bevel=0.002)
    p1.make_hex_bolt_nut("Fastener_FuseBracket", (p1.FRAME_X + 0.002, -0.122, 0.595), (1, 0, 0), 0.038, col, mats["alloy"], r=0.004)
    p1.make_quad_box("FuseHolder_ClassT", fuse_pos, (0.036, 0.044, 0.082), col, mats["nylon_black"], bevel=0.003)
    p1.make_quad_box("FuseHolder_CopperBus", fuse_pos + Vector((0.005, 0, 0)), (0.014, 0.016, 0.098), col, mats["copper"], bevel=0.001)

    # 7 mm Orange HV Cables (r=0.0035 m) Routed Through Frame & Bolted Metal P-Clamps (ZERO floating clamps / ZERO lid clips!)
    hv_r = 0.0035
    # 1) Battery + (rear wall Z=0.625, below lid) -> Clamp 1 on Frame_MainPipe_R -> MCB
    p1.build_hollow_quad_tube(
        "HVCable_BattPos_to_MCB",
        [(0.072, -0.022, 0.625), (0.098, -0.042, 0.680), (p1.FRAME_X + 0.008, -0.010, 0.742), (mcb_pos.x, mcb_pos.y, mcb_pos.z + 0.034)],
        hv_r, 0.0012, col, mats["orange_hv"], 12, 4
    )
    # 2) MCB -> Clamp 2 on Frame_SideBrace_Rear_R -> Fuse Holder
    p1.build_hollow_quad_tube(
        "HVCable_MCB_to_Fuse",
        [(mcb_pos.x, mcb_pos.y, mcb_pos.z - 0.034), (p1.FRAME_X + 0.016, -0.111, 0.648), (fuse_pos.x, fuse_pos.y, fuse_pos.z + 0.042)],
        hv_r, 0.0012, col, mats["orange_hv"], 12, 3
    )
    # 3) Fuse Holder -> Clamp 3 on Frame_SideBrace_Rear_R -> Controller + flat top shoulder (X=+0.056)
    p1.build_hollow_quad_tube(
        "HVCable_Fuse_to_Ctrl",
        [(fuse_pos.x, fuse_pos.y, fuse_pos.z - 0.042), (p1.FRAME_X + 0.012, -0.164, 0.504), (0.056, -0.100, 0.474)],
        hv_r, 0.0012, col, mats["orange_hv"], 12, 4
    )
    # 4) Battery - -> Clamps 4 & 5 directly on Frame_SideBrace_Rear_L -> Controller - flat top shoulder (X=-0.056)
    p1.build_hollow_quad_tube(
        "HVCable_BattNeg_to_Ctrl",
        [(-0.072, -0.020, 0.565), (-0.118, -0.075, 0.588), (-p1.FRAME_X - 0.012, -0.128, 0.588), (-p1.FRAME_X - 0.012, -0.167, 0.497), (-0.056, -0.082, 0.474)],
        hv_r, 0.0012, col, mats["orange_hv"], 12, 4
    )
    # 5) 3x Motor Phase HV Leads (Controller rear-bottom -> looped neatly behind Controller_MountTray -> Motor IP67 rear glands!)
    for idx, px in enumerate((-0.024, 0.0, 0.024)):
        p1.build_hollow_quad_tube(
            f"HVCable_Phase_{['U','V','W'][idx]}_7mm",
            [(px, -0.136, 0.420), (px, -0.150, 0.398), (px, -0.144, 0.372)],
            hv_r, 0.0012, col, mats["orange_hv"], 10, 3
        )

    # Bolted Metal P-Clamps hugging Frame_MainPipe_R, Frame_SideBrace_Rear_R & Frame_SideBrace_Rear_L (Zero zip ties!)
    clamp_locs = [
        ((p1.FRAME_X, -0.008, 0.752), (1, 0, 0)),       # Clamp 1: hugs Frame_MainPipe_R
        ((p1.FRAME_X + 0.006, -0.111, 0.638), (1, 0, 0)),  # Clamp 2: hugs Frame_SideBrace_Rear_R
        ((p1.FRAME_X + 0.006, -0.164, 0.504), (1, 0, 0)),  # Clamp 3: hugs Frame_SideBrace_Rear_R
        ((-p1.FRAME_X - 0.006, -0.128, 0.588), (1, 0, 0)), # Clamp 4: hugs Frame_SideBrace_Rear_L
        ((-p1.FRAME_X - 0.006, -0.167, 0.497), (1, 0, 0)), # Clamp 5: hugs Frame_SideBrace_Rear_L
    ]
    for idx, (cpos, bdir) in enumerate(clamp_locs):
        p1.make_quad_box(f"CableClamp_Metal_{idx+1}", cpos, (0.026, 0.018, 0.020), col, mats["alloy"], bevel=0.002)
        p1.make_hex_bolt_nut(f"CableClamp_Bolt_{idx+1}", (cpos[0] + (0.004 if cpos[0] > 0 else -0.004), cpos[1], cpos[2]), bdir, 0.028, col, mats["alloy"], r=0.003)

    p1.make_quad_box("CableClamp_PhaseTri", (0.0, -0.150, 0.398), (0.072, 0.022, 0.014), col, mats["alloy"], bevel=0.002)
    for sx in (-0.032, 0.032):
        p1.make_hex_bolt_nut(f"CableClamp_PhaseBolt_{'L' if sx<0 else 'R'}", (sx, -0.150, 0.398), (0, 0, 1), 0.020, col, mats["alloy"], r=0.003)


def verify_pass2_bounds():
    bike_cols = ["01_Chassis_DoubleCradle", "02_Wheels_Suspension", "03_Seat_Handlebars", "03_Powertrain_ChainDrive"]
    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    min_under_z = 1e9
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
                if cname in ("01_Chassis_DoubleCradle", "03_Powertrain_ChainDrive") and "Sprocket_75T" not in o.name and "Chain_520" not in o.name:
                    min_under_z = min(min_under_z, w.z)

    print(
        f"PASS2_DIMS => Length={max_v.y - min_v.y:.3f}m (<=2.032), Width={max_v.x - min_v.x:.3f}m (<=1.016), "
        f"Height={max_v.z - min_v.z:.3f}m (<=1.524), Wheelbase={p1.WHEELBASE:.3f}m, "
        f"GroundClearance={min_under_z:.3f}m (~0.200)"
    )


def main():
    p1.clear_scene()
    mats = init_pass2_materials()
    p1.build_frame(mats)
    p1.build_suspension_and_wheels(mats, rear_arm_x=SWINGARM_REAR_X)
    p1.build_seat_and_handlebar(mats)

    col_pt = p1.get_col("03_Powertrain_ChainDrive")
    build_battery_system(col_pt, mats)
    build_motor_and_chain_drive(col_pt, mats)
    build_controller_hv_protection_and_cables(col_pt, mats)

    p1.setup_studio_and_cycles(mats)
    verify_pass2_bounds()


if __name__ == "__main__":
    main()
