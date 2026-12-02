"""
SIEP E-Bike Challenge (Self-Manufactured Class) — PASS 3: Brakes, Steering Stops & Fenders
Builds cleanly onto Pass 1 (Frame & Stance) and Pass 2 (Powertrain & Chain Drive):
- Solid 260 mm Front Disc (R=0.130 m) & Solid 220 mm Rear Disc (R=0.110 m, right side)
- Multi-piece hydraulic calipers on bolted adapter/torque brackets straddling rotors (no floating orange blocks)
- Separate Front hydraulic circuit (RH handlebar master cylinder, lever, braided hose -> front caliper)
- Separate Rear hydraulic circuit (right footpeg + rear brake pedal, rear master cylinder, reservoir, hose -> rear caliper)
- Explicit CNC aluminum/nylon steering-head stoppers + lower-triple striker lugs (frame never acts as stop)
- High-mounted front fender on a fork brace + short bobbed rear fender bolted to subframe
- Preserves gold fork, copper spring, zero-blue dark studio palette, and <= 80 x 40 x 60 in limits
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

import build_siep_pass1 as p1
import build_siep_pass2 as p2

FRONT_DISC_R = 0.130     # 260 mm OD solid rotor
REAR_DISC_R = 0.110      # 220 mm OD solid rotor
ROTOR_X = 0.068          # Right-side rotor plane (+X) for both front & rear (chain is left -X)


def init_pass3_materials():
    mats = p2.init_pass2_materials()
    mats.update({
        "rotor_solid": p1.make_mat("Mat_BrakeDisc_Solid", (0.68, 0.69, 0.70), metallic=0.96, roughness=0.16),
        "caliper_body": p1.make_mat("Mat_Caliper_Graphite", (0.14, 0.14, 0.15), metallic=0.86, roughness=0.28),
        "caliper_piston": p1.make_mat("Mat_Caliper_PistonBrass", (0.72, 0.52, 0.22), metallic=0.95, roughness=0.22),
        "brake_hose": p1.make_mat("Mat_BrakeHose_Braided", (0.09, 0.09, 0.10), metallic=0.45, roughness=0.38),
        "fender_matte": p1.make_mat("Mat_Fender_Dark", (0.055, 0.055, 0.060), metallic=0.10, roughness=0.46),
        "brake_fluid": p1.make_mat("Mat_FluidAmber", (0.68, 0.48, 0.14), metallic=0.0, roughness=0.18),
    })
    return mats


# ==============================================================================
# SOLID BRAKE ROTORS + STRADDLING MULTI-PIECE CALIPERS + BOLTED BRACKETS
# ==============================================================================
def build_solid_rotor_and_caliper(prefix, axle, rotor_x, disc_r, cal_deg, col, mats):
    ax = Vector(axle)

    # Pure Solid Disc Rotor (ZERO holes/slots, beveled edges)
    p1.make_quad_cyl(
        f"BrakeDisc_{prefix}_Solid",
        (rotor_x - 0.0025, ax.y, ax.z),
        (rotor_x + 0.0025, ax.y, ax.z),
        disc_r,
        col,
        mats["rotor_solid"],
        segs=56,
        bevel=0.0005,
    )
    # Inner Carrier Hat bolted to Hub (6 stainless M6 rotor bolts)
    carrier_r = disc_r * 0.56
    p1.make_quad_cyl(
        f"BrakeCarrier_{prefix}",
        (rotor_x - 0.006, ax.y, ax.z),
        (rotor_x + 0.004, ax.y, ax.z),
        carrier_r,
        col,
        mats["gunmetal"],
        segs=32,
        bevel=0.0008,
    )
    for i in range(6):
        a = math.radians(i * 60 + 15)
        by = ax.y + math.cos(a) * (carrier_r - 0.012)
        bz = ax.z + math.sin(a) * (carrier_r - 0.012)
        p1.make_quad_cyl(
            f"Fastener_{prefix}Rotor_{i+1}",
            (rotor_x - 0.002, by, bz),
            (rotor_x + 0.0065, by, bz),
            0.0038,
            col,
            mats["chrome"],
            segs=8,
            bevel=0.0005,
        )

    # Multi-Piece Caliper Straddling BOTH Faces of Rotor (inner jaw + outer jaw + top bridge -> real slot!)
    ang = math.radians(cal_deg)
    rad_dir = Vector((0.0, math.cos(ang), math.sin(ang)))
    tan_dir = Vector((0.0, -math.sin(ang), math.cos(ang)))
    # Caliper center sits at rotor outer rim edge so inner/outer halves flank rotor_x cleanly
    r_pad = disc_r - 0.018
    cpos = Vector((rotor_x, ax.y + rad_dir.y * r_pad, ax.z + rad_dir.z * r_pad))
    rot_e = (ang, 0.0, 0.0)

    # Inner & outer piston halves leaving clear 8 mm throat for solid disc to pass inside!
    p1.make_quad_box(f"BrakeCaliper_{prefix}_InnerHalf", cpos + Vector((-0.013, 0, 0)), (0.018, 0.056, 0.072), col, mats["caliper_body"], rotation=rot_e, bevel=0.003)
    p1.make_quad_box(f"BrakeCaliper_{prefix}_OuterHalf", cpos + Vector((0.013, 0, 0)), (0.018, 0.056, 0.072), col, mats["caliper_body"], rotation=rot_e, bevel=0.003)
    # Top bridge straddling OUTSIDE disc_r (disc_r + 0.012 -> clears rotor OD!)
    bridge_pos = Vector((rotor_x, ax.y + rad_dir.y * (disc_r + 0.012), ax.z + rad_dir.z * (disc_r + 0.012)))
    p1.make_quad_box(f"BrakeCaliper_{prefix}_Bridge", bridge_pos, (0.044, 0.032, 0.054), col, mats["caliper_body"], rotation=rot_e, bevel=0.003)

    # Machined brass piston caps, bridge bolts & bleed nipple on outer face
    for off_z in (-0.018, 0.018):
        pp = cpos + Vector((0.019, 0, 0)) + tan_dir * off_z
        p1.make_quad_cyl(f"BrakeCaliper_{prefix}_PistonCap_{int(off_z*1000)}", pp - Vector((0.004, 0, 0)), pp + Vector((0.004, 0, 0)), 0.011, col, mats["caliper_piston"], 16, bevel=0.0006)
    p1.make_quad_cyl(
        f"BrakeCaliper_{prefix}_Banjo",
        bridge_pos + Vector((0.010, 0, 0)) + rad_dir * 0.012,
        bridge_pos + Vector((0.010, 0, 0)) + rad_dir * 0.026,
        0.0055,
        col,
        mats["alloy"],
        10,
    )
    return cpos, rad_dir, tan_dir, bridge_pos


def build_brakes_and_circuits(col, mats):
    # 1) FRONT SOLID DISC (260 mm, R=0.130) & REAR SOLID DISC (220 mm, R=0.110) on RIGHT SIDE (+X)
    f_cpos, f_rad, f_tan, f_bridge = build_solid_rotor_and_caliper("Front_260mm", p1.FRONT_AXLE, ROTOR_X, FRONT_DISC_R, 148.0, col, mats)
    r_cpos, r_rad, r_tan, r_bridge = build_solid_rotor_and_caliper("Rear_220mm", p1.REAR_AXLE, ROTOR_X, REAR_DISC_R, 58.0, col, mats)

    # 2) PROPER BOLTED FRONT CALIPER BRACKET (Fork_LowerStanchion_R / Fork_AxleLug_R -> BrakeCaliper_Front ears)
    f_ear_a = f_cpos + f_tan * 0.026 + Vector((0.022, 0, 0))
    f_ear_b = f_cpos - f_tan * 0.026 + Vector((0.022, 0, 0))
    f_fork_a = p1.FRONT_AXLE + Vector((0.096, 0, 0)) + p1.FORK_UP * 0.045
    f_fork_b = p1.FRONT_AXLE + Vector((0.096, 0, 0)) + p1.FORK_UP * 0.135
    p1.make_gusset_plate(
        "BrakeCaliper_Bracket_Front",
        [f_fork_a, f_fork_b, f_ear_a, f_ear_b],
        0.010,
        col,
        mats["alloy"],
    )
    for tag, pt in [("ForkA", f_fork_a), ("ForkB", f_fork_b), ("CalA", f_ear_a), ("CalB", f_ear_b)]:
        p1.make_hex_bolt_nut(f"Fastener_FrontBracket_{tag}", pt, (1, 0, 0), 0.026, col, mats["chrome"], r=0.004)

    # 3) PROPER BOLTED REAR CALIPER TORQUE HANGER BRACKET (Axle_Rear + Swingarm_Arm_R stop tab -> BrakeCaliper_Rear ears)
    r_ear_a = r_cpos + r_tan * 0.026 + Vector((0.024, 0, 0))
    r_ear_b = r_cpos - r_tan * 0.026 + Vector((0.024, 0, 0))
    r_ax_pt = Vector((0.095, p1.REAR_AXLE.y, p1.REAR_AXLE.z))
    r_stop_pt = Vector((0.098, p1.REAR_AXLE.y + 0.115, p1.REAR_AXLE.z + 0.015))
    p1.make_gusset_plate(
        "BrakeCaliper_Bracket_Rear",
        [r_ax_pt + Vector((0, -0.015, -0.015)), r_stop_pt, r_ear_a, r_ear_b],
        0.010,
        col,
        mats["alloy"],
    )
    # Welded anti-rotation stop pin on Swingarm_Arm_R engaging Rear Bracket slot
    p1.make_quad_cyl("Swingarm_CaliperStopPin_R", (0.112, r_stop_pt.y, r_stop_pt.z), (0.088, r_stop_pt.y, r_stop_pt.z), 0.008, col, mats["alloy"], 14)
    for tag, pt in [("CalA", r_ear_a), ("CalB", r_ear_b)]:
        p1.make_hex_bolt_nut(f"Fastener_RearBracket_{tag}", pt, (1, 0, 0), 0.026, col, mats["chrome"], r=0.004)

    # 4) FRONT HYDRAULIC CIRCUIT (Handlebar Lever + Master Cylinder + Dedicated Braided Hose -> Front Caliper)
    bar_clamp = p1.FRONT_AXLE + p1.FORK_UP * 0.805 - p1.FORK_FWD * 0.014
    mc_f_pos = Vector((0.235, bar_clamp.y - 0.022, bar_clamp.z + 0.068))
    p1.make_quad_box("MasterCylinder_Front_RH", mc_f_pos, (0.044, 0.040, 0.032), col, mats["gunmetal"], bevel=0.003)
    p1.make_quad_box("MasterCylinder_Front_SightGlass", mc_f_pos + Vector((0.0, 0.020, 0.0)), (0.012, 0.004, 0.012), col, mats["brake_fluid"], bevel=0.001)
    p1.make_quad_cyl("BrakeLever_Front_RH", mc_f_pos + Vector((0.010, 0.022, -0.006)), Vector((0.395, bar_clamp.y - 0.056, bar_clamp.z + 0.064)), 0.0065, col, mats["alloy"], 12)
    p1.make_hex_bolt_nut("Fastener_FrontBrakeLever", mc_f_pos + Vector((0.010, 0.022, -0.006)), (0, 0, 1), 0.024, col, mats["chrome"], r=0.0035)

    # Front Hydraulic Hose clamped smoothly along Right Fork Leg
    p1.build_hollow_quad_tube(
        "BrakeHose_Front",
        [
            (mc_f_pos.x, mc_f_pos.y + 0.020, mc_f_pos.z - 0.008),
            (0.145, bar_clamp.y + 0.030, bar_clamp.z - 0.035),
            (0.118, 0.455, 0.770),
            (0.118, 0.560, 0.550),
            (0.105, 0.640, 0.415),
            (f_bridge.x + 0.010, f_bridge.y + f_rad.y * 0.020, f_bridge.z + f_rad.z * 0.020),
        ],
        0.0042, 0.0012, col, mats["brake_hose"], 10, 4
    )
    p1.make_quad_box("Fork_HoseGuide_R", (0.112, 0.565, 0.550), (0.024, 0.022, 0.020), col, mats["alloy"], rotation=(p1.RAKE_RAD, 0, 0), bevel=0.002)

    # 5) REAR HYDRAULIC CIRCUIT (Footpegs + Right Rear Brake Pedal + Separate Rear Master Cylinder + Hose -> Rear Caliper)
    for side, s in [("L", -1.0), ("R", 1.0)]:
        p1.make_quad_box(f"Footpeg_Bracket_{side}", (s * (p1.FRAME_X + 0.014), -0.220, 0.258), (0.024, 0.042, 0.038), col, mats["frame_powder"], bevel=0.002)
        p1.make_quad_box(f"Footpeg_{side}", (s * 0.205, -0.220, 0.258), (0.098, 0.034, 0.022), col, mats["alloy"], bevel=0.003)
        p1.make_hex_bolt_nut(f"Fastener_Footpeg_{side}", (s * (p1.FRAME_X + 0.018), -0.220, 0.258), (0, 1, 0), 0.046, col, mats["chrome"], r=0.004)

    p1.make_quad_cyl("BrakePedal_Pivot_R", (0.145, -0.210, 0.258), (0.190, -0.210, 0.258), 0.0085, col, mats["alloy"], 14)
    p1.make_quad_box("BrakePedal_Rear_Foot", (0.184, -0.148, 0.270), (0.028, 0.132, 0.016), col, mats["alloy"], rotation=(0.14, 0, 0), bevel=0.002)
    p1.make_quad_box("BrakePedal_ToePad_R", (0.194, -0.088, 0.280), (0.034, 0.026, 0.014), col, mats["gunmetal"], bevel=0.002)

    # Dedicated Rear Master Cylinder & Reservoir bolted behind right swingarm pivot plate
    mc_r_pos = Vector((0.152, -0.252, 0.312))
    p1.make_quad_box("RearMaster_MountTab", (0.142, -0.252, 0.312), (0.022, 0.036, 0.048), col, mats["frame_powder"], bevel=0.002)
    p1.make_quad_box("MasterCylinder_Rear", mc_r_pos, (0.026, 0.044, 0.052), col, mats["gunmetal"], bevel=0.003)
    p1.make_quad_cyl("BrakePedal_Pushrod", (0.172, -0.216, 0.264), (0.152, -0.242, 0.292), 0.0042, col, mats["chrome"], 10)
    p1.make_quad_cyl("RearMaster_Reservoir", (0.154, -0.278, 0.365), (0.154, -0.278, 0.398), 0.014, col, mats["brake_fluid"], 16)
    p1.make_quad_cyl("RearMaster_ReservoirCap", (0.154, -0.278, 0.396), (0.154, -0.278, 0.406), 0.016, col, mats["nylon_black"], 16)
    p1.build_hollow_quad_tube("RearMaster_FeedTube", [(0.154, -0.278, 0.365), (0.152, -0.264, 0.336)], 0.004, 0.001, col, mats["brake_hose"], 10, 2)

    # Separate Rear Hydraulic Hose clamped along Swingarm_Arm_R
    p1.build_hollow_quad_tube(
        "BrakeHose_Rear",
        [
            (mc_r_pos.x, mc_r_pos.y - 0.020, mc_r_pos.z + 0.018),
            (0.132, -0.340, 0.340),
            (0.132, -0.520, 0.330),
            (r_bridge.x + 0.010, r_bridge.y + r_rad.y * 0.020, r_bridge.z + r_rad.z * 0.020),
        ],
        0.0042, 0.0012, col, mats["brake_hose"], 10, 4
    )
    for idx, hy in enumerate((-0.375, -0.545)):
        p1.make_quad_box(f"RearBrakeHose_Clamp_{idx+1}", (0.124, hy, 0.326), (0.024, 0.016, 0.022), col, mats["alloy"], bevel=0.002)


# ==============================================================================
# ALUMINIUM / NYLON STEERING STOPPERS + HIGH FRONT FENDER ON FORK BRACE + SHORT REAR FENDER
# ==============================================================================
def build_curved_fender_shell(name, center, radius, half_w, ang_start_deg, ang_end_deg, arc_dip, col, mat):
    bm = bmesh.new()
    rings = []
    steps = 14
    for i in range(steps + 1):
        a = math.radians(ang_start_deg + (ang_end_deg - ang_start_deg) * (i / steps))
        cy = center.y + math.cos(a) * radius
        cz = center.z + math.sin(a) * radius
        radial = Vector((0.0, math.cos(a), math.sin(a)))
        row = []
        for s in (-1.0, -0.5, 0.0, 0.5, 1.0):
            drop = (s * s) * arc_dip
            row.append(bm.verts.new(Vector((s * half_w, cy, cz)) - radial * drop))
        rings.append(row)
    for r in range(len(rings) - 1):
        for c in range(4):
            bm.faces.new((rings[r][c], rings[r][c + 1], rings[r + 1][c + 1], rings[r + 1][c]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    p1.assign_box_projected_uvs(bm, metric_scale=2.0)
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.modifiers.new("Solidify", 'SOLIDIFY').thickness = 0.004
    obj.modifiers.new("Bevel", 'BEVEL').width = 0.0012
    return p1.attach_obj(obj, col, mat)


def build_steering_stops_and_fenders(col, mats):
    # Explicit Welded Frame Neck Stop Bracket + Bolted Aluminum/Nylon Stops + Lower-Triple Striker Lugs
    head_bot = p1.FRONT_AXLE + p1.FORK_UP * 0.530 - p1.FORK_FWD * 0.036
    stop_bracket_c = head_bot + p1.FORK_FWD * 0.028 + Vector((0.0, 0.0, 0.012))
    p1.make_quad_box("SteeringStop_NeckBracket", stop_bracket_c, (0.062, 0.018, 0.024), col, mats["frame_powder"], rotation=(p1.RAKE_RAD, 0, 0), bevel=0.002)

    lower_clamp_c = p1.FRONT_AXLE + p1.FORK_UP * 0.545 - p1.FORK_FWD * 0.015
    for side, s in [("L", -1.0), ("R", 1.0)]:
        p_nylon = stop_bracket_c + Vector((s * 0.032, 0.002, 0.0))
        p1.make_quad_cyl(f"SteeringStop_Bumper_{side}", p_nylon - Vector((0, 0.010, 0)), p_nylon + Vector((0, 0.012, 0)), 0.010, col, mats["alloy"], 16)
        p1.make_hex_bolt_nut(f"Fastener_SteeringStop_{side}", p_nylon, (0, 1, 0), 0.026, col, mats["chrome"], r=0.0032)
        # Welded aluminum striker boss on TripleClamp_Lower contacting the bumper at ~20 deg steering lock
        p_striker = lower_clamp_c + Vector((s * 0.044, -0.022, -0.004))
        p1.make_quad_box(f"TripleClamp_StopStriker_{side}", p_striker, (0.016, 0.022, 0.022), col, mats["alloy"], rotation=(p1.RAKE_RAD, 0, 0), bevel=0.002)

    # HIGH-MOUNTED FRONT FENDER ON A FORK BRACE (clears 170 mm full-travel bump!)
    # Fork Brace Bridge spanning Gold Outer Tubes right below TripleClamp_Lower (s = 0.505 along fork)
    brace_c = p1.FRONT_AXLE + p1.FORK_UP * 0.505
    p1.make_quad_box("ForkBrace_Front", brace_c, (0.240, 0.056, 0.018), col, mats["alloy"], rotation=(p1.RAKE_RAD, 0, 0), bevel=0.003)
    for side, sx in [("L", -0.098), ("R", 0.098)]:
        p_col = p1.FRONT_AXLE + p1.FORK_UP * 0.505 + Vector((sx, 0, 0))
        p1.make_quad_cyl(f"ForkBrace_Collar_{side}", p_col - p1.FORK_UP * 0.016, p_col + p1.FORK_UP * 0.016, 0.031, col, mats["gunmetal"], 24)
        p1.make_hex_bolt_nut(f"Fastener_ForkBrace_{side}", p_col + Vector((sx * 0.25, -0.025, 0)), (1, 0, 0), 0.020, col, mats["chrome"], r=0.003)

    # High Scrambler Front Fender bolted directly ON TOP of ForkBrace_Front (Z = 0.768 m rear -> 0.62 m front beak)
    high_fender_c = Vector((0.0, p1.FRONT_AXLE.y - 0.145, 0.273))
    build_curved_fender_shell("Mudguard_Front_High", high_fender_c, 0.495, 0.072, 46.0, 104.5, 0.014, col, mats["fender_matte"])
    for side, sx in [("L", -0.038), ("R", 0.038)]:
        p_bolt = brace_c + Vector((sx, 0.0, 0.014))
        p1.make_hex_bolt_nut(f"Fastener_FrontFender_{side}", p_bolt, (0, 0, 1), 0.022, col, mats["chrome"], r=0.0035)

    # SHORT BOBBED REAR FENDER bolted to subframe rails & Frame_RearLoop (clears 160 mm rear travel!)
    # Arc centered near rear axle with generous R = REAR_TIRE_R + 0.115 = 0.411 m so it hugs below seat tail cleanly
    short_rear_c = Vector((0.0, p1.REAR_AXLE.y + 0.040, p1.REAR_AXLE.z + 0.020))
    build_curved_fender_shell("Mudguard_Rear_Short", short_rear_c, p1.REAR_TIRE_R + 0.118, 0.084, 62.0, 118.0, 0.015, col, mats["fender_matte"])
    for side, s in [("L", -1.0), ("R", 1.0)]:
        p_sub = Vector((s * p1.FRAME_X * 0.90, -0.640, 0.752))
        p_fend = Vector((s * 0.056, -0.665, 0.730))
        p1.make_quad_cyl(f"Mudguard_Rear_Bracket_{side}", p_sub, p_fend, 0.006, col, mats["alloy"], 12)
        p1.make_hex_bolt_nut(f"Fastener_RearFender_{side}", p_fend, (0, 0, 1), 0.020, col, mats["chrome"], r=0.0035)


def verify_pass3_bounds():
    bike_cols = [
        "01_Chassis_DoubleCradle",
        "02_Wheels_Suspension",
        "03_Seat_Handlebars",
        "03_Powertrain_ChainDrive",
        "04_Brakes_Fenders_Stops",
    ]
    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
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

    print(
        f"PASS3_DIMS => Length={max_v.y - min_v.y:.3f}m (<=2.032), Width={max_v.x - min_v.x:.3f}m (<=1.016), "
        f"Height={max_v.z - min_v.z:.3f}m (<=1.524), Wheelbase={p1.WHEELBASE:.3f}m"
    )


def main():
    p1.clear_scene()
    mats = init_pass3_materials()
    p1.build_frame(mats)
    p1.build_suspension_and_wheels(mats, rear_arm_x=p2.SWINGARM_REAR_X)
    p1.build_seat_and_handlebar(mats)

    col_pt = p1.get_col("03_Powertrain_ChainDrive")
    p2.build_battery_system(col_pt, mats)
    p2.build_motor_and_chain_drive(col_pt, mats)
    p2.build_controller_hv_protection_and_cables(col_pt, mats)

    col_p3 = p1.get_col("04_Brakes_Fenders_Stops")
    build_brakes_and_circuits(col_p3, mats)
    build_steering_stops_and_fenders(col_p3, mats)

    p1.setup_studio_and_cycles(mats)
    verify_pass3_bounds()


if __name__ == "__main__":
    main()
