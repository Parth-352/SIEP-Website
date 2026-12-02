"""
Riders Bay Smart Scrambler E-Bike (SIEP Season 7.0) — Core Mechanical & HV Subassemblies
Builds 38 separate named Blender objects across 4 collections:
  - 01_Chassis (10 parts)
  - 02_Battery_Pack (9 parts)
  - 03_Powertrain (10 parts)
  - 04_HV_Electronics (9 parts)
Blender 5.2.2 LTS | Units: 1 BU = 1 m | +Y Forward | Z = 0 Ground Plane
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Matrix

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import lp_utils as lp


# ==============================================================================
# HELPER: GUSSET PLATE & FIN ARRAY IN BMESH
# ==============================================================================
def _append_gusset_plate(bm, pts_3d, thickness):
    verts_3d = [Vector(p) for p in pts_3d]
    n = (verts_3d[1] - verts_3d[0]).cross(verts_3d[2] - verts_3d[0]).normalized()
    half_t = n * (thickness * 0.5)
    f_verts = [bm.verts.new(v + half_t) for v in verts_3d]
    b_verts = [bm.verts.new(v - half_t) for v in verts_3d]
    bm.faces.new(f_verts)
    bm.faces.new(list(reversed(b_verts)))
    k = len(verts_3d)
    for i in range(k):
        inext = (i + 1) % k
        bm.faces.new((f_verts[i], f_verts[inext], b_verts[inext], b_verts[i]))


# ==============================================================================
# 01_CHASSIS (subsystem="chassis", 10 parts)
# ==============================================================================
def build_chassis(mats):
    col = lp.get_or_create_collection("01_Chassis")
    objs = []

    p_head_u_center = lp.HEAD_TOP - lp.FORK_UP * 0.032
    p_head_l_center = lp.HEAD_BOT + lp.FORK_UP * 0.030

    # 1 & 2. Chassis_MainCradle_L / R
    for side, s in [("L", -1.0), ("R", 1.0)]:
        fx = s * lp.FRAME_X
        bm = bmesh.new()

        p_hu = p_head_u_center + Vector((s * 0.021, -0.008, 0.0))
        p_hl = p_head_l_center + Vector((s * 0.021, -0.008, 0.0))

        # Upper main rail (32mm OD)
        upper_pts = [
            p_hu,
            (fx * 0.65, 0.275, 0.855),
            (fx, 0.185, 0.785),
            (fx, 0.040, 0.758),
            (fx, -0.060, 0.755),
            (fx, -0.200, 0.755),
        ]
        lp.append_tube_to_bmesh(bm, upper_pts, lp.MAIN_TUBE_R, segs=12, samples_per_seg=4)

        # Lower cradle rail (32mm OD) — bottom at Z = 0.214 (above 0.180 skid plate)
        cradle_pts = [
            p_hl,
            (fx * 0.64, 0.360, 0.605),
            (fx * 0.95, 0.325, 0.315),
            (fx, 0.255, 0.214),
            (fx, 0.040, 0.214),
            (fx, -0.175, 0.220),
            (fx, -0.205, 0.315),
            (fx, -0.200, 0.755),
        ]
        lp.append_tube_to_bmesh(bm, cradle_pts, lp.MAIN_TUBE_R, segs=12, samples_per_seg=4)

        # Diagonal side truss + horizontal battery support rail (25mm OD)
        lp.append_tube_to_bmesh(
            bm,
            [(fx, 0.185, 0.785), (fx * 0.95, 0.305, 0.315)],
            lp.SUB_TUBE_R,
            segs=10,
            samples_per_seg=1,
        )
        lp.append_tube_to_bmesh(
            bm,
            [(fx * 0.96, 0.285, 0.390), (fx, -0.200, 0.390)],
            lp.SUB_TUBE_R * 0.85,
            segs=10,
            samples_per_seg=1,
        )
        # Swingarm pivot plate
        lp.append_chamfer_box_to_bmesh(
            bm,
            (s * 0.133, lp.SWINGARM_PIVOT.y, lp.SWINGARM_PIVOT.z),
            (0.012, 0.084, 0.145),
            chamfer=0.002,
        )

        name = f"Chassis_MainCradle_{side}"
        obj = lp.finalize_bmesh_object(bm, name, col, mat=mats["Mat_Frame_Charcoal"])
        lp.tag_part(
            obj,
            part_id=name,
            subsystem="chassis",
            explode_blender=(s * 0.32, 0.0, 0.05),
            title=f"{'Left' if s < 0 else 'Right'} Double-Cradle Frame Rail",
            spec="AISC 4130 Chromoly 32 mm OD x 1.6 mm TIG-welded cradle + pivot plate",
        )
        objs.append(obj)

    # 3. Chassis_Backbone_TopTube
    bm_bb = bmesh.new()
    bb_pts = [
        lp.HEAD_TOP - lp.FORK_UP * 0.044 - Vector((0.0, 0.028, 0.0)),
        (0.0, 0.220, 0.870),
        (0.0, 0.080, 0.805),
        (0.0, -0.060, 0.764),
        (0.0, -0.186, 0.755),
    ]
    lp.append_tube_to_bmesh(bm_bb, bb_pts, 0.017, segs=14, samples_per_seg=4)
    obj_bb = lp.finalize_bmesh_object(bm_bb, "Chassis_Backbone_TopTube", col, mat=mats["Mat_Frame_Charcoal"])
    lp.tag_part(
        obj_bb,
        part_id="Chassis_Backbone_TopTube",
        subsystem="chassis",
        explode_blender=(0.0, 0.05, 0.28),
        title="Central Chromoly Spine Backbone",
        spec="36 mm OD 4130 backbone tube | 1,420 Nm/deg torsional stiffness",
    )
    objs.append(obj_bb)

    # 4. Chassis_Headstock_Tube
    bm_hs = bmesh.new()
    lp.append_cylinder_to_bmesh(bm_hs, lp.HEAD_BOT, lp.HEAD_TOP, radius=0.027, segs=16, chamfer=0.002)
    # Upper & lower machined bearing cups
    lp.append_cylinder_to_bmesh(
        bm_hs,
        lp.HEAD_TOP - lp.FORK_UP * 0.016,
        lp.HEAD_TOP + lp.FORK_UP * 0.008,
        radius=0.031,
        segs=16,
        chamfer=0.0015,
    )
    lp.append_cylinder_to_bmesh(
        bm_hs,
        lp.HEAD_BOT - lp.FORK_UP * 0.008,
        lp.HEAD_BOT + lp.FORK_UP * 0.016,
        radius=0.031,
        segs=16,
        chamfer=0.0015,
    )
    obj_hs = lp.finalize_bmesh_object(bm_hs, "Chassis_Headstock_Tube", col, mat=mats["Mat_Frame_Charcoal"])
    lp.tag_part(
        obj_hs,
        part_id="Chassis_Headstock_Tube",
        subsystem="chassis",
        explode_blender=(0.0, 0.28, 0.14),
        title="27° Rake Steering Headstock",
        spec="CNC-bored 54 mm OD steering head w/ tapered roller bearing cups",
    )
    objs.append(obj_hs)

    # 5. Chassis_Headstock_Gusset
    bm_gu = bmesh.new()
    gu_top = lp.HEAD_TOP - lp.FORK_UP * 0.034 + Vector((0.0, -0.012, 0.0))
    gu_bot = lp.HEAD_BOT + lp.FORK_UP * 0.032 + Vector((0.0, -0.012, 0.0))
    _append_gusset_plate(
        bm_gu,
        [
            gu_top + Vector((0.0, -0.006, -0.008)),
            gu_bot + Vector((0.0, -0.006, 0.016)),
            (0.0, 0.340, 0.715),
            (0.0, 0.265, 0.855),
        ],
        0.010,
    )
    for s in (-1.0, 1.0):
        _append_gusset_plate(
            bm_gu,
            [
                (s * 0.022, gu_top.y - 0.008, gu_top.z - 0.012),
                (s * 0.022, gu_bot.y - 0.008, gu_bot.z + 0.012),
                (s * lp.FRAME_X * 0.56, 0.335, 0.700),
                (s * lp.FRAME_X * 0.56, 0.270, 0.848),
            ],
            0.006,
        )
    obj_gu = lp.finalize_bmesh_object(bm_gu, "Chassis_Headstock_Gusset", col, mat=mats["Mat_Frame_Charcoal"])
    lp.tag_part(
        obj_gu,
        part_id="Chassis_Headstock_Gusset",
        subsystem="chassis",
        explode_blender=(0.0, 0.22, 0.10),
        title="Steering-Head Boxed Gusset",
        spec="4 mm laser-cut 4130 gusset web rated >20g frontal impact",
    )
    objs.append(obj_gu)

    # 6. Chassis_CrossBrace_Mid
    bm_cm = bmesh.new()
    mid_tubes = [
        ((-lp.FRAME_X * 0.88, 0.335, 0.435), (lp.FRAME_X * 0.88, 0.335, 0.435)),
        ((-lp.FRAME_X, -0.060, 0.755), (lp.FRAME_X, -0.060, 0.755)),
        ((-lp.FRAME_X, -0.200, 0.755), (lp.FRAME_X, -0.200, 0.755)),
        ((-lp.FRAME_X, -0.200, 0.390), (lp.FRAME_X, -0.200, 0.390)),
    ]
    for p1, p2 in mid_tubes:
        lp.append_tube_to_bmesh(bm_cm, [p1, p2], lp.SUB_TUBE_R, segs=10, samples_per_seg=1)
    # Upper monoshock clevis ears under shock top crossbrace
    for sx in (-0.024, 0.024):
        lp.append_chamfer_box_to_bmesh(bm_cm, (sx, -0.210, 0.730), (0.008, 0.044, 0.046), chamfer=0.002)
    obj_cm = lp.finalize_bmesh_object(bm_cm, "Chassis_CrossBrace_Mid", col, mat=mats["Mat_Frame_Charcoal"])
    lp.tag_part(
        obj_cm,
        part_id="Chassis_CrossBrace_Mid",
        subsystem="chassis",
        explode_blender=(0.0, -0.10, 0.22),
        title="Mid-Frame & Shock-Top Cross-Braces",
        spec="25 mm OD transverse tubes + upper monoshock clevis bracket",
    )
    objs.append(obj_cm)

    # 7. Chassis_CrossBrace_Lower
    bm_cl = bmesh.new()
    low_tubes = [
        ((-lp.FRAME_X, 0.255, 0.214), (lp.FRAME_X, 0.255, 0.214)),
        ((-lp.FRAME_X, 0.040, 0.214), (lp.FRAME_X, 0.040, 0.214)),
        ((-lp.FRAME_X, -0.175, 0.220), (lp.FRAME_X, -0.175, 0.220)),
    ]
    for p1, p2 in low_tubes:
        lp.append_tube_to_bmesh(bm_cl, [p1, p2], lp.SUB_TUBE_R, segs=10, samples_per_seg=1)
    # Swingarm pivot through-shaft & lower linkage clevis tabs
    lp.append_cylinder_to_bmesh(
        bm_cl,
        (-0.148, lp.SWINGARM_PIVOT.y, lp.SWINGARM_PIVOT.z),
        (0.148, lp.SWINGARM_PIVOT.y, lp.SWINGARM_PIVOT.z),
        radius=0.014,
        segs=12,
        chamfer=0.001,
    )
    for sx in (-0.028, 0.028):
        lp.append_chamfer_box_to_bmesh(bm_cl, (sx, -0.195, 0.232), (0.010, 0.064, 0.040), chamfer=0.002)
    obj_cl = lp.finalize_bmesh_object(bm_cl, "Chassis_CrossBrace_Lower", col, mat=mats["Mat_Frame_Charcoal"])
    lp.tag_part(
        obj_cl,
        part_id="Chassis_CrossBrace_Lower",
        subsystem="chassis",
        explode_blender=(0.0, 0.0, -0.22),
        title="Lower Cradle Cross-Braces & Pivot Axle",
        spec="25 mm OD belly cross-tubes, 28 mm swingarm pivot shaft & linkage clevis",
    )
    objs.append(obj_cl)

    # 8. Chassis_Subframe_RearLoop
    bm_sf = bmesh.new()
    for s in (-1.0, 1.0):
        fx = s * lp.FRAME_X
        # Upper level seat rail (Z = 0.755)
        lp.append_tube_to_bmesh(
            bm_sf,
            [(fx, -0.200, 0.755), (fx * 0.94, -0.440, 0.755), (fx * 0.86, -0.640, 0.755)],
            lp.SUB_TUBE_R,
            segs=10,
            samples_per_seg=2,
        )
        # Lower diagonal triangulation strut
        lp.append_tube_to_bmesh(
            bm_sf,
            [(fx, -0.205, 0.355), (fx * 0.86, -0.620, 0.752)],
            lp.SUB_TUBE_R,
            segs=10,
            samples_per_seg=1,
        )
        # Mid vertical triangulation brace
        lp.append_tube_to_bmesh(
            bm_sf,
            [(fx * 0.93, -0.390, 0.525), (fx * 0.94, -0.440, 0.755)],
            lp.SUB_TUBE_R * 0.88,
            segs=10,
            samples_per_seg=1,
        )
    # Scrambler rear tail hoop + mid cross-brace
    hoop_pts = [
        (-lp.FRAME_X * 0.86, -0.635, 0.755),
        (-lp.FRAME_X * 0.72, -0.700, 0.755),
        (0.0, -0.722, 0.755),
        (lp.FRAME_X * 0.72, -0.700, 0.755),
        (lp.FRAME_X * 0.86, -0.635, 0.755),
    ]
    lp.append_tube_to_bmesh(bm_sf, hoop_pts, lp.SUB_TUBE_R, segs=10, samples_per_seg=3)
    lp.append_tube_to_bmesh(
        bm_sf,
        [(-lp.FRAME_X * 0.94, -0.440, 0.755), (lp.FRAME_X * 0.94, -0.440, 0.755)],
        lp.SUB_TUBE_R,
        segs=10,
        samples_per_seg=1,
    )
    obj_sf = lp.finalize_bmesh_object(bm_sf, "Chassis_Subframe_RearLoop", col, mat=mats["Mat_Frame_Charcoal"])
    lp.tag_part(
        obj_sf,
        part_id="Chassis_Subframe_RearLoop",
        subsystem="chassis",
        explode_blender=(0.0, -0.35, 0.12),
        title="Triangulated Scrambler Rear Subframe",
        spec="25 mm OD level seat rails (Z=755 mm) + welded U-tail hoop",
    )
    objs.append(obj_sf)

    # 9. Chassis_SkidPlate_Alloy (bottom flat at exact Z = 0.180 m!)
    bm_sk = bmesh.new()
    skid_profile = [
        (0.345, 0.295, 0.088),
        (0.278, 0.188, 0.106),
        (0.242, lp.GROUND_CLEARANCE, 0.112),
        (-0.172, lp.GROUND_CLEARANCE, 0.112),
        (-0.205, 0.198, 0.100),
    ]
    thick = 0.006
    outer_rings = []
    for sy, sz, hw in skid_profile:
        outer_rings.append([
            Vector((-hw, sy, sz + 0.036)),
            Vector((-hw * 0.82, sy, sz)),
            Vector((hw * 0.82, sy, sz)),
            Vector((hw, sy, sz + 0.036)),
            Vector((hw - thick, sy, sz + 0.038)),
            Vector((hw * 0.82 - thick * 0.5, sy, sz + thick)),
            Vector((-hw * 0.82 + thick * 0.5, sy, sz + thick)),
            Vector((-hw + thick, sy, sz + 0.038)),
        ])
    lp.append_loft_to_bmesh(bm_sk, outer_rings, cap_ends=True)
    # Bolted mounting ears
    for s in (-1.0, 1.0):
        lp.append_chamfer_box_to_bmesh(bm_sk, (s * 0.088, 0.255, 0.202), (0.022, 0.026, 0.028), chamfer=0.002)
        lp.append_chamfer_box_to_bmesh(bm_sk, (s * 0.088, -0.175, 0.204), (0.022, 0.026, 0.028), chamfer=0.002)
    obj_sk = lp.finalize_bmesh_object(bm_sk, "Chassis_SkidPlate_Alloy", col, mat=mats["Mat_Titanium_Monocoque"])
    lp.tag_part(
        obj_sk,
        part_id="Chassis_SkidPlate_Alloy",
        subsystem="chassis",
        explode_blender=(0.0, 0.05, -0.34),
        title="6 mm Alloy Bash / Skid Plate",
        spec="6061-T6 ribbed belly pan | 180 mm ground clearance | 140 mm pothole rated",
    )
    objs.append(obj_sk)

    # 10. Chassis_SteeringStop_Stops
    bm_st = bmesh.new()
    for s in (-1.0, 1.0):
        stop_pos = lp.HEAD_BOT + lp.FORK_FWD * 0.028 + Vector((s * 0.028, 0.0, 0.012))
        lp.append_chamfer_box_to_bmesh(
            bm_st,
            stop_pos,
            (0.015, 0.020, 0.022),
            rotation=(lp.RAKE_RAD, 0.0, s * 0.25),
            chamfer=0.002,
        )
    obj_st = lp.finalize_bmesh_object(bm_st, "Chassis_SteeringStop_Stops", col, mat=mats["Mat_Anodized_Orange"])
    lp.tag_part(
        obj_st,
        part_id="Chassis_SteeringStop_Stops",
        subsystem="chassis",
        explode_blender=(0.0, 0.30, -0.06),
        title="CNC Anodized Steering Stops",
        spec="7075-T6 bolted headstock steering lock limiters (±36°)",
    )
    objs.append(obj_st)

    return objs


# ==============================================================================
# 02_BATTERY_PACK (subsystem="battery", 9 parts)
# ==============================================================================
def build_battery_pack(mats):
    col = lp.get_or_create_collection("02_Battery_Pack")
    objs = []

    # 1. Battery_OuterMonocoque (X: +-0.098, Y: -0.015..+0.218, Z: 0.402..0.642)
    bm_mo = bmesh.new()
    slices = [
        (0.218, 0.098, 0.402, 0.562),
        (0.165, 0.098, 0.402, 0.642),
        (-0.015, 0.098, 0.402, 0.642),
    ]
    rings = []
    for cy, hw, zb, zt in slices:
        c = 0.010  # crisp chamfered octagonal profile
        rings.append([
            Vector((-hw + c, cy, zb)),
            Vector((hw - c, cy, zb)),
            Vector((hw, cy, zb + c)),
            Vector((hw, cy, zt - c)),
            Vector((hw - c, cy, zt)),
            Vector((-hw + c, cy, zt)),
            Vector((-hw, cy, zt - c)),
            Vector((-hw, cy, zb + c)),
        ])
    lp.append_loft_to_bmesh(bm_mo, rings, cap_ends=True)
    # Four frame mounting L-brackets (clearing inner cradle face at +-0.112)
    for sx, sy in [(-0.104, 0.190), (0.104, 0.190), (-0.104, 0.015), (0.104, 0.015)]:
        lp.append_chamfer_box_to_bmesh(bm_mo, (sx, sy, 0.404), (0.014, 0.028, 0.024), chamfer=0.002)
    obj_mo = lp.finalize_bmesh_object(bm_mo, "Battery_OuterMonocoque", col, mat=mats["Mat_Titanium_Monocoque"])
    lp.tag_part(
        obj_mo,
        part_id="Battery_OuterMonocoque",
        subsystem="battery",
        explode_blender=(-0.24, 0.0, 0.10),
        title="Structural Battery Monocoque",
        spec="IP65 TIG-welded 5052 alloy outer battery enclosure w/ 4-point cradle mounts",
    )
    objs.append(obj_mo)

    # 2. Battery_TopSwap_Lid
    bm_lid = bmesh.new()
    lp.append_chamfer_box_to_bmesh(bm_lid, (0.0, 0.088, 0.654), (0.204, 0.208, 0.016), chamfer=0.004)
    # Rear hinges + front quick-latch
    for sx in (-0.068, 0.068):
        lp.append_cylinder_to_bmesh(bm_lid, (sx - 0.018, -0.022, 0.654), (sx + 0.018, -0.022, 0.654), 0.006, segs=10)
    lp.append_chamfer_box_to_bmesh(bm_lid, (0.0, 0.196, 0.648), (0.044, 0.014, 0.022), chamfer=0.002)
    obj_lid = lp.finalize_bmesh_object(bm_lid, "Battery_TopSwap_Lid", col, mat=mats["Mat_CNC_Gunmetal"])
    lp.tag_part(
        obj_lid,
        part_id="Battery_TopSwap_Lid",
        subsystem="battery",
        explode_blender=(0.0, 0.0, 0.36),
        title="Quick-Swap Hinged Top Hatch",
        spec="Compression-gasketed quick-latch battery access lid (60s pack swap)",
    )
    objs.append(obj_lid)

    # 3. Battery_InnerCellCore
    bm_core = bmesh.new()
    lp.append_chamfer_box_to_bmesh(bm_core, (0.0, 0.085, 0.520), (0.172, 0.182, 0.204), chamfer=0.005)
    # Twin top swap handles + busbar cover plate
    for sx in (-0.064, 0.064):
        lp.append_cylinder_to_bmesh(bm_core, (sx, 0.032, 0.636), (sx, 0.138, 0.636), 0.005, segs=8)
        lp.append_cylinder_to_bmesh(bm_core, (sx, 0.032, 0.622), (sx, 0.032, 0.636), 0.005, segs=8)
        lp.append_cylinder_to_bmesh(bm_core, (sx, 0.138, 0.622), (sx, 0.138, 0.636), 0.005, segs=8)
    obj_core = lp.finalize_bmesh_object(bm_core, "Battery_InnerCellCore", col, mat=mats["Mat_Anodized_Orange"])
    lp.tag_part(
        obj_core,
        part_id="Battery_InnerCellCore",
        subsystem="battery",
        explode_blender=(0.0, 0.0, 0.22),
        title="72V 40Ah Li-Ion Cell Core",
        spec="20S Li-Ion 2.88 kWh removable module w/ active smart BMS & NTC array",
    )
    objs.append(obj_core)

    # 4 & 5. Battery_ThermalFins_L / R
    for side, s in [("L", -1.0), ("R", 1.0)]:
        bm_fin = bmesh.new()
        # Backing spine + 6 vertical cooling fins clearing outer monocoque (X=+-0.098) & frame rails
        lp.append_chamfer_box_to_bmesh(bm_fin, (s * 0.104, 0.085, 0.522), (0.007, 0.150, 0.148), chamfer=0.002)
        for i in range(6):
            fy = 0.022 + i * 0.025
            lp.append_chamfer_box_to_bmesh(bm_fin, (s * 0.116, fy, 0.522), (0.015, 0.006, 0.136), chamfer=0.0015)
        name = f"Battery_ThermalFins_{side}"
        obj_fin = lp.finalize_bmesh_object(bm_fin, name, col, mat=mats["Mat_CNC_Gunmetal"])
        lp.tag_part(
            obj_fin,
            part_id=name,
            subsystem="battery",
            explode_blender=(s * 0.38, 0.0, 0.05),
            title=f"{'Left' if s < 0 else 'Right'} Thermal Dissipation Fins",
            spec="Extruded 6063 alloy passive heatsink array bonded to cell tray",
        )
        objs.append(obj_fin)

    # 6. Battery_AirIntake_Shroud
    bm_in = bmesh.new()
    lp.append_chamfer_box_to_bmesh(bm_in, (0.0, 0.244, 0.482), (0.120, 0.044, 0.086), rotation=(-0.16, 0.0, 0.0), chamfer=0.004)
    lp.append_cylinder_to_bmesh(bm_in, (0.0, 0.264, 0.480), (0.0, 0.278, 0.478), 0.036, segs=14, chamfer=0.002)
    for lz in (0.456, 0.478, 0.500):
        lp.append_chamfer_box_to_bmesh(bm_in, (0.0, 0.278, lz), (0.066, 0.008, 0.006), rotation=(0.35, 0.0, 0.0), chamfer=0.001)
    obj_in = lp.finalize_bmesh_object(bm_in, "Battery_AirIntake_Shroud", col, mat=mats["Mat_CNC_Gunmetal"])
    lp.tag_part(
        obj_in,
        part_id="Battery_AirIntake_Shroud",
        subsystem="battery",
        explode_blender=(0.0, 0.34, 0.04),
        title="Forced-Air Intake Fan Shroud",
        spec="80 mm IP67 brushless blower inlet duct w/ louvered debris guard",
    )
    objs.append(obj_in)

    # 7. Battery_AirExhaust_Louver
    bm_ex = bmesh.new()
    lp.append_chamfer_box_to_bmesh(bm_ex, (0.0, -0.036, 0.585), (0.118, 0.034, 0.070), rotation=(0.18, 0.0, 0.0), chamfer=0.003)
    for lz in (0.564, 0.585, 0.606):
        lp.append_chamfer_box_to_bmesh(bm_ex, (0.0, -0.052, lz), (0.092, 0.008, 0.006), rotation=(-0.35, 0.0, 0.0), chamfer=0.001)
    obj_ex = lp.finalize_bmesh_object(bm_ex, "Battery_AirExhaust_Louver", col, mat=mats["Mat_CNC_Gunmetal"])
    lp.tag_part(
        obj_ex,
        part_id="Battery_AirExhaust_Louver",
        subsystem="battery",
        explode_blender=(0.0, -0.26, 0.14),
        title="Rear Warm-Air Exhaust Louver",
        spec="Negative-pressure rear extraction plenum for cross-pack thermal flow",
    )
    objs.append(obj_ex)

    # 8. Battery_ChargePort_Assembly
    bm_cp = bmesh.new()
    lp.append_chamfer_box_to_bmesh(bm_cp, (-0.110, 0.182, 0.555), (0.018, 0.036, 0.036), chamfer=0.003)
    lp.append_cylinder_to_bmesh(bm_cp, (-0.119, 0.182, 0.555), (-0.140, 0.182, 0.555), 0.014, segs=12, chamfer=0.0015)
    lp.append_cylinder_to_bmesh(bm_cp, (-0.140, 0.182, 0.555), (-0.149, 0.182, 0.555), 0.012, segs=12, chamfer=0.001)
    obj_cp = lp.finalize_bmesh_object(bm_cp, "Battery_ChargePort_Assembly", col, mat=mats["Mat_Anodized_Orange"])
    lp.tag_part(
        obj_cp,
        part_id="Battery_ChargePort_Assembly",
        subsystem="battery",
        explode_blender=(-0.34, 0.12, 0.10),
        title="High-Current Fast Charge Port",
        spec="IP67 keyed Anderson/Chogori 84V 20A charging receptacle w/ tether cap",
    )
    objs.append(obj_cp)

    # 9. Battery_SOC_LightBar
    bm_soc = bmesh.new()
    lp.append_chamfer_box_to_bmesh(bm_soc, (0.0, 0.184, 0.666), (0.108, 0.012, 0.006), chamfer=0.0015)
    obj_soc = lp.finalize_bmesh_object(bm_soc, "Battery_SOC_LightBar", col, mat=mats["Mat_Emissive_Cyan"])
    lp.tag_part(
        obj_soc,
        part_id="Battery_SOC_LightBar",
        subsystem="battery",
        explode_blender=(0.0, 0.12, 0.32),
        title="LED State-of-Charge Light Bar",
        spec="CAN-driven RGBW BMS diagnostic & SoC telemetry bar",
    )
    objs.append(obj_soc)

    return objs


# ==============================================================================
# 03_POWERTRAIN (subsystem="powertrain", 10 parts)
# ==============================================================================
def build_powertrain(mats):
    col = lp.get_or_create_collection("03_Powertrain")
    objs = []

    motor_c = Vector((0.0, -0.048, 0.295))
    sprocket_f_y = -0.132
    sprocket_f_z = 0.318
    r_front = 0.035
    r_rear = 0.118

    # 1. Powertrain_Motor_StatorHousing
    bm_ms = bmesh.new()
    lp.append_cylinder_to_bmesh(
        bm_ms,
        (motor_c.x - 0.066, motor_c.y, motor_c.z),
        (motor_c.x + 0.066, motor_c.y, motor_c.z),
        radius=0.070,
        segs=16,
        chamfer=0.004,
    )
    # Sealed top terminal box + offset rear reduction gearbox nose + output shaft
    lp.append_chamfer_box_to_bmesh(bm_ms, (0.0, -0.072, 0.372), (0.084, 0.042, 0.022), chamfer=0.003)
    lp.append_chamfer_box_to_bmesh(bm_ms, (-0.044, -0.096, 0.310), (0.046, 0.098, 0.064), rotation=(0.20, 0.0, 0.0), chamfer=0.005)
    lp.append_cylinder_to_bmesh(bm_ms, (-0.068, sprocket_f_y, sprocket_f_z), (lp.CHAIN_X + 0.006, sprocket_f_y, sprocket_f_z), 0.014, segs=12)
    obj_ms = lp.finalize_bmesh_object(bm_ms, "Powertrain_Motor_StatorHousing", col, mat=mats["Mat_CNC_Gunmetal"])
    lp.tag_part(
        obj_ms,
        part_id="Powertrain_Motor_StatorHousing",
        subsystem="powertrain",
        explode_blender=(0.0, -0.06, -0.28),
        title="5 kW IP67 BLDC Stator & Gearbox",
        spec="72V 5.0 kW peak mid-drive BLDC motor w/ sealed offset reduction case",
    )
    objs.append(obj_ms)

    # 2. Powertrain_Motor_EndBell_Orange
    bm_eb = bmesh.new()
    for s, x0, x1 in [(-1.0, -0.068, -0.080), (1.0, 0.068, 0.080)]:
        lp.append_cylinder_to_bmesh(
            bm_eb,
            (x0, motor_c.y, motor_c.z),
            (x1, motor_c.y, motor_c.z),
            radius=0.064,
            segs=16,
            chamfer=0.003,
        )
        for ang_deg in range(0, 360, 60):
            a = math.radians(ang_deg)
            by = motor_c.y + math.cos(a) * 0.050
            bz = motor_c.z + math.sin(a) * 0.050
            lp.append_cylinder_to_bmesh(bm_eb, (x1 - s * 0.002, by, bz), (x1 + s * 0.004, by, bz), 0.0038, segs=6)
    obj_eb = lp.finalize_bmesh_object(bm_eb, "Powertrain_Motor_EndBell_Orange", col, mat=mats["Mat_Anodized_Orange"])
    lp.tag_part(
        obj_eb,
        part_id="Powertrain_Motor_EndBell_Orange",
        subsystem="powertrain",
        explode_blender=(0.26, -0.06, -0.22),
        title="Anodized Billet Motor End-Bells",
        spec="CNC 7075-T6 bearing end-plates w/ Viton IP67 shaft seals",
    )
    objs.append(obj_eb)

    # 3 & 4. Powertrain_Motor_Hanger_L / R
    for side, s in [("L", -1.0), ("R", 1.0)]:
        bm_hg = bmesh.new()
        lp.append_chamfer_box_to_bmesh(bm_hg, (s * 0.098, -0.085, 0.256), (0.022, 0.120, 0.058), chamfer=0.003)
        lp.append_chamfer_box_to_bmesh(bm_hg, (s * 0.114, -0.080, 0.300), (0.006, 0.158, 0.106), chamfer=0.004)
        for cy_b, cz_b in [(-0.060, 0.246), (-0.145, 0.240)]:
            lp.append_cylinder_to_bmesh(bm_hg, (s * 0.086, cy_b, cz_b), (s * 0.124, cy_b, cz_b), 0.005, segs=6)
        name = f"Powertrain_Motor_Hanger_{side}"
        obj_hg = lp.finalize_bmesh_object(bm_hg, name, col, mat=mats["Mat_Titanium_Monocoque"])
        lp.tag_part(
            obj_hg,
            part_id=name,
            subsystem="powertrain",
            explode_blender=(s * 0.34, -0.05, -0.18),
            title=f"{'Left' if s < 0 else 'Right'} Billet Motor Hanger & Guard",
            spec="8 mm CNC 6061-T6 motor cradle bracket + rider leg pinch shield",
        )
        objs.append(obj_hg)

    # 5. Powertrain_FrontSprocket_15T
    obj_sf = lp.create_sprocket(
        "Powertrain_FrontSprocket_15T",
        center_x=lp.CHAIN_X,
        center_yz=(sprocket_f_y, sprocket_f_z),
        pitch_r=r_front,
        teeth=15,
        thickness=0.007,
        collection=col,
        mat=mats["Mat_CNC_Gunmetal"],
        hole_r=0.015,
        spoke_count=0,
    )
    lp.tag_part(
        obj_sf,
        part_id="Powertrain_FrontSprocket_15T",
        subsystem="powertrain",
        explode_blender=(-0.30, -0.05, -0.10),
        title="15T Hardened Drive Pinion",
        spec="520-pitch SCM415 chromoly 15-tooth countershaft sprocket",
    )
    objs.append(obj_sf)

    # 6. Powertrain_RearSprocket_48T
    obj_sr = lp.create_sprocket(
        "Powertrain_RearSprocket_48T",
        center_x=lp.CHAIN_X,
        center_yz=(lp.REAR_AXLE.y, lp.REAR_AXLE.z),
        pitch_r=r_rear,
        teeth=48,
        thickness=0.007,
        collection=col,
        mat=mats["Mat_Anodized_Orange"],
        hole_r=0.036,
        spoke_count=5,
    )
    lp.tag_part(
        obj_sr,
        part_id="Powertrain_RearSprocket_48T",
        subsystem="powertrain",
        explode_blender=(-0.34, -0.22, 0.0),
        title="48T Anodized Rear Sprocket",
        spec="7075-T6 CNC 48-tooth 520 sprocket (3.20:1 reduction, 40° hill-climb torque)",
    )
    objs.append(obj_sr)

    # 7. Powertrain_DriveChain_Loop (exact tangent + arc 520 chain path)
    c1 = Vector((sprocket_f_y, sprocket_f_z))
    c2 = Vector((lp.REAR_AXLE.y, lp.REAR_AXLE.z))
    d_vec = c2 - c1
    dist = d_vec.length
    base_ang = math.atan2(d_vec.y, d_vec.x)
    alpha = math.acos(-(r_rear - r_front) / dist)
    ang_top_r = base_ang - alpha
    ang_bot_r = base_ang + alpha

    chain_pts = []
    # Front wrap
    for k in range(8):
        a = ang_bot_r + (ang_top_r + 2.0 * math.pi - ang_bot_r) * (k / 8.0)
        chain_pts.append(Vector((lp.CHAIN_X, c1.x + math.cos(a) * r_front, c1.y + math.sin(a) * r_front)))
    # Top tangent run
    p_top_f = Vector((lp.CHAIN_X, c1.x + math.cos(ang_top_r) * r_front, c1.y + math.sin(ang_top_r) * r_front))
    p_top_r = Vector((lp.CHAIN_X, c2.x + math.cos(ang_top_r) * r_rear, c2.y + math.sin(ang_top_r) * r_rear))
    for k in range(1, 10):
        chain_pts.append(p_top_f.lerp(p_top_r, k / 10.0))
    # Rear wrap
    for k in range(14):
        a = ang_top_r + (ang_bot_r - ang_top_r) * (k / 14.0)
        chain_pts.append(Vector((lp.CHAIN_X, c2.x + math.cos(a) * r_rear, c2.y + math.sin(a) * r_rear)))
    # Bottom tangent run
    p_bot_r = Vector((lp.CHAIN_X, c2.x + math.cos(ang_bot_r) * r_rear, c2.y + math.sin(ang_bot_r) * r_rear))
    p_bot_f = Vector((lp.CHAIN_X, c1.x + math.cos(ang_bot_r) * r_front, c1.y + math.sin(ang_bot_r) * r_front))
    for k in range(1, 10):
        chain_pts.append(p_bot_r.lerp(p_bot_f, k / 10.0))

    bm_ch = bmesh.new()
    rings_ch = []
    n_c = len(chain_pts)
    for i in range(n_c):
        p_prev = chain_pts[(i - 1) % n_c]
        p_curr = chain_pts[i]
        p_next = chain_pts[(i + 1) % n_c]
        tang = (p_next - p_prev).normalized()
        rad_out = tang.cross(Vector((1.0, 0.0, 0.0))).normalized()
        hw, hh = 0.0068, 0.0072
        prof = [
            Vector((hw, 0.0, 0.0)) + rad_out * hh,
            Vector((-hw, 0.0, 0.0)) + rad_out * hh,
            Vector((-hw, 0.0, 0.0)) - rad_out * hh,
            Vector((hw, 0.0, 0.0)) - rad_out * hh,
        ]
        rings_ch.append(prof)
        # Convert to actual world points
        rings_ch[-1] = [p_curr + off for off in prof]
    lp.append_loft_to_bmesh(bm_ch, rings_ch, cap_ends=False, closed=True)
    obj_ch = lp.finalize_bmesh_object(bm_ch, "Powertrain_DriveChain_Loop", col, mat=mats["Mat_Fork_Gold"])
    lp.tag_part(
        obj_ch,
        part_id="Powertrain_DriveChain_Loop",
        subsystem="powertrain",
        explode_blender=(-0.42, -0.14, -0.05),
        title="520 Gold X-Ring Drive Chain",
        spec="Heavy-duty 520-pitch sealed X-ring roller chain (36 kN tensile)",
    )
    objs.append(obj_ch)

    # 8. Powertrain_ScatterShield_Guard
    bm_ss = bmesh.new()
    sh_pts = [
        (lp.CHAIN_X, -0.125, 0.380),
        (lp.CHAIN_X, -0.185, 0.394),
        (lp.CHAIN_X, -0.350, 0.416),
        (lp.CHAIN_X, -0.560, 0.446),
        (lp.CHAIN_X, -0.710, 0.460),
        (lp.CHAIN_X, -0.805, 0.420),
    ]
    sh_rings = []
    for sx, sy, sz in sh_pts:
        sh_rings.append([
            Vector((sx - 0.016, sy, sz - 0.008)),
            Vector((sx - 0.016, sy, sz + 0.012)),
            Vector((sx + 0.014, sy, sz + 0.012)),
            Vector((sx + 0.014, sy, sz - 0.008)),
            Vector((sx + 0.010, sy, sz - 0.008)),
            Vector((sx + 0.010, sy, sz + 0.008)),
            Vector((sx - 0.012, sy, sz + 0.008)),
            Vector((sx - 0.012, sy, sz - 0.008)),
        ])
    lp.append_loft_to_bmesh(bm_ss, sh_rings, cap_ends=True)
    # Mounting brackets clearing chain and motor housing
    lp.append_chamfer_box_to_bmesh(bm_ss, (-0.110, -0.145, 0.335), (0.010, 0.022, 0.072), chamfer=0.002)
    lp.append_chamfer_box_to_bmesh(bm_ss, (-0.112, -0.450, 0.382), (0.012, 0.022, 0.068), chamfer=0.002)
    obj_ss = lp.finalize_bmesh_object(bm_ss, "Powertrain_ScatterShield_Guard", col, mat=mats["Mat_CNC_Gunmetal"])
    lp.tag_part(
        obj_ss,
        part_id="Powertrain_ScatterShield_Guard",
        subsystem="powertrain",
        explode_blender=(-0.36, -0.10, 0.16),
        title="Rigid Chain Scatter Shield",
        spec="4 mm formed 6061 alloy full-length upper chain & pinch guard",
    )
    objs.append(obj_ss)

    # 9. Powertrain_ChainTensioner_Roller
    p_bot_f_2d = Vector((c1.x + math.cos(ang_bot_r) * r_front, c1.y + math.sin(ang_bot_r) * r_front))
    p_bot_r_2d = Vector((c2.x + math.cos(ang_bot_r) * r_rear, c2.y + math.sin(ang_bot_r) * r_rear))
    ten_y = -0.355
    t_bot = (ten_y - p_bot_f_2d.x) / (p_bot_r_2d.x - p_bot_f_2d.x)
    z_bot_chain = p_bot_f_2d.y + t_bot * (p_bot_r_2d.y - p_bot_f_2d.y)
    roller_z = z_bot_chain - 0.0072 - 0.0165
    bm_ten = bmesh.new()
    lp.append_chamfer_box_to_bmesh(bm_ten, (-0.112, -0.315, 0.275), (0.020, 0.032, 0.036), chamfer=0.002)
    lp.append_cylinder_to_bmesh(bm_ten, (-0.110, -0.315, 0.270), (-0.105, ten_y, roller_z), 0.006, segs=8)
    lp.append_cylinder_to_bmesh(bm_ten, (lp.CHAIN_X - 0.009, ten_y, roller_z), (lp.CHAIN_X + 0.009, ten_y, roller_z), 0.0165, segs=14, chamfer=0.0015)
    obj_ten = lp.finalize_bmesh_object(bm_ten, "Powertrain_ChainTensioner_Roller", col, mat=mats["Mat_Anodized_Orange"])
    lp.tag_part(
        obj_ten,
        part_id="Powertrain_ChainTensioner_Roller",
        subsystem="powertrain",
        explode_blender=(-0.30, -0.10, -0.24),
        title="Spring-Loaded Chain Tensioner",
        spec="CNC arm w/ sealed bearing polyurethane guide roller on lower run",
    )
    objs.append(obj_ten)

    # 10. Powertrain_PhaseCables_UVW (cleanly routed outside housings with 4mm clearance)
    bm_cab = bmesh.new()
    # 3x U/V/W motor phase leads (Controller front edge -> Motor terminal box)
    for px in (-0.024, 0.0, 0.024):
        lp.append_tube_to_bmesh(
            bm_cab,
            [(px, -0.082, 0.398), (px, -0.148, 0.390), (px, -0.098, 0.386)],
            radius=0.0042,
            segs=8,
            samples_per_seg=3,
        )
    # 2x HV DC trunk lines (Battery -> MCB -> Fuse -> Controller)
    lp.append_tube_to_bmesh(
        bm_cab,
        [(0.074, -0.022, 0.618), (0.114, -0.038, 0.675), (0.128, -0.045, 0.692)],
        radius=0.004,
        segs=8,
        samples_per_seg=3,
    )
    lp.append_tube_to_bmesh(
        bm_cab,
        [(0.126, -0.125, 0.510), (0.116, -0.148, 0.472), (0.082, -0.095, 0.454)],
        radius=0.004,
        segs=8,
        samples_per_seg=3,
    )
    lp.append_tube_to_bmesh(
        bm_cab,
        [(-0.074, -0.022, 0.560), (-0.116, -0.085, 0.560), (-0.116, -0.145, 0.485), (-0.082, -0.085, 0.454)],
        radius=0.004,
        segs=8,
        samples_per_seg=3,
    )
    obj_cab = lp.finalize_bmesh_object(bm_cab, "Powertrain_PhaseCables_UVW", col, mat=mats["Mat_Paint_Orange"])
    lp.tag_part(
        obj_cab,
        part_id="Powertrain_PhaseCables_UVW",
        subsystem="powertrain",
        explode_blender=(0.18, -0.12, -0.12),
        title="HV Orange Phase & DC Loom",
        spec="4 AWG 600V silicone-insulated U/V/W phase & DC bus harness",
    )
    objs.append(obj_cab)

    return objs


# ==============================================================================
# 04_HV_ELECTRONICS (subsystem="electronics", 9 parts)
# ==============================================================================
def build_hv_electronics(mats):
    col = lp.get_or_create_collection("04_HV_Electronics")
    objs = []

    # 1. Elec_Controller_HeatsinkBox
    bm_ct = bmesh.new()
    lp.append_chamfer_box_to_bmesh(bm_ct, (0.0, -0.084, 0.435), (0.152, 0.110, 0.066), chamfer=0.004)
    # Mounting tray spanning across battery rails
    lp.append_chamfer_box_to_bmesh(bm_ct, (0.0, -0.084, 0.396), (0.228, 0.114, 0.012), chamfer=0.002)
    # Machined top heatsink cooling ribs
    for cy in (-0.116, -0.094, -0.072, -0.050):
        lp.append_chamfer_box_to_bmesh(bm_ct, (0.0, cy, 0.472), (0.128, 0.008, 0.010), chamfer=0.001)
    obj_ct = lp.finalize_bmesh_object(bm_ct, "Elec_Controller_HeatsinkBox", col, mat=mats["Mat_CNC_Gunmetal"])
    lp.tag_part(
        obj_ct,
        part_id="Elec_Controller_HeatsinkBox",
        subsystem="electronics",
        explode_blender=(0.26, -0.08, -0.08),
        title="FOC Sine-Wave Inverter / Controller",
        spec="72V 150A peak FOC motor controller w/ CNC heatsink & regenerative braking",
    )
    objs.append(obj_ct)

    # 2. Elec_VCU_Casing
    bm_vc = bmesh.new()
    lp.append_chamfer_box_to_bmesh(bm_vc, (0.0, 0.078, 0.696), (0.112, 0.094, 0.028), chamfer=0.003)
    obj_vc = lp.finalize_bmesh_object(bm_vc, "Elec_VCU_Casing", col, mat=mats["Mat_CNC_Gunmetal"])
    lp.tag_part(
        obj_vc,
        part_id="Elec_VCU_Casing",
        subsystem="electronics",
        explode_blender=(0.0, 0.05, 0.28),
        title="Vehicle Control Unit (VCU) Casing",
        spec="CNC billet IP67 spine enclosure housing dual-core ESP32 CAN gateway",
    )
    objs.append(obj_vc)

    # 3. Elec_VCU_TopBezel (open picture frame bezel around smoked window)
    bm_bz = bmesh.new()
    lp.append_chamfer_box_to_bmesh(bm_bz, (0.0, 0.120, 0.713), (0.112, 0.010, 0.008), chamfer=0.0015)
    lp.append_chamfer_box_to_bmesh(bm_bz, (0.0, 0.036, 0.713), (0.112, 0.010, 0.008), chamfer=0.0015)
    lp.append_chamfer_box_to_bmesh(bm_bz, (-0.051, 0.078, 0.713), (0.010, 0.076, 0.008), chamfer=0.0015)
    lp.append_chamfer_box_to_bmesh(bm_bz, (0.051, 0.078, 0.713), (0.010, 0.076, 0.008), chamfer=0.0015)
    obj_bz = lp.finalize_bmesh_object(bm_bz, "Elec_VCU_TopBezel", col, mat=mats["Mat_Anodized_Orange"])
    lp.tag_part(
        obj_bz,
        part_id="Elec_VCU_TopBezel",
        subsystem="electronics",
        explode_blender=(0.0, 0.05, 0.40),
        title="Anodized VCU Inspection Bezel",
        spec="7075-T6 clamp frame securing polycarbonate telemetry viewport",
    )
    objs.append(obj_bz)

    # 4. Elec_VCU_SmokedWindow
    bm_sw = bmesh.new()
    lp.append_chamfer_box_to_bmesh(bm_sw, (0.0, 0.078, 0.712), (0.090, 0.072, 0.004), chamfer=0.001)
    obj_sw = lp.finalize_bmesh_object(bm_sw, "Elec_VCU_SmokedWindow", col, mat=mats["Mat_Glass_Smoked"])
    lp.tag_part(
        obj_sw,
        part_id="Elec_VCU_SmokedWindow",
        subsystem="electronics",
        explode_blender=(0.0, 0.05, 0.35),
        title="Smoked Polycarbonate Viewport",
        spec="UV-stabilized 4 mm smoked Lexan lens over VCU diagnostics",
    )
    objs.append(obj_sw)

    # 5. Elec_VCU_InternalPCB
    bm_pcb = bmesh.new()
    lp.append_chamfer_box_to_bmesh(bm_pcb, (0.0, 0.078, 0.703), (0.086, 0.068, 0.004), chamfer=0.001)
    # Low-poly SMD IC chips + CAN header block
    lp.append_chamfer_box_to_bmesh(bm_pcb, (-0.015, 0.082, 0.707), (0.022, 0.022, 0.005), chamfer=0.001)
    lp.append_chamfer_box_to_bmesh(bm_pcb, (0.022, 0.074, 0.707), (0.016, 0.028, 0.006), chamfer=0.001)
    lp.append_chamfer_box_to_bmesh(bm_pcb, (0.0, 0.052, 0.708), (0.036, 0.010, 0.007), chamfer=0.001)
    obj_pcb = lp.finalize_bmesh_object(bm_pcb, "Elec_VCU_InternalPCB", col, mat=mats["Mat_PCB_Emerald"])
    lp.tag_part(
        obj_pcb,
        part_id="Elec_VCU_InternalPCB",
        subsystem="electronics",
        explode_blender=(0.0, 0.05, 0.31),
        title="ESP32 500kbps CAN 2.0B PCB",
        spec="Custom 4-layer ENIG PCB | 50 Hz CAN telemetry, HVIL & autonomous parking",
    )
    objs.append(obj_pcb)

    # 6. Elec_PDU_Enclosure
    bm_pdu = bmesh.new()
    lp.append_chamfer_box_to_bmesh(bm_pdu, (0.076, -0.125, 0.560), (0.064, 0.088, 0.082), chamfer=0.003)
    lp.append_chamfer_box_to_bmesh(bm_pdu, (0.114, -0.125, 0.560), (0.014, 0.056, 0.074), chamfer=0.002)
    obj_pdu = lp.finalize_bmesh_object(bm_pdu, "Elec_PDU_Enclosure", col, mat=mats["Mat_CNC_Gunmetal"])
    lp.tag_part(
        obj_pdu,
        part_id="Elec_PDU_Enclosure",
        subsystem="electronics",
        explode_blender=(0.34, -0.06, 0.08),
        title="HV Power Distribution Unit (PDU)",
        spec="Isolated 72V main contactor, pre-charge resistor & DC-DC converter bay",
    )
    objs.append(obj_pdu)

    # 7. Elec_PDU_ClassTFuse
    bm_fu = bmesh.new()
    lp.append_chamfer_box_to_bmesh(bm_fu, (0.126, -0.125, 0.560), (0.022, 0.034, 0.066), chamfer=0.002)
    lp.append_chamfer_box_to_bmesh(bm_fu, (0.130, -0.125, 0.560), (0.014, 0.016, 0.092), chamfer=0.001)
    obj_fu = lp.finalize_bmesh_object(bm_fu, "Elec_PDU_ClassTFuse", col, mat=mats["Mat_Copper_Fuse"])
    lp.tag_part(
        obj_fu,
        part_id="Elec_PDU_ClassTFuse",
        subsystem="electronics",
        explode_blender=(0.42, -0.06, 0.08),
        title="Class-T 250A HV Fuse & Busbar",
        spec="250A Class-T fast-acting HV main fuse on rigid copper busbar bracket",
    )
    objs.append(obj_fu)

    # 8. Elec_HV_MCB_Breaker
    bm_mcb = bmesh.new()
    lp.append_chamfer_box_to_bmesh(bm_mcb, (lp.FRAME_X + 0.004, -0.045, 0.695), (0.028, 0.058, 0.066), chamfer=0.002)
    lp.append_chamfer_box_to_bmesh(bm_mcb, (lp.FRAME_X + 0.020, -0.045, 0.695), (0.034, 0.048, 0.062), chamfer=0.003)
    lp.append_chamfer_box_to_bmesh(
        bm_mcb,
        (lp.FRAME_X + 0.040, -0.045, 0.702),
        (0.016, 0.022, 0.014),
        rotation=(0.0, -0.35, 0.0),
        chamfer=0.002,
    )
    obj_mcb = lp.finalize_bmesh_object(bm_mcb, "Elec_HV_MCB_Breaker", col, mat=mats["Mat_Emissive_Red"])
    lp.tag_part(
        obj_mcb,
        part_id="Elec_HV_MCB_Breaker",
        subsystem="electronics",
        explode_blender=(0.38, -0.02, 0.16),
        title="HV Manual Service Disconnect MCB",
        spec="160A DC-rated circuit breaker & scrutiny-accessible HV isolation switch",
    )
    objs.append(obj_mcb)

    # 9. Elec_GPS_Telemetry_Puck
    bm_gps = bmesh.new()
    lp.append_cylinder_to_bmesh(bm_gps, (0.0, -0.520, 0.760), (0.0, -0.520, 0.778), radius=0.028, radius2=0.022, segs=12, chamfer=0.002)
    lp.append_chamfer_box_to_bmesh(bm_gps, (0.0, -0.520, 0.757), (0.062, 0.048, 0.006), chamfer=0.0015)
    obj_gps = lp.finalize_bmesh_object(bm_gps, "Elec_GPS_Telemetry_Puck", col, mat=mats["Mat_CNC_Gunmetal"])
    lp.tag_part(
        obj_gps,
        part_id="Elec_GPS_Telemetry_Puck",
        subsystem="electronics",
        explode_blender=(0.0, -0.28, 0.24),
        title="GNSS + 4G Pit-Wall Telemetry Puck",
        spec="10 Hz GPS/IMU + LTE cloud uplink module for live pit-wall dashboard",
    )
    objs.append(obj_gps)

    return objs


# ==============================================================================
# PUBLIC ENTRYPOINT
# ==============================================================================
def build_all_core_parts(mats=None):
    """Build all 38 core mechanical/electrical objects across collections 01..04."""
    if mats is None:
        mats = lp.init_materials()
    created = []
    created.extend(build_chassis(mats))
    created.extend(build_battery_pack(mats))
    created.extend(build_powertrain(mats))
    created.extend(build_hv_electronics(mats))
    return created


def _self_test():
    lp.clear_scene()
    mats = lp.init_materials()
    objs = build_all_core_parts(mats)

    depsgraph = bpy.context.evaluated_depsgraph_get()
    total_tris = 0
    col_stats = {}
    for col_name in ("01_Chassis", "02_Battery_Pack", "03_Powertrain", "04_HV_Electronics"):
        col = bpy.data.collections.get(col_name)
        assert col is not None, f"Missing collection {col_name}"
        c_tris = 0
        for obj in col.objects:
            assert tuple(round(s, 4) for s in obj.scale) == (1.0, 1.0, 1.0), f"Unapplied scale on {obj.name}"
            for key in ("part_id", "subsystem", "title", "spec", "explode_vec"):
                assert key in obj, f"Missing custom prop {key} on {obj.name}"
            eval_obj = obj.evaluated_get(depsgraph)
            mesh = eval_obj.to_mesh()
            mesh.calc_loop_triangles()
            c_tris += len(mesh.loop_triangles)
            eval_obj.to_mesh_clear()
        col_stats[col_name] = (len(col.objects), c_tris)
        total_tris += c_tris

    print(f"CORE_SELF_TEST_OK: objects={len(objs)}, total_tris={total_tris}")
    for k, (cnt, tris) in col_stats.items():
        print(f"  {k}: {cnt} objects, {tris} tris")


if __name__ == "__main__":
    _self_test()
