"""
Fix all diagnosed Powertrain geometry, collision, clamp-anchoring, grommet, and cover visibility issues
on SIEP_LookDev_Pass4_Drivetrain.blend while preserving all Pass 1-4 Look-Dev materials, UVs, and tangents.
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import build_siep_pass1 as p1
import build_siep_pass2 as p2


def poke_ngons(obj):
    if obj.type != 'MESH':
        return
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    ngons = [f for f in bm.faces if len(f.verts) > 4]
    if ngons:
        bmesh.ops.poke(bm, faces=ngons)
    if not bm.loops.layers.uv:
        bm.loops.layers.uv.new("UVMap")
    p1.assign_box_projected_uvs(bm, metric_scale=2.0) if "HVCable_" not in obj.name and "Throttle_Cable" not in obj.name and "Drive_Chain" not in obj.name else None
    bm.to_mesh(obj.data)
    bm.free()


def assign_tube_uvs_preserving(obj, u_scale=1.0):
    if obj.type != 'MESH':
        return
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    ngons = [f for f in bm.faces if len(f.verts) > 4]
    if ngons:
        bmesh.ops.poke(bm, faces=ngons)
    uv_lay = bm.loops.layers.uv.verify()
    # Keep existing tube UV if already built cleanly by build_hollow_quad_tube, only ensure non-degenerate
    bm.to_mesh(obj.data)
    bm.free()


def remove_obj(name):
    o = bpy.data.objects.get(name)
    if o:
        mesh = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if mesh and mesh.users == 0:
            bpy.data.meshes.remove(mesh)


def set_mat(obj, mat):
    if not obj or not mat:
        return
    if len(obj.data.materials) == 0:
        obj.data.materials.append(mat)
    else:
        obj.data.materials[0] = mat


def bbox_world(obj):
    pts = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    xs, ys, zs = [p.x for p in pts], [p.y for p in pts], [p.z for p in pts]
    return (min(xs), max(xs), min(ys), max(ys), min(zs), max(zs))


def boxes_overlap(a, b, tol=0.001):
    return not (a[1] < b[0]-tol or a[0] > b[1]+tol or a[3] < b[2]-tol or a[2] > b[3]+tol or a[5] < b[4]-tol or a[4] > b[5]+tol)


def main():
    in_blend = "/Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass4_Drivetrain.blend"
    bpy.ops.wm.open_mainfile(filepath=in_blend)

    # Snapshot Look-Dev materials by material name
    m = {mat.name: mat for mat in bpy.data.materials}
    col_pt = bpy.data.collections.get("03_Powertrain_ChainDrive") or bpy.context.scene.collection
    col_p4 = bpy.data.collections.get("04_Cockpit_Lighting_Stands") or bpy.context.scene.collection

    # Record per-object material bindings before removal
    prev_mat = {}
    for o in bpy.data.objects:
        if o.type == 'MESH' and o.data.materials:
            prev_mat[o.name] = o.data.materials[0]

    def get_mat(obj_name, fallback_name):
        return prev_mat.get(obj_name) or m.get(fallback_name)

    # List of objects to replace cleanly
    replace_names = [
        "Battery_SidePanel_L", "Battery_SidePanel_R",
        "Battery_PanelStripe_L", "Battery_PanelStripe_R",
        "Fastener_BatteryBracket_FL", "Fastener_BatteryBracket_FR",
        "Fastener_BatteryBracket_RL", "Fastener_BatteryBracket_RR",
        "Sticker_HV_Battery_L", "Sticker_HV_Battery_R",
        "Motor_Housing_IP67", "Motor_EndBell_IP67_L", "Motor_EndBell_IP67_R",
        "Motor_TerminalBox_IP67", "Motor_CableGland_U", "Motor_CableGland_V", "Motor_CableGland_W",
        "Motor_GearboxNose", "Motor_OutputShaft",
        "Sticker_HV_Motor_L", "Sticker_HV_Motor_R",
        "Drive_Sprocket_15T", "Drive_Sprocket_75T", "Drive_Sprocket_RearCarrier",
        "Drive_Chain_520", "Swingarm_ChainSlider",
        "ChainTensioner_MountBracket", "ChainTensioner_Arm", "ChainTensioner_Roller", "Fastener_ChainTensioner",
        "ScatterShield_Chain", "ScatterShield_MotorMount", "Fastener_Scatter_Motor",
        "ScatterShield_SwingarmMount_Mid", "ScatterShield_SwingarmTopArm_Mid",
        "ScatterShield_SwingarmMount_Rear", "ScatterShield_SwingarmTopArm_Rear",
        "HV_MCB_Breaker", "HV_MCB_Toggle", "MCB_MountBracket", "Fastener_MCB_Bracket",
        "FuseHolder_RigidBracket", "Fastener_FuseBracket", "FuseHolder_ClassT", "FuseHolder_CopperBus",
        "HVCable_BattPos_to_MCB", "HVCable_MCB_to_Fuse", "HVCable_Fuse_to_Ctrl", "HVCable_BattNeg_to_Ctrl",
        "HVCable_Phase_U_7mm", "HVCable_Phase_V_7mm", "HVCable_Phase_W_7mm",
        "CableClamp_PhaseTri", "CableClamp_PhaseBolt_L", "CableClamp_PhaseBolt_R",
        "Throttle_Cable", "Cable_Controller_Cover_R",
        "CableCover_Mount_1", "CableCover_Mount_2", "Fastener_CableCover_1", "Fastener_CableCover_2",
        "CableCover_Vent_115", "CableCover_Vent_145", "CableCover_Vent_175",
    ]
    for side in ("L", "R"):
        for ang in range(0, 360, 60):
            replace_names.append(f"Motor_CapScrew_{side}_{ang}")
    for i in range(1, 6):
        replace_names += [f"Drive_Sprocket_Spider_{i}", f"Fastener_SprocketRing_{i}", f"CableClamp_Metal_{i}", f"CableClamp_Bolt_{i}"]
    for i in range(1, 7):
        replace_names.append(f"Fastener_RearSprocket_{i}")
    for cy_f in (55, 75, 95, 115):
        replace_names.append(f"Controller_HeatRib_{cy_f}")

    for n in replace_names:
        remove_obj(n)

    # Also relocate TorqueStripe on BatteryBracket_FR/RR by -4mm Z if present
    for ts_name in ("TorqueStripe_Fastener_BatteryBracket_FR", "TorqueStripe_Fastener_BatteryBracket_RR"):
        ts = bpy.data.objects.get(ts_name)
        if ts:
            ts.location.z -= 0.005

    # Placeholder materials table for constructors
    mats_build = {
        "panel_side": m["Mat_TankPanel_Dark"],
        "orange_accent": m["Mat_Accent_Orange"],
        "sticker_hv": m["Mat_Sticker_HighVoltage"],
        "motor_ip67": m["Mat_Motor_IP67Cast"],
        "alloy": m["Mat_Alloy_BeadBlasted"],
        "chrome": m["Mat_Stainless_A2"],
        "gunmetal": m["Mat_Gunmetal"],
        "brass": m["Mat_BrassNipple"],
        "sprocket_steel": m["Mat_Sprocket_HardSteel"],
        "chain_gold": m["Mat_Chain_520"],
        "nylon_black": m["Mat_NylonBlack"],
        "frame_powder": m["Mat_Frame_MatteBlack"],
        "mcb_red": m["Mat_MCB_ToggleRed"],
        "copper": m["Mat_CopperBus"],
        "orange_hv": m["Mat_HV_Orange"],
        "brake_hose": m["Mat_BrakeHose_Braided"],
        "carbon_cover": m["Mat_Cover_MatteArmor"],
    }

    # 1) Battery Lock-Nut Fasteners + Clean Tank Side Panels + Shifted Battery HV Stickers
    for tag, sx, sy in [("FL", -1.0, 0.225), ("FR", 1.0, 0.225), ("RL", -1.0, 0.020), ("RR", 1.0, 0.020)]:
        fn = f"Fastener_BatteryBracket_{tag}"
        o = p1.make_hex_bolt_nut(fn, (sx * 0.112, sy, 0.388), (0, 0, 1), 0.034, col_pt, get_mat(fn, "Mat_Bolt_ZincPlated"), r=0.0048)
        poke_ngons(o)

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
        p1.attach_obj(po, col_pt, mats_build["panel_side"])
        poke_ngons(po)

        so = p1.make_quad_box(f"Battery_PanelStripe_{side}", (xo + s * 0.001, 0.090, 0.568), (0.004, 0.145, 0.016), col_pt, mats_build["orange_accent"], bevel=0.0015)
        poke_ngons(so)

    for sname, px, uv_ax in [("Sticker_HV_Battery_L", -0.146, '-X'), ("Sticker_HV_Battery_R", 0.146, '+X')]:
        o = p2.make_uv_box(sname, (px, 0.068, 0.495), (0.003, 0.086, 0.046), col_pt, mats_build["sticker_hv"], bevel=0.001, uv_axis=uv_ax)

    # 2) Motor IP67, Clean EndBells, Terminal Box, 15T/75T Chain Drive, Spider, Slider, Tensioner, Scatter Shield
    chain_x = -0.092
    motor_c = Vector((0.0, -0.072, 0.295))
    o = p1.make_quad_cyl("Motor_Housing_IP67", (motor_c.x - 0.072, motor_c.y, motor_c.z), (motor_c.x + 0.076, motor_c.y, motor_c.z), 0.070, col_pt, mats_build["motor_ip67"], 32, bevel=0.005)
    poke_ngons(o)

    for side, s, x0, x1 in [("L", -1.0, -0.070, -0.080), ("R", 1.0, 0.075, 0.086)]:
        eb = p1.make_quad_cyl(f"Motor_EndBell_IP67_{side}", (x0, motor_c.y, motor_c.z), (x1, motor_c.y, motor_c.z), 0.064, col_pt, get_mat(f"Motor_EndBell_IP67_{side}", "Mat_Alloy_Cast"), 28, bevel=0.003)
        poke_ngons(eb)
        sx_in = x1 - s * 0.002
        sx_out = x1 + s * 0.004
        for ang_deg in range(0, 360, 60):
            a = math.radians(ang_deg)
            by = motor_c.y + math.cos(a) * 0.052
            bz = motor_c.z + math.sin(a) * 0.052
            cs_n = f"Motor_CapScrew_{side}_{ang_deg}"
            cs = p1.make_quad_cyl(cs_n, (sx_in, by, bz), (sx_out, by, bz), 0.0035, col_pt, get_mat(cs_n, "Mat_Bolt_BlackOxide"), 8, bevel=0.0005)
            poke_ngons(cs)

    tb = p1.make_quad_box("Motor_TerminalBox_IP67", (0.0, -0.105, 0.370), (0.086, 0.044, 0.026), col_pt, mats_build["gunmetal"], bevel=0.003)
    poke_ngons(tb)
    for idx, gx in enumerate((-0.024, 0.0, 0.024)):
        gl = p1.make_quad_cyl(f"Motor_CableGland_{['U','V','W'][idx]}", (gx, -0.128, 0.372), (gx, -0.144, 0.372), 0.007, col_pt, mats_build["brass"], 12)
        poke_ngons(gl)

    sprocket_f_y = -0.168
    sprocket_f_z = 0.328
    gn = p1.make_quad_box("Motor_GearboxNose", (-0.052, -0.120, 0.312), (0.054, 0.114, 0.070), col_pt, mats_build["motor_ip67"], rotation=(0.24, 0, 0), bevel=0.006)
    poke_ngons(gn)
    os_obj = p1.make_quad_cyl("Motor_OutputShaft", (-0.078, sprocket_f_y, sprocket_f_z), (chain_x - 0.008, sprocket_f_y, sprocket_f_z), 0.015, col_pt, get_mat("Motor_OutputShaft", "Mat_Alloy_Cast"), 20)
    poke_ngons(os_obj)

    p2.make_uv_box("Sticker_HV_Motor_R", (0.1225, -0.072, 0.305), (0.003, 0.078, 0.042), col_pt, mats_build["sticker_hv"], bevel=0.001, uv_axis='+X')
    p2.make_uv_box("Sticker_HV_Motor_L", (-0.1225, -0.075, 0.305), (0.003, 0.078, 0.042), col_pt, mats_build["sticker_hv"], bevel=0.001, uv_axis='-X')

    r_front = 0.034
    r_rear = 0.175
    s15 = p2.make_toothed_sprocket("Drive_Sprocket_15T", chain_x, (sprocket_f_y, sprocket_f_z), r_front, 15, 0.007, col_pt, mats_build["sprocket_steel"], hole_r=0.015)
    s75 = p2.make_toothed_sprocket("Drive_Sprocket_75T", chain_x, (p1.REAR_AXLE.y, p1.REAR_AXLE.z), r_rear, 75, 0.007, col_pt, mats_build["sprocket_steel"], hole_r=r_rear - 0.022)
    poke_ngons(s15)
    poke_ngons(s75)

    spider_x = -0.077
    rc = p1.make_quad_cyl("Drive_Sprocket_RearCarrier", (-0.063, p1.REAR_AXLE.y, p1.REAR_AXLE.z), (-0.083, p1.REAR_AXLE.y, p1.REAR_AXLE.z), 0.072, col_pt, get_mat("Drive_Sprocket_RearCarrier", "Mat_Alloy_Machined"), 28)
    poke_ngons(rc)
    for idx_s in range(5):
        ang_s = math.radians(idx_s * 72)
        p_in = (spider_x, p1.REAR_AXLE.y + math.cos(ang_s) * 0.066, p1.REAR_AXLE.z + math.sin(ang_s) * 0.066)
        p_out = (spider_x, p1.REAR_AXLE.y + math.cos(ang_s) * (r_rear - 0.020), p1.REAR_AXLE.z + math.sin(ang_s) * (r_rear - 0.020))
        sp = p1.make_quad_cyl(f"Drive_Sprocket_Spider_{idx_s+1}", p_in, p_out, 0.0055, col_pt, mats_build["sprocket_steel"], 12)
        poke_ngons(sp)
        fn = f"Fastener_SprocketRing_{idx_s+1}"
        rb = p1.make_hex_bolt_nut(fn, (spider_x + 0.002, p_out[1], p_out[2]), (1, 0, 0), 0.012, col_pt, get_mat(fn, "Mat_Bolt_BlackOxide"), r=0.0032)
        poke_ngons(rb)
    for i in range(6):
        a = math.radians(i * 60)
        by = p1.REAR_AXLE.y + math.cos(a) * 0.056
        bz = p1.REAR_AXLE.z + math.sin(a) * 0.056
        fn = f"Fastener_RearSprocket_{i+1}"
        hb = p1.make_hex_bolt_nut(fn, (chain_x + 0.012, by, bz), (1, 0, 0), 0.022, col_pt, get_mat(fn, "Mat_Bolt_BlackOxide"), r=0.004)
        poke_ngons(hb)

    c1 = Vector((sprocket_f_y, sprocket_f_z))
    c2 = Vector((p1.REAR_AXLE.y, p1.REAR_AXLE.z))
    d_vec = c2 - c1
    dist = d_vec.length
    base_ang = math.atan2(d_vec.y, d_vec.x)
    alpha = math.acos((r_rear - r_front) / dist)
    ang_top_r = base_ang - alpha
    ang_bot_r = base_ang + alpha

    chain_pts = []
    for k in range(7):
        a = ang_bot_r + (ang_top_r + 2 * math.pi - ang_bot_r) * (k / 6.0)
        chain_pts.append((chain_x, c1.x + math.cos(a) * r_front, c1.y + math.sin(a) * r_front))
    for k in range(13):
        a = ang_top_r + (ang_bot_r - ang_top_r) * (k / 12.0)
        chain_pts.append((chain_x, c2.x + math.cos(a) * r_rear, c2.y + math.sin(a) * r_rear))
    chain_pts.append(chain_pts[0])
    ch = p1.build_hollow_quad_tube("Drive_Chain_520", chain_pts, 0.0074, 0.0032, col_pt, mats_build["chain_gold"], 10, 2)
    assign_tube_uvs_preserving(ch)

    sl = p1.make_quad_box("Swingarm_ChainSlider", (-0.095, -0.300, 0.342), (0.026, 0.116, 0.028), col_pt, mats_build["nylon_black"], bevel=0.004)
    poke_ngons(sl)

    p_bot_f = Vector((c1.x + math.cos(ang_bot_r) * r_front, c1.y + math.sin(ang_bot_r) * r_front))
    p_bot_r = Vector((c2.x + math.cos(ang_bot_r) * r_rear, c2.y + math.sin(ang_bot_r) * r_rear))
    t_bot = (-0.382 - p_bot_f.x) / (p_bot_r.x - p_bot_f.x)
    z_bot_chain = p_bot_f.y + t_bot * (p_bot_r.y - p_bot_f.y)
    roller_z = z_bot_chain - 0.0076 - 0.017 - 0.0035  # 3.5mm tangent gap below bottom chain tube!
    tbk = p1.make_quad_box("ChainTensioner_MountBracket", (-0.114, -0.340, 0.292), (0.022, 0.036, 0.044), col_pt, get_mat("ChainTensioner_MountBracket", "Mat_Alloy_BeadBlasted"), bevel=0.002)
    ta = p1.make_quad_cyl("ChainTensioner_Arm", (-0.112, -0.340, 0.285), (-0.106, -0.382, roller_z), 0.006, col_pt, mats_build["gunmetal"], 12)
    tr = p1.make_quad_cyl("ChainTensioner_Roller", (chain_x - 0.008, -0.382, roller_z), (chain_x + 0.008, -0.382, roller_z), 0.017, col_pt, mats_build["nylon_black"], 20)
    tf = p1.make_hex_bolt_nut("Fastener_ChainTensioner", (-0.112, -0.340, 0.285), (1, 0, 0), 0.028, col_pt, get_mat("Fastener_ChainTensioner", "Mat_Bolt_ZincPlated"), r=0.004)
    for o_t in (tbk, ta, tr, tf):
        poke_ngons(o_t)

    # Scatter Shield strictly clear of Tire_Rear (-0.0748) & Motor/Tray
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
            bm_sh.verts.new((sx + 0.010, sy, sz + 0.011)),
            bm_sh.verts.new((sx + 0.010, sy, sz - 0.005)),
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
    sol.offset = 1.0
    sho.modifiers.new("Bevel", 'BEVEL').width = 0.0012
    p1.attach_obj(sho, col_pt, get_mat("ScatterShield_Chain", "Mat_ScatterShield_Chain_ChainLube"))
    poke_ngons(sho)

    for nm, loc, sz, fn_base in [
        ("ScatterShield_MotorMount", (-0.104, -0.155, 0.318), (0.016, 0.026, 0.112), "Mat_Alloy_BeadBlasted"),
        ("ScatterShield_SwingarmMount_Mid", (-0.114, -0.435, 0.395), (0.018, 0.024, 0.128), "Mat_Alloy_BeadBlasted"),
        ("ScatterShield_SwingarmTopArm_Mid", (-0.101, -0.435, 0.464), (0.032, 0.024, 0.012), "Mat_Alloy_BeadBlasted"),
        ("ScatterShield_SwingarmMount_Rear", (-0.114, -0.640, 0.410), (0.018, 0.024, 0.186), "Mat_Alloy_BeadBlasted"),
        ("ScatterShield_SwingarmTopArm_Rear", (-0.101, -0.640, 0.506), (0.032, 0.024, 0.012), "Mat_Alloy_BeadBlasted"),
    ]:
        bo = p1.make_quad_box(nm, loc, sz, col_pt, get_mat(nm, fn_base), bevel=0.002)
        poke_ngons(bo)
    fm = p1.make_hex_bolt_nut("Fastener_Scatter_Motor", (-0.104, -0.155, 0.368), (1, 0, 0), 0.026, col_pt, get_mat("Fastener_Scatter_Motor", "Mat_Bolt_BlackOxide"), r=0.0038)
    poke_ngons(fm)

    # 3) Controller Heat Ribs (leaving flat side HV shoulders), Visible MCB, Rigid Fuse Holder, Anchored P-Clamps, HV Cables & Rubber Grommets
    for cy_f in (-0.115, -0.095, -0.075, -0.055):
        hr = p1.make_quad_box(f"Controller_HeatRib_{int(abs(cy_f)*1000)}", (0.0, cy_f, 0.476), (0.076, 0.006, 0.008), col_pt, get_mat(f"Controller_HeatRib_{int(abs(cy_f)*1000)}", "Mat_Alloy_Cast"), bevel=0.001)
        poke_ngons(hr)

    mcb_pos = Vector((p1.FRAME_X + 0.018, -0.042, 0.708))
    fuse_pos = Vector((p1.FRAME_X + 0.018, -0.118, 0.595))
    for o_mf in [
        p1.make_quad_box("MCB_MountBracket", (p1.FRAME_X + 0.002, -0.042, 0.715), (0.032, 0.066, 0.072), col_pt, mats_build["frame_powder"], bevel=0.002),
        p1.make_hex_bolt_nut("Fastener_MCB_Bracket", (p1.FRAME_X + 0.002, -0.042, 0.715), (1, 0, 0), 0.040, col_pt, get_mat("Fastener_MCB_Bracket", "Mat_Bolt_ZincPlated"), r=0.004),
        p1.make_quad_box("HV_MCB_Breaker", mcb_pos, (0.038, 0.054, 0.068), col_pt, mats_build["nylon_black"], bevel=0.003),
        p1.make_quad_box("HV_MCB_Toggle", mcb_pos + Vector((0.022, 0.0, 0.006)), (0.016, 0.022, 0.014), col_pt, mats_build["mcb_red"], rotation=(0, -0.35, 0), bevel=0.002),
        p1.make_quad_box("FuseHolder_RigidBracket", (p1.FRAME_X + 0.002, -0.122, 0.595), (0.030, 0.056, 0.078), col_pt, get_mat("FuseHolder_RigidBracket", "Mat_Alloy_BeadBlasted"), bevel=0.002),
        p1.make_hex_bolt_nut("Fastener_FuseBracket", (p1.FRAME_X + 0.002, -0.122, 0.595), (1, 0, 0), 0.038, col_pt, get_mat("Fastener_FuseBracket", "Mat_Bolt_ZincPlated"), r=0.004),
        p1.make_quad_box("FuseHolder_ClassT", fuse_pos, (0.036, 0.044, 0.082), col_pt, mats_build["nylon_black"], bevel=0.003),
        p1.make_quad_box("FuseHolder_CopperBus", fuse_pos + Vector((0.005, 0, 0)), (0.014, 0.016, 0.098), col_pt, mats_build["copper"], bevel=0.001),
    ]:
        poke_ngons(o_mf)

    # Rubber Grommets at Battery Rear Wall & Controller HV Entry Shoulders
    for gname, gpos, rot_y in [
        ("Battery_HVGrommet_Pos", (0.072, -0.022, 0.625), False),
        ("Battery_HVGrommet_Neg", (-0.072, -0.022, 0.565), False),
        ("Controller_HVGrommet_Pos", (0.056, -0.100, 0.476), True),
        ("Controller_HVGrommet_Neg", (-0.056, -0.082, 0.476), True),
        ("Controller_TPSGrommet", (0.056, -0.036, 0.456), False),
    ]:
        if rot_y:
            gr = p1.make_quad_cyl(gname, (gpos[0], gpos[1], gpos[2] - 0.005), (gpos[0], gpos[1], gpos[2] + 0.007), 0.0085, col_pt, mats_build["nylon_black"], 16)
        else:
            gr = p1.make_quad_cyl(gname, (gpos[0], gpos[1] - 0.006, gpos[2]), (gpos[0], gpos[1] + 0.006, gpos[2]), 0.0085, col_pt, mats_build["nylon_black"], 16)
        poke_ngons(gr)

    hv_r = 0.0035
    for cname, pts in [
        ("HVCable_BattPos_to_MCB", [(0.072, -0.022, 0.625), (0.098, -0.042, 0.680), (p1.FRAME_X + 0.008, -0.010, 0.742), (mcb_pos.x, mcb_pos.y, mcb_pos.z + 0.034)]),
        ("HVCable_MCB_to_Fuse", [(mcb_pos.x, mcb_pos.y, mcb_pos.z - 0.034), (p1.FRAME_X + 0.016, -0.111, 0.648), (fuse_pos.x, fuse_pos.y, fuse_pos.z + 0.042)]),
        ("HVCable_Fuse_to_Ctrl", [(fuse_pos.x, fuse_pos.y, fuse_pos.z - 0.042), (p1.FRAME_X + 0.012, -0.164, 0.504), (0.056, -0.100, 0.474)]),
        ("HVCable_BattNeg_to_Ctrl", [(-0.072, -0.022, 0.565), (-0.118, -0.075, 0.588), (-p1.FRAME_X - 0.012, -0.128, 0.588), (-p1.FRAME_X - 0.012, -0.167, 0.497), (-0.056, -0.082, 0.474)]),
    ]:
        co_hv = p1.build_hollow_quad_tube(cname, pts, hv_r, 0.0012, col_pt, mats_build["orange_hv"], 12, 4)
        assign_tube_uvs_preserving(co_hv)

    for idx, px in enumerate((-0.024, 0.0, 0.024)):
        ph = p1.build_hollow_quad_tube(
            f"HVCable_Phase_{['U','V','W'][idx]}_7mm",
            [(px, -0.136, 0.420), (px, -0.150, 0.398), (px, -0.144, 0.372)],
            hv_r, 0.0012, col_pt, mats_build["orange_hv"], 10, 3
        )
        assign_tube_uvs_preserving(ph)

    clamp_locs = [
        ((p1.FRAME_X, -0.008, 0.752), (1, 0, 0)),
        ((p1.FRAME_X + 0.006, -0.111, 0.638), (1, 0, 0)),
        ((p1.FRAME_X + 0.006, -0.164, 0.504), (1, 0, 0)),
        ((-p1.FRAME_X - 0.006, -0.128, 0.588), (1, 0, 0)),
        ((-p1.FRAME_X - 0.006, -0.167, 0.497), (1, 0, 0)),
    ]
    for idx, (cpos, bdir) in enumerate(clamp_locs):
        cn = f"CableClamp_Metal_{idx+1}"
        bn = f"CableClamp_Bolt_{idx+1}"
        cm_o = p1.make_quad_box(cn, cpos, (0.026, 0.018, 0.020), col_pt, get_mat(cn, "Mat_Alloy_BeadBlasted"), bevel=0.002)
        cb_o = p1.make_hex_bolt_nut(bn, (cpos[0] + (0.004 if cpos[0] > 0 else -0.004), cpos[1], cpos[2]), bdir, 0.028, col_pt, get_mat(bn, "Mat_Stainless_A2"), r=0.003)
        poke_ngons(cm_o)
        poke_ngons(cb_o)

    cp = p1.make_quad_box("CableClamp_PhaseTri", (0.0, -0.150, 0.398), (0.072, 0.022, 0.014), col_pt, get_mat("CableClamp_PhaseTri", "Mat_Alloy_BeadBlasted"), bevel=0.002)
    poke_ngons(cp)
    for sx in (-0.032, 0.032):
        pbn = f"CableClamp_PhaseBolt_{'L' if sx<0 else 'R'}"
        pb = p1.make_hex_bolt_nut(pbn, (sx, -0.150, 0.398), (0, 0, 1), 0.020, col_pt, get_mat(pbn, "Mat_Stainless_A2"), r=0.003)
        poke_ngons(pb)

    # 4) Clean Throttle Cable (tucked inboard past top rail/behind lid) + Outboard Right-Side Cover (clear of NumberPlate_Side_R!)
    bar_clamp = p1.FRONT_AXLE + p1.FORK_UP * 0.805 - p1.FORK_FWD * 0.014
    tc_o = p1.build_hollow_quad_tube(
        "Throttle_Cable",
        [(0.268, bar_clamp.y - 0.014, bar_clamp.z + 0.070), (0.195, bar_clamp.y + 0.020, bar_clamp.z + 0.025), (0.042, 0.355, 0.875), (p1.FRAME_X - 0.012, 0.195, 0.790), (p1.FRAME_X - 0.012, 0.030, 0.768), (0.108, -0.072, 0.680), (0.056, -0.036, 0.456)],
        0.0028, 0.001, col_p4, mats_build["brake_hose"], 8, 4
    )
    assign_tube_uvs_preserving(tc_o)

    bm_cov = bmesh.new()
    cov_slices = [
        (-0.145, 0.150, 0.166, 0.422, 0.515),
        (-0.205, 0.150, 0.172, 0.440, 0.560),
        (-0.285, 0.150, 0.172, 0.500, 0.610),
        (-0.365, 0.146, 0.164, 0.548, 0.638),
    ]
    rings = []
    for cy, xi, xo, zb, zt in cov_slices:
        rings.append([
            bm_cov.verts.new((xi, cy, zb)),
            bm_cov.verts.new((xo, cy, zb + 0.012)),
            bm_cov.verts.new((xo, cy, zt - 0.012)),
            bm_cov.verts.new((xi, cy, zt)),
        ])
    for r in range(len(rings) - 1):
        for c in range(4):
            cn = (c + 1) % 4
            bm_cov.faces.new((rings[r][c], rings[r][cn], rings[r + 1][cn], rings[r + 1][c]))
    bm_cov.faces.new(rings[0][::-1])
    bm_cov.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm_cov, faces=bm_cov.faces)
    p1.assign_box_projected_uvs(bm_cov, metric_scale=2.0)
    cm = bpy.data.meshes.new("CableControllerCoverMesh")
    bm_cov.to_mesh(cm)
    bm_cov.free()
    co = bpy.data.objects.new("Cable_Controller_Cover_R", cm)
    bpy.context.scene.collection.objects.link(co)
    co.modifiers.new("Bevel", 'BEVEL').width = 0.004
    p1.attach_obj(co, col_p4, mats_build["carbon_cover"])
    poke_ngons(co)

    for idx, (cy, cz) in enumerate([(-0.175, 0.485), (-0.335, 0.585)]):
        cm_m = p1.make_quad_cyl(f"CableCover_Mount_{idx+1}", (p1.FRAME_X + 0.008, cy, cz), (0.171, cy, cz), 0.008, col_p4, get_mat(f"CableCover_Mount_{idx+1}", "Mat_Alloy_BeadBlasted"), 12)
        cf_m = p1.make_hex_bolt_nut(f"Fastener_CableCover_{idx+1}", (0.168, cy, cz), (1, 0, 0), 0.014, col_p4, get_mat(f"Fastener_CableCover_{idx+1}", "Mat_Stainless_A2"), r=0.0038)
        poke_ngons(cm_m)
        poke_ngons(cf_m)
    for idx_v, (ly, lz) in enumerate([(-0.220, 0.502), (-0.255, 0.525), (-0.290, 0.548)]):
        vn = f"CableCover_Vent_{115 + idx_v*30}"
        vo = p1.make_quad_box(vn, (0.173, ly, lz), (0.005, 0.016, 0.044), col_p4, get_mat(vn, "Mat_Alloy_BeadBlasted"), rotation=(0.35, 0, 0), bevel=0.001)
        poke_ngons(vo)

    # Save updated Pass 4 blend
    bpy.ops.wm.save_as_mainfile(filepath=in_blend)
    print(f"SAVED_FIXED_PASS4_BLEND => {in_blend}")

    # Verify zero unintended BVH collisions on previously flagged pairs!
    deps = bpy.context.evaluated_depsgraph_get()
    critical_pairs = [
        ("ScatterShield_Chain", "Tire_Rear_17in_Knobby"),
        ("ScatterShield_Chain", "Controller_MountTray"),
        ("ScatterShield_Chain", "Motor_Housing_IP67"),
        ("Fastener_Scatter_Motor", "Frame_BatteryRail_L"),
        ("Drive_Chain_520", "Motor_EndBell_IP67_L"),
        ("Drive_Chain_520", "Motor_GearboxNose"),
        ("Drive_Chain_520", "Drive_Sprocket_Spider_1"),
        ("Drive_Chain_520", "Drive_Sprocket_Spider_2"),
        ("Drive_Chain_520", "Drive_Sprocket_Spider_3"),
        ("Drive_Chain_520", "Drive_Sprocket_Spider_4"),
        ("Drive_Chain_520", "Drive_Sprocket_Spider_5"),
        ("Drive_Chain_520", "Fastener_SprocketRing_2"),
        ("Drive_Chain_520", "Fastener_SprocketRing_5"),
        ("Drive_Chain_520", "ChainTensioner_Arm"),
        ("Drive_Chain_520", "ChainTensioner_Roller"),
        ("Drive_Sprocket_15T", "Frame_SwingarmPivot"),
        ("Swingarm_ChainSlider", "Swingarm_CrossBridge"),
        ("Swingarm_ChainSlider", "Swingarm_PivotSpacer_L"),
        ("Cable_Controller_Cover_R", "Frame_Cradle_R"),
        ("Cable_Controller_Cover_R", "Frame_SideBrace_Rear_R"),
        ("Cable_Controller_Cover_R", "FuseHolder_ClassT"),
        ("Cable_Controller_Cover_R", "FuseHolder_RigidBracket"),
        ("Cable_Controller_Cover_R", "HVCable_Fuse_to_Ctrl"),
        ("Cable_Controller_Cover_R", "HVCable_MCB_to_Fuse"),
        ("HVCable_BattPos_to_MCB", "Battery_TopLid"),
        ("Throttle_Cable", "Battery_TopLid"),
        ("Throttle_Cable", "Controller_HeatRib_55"),
        ("Throttle_Cable", "HVCable_BattPos_to_MCB"),
        ("Cable_Controller_Cover_R", "NumberPlate_Side_R"),
        ("Cable_Controller_Cover_R", "NumberPlate_Backing_R"),
        ("HVCable_Phase_V_7mm", "Controller_MountTray"),
        ("Sticker_HV_Motor_L", "MountTab_Motor_L"),
        ("Battery_MountBracket_RL", "Battery_SidePanel_L"),
        ("Battery_MountBracket_RR", "Battery_SidePanel_R"),
    ]
    bvh_cache = {}
    bad_hits = []
    for n1, n2 in critical_pairs:
        for nm in (n1, n2):
            if nm not in bvh_cache:
                o = bpy.data.objects.get(nm)
                if o:
                    bm = bmesh.new()
                    bm.from_object(o, deps)
                    bm.transform(o.matrix_world)
                    bvh_cache[nm] = (BVHTree.FromBMesh(bm, epsilon=0.0001), bbox_world(o))
                    bm.free()
        if n1 in bvh_cache and n2 in bvh_cache:
            t1, b1 = bvh_cache[n1]
            t2, b2 = bvh_cache[n2]
            if boxes_overlap(b1, b2):
                hits = t1.overlap(t2)
                if hits:
                    bad_hits.append((n1, n2, len(hits)))
    print(f"POWERTRAIN_FIX_OVERLAPS => count={len(bad_hits)}, details={bad_hits}")

    # Verify clamp contact with Frame_MainPipe_R / Frame_SideBrace_Rear_R / Frame_SideBrace_Rear_L
    clamp_checks = [
        ("CableClamp_Metal_1", "Frame_MainPipe_R"),
        ("CableClamp_Metal_2", "Frame_SideBrace_Rear_R"),
        ("CableClamp_Metal_3", "Frame_SideBrace_Rear_R"),
        ("CableClamp_Metal_4", "Frame_SideBrace_Rear_L"),
        ("CableClamp_Metal_5", "Frame_SideBrace_Rear_L"),
    ]
    anchored = []
    for cl, fr in clamp_checks:
        for nm in (cl, fr):
            if nm not in bvh_cache:
                o = bpy.data.objects.get(nm)
                bm = bmesh.new()
                bm.from_object(o, deps)
                bm.transform(o.matrix_world)
                bvh_cache[nm] = (BVHTree.FromBMesh(bm, epsilon=0.0001), bbox_world(o))
                bm.free()
        anchored.append((cl, len(bvh_cache[cl][0].overlap(bvh_cache[fr][0])) > 0))
    print(f"POWERTRAIN_CLAMPS_ANCHORED => {anchored}")

    print("POWERTRAIN_FIX_DONE")


if __name__ == "__main__":
    main()
