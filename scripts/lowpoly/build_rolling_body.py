"""
Riders Bay Smart Scrambler E-Bike (SIEP Season 7.0) — Rolling Chassis & Bodywork
Builds 43 separate named Blender objects across 4 collections:
  - 05_Suspension (9 parts)
  - 06_Wheels_Brakes (12 parts)
  - 07_Cockpit_Controls (10 parts)
  - 08_Bodywork_Lighting (12 parts)
Blender 5.2.2 LTS | Units: 1 BU = 1 m | +Y Forward | Z = 0 Ground Plane
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import lp_utils as lp


# ==============================================================================
# LOCAL LOW-POLY GEOMETRY HELPERS
# ==============================================================================
def _append_revolved_x(bm, center_yz, profile_rx, segs=28, start_angle=-math.pi * 0.5):
    """
    Revolve a closed (x_off, r) profile around an X-axis at (0, cy, cz).
    `start_angle = -pi/2` ensures a vertex ring sits directly at the bottom contact patch.
    """
    cy, cz = float(center_yz[0]), float(center_yz[1])
    n_prof = len(profile_rx)
    rings = []
    for s in range(segs):
        ang = start_angle + (s / segs) * 2.0 * math.pi
        ca, sa = math.cos(ang), math.sin(ang)
        ring = []
        for x_off, r in profile_rx:
            ring.append(bm.verts.new((float(x_off), cy + ca * float(r), cz + sa * float(r))))
        rings.append(ring)

    for s in range(segs):
        sn = (s + 1) % segs
        for p in range(n_prof):
            pn = (p + 1) % n_prof
            bm.faces.new((rings[s][p], rings[sn][p], rings[sn][pn], rings[s][pn]))


def _append_oriented_box(bm, center, size, x_axis, y_axis, z_axis, chamfer=0.002):
    """Append a chamfered box oriented along orthonormal (x_axis, y_axis, z_axis)."""
    rot_m = Matrix((
        (x_axis.x, y_axis.x, z_axis.x, 0.0),
        (x_axis.y, y_axis.y, z_axis.y, 0.0),
        (x_axis.z, y_axis.z, z_axis.z, 0.0),
        (0.0, 0.0, 0.0, 1.0),
    ))
    sx, sy, sz = float(size[0]), float(size[1]), float(size[2])
    ret = bmesh.ops.create_cube(bm, size=1.0)
    verts = ret["verts"]
    for v in verts:
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz

    if chamfer > 0.0:
        c_val = min(float(chamfer), min(sx, sy, sz) * 0.40)
        if c_val > 1e-5:
            vset = set(verts)
            edges = [e for e in bm.edges if e.verts[0] in vset and e.verts[1] in vset]
            bev = bmesh.ops.bevel(
                bm,
                geom=edges,
                offset=c_val,
                offset_type='OFFSET',
                segments=1,
                profile=0.5,
                affect='EDGES',
                clamp_overlap=True,
            )
            verts = [v for v in (vset | set(bev.get("verts", []))) if v.is_valid]

    xform = Matrix.Translation(Vector(center)) @ rot_m
    bmesh.ops.transform(bm, matrix=xform, verts=verts)


def _fork_pt(s_up, x=0.0, fwd_off=0.0):
    """World coordinate in the 27-deg rake fork coordinate frame."""
    return lp.FRONT_AXLE + lp.FORK_UP * s_up + lp.FORK_FWD * fwd_off + Vector((x, 0.0, 0.0))


# ==============================================================================
# 05_SUSPENSION (subsystem="suspension", 9 parts)
# ==============================================================================
def build_suspension(mats):
    col = lp.get_or_create_collection("05_Suspension")
    objs = []
    x_dir = Vector((1.0, 0.0, 0.0))

    # 1. Susp_TripleClamp_Upper
    bm_tu = bmesh.new()
    s_up_u = 0.788
    p_stem_u = _fork_pt(s_up_u, 0.0, lp.HEAD_OFFSET_FWD)
    # Central steering stem boss + gullwing bridge + fork clamp barrels
    lp.append_cylinder_to_bmesh(
        bm_tu,
        p_stem_u - lp.FORK_UP * 0.012,
        p_stem_u + lp.FORK_UP * 0.014,
        radius=0.025,
        segs=14,
        chamfer=0.002,
    )
    # Top anodized/CNC stem preload nut
    lp.append_cylinder_to_bmesh(
        bm_tu,
        p_stem_u + lp.FORK_UP * 0.014,
        p_stem_u + lp.FORK_UP * 0.023,
        radius=0.016,
        segs=6,
        chamfer=0.001,
    )
    for s in (-1.0, 1.0):
        p_fc = _fork_pt(s_up_u, s * lp.FORK_HALF_W, 0.0)
        lp.append_cylinder_to_bmesh(
            bm_tu,
            p_fc - lp.FORK_UP * 0.013,
            p_fc + lp.FORK_UP * 0.013,
            radius=0.032,
            segs=14,
            chamfer=0.002,
        )
        # Wing arm bridging stem to fork clamp
        wing_mid = (p_stem_u + p_fc) * 0.5
        wing_dir = (p_fc - p_stem_u)
        wing_len = wing_dir.length
        wing_x = wing_dir.normalized()
        wing_y = lp.FORK_UP.cross(wing_x).normalized()
        _append_oriented_box(
            bm_tu,
            wing_mid,
            (wing_len, 0.044, 0.022),
            wing_x,
            wing_y,
            lp.FORK_UP,
            chamfer=0.003,
        )
        # Pinch bolt boss
        _append_oriented_box(
            bm_tu,
            p_fc + Vector((s * 0.024, 0.0, 0.0)) - lp.FORK_FWD * 0.012,
            (0.018, 0.024, 0.020),
            x_dir,
            lp.FORK_FWD,
            lp.FORK_UP,
            chamfer=0.002,
        )
    # Riser mounting deck pad on upper yoke
    _append_oriented_box(
        bm_tu,
        p_stem_u + lp.FORK_FWD * 0.014,
        (0.132, 0.042, 0.022),
        x_dir,
        lp.FORK_FWD,
        lp.FORK_UP,
        chamfer=0.003,
    )
    obj_tu = lp.finalize_bmesh_object(bm_tu, "Susp_TripleClamp_Upper", col, mat=mats["Mat_CNC_Gunmetal"])
    lp.tag_part(
        obj_tu,
        part_id="Susp_TripleClamp_Upper",
        subsystem="suspension",
        explode_blender=(0.0, 0.25, 0.24),
        title="CNC Billet Upper Triple Clamp",
        spec="7075-T6 machined top yoke w/ 36 mm offset & dual pinch bolts",
    )
    objs.append(obj_tu)

    # 2. Susp_TripleClamp_Lower
    bm_tl = bmesh.new()
    s_up_l = 0.520
    p_stem_l = _fork_pt(s_up_l, 0.0, lp.HEAD_OFFSET_FWD)
    # Internal steering stem shaft passing through headstock up to just below upper yoke
    lp.append_cylinder_to_bmesh(
        bm_tl,
        p_stem_l - lp.FORK_UP * 0.018,
        p_stem_u - lp.FORK_UP * 0.015,
        radius=0.0155,
        segs=12,
        chamfer=0.001,
    )
    lp.append_cylinder_to_bmesh(
        bm_tl,
        p_stem_l - lp.FORK_UP * 0.019,
        p_stem_l + lp.FORK_UP * 0.019,
        radius=0.029,
        segs=14,
        chamfer=0.002,
    )
    for s in (-1.0, 1.0):
        p_fc = _fork_pt(s_up_l, s * lp.FORK_HALF_W, 0.0)
        lp.append_cylinder_to_bmesh(
            bm_tl,
            p_fc - lp.FORK_UP * 0.020,
            p_fc + lp.FORK_UP * 0.020,
            radius=0.033,
            segs=14,
            chamfer=0.002,
        )
        wing_mid = (p_stem_l + p_fc) * 0.5
        wing_dir = (p_fc - p_stem_l)
        wing_x = wing_dir.normalized()
        wing_y = lp.FORK_UP.cross(wing_x).normalized()
        _append_oriented_box(
            bm_tl,
            wing_mid,
            (wing_dir.length, 0.052, 0.032),
            wing_x,
            wing_y,
            lp.FORK_UP,
            chamfer=0.003,
        )
        # Double pinch bolt ears
        for dz_b in (-0.010, 0.010):
            _append_oriented_box(
                bm_tl,
                p_fc + Vector((s * 0.025, 0.0, 0.0)) - lp.FORK_FWD * 0.012 + lp.FORK_UP * dz_b,
                (0.018, 0.024, 0.014),
                x_dir,
                lp.FORK_FWD,
                lp.FORK_UP,
                chamfer=0.0015,
            )
    # High-fender mounting boss under lower clamp
    _append_oriented_box(
        bm_tl,
        _fork_pt(s_up_l - 0.020, 0.0, -0.004),
        (0.088, 0.054, 0.014),
        x_dir,
        lp.FORK_FWD,
        lp.FORK_UP,
        chamfer=0.002,
    )
    obj_tl = lp.finalize_bmesh_object(bm_tl, "Susp_TripleClamp_Lower", col, mat=mats["Mat_CNC_Gunmetal"])
    lp.tag_part(
        obj_tl,
        part_id="Susp_TripleClamp_Lower",
        subsystem="suspension",
        explode_blender=(0.0, 0.28, -0.08),
        title="Forged Lower Triple Clamp & Stem",
        spec="Double-pinch 48 mm lower fork crown w/ chromoly steering stem",
    )
    objs.append(obj_tl)

    # 3 & 4. Susp_USD_ForkOuter_L / R
    for side, s in [("L", -1.0), ("R", 1.0)]:
        bm_fo = bmesh.new()
        fx = s * lp.FORK_HALF_W
        p_bot = _fork_pt(0.415, fx, 0.0)
        p_top = _fork_pt(0.808, fx, 0.0)
        # Main 48mm anodized gold inverted tube
        lp.append_cylinder_to_bmesh(bm_fo, p_bot, p_top, radius=0.0245, segs=14, chamfer=0.0015)
        # Lower dust-seal collar step
        lp.append_cylinder_to_bmesh(
            bm_fo,
            _fork_pt(0.412, fx, 0.0),
            _fork_pt(0.440, fx, 0.0),
            radius=0.0268,
            segs=14,
            chamfer=0.002,
        )
        # Upper preload cap ring
        lp.append_cylinder_to_bmesh(
            bm_fo,
            _fork_pt(0.802, fx, 0.0),
            _fork_pt(0.815, fx, 0.0),
            radius=0.0262,
            segs=14,
            chamfer=0.0015,
        )
        name = f"Susp_USD_ForkOuter_{side}"
        obj_fo = lp.finalize_bmesh_object(bm_fo, name, col, mat=mats["Mat_Fork_Gold"])
        lp.tag_part(
            obj_fo,
            part_id=name,
            subsystem="suspension",
            explode_blender=(s * 0.30, 0.30, 0.14),
            title=f"{'Left' if s < 0 else 'Right'} 48 mm USD Outer Slider",
            spec="Gold-anodized 7050-T6 inverted outer tube | 180 mm travel cartridge",
        )
        objs.append(obj_fo)

    # 5 & 6. Susp_ForkStanchion_L / R
    for side, s in [("L", -1.0), ("R", 1.0)]:
        bm_fs = bmesh.new()
        fx = s * lp.FORK_HALF_W
        # Chrome inner slider telescoping into outer slider
        lp.append_cylinder_to_bmesh(
            bm_fs,
            _fork_pt(0.015, fx, 0.0),
            _fork_pt(0.435, fx, 0.0),
            radius=0.0185,
            segs=14,
            chamfer=0.001,
        )
        # Lower forged axle lug foot + pinch flange
        lp.append_cylinder_to_bmesh(
            bm_fs,
            _fork_pt(-0.024, fx, 0.0),
            _fork_pt(0.042, fx, 0.0),
            radius=0.0235,
            segs=12,
            chamfer=0.002,
        )
        # Front axle boss + stub clearing brake rotor (ROTOR_X = 0.070)
        p_ax_out = Vector((fx + s * 0.014, lp.FRONT_AXLE.y, lp.FRONT_AXLE.z))
        p_ax_in = Vector((s * (0.076 if s > 0 else 0.056), lp.FRONT_AXLE.y, lp.FRONT_AXLE.z))
        lp.append_cylinder_to_bmesh(bm_fs, p_ax_out, p_ax_in, radius=0.013, segs=12, chamfer=0.0015)

        # Radial brake caliper mounting bracket on Right fork foot (+X, outside rotor plane)
        if s > 0:
            p_foot = _fork_pt(0.012, fx, 0.0)
            p_cal_top = _fork_pt(0.088, fx - 0.006, -0.095)
            p_cal_bot = _fork_pt(-0.005, fx - 0.006, -0.118)
            lp.append_tube_to_bmesh(bm_fs, [p_foot, p_cal_top], radius=0.009, segs=8, samples_per_seg=1)
            lp.append_tube_to_bmesh(bm_fs, [p_foot, p_cal_bot], radius=0.009, segs=8, samples_per_seg=1)
            lp.append_cylinder_to_bmesh(
                bm_fs,
                p_cal_top + Vector((0.012, 0.0, 0.0)),
                p_cal_top - Vector((0.006, 0.0, 0.0)),
                radius=0.008,
                segs=8,
            )
            lp.append_cylinder_to_bmesh(
                bm_fs,
                p_cal_bot + Vector((0.012, 0.0, 0.0)),
                p_cal_bot - Vector((0.006, 0.0, 0.0)),
                radius=0.008,
                segs=8,
            )

        name = f"Susp_ForkStanchion_{side}"
        obj_fs = lp.finalize_bmesh_object(bm_fs, name, col, mat=mats["Mat_Chrome_Slider"])
        lp.tag_part(
            obj_fs,
            part_id=name,
            subsystem="suspension",
            explode_blender=(s * 0.30, 0.36, -0.18),
            title=f"{'Left' if s < 0 else 'Right'} 37 mm Chrome Stanchion & Axle Lug",
            spec="Hard-chromed steel inner stanchion + forged 20 mm front axle foot",
        )
        objs.append(obj_fs)

    # 7. Susp_RearSwingarm_Box
    bm_sw = bmesh.new()
    piv = lp.SWINGARM_PIVOT
    rax = lp.REAR_AXLE
    # Front pivot cross-yoke fitting inside chassis pivot plates (X = +-0.127)
    lp.append_cylinder_to_bmesh(
        bm_sw,
        (-0.123, piv.y, piv.z),
        (0.123, piv.y, piv.z),
        radius=0.022,
        segs=12,
        chamfer=0.002,
    )
    # Gusseted mid cross-bridge at Y = -0.340 (clears rear tire at Y = -0.395)
    lp.append_chamfer_box_to_bmesh(bm_sw, (0.0, -0.325, 0.314), (0.228, 0.070, 0.044), chamfer=0.004)
    # Lower monoshock clevis ears on cross-bridge
    for sx in (-0.019, 0.019):
        lp.append_chamfer_box_to_bmesh(bm_sw, (sx, -0.340, 0.352), (0.009, 0.040, 0.044), chamfer=0.002)

    # Twin tapered rectangular box-section legs (X = +-0.114)
    for s in (-1.0, 1.0):
        # Pivot bearing housing boss -> rear axle block
        p0 = Vector((s * 0.112, piv.y, piv.z))
        p1 = Vector((s * 0.114, -0.340, 0.312))
        p2 = Vector((s * 0.118, rax.y, rax.z))
        # Tapered hollow-look box profiles
        profs = []
        for pt, hw, hh in [(p0, 0.013, 0.030), (p1, 0.013, 0.028), (p2, 0.012, 0.021)]:
            profs.append([
                pt + Vector((-hw, 0.0, -hh)),
                pt + Vector((hw, 0.0, -hh)),
                pt + Vector((hw, 0.0, hh)),
                pt + Vector((-hw, 0.0, hh)),
            ])
        lp.append_loft_to_bmesh(bm_sw, profs, cap_ends=True)
        # Rear slotted CNC axle adjuster block
        lp.append_chamfer_box_to_bmesh(bm_sw, (s * 0.118, rax.y - 0.010, rax.z), (0.028, 0.068, 0.048), chamfer=0.003)

    # Rear axle through-shaft + right-side brake caliper torque stay tab
    lp.append_cylinder_to_bmesh(bm_sw, (-0.136, rax.y, rax.z), (0.136, rax.y, rax.z), radius=0.011, segs=12, chamfer=0.001)
    lp.append_chamfer_box_to_bmesh(bm_sw, (0.095, -0.610, 0.340), (0.018, 0.060, 0.020), chamfer=0.002)

    obj_sw = lp.finalize_bmesh_object(bm_sw, "Susp_RearSwingarm_Box", col, mat=mats["Mat_Titanium_Monocoque"])
    lp.tag_part(
        obj_sw,
        part_id="Susp_RearSwingarm_Box",
        subsystem="suspension",
        explode_blender=(0.0, -0.38, -0.14),
        title="Box-Section Alloy Swingarm",
        spec="6061-T6 extruded box-section twin-spar swingarm + CNC chain adjusters",
    )
    objs.append(obj_sw)

    # 8. Susp_Monoshock_DamperBody
    p_shock_top = Vector((0.0, -0.210, 0.722))
    p_shock_bot = Vector((0.0, -0.340, 0.365))
    shock_axis = (p_shock_bot - p_shock_top).normalized()
    shock_len = (p_shock_bot - p_shock_top).length

    bm_md = bmesh.new()
    # Top CNC eye + clevis spacer
    lp.append_cylinder_to_bmesh(
        bm_md,
        p_shock_top - Vector((0.018, 0.0, 0.0)),
        p_shock_top + Vector((0.018, 0.0, 0.0)),
        radius=0.016,
        segs=12,
        chamfer=0.002,
    )
    # Upper damper body + preload nut collar
    lp.append_cylinder_to_bmesh(
        bm_md,
        p_shock_top + shock_axis * 0.020,
        p_shock_top + shock_axis * (shock_len * 0.56),
        radius=0.023,
        segs=14,
        chamfer=0.002,
    )
    lp.append_cylinder_to_bmesh(
        bm_md,
        p_shock_top + shock_axis * 0.062,
        p_shock_top + shock_axis * 0.088,
        radius=0.034,
        segs=14,
        chamfer=0.002,
    )
    # Lower spring perch + damper piston shaft + bottom eye
    lp.append_cylinder_to_bmesh(
        bm_md,
        p_shock_top + shock_axis * (shock_len * 0.54),
        p_shock_bot - shock_axis * 0.022,
        radius=0.0105,
        segs=12,
    )
    lp.append_cylinder_to_bmesh(
        bm_md,
        p_shock_bot - shock_axis * 0.068,
        p_shock_bot - shock_axis * 0.048,
        radius=0.032,
        segs=14,
        chamfer=0.002,
    )
    lp.append_cylinder_to_bmesh(
        bm_md,
        p_shock_bot - Vector((0.014, 0.0, 0.0)),
        p_shock_bot + Vector((0.014, 0.0, 0.0)),
        radius=0.015,
        segs=12,
        chamfer=0.002,
    )
    # Piggyback nitrogen reservoir canister on left-rear of shock head (clears PDU on +X)
    res_p1 = p_shock_top + Vector((-0.036, -0.026, -0.012))
    res_p2 = res_p1 + shock_axis * 0.095
    lp.append_cylinder_to_bmesh(bm_md, res_p1, res_p2, radius=0.018, segs=12, chamfer=0.002)
    lp.append_chamfer_box_to_bmesh(bm_md, p_shock_top + Vector((-0.018, -0.014, -0.026)), (0.034, 0.032, 0.028), chamfer=0.002)

    obj_md = lp.finalize_bmesh_object(bm_md, "Susp_Monoshock_DamperBody", col, mat=mats["Mat_CNC_Gunmetal"])
    lp.tag_part(
        obj_md,
        part_id="Susp_Monoshock_DamperBody",
        subsystem="suspension",
        explode_blender=(0.24, -0.22, 0.14),
        title="Piggyback Nitrogen Monoshock Damper",
        spec="380 mm progressive damper w/ external N2 reservoir & rebound clicker",
    )
    objs.append(obj_md)

    # 9. Susp_Monoshock_CoilSpring
    obj_sp = lp.create_coil_spring(
        "Susp_Monoshock_CoilSpring",
        p_shock_top + shock_axis * 0.088,
        p_shock_bot - shock_axis * 0.068,
        coil_r=0.033,
        wire_r=0.0068,
        turns=7.5,
        collection=col,
        mat=mats["Mat_Anodized_Orange"],
        radial_segs=8,
        steps_per_turn=10,
    )
    lp.tag_part(
        obj_sp,
        part_id="Susp_Monoshock_CoilSpring",
        subsystem="suspension",
        explode_blender=(-0.22, -0.24, 0.16),
        title="Progressive 450 lb/in Coil Spring",
        spec="Powder-coated 55SiCr spring steel helical coil (170 mm rear travel)",
    )
    objs.append(obj_sp)

    return objs


# ==============================================================================
# 06_WHEELS_BRAKES (subsystem="wheels_brakes", 12 parts)
# ==============================================================================
def _build_knobby_tire(name, axle, tire_r, rim_r, tire_w, col, mat, explode_blender, title, spec):
    bm = bmesh.new()
    hw = tire_w * 0.5
    r_bead = rim_r - 0.004
    r_side = rim_r + (tire_r - rim_r) * 0.58
    r_shld = tire_r - 0.015
    r_crown = tire_r - 0.0065  # Knobby lugs bring outer tip to exact `tire_r`!

    carcass_prof = [
        (-hw * 0.72, r_bead),
        (-hw * 0.96, r_side),
        (-hw * 0.88, r_shld),
        (-hw * 0.42, r_crown),
        (hw * 0.42, r_crown),
        (hw * 0.88, r_shld),
        (hw * 0.96, r_side),
        (hw * 0.72, r_bead),
    ]
    segs = 28
    _append_revolved_x(bm, (axle.y, axle.z), carcass_prof, segs=segs, start_angle=-math.pi * 0.5)

    # Dual-sport scrambler knobby tread blocks (outer surface touches exact `tire_r` at bottom)
    x_dir = Vector((1.0, 0.0, 0.0))
    for i in range(segs):
        ang = -math.pi * 0.5 + (i / segs) * 2.0 * math.pi
        rad = Vector((0.0, math.cos(ang), math.sin(ang)))
        tan = Vector((0.0, -math.sin(ang), math.cos(ang)))
        if i % 2 == 0:
            # Center block + twin shoulder lugs
            _append_oriented_box(
                bm,
                axle + rad * (tire_r - 0.0042),
                (tire_w * 0.34, 0.026, 0.0084),
                x_dir,
                tan,
                rad,
                chamfer=0.0015,
            )
            for sx in (-1.0, 1.0):
                _append_oriented_box(
                    bm,
                    axle + Vector((sx * hw * 0.68, 0.0, 0.0)) + rad * (r_shld + 0.003),
                    (tire_w * 0.20, 0.022, 0.009),
                    x_dir,
                    tan,
                    rad,
                    chamfer=0.0015,
                )
        else:
            # Staggered mid-chevron blocks
            for sx in (-1.0, 1.0):
                _append_oriented_box(
                    bm,
                    axle + Vector((sx * hw * 0.36, 0.0, 0.0)) + rad * (tire_r - 0.0052),
                    (tire_w * 0.24, 0.025, 0.009),
                    x_dir,
                    tan,
                    rad,
                    chamfer=0.0015,
                )

    obj = lp.finalize_bmesh_object(bm, name, col, mat=mat)
    lp.tag_part(obj, part_id=name, subsystem="wheels_brakes", explode_blender=explode_blender, title=title, spec=spec)
    return obj


def _build_wire_rim(name, axle, rim_r, rim_w, col, mat, explode_blender, title, spec):
    bm = bmesh.new()
    hw = rim_w * 0.5
    rim_prof = [
        (-hw, rim_r + 0.003),
        (-hw + 0.007, rim_r + 0.003),
        (-hw * 0.78, rim_r - 0.006),
        (-hw * 0.26, rim_r - 0.015),
        (hw * 0.26, rim_r - 0.015),
        (hw * 0.78, rim_r - 0.006),
        (hw - 0.007, rim_r + 0.003),
        (hw, rim_r + 0.003),
        (hw, rim_r - 0.009),
        (hw * 0.36, rim_r - 0.022),
        (-hw * 0.36, rim_r - 0.022),
        (-hw, rim_r - 0.009),
    ]
    segs = 28
    _append_revolved_x(bm, (axle.y, axle.z), rim_prof, segs=segs)

    # 24 low-poly spoke nipple seats along rim drop-center
    for i in range(24):
        ang = (i / 24.0) * 2.0 * math.pi
        sx = -0.008 if i % 2 == 0 else 0.008
        rad = Vector((0.0, math.cos(ang), math.sin(ang)))
        p1 = axle + Vector((sx, 0.0, 0.0)) + rad * (rim_r - 0.020)
        p2 = axle + Vector((sx * 0.7, 0.0, 0.0)) + rad * (rim_r - 0.030)
        lp.append_cylinder_to_bmesh(bm, p1, p2, radius=0.0032, segs=6)

    obj = lp.finalize_bmesh_object(bm, name, col, mat=mat)
    lp.tag_part(obj, part_id=name, subsystem="wheels_brakes", explode_blender=explode_blender, title=title, spec=spec)
    return obj


def _build_hub(name, axle, hub_hw, flange_r, col, mat, explode_blender, title, spec, left_sprocket_carrier=False):
    bm = bmesh.new()
    f_x = hub_hw * 0.68
    hub_prof = [
        (-hub_hw, 0.015),
        (-hub_hw, 0.028),
        (-f_x - 0.007, 0.030),
        (-f_x - 0.005, flange_r),
        (-f_x + 0.004, flange_r),
        (-f_x + 0.006, 0.027),
        (f_x - 0.006, 0.027),
        (f_x - 0.004, flange_r),
        (f_x + 0.005, flange_r),
        (f_x + 0.007, 0.030),
        (hub_hw, 0.028),
        (hub_hw, 0.015),
    ]
    _append_revolved_x(bm, (axle.y, axle.z), hub_prof, segs=18)

    # Right-side rotor mounting carrier shoulder extending to ROTOR_X - 0.003
    lp.append_cylinder_to_bmesh(
        bm,
        (hub_hw - 0.004, axle.y, axle.z),
        (lp.ROTOR_X - 0.003, axle.y, axle.z),
        radius=0.036,
        segs=14,
        chamfer=0.0015,
    )
    # Left-side sprocket carrier on rear wheel meeting CHAIN_X
    if left_sprocket_carrier:
        lp.append_cylinder_to_bmesh(
            bm,
            (-hub_hw + 0.004, axle.y, axle.z),
            (lp.CHAIN_X + 0.004, axle.y, axle.z),
            radius=0.044,
            segs=14,
            chamfer=0.002,
        )

    obj = lp.finalize_bmesh_object(bm, name, col, mat=mat)
    lp.tag_part(obj, part_id=name, subsystem="wheels_brakes", explode_blender=explode_blender, title=title, spec=spec)
    return obj


def _build_spokes(name, axle, rim_r, flange_x, flange_r, col, mat, explode_blender, title, spec):
    bm = bmesh.new()
    # 32 crossed tangential spokes (16 per side, cross-2 lacing)
    spokes_per_side = 16
    for side_s in (-1.0, 1.0):
        for i in range(spokes_per_side):
            ang_hub = (i / spokes_per_side) * 2.0 * math.pi + (0.09 if side_s > 0 else 0.0)
            cross_dir = 1.0 if (i % 2 == 0) else -1.0
            ang_rim = ang_hub + cross_dir * (2.0 * math.pi * 1.5 / spokes_per_side)
            p_hub = axle + Vector((
                side_s * (flange_x + cross_dir * 0.002),
                math.cos(ang_hub) * (flange_r - 0.005),
                math.sin(ang_hub) * (flange_r - 0.005),
            ))
            p_rim = axle + Vector((
                side_s * 0.008,
                math.cos(ang_rim) * (rim_r - 0.021),
                math.sin(ang_rim) * (rim_r - 0.021),
            ))
            lp.append_cylinder_to_bmesh(bm, p_hub, p_rim, radius=0.0022, segs=5)

    obj = lp.finalize_bmesh_object(bm, name, col, mat=mat)
    lp.tag_part(obj, part_id=name, subsystem="wheels_brakes", explode_blender=explode_blender, title=title, spec=spec)
    return obj


def _build_wave_rotor(name, axle, outer_r, inner_r, col, mat, explode_blender, title, spec):
    bm = bmesh.new()
    cx = lp.ROTOR_X
    hx = 0.0026
    steps = 48
    wave_amp = 0.0055

    f_out, b_out, f_in, b_in = [], [], [], []
    for i in range(steps):
        ang = (i / steps) * 2.0 * math.pi
        wave = wave_amp * math.sin(ang * 12.0)
        ro = outer_r + wave
        ri = inner_r + wave * 0.35
        ca, sa = math.cos(ang), math.sin(ang)
        f_out.append(bm.verts.new((cx + hx, axle.y + ca * ro, axle.z + sa * ro)))
        b_out.append(bm.verts.new((cx - hx, axle.y + ca * ro, axle.z + sa * ro)))
        f_in.append(bm.verts.new((cx + hx, axle.y + ca * ri, axle.z + sa * ri)))
        b_in.append(bm.verts.new((cx - hx, axle.y + ca * ri, axle.z + sa * ri)))

    for i in range(steps):
        inext = (i + 1) % steps
        bm.faces.new((f_out[i], f_out[inext], b_out[inext], b_out[i]))
        bm.faces.new((b_in[i], b_in[inext], f_in[inext], f_in[i]))
        bm.faces.new((f_in[i], f_in[inext], f_out[inext], f_out[i]))
        bm.faces.new((b_out[i], b_out[inext], b_in[inext], b_in[i]))

    # Inner carrier ring + 6 radial carrier spokes + floating bobbins
    r_hub_in = 0.032
    r_hub_out = 0.052
    c_segs = 18
    cf_o, cb_o, cf_i, cb_i = [], [], [], []
    for i in range(c_segs):
        ang = (i / c_segs) * 2.0 * math.pi
        ca, sa = math.cos(ang), math.sin(ang)
        cf_o.append(bm.verts.new((cx + hx, axle.y + ca * r_hub_out, axle.z + sa * r_hub_out)))
        cb_o.append(bm.verts.new((cx - hx, axle.y + ca * r_hub_out, axle.z + sa * r_hub_out)))
        cf_i.append(bm.verts.new((cx + hx, axle.y + ca * r_hub_in, axle.z + sa * r_hub_in)))
        cb_i.append(bm.verts.new((cx - hx, axle.y + ca * r_hub_in, axle.z + sa * r_hub_in)))
    for i in range(c_segs):
        inext = (i + 1) % c_segs
        bm.faces.new((cf_o[i], cf_o[inext], cb_o[inext], cb_o[i]))
        bm.faces.new((cb_i[i], cb_i[inext], cf_i[inext], cf_i[i]))
        bm.faces.new((cf_i[i], cf_i[inext], cf_o[inext], cf_o[i]))
        bm.faces.new((cb_o[i], cb_o[inext], cb_i[inext], cb_i[i]))

    for k in range(6):
        ang = (k / 6.0) * 2.0 * math.pi
        rad = Vector((0.0, math.cos(ang), math.sin(ang)))
        tan = Vector((0.0, -math.sin(ang), math.cos(ang)))
        p_mid = Vector((cx, axle.y, axle.z)) + rad * ((r_hub_out + inner_r) * 0.5)
        arm_len = (inner_r - r_hub_out) + 0.010
        _append_oriented_box(bm, p_mid, (0.005, 0.015, arm_len), Vector((1.0, 0.0, 0.0)), tan, rad, chamfer=0.0008)
        # Floating bobbin pin
        pb = Vector((cx, axle.y, axle.z)) + rad * (inner_r + 0.002)
        lp.append_cylinder_to_bmesh(bm, pb - Vector((0.004, 0.0, 0.0)), pb + Vector((0.004, 0.0, 0.0)), 0.0055, segs=8)

    obj = lp.finalize_bmesh_object(bm, name, col, mat=mat)
    lp.tag_part(obj, part_id=name, subsystem="wheels_brakes", explode_blender=explode_blender, title=title, spec=spec)
    return obj


def build_wheels_brakes(mats):
    col = lp.get_or_create_collection("06_Wheels_Brakes")
    objs = []

    # Front Wheel (19")
    objs.append(_build_knobby_tire(
        "Wheel_Front_Tire",
        lp.FRONT_AXLE,
        lp.FRONT_TIRE_R,
        lp.FRONT_RIM_R,
        lp.FRONT_TIRE_W,
        col,
        mats["Mat_Tire_MatteRubber"],
        explode_blender=(0.0, 0.56, 0.02),
        title="19-Inch Dual-Sport Front Tire",
        spec="90/90-19 knobby scrambler carcass | 616 mm OD grounded at Z=0",
    ))
    objs.append(_build_wire_rim(
        "Wheel_Front_Rim",
        lp.FRONT_AXLE,
        lp.FRONT_RIM_R,
        0.070,
        col,
        mats["Mat_CNC_Gunmetal"],
        explode_blender=(0.0, 0.42, 0.02),
        title="19x2.15 Alloy Wire Rim",
        spec="Anodized 7050 drop-center rim w/ 32 dimpled spoke nipple seats",
    ))
    objs.append(_build_hub(
        "Wheel_Front_Hub",
        lp.FRONT_AXLE,
        0.052,
        0.046,
        col,
        mats["Mat_Anodized_Orange"],
        explode_blender=(-0.32, 0.42, 0.02),
        title="CNC Billet Front Hub",
        spec="6061-T6 machined front spool hub w/ sealed 20 mm cartridge bearings",
        left_sprocket_carrier=False,
    ))
    objs.append(_build_spokes(
        "Wheel_Front_Spokes",
        lp.FRONT_AXLE,
        lp.FRONT_RIM_R,
        0.052 * 0.68,
        0.046,
        col,
        mats["Mat_Chrome_Slider"],
        explode_blender=(-0.18, 0.42, 0.02),
        title="32H Crossed Stainless Front Spokes",
        spec="10-gauge 304 stainless steel cross-2 tangential laced spoke set",
    ))

    # Rear Wheel (17")
    objs.append(_build_knobby_tire(
        "Wheel_Rear_Tire",
        lp.REAR_AXLE,
        lp.REAR_TIRE_R,
        lp.REAR_RIM_R,
        lp.REAR_TIRE_W,
        col,
        mats["Mat_Tire_MatteRubber"],
        explode_blender=(0.0, -0.58, 0.02),
        title="17-Inch Wide Scrambler Rear Tire",
        spec="130/80-17 deep-block knobby rear tire | 610 mm OD grounded at Z=0",
    ))
    objs.append(_build_wire_rim(
        "Wheel_Rear_Rim",
        lp.REAR_AXLE,
        lp.REAR_RIM_R,
        0.104,
        col,
        mats["Mat_CNC_Gunmetal"],
        explode_blender=(0.0, -0.44, 0.02),
        title="17x3.50 Alloy Wire Rim",
        spec="Wide-section 7050 aluminum scrambler rim w/ bead-lock knurling",
    ))
    objs.append(_build_hub(
        "Wheel_Rear_Hub",
        lp.REAR_AXLE,
        0.068,
        0.052,
        col,
        mats["Mat_Anodized_Orange"],
        explode_blender=(-0.32, -0.44, 0.02),
        title="CNC Cush-Drive Rear Hub",
        spec="6061-T6 billet rear hub w/ 48T sprocket flange & 220 mm rotor carrier",
        left_sprocket_carrier=True,
    ))
    objs.append(_build_spokes(
        "Wheel_Rear_Spokes",
        lp.REAR_AXLE,
        lp.REAR_RIM_R,
        0.068 * 0.68,
        0.052,
        col,
        mats["Mat_Chrome_Slider"],
        explode_blender=(-0.18, -0.44, 0.02),
        title="32H Heavy-Duty Rear Spokes",
        spec="9-gauge stainless cross-2 spokes engineered for high EV peak torque",
    ))

    # Front Wave Rotor & Caliper
    objs.append(_build_wave_rotor(
        "Brake_Front_WaveRotor",
        lp.FRONT_AXLE,
        outer_r=0.145,
        inner_r=0.102,
        col=col,
        mat=mats["Mat_Chrome_Slider"],
        explode_blender=(0.24, 0.42, 0.02),
        title="290 mm Floating Front Wave Rotor",
        spec="420 stainless heat-treated floating wave disc w/ 6 alloy bobbins",
    ))

    bm_fc = bmesh.new()
    # Real slotted monoblock caliper straddling 290mm rotor (X = ROTOR_X = 0.070, thickness 0.005)
    cal_f_c = _fork_pt(0.042, lp.ROTOR_X, -0.130)
    for x_off in (-0.017, 0.017):
        _append_oriented_box(
            bm_fc,
            cal_f_c + Vector((x_off, 0.0, 0.0)),
            (0.022, 0.044, 0.096),
            Vector((1.0, 0.0, 0.0)),
            lp.FORK_FWD,
            lp.FORK_UP,
            chamfer=0.004,
        )
    # Outer caliper bridge clearing outside rotor radius (outer_r = 0.145)
    _append_oriented_box(
        bm_fc,
        cal_f_c - lp.FORK_FWD * 0.026,
        (0.056, 0.014, 0.092),
        Vector((1.0, 0.0, 0.0)),
        lp.FORK_FWD,
        lp.FORK_UP,
        chamfer=0.003,
    )
    for dz_p in (-0.022, 0.022):
        pc = cal_f_c + lp.FORK_UP * dz_p
        lp.append_cylinder_to_bmesh(bm_fc, pc + Vector((0.006, 0.0, 0.0)), pc + Vector((0.032, 0.0, 0.0)), radius=0.015, segs=10, chamfer=0.002)
        lp.append_cylinder_to_bmesh(bm_fc, pc - Vector((0.032, 0.0, 0.0)), pc - Vector((0.006, 0.0, 0.0)), radius=0.015, segs=10, chamfer=0.002)
    obj_fc = lp.finalize_bmesh_object(bm_fc, "Brake_Front_Caliper", col, mat=mats["Mat_Anodized_Orange"])
    lp.tag_part(
        obj_fc,
        part_id="Brake_Front_Caliper",
        subsystem="wheels_brakes",
        explode_blender=(0.36, 0.34, -0.02),
        title="Radial 4-Piston Front Brake Caliper",
        spec="CNC monoblock 4-piston radial caliper w/ sintered metallic pads",
    )
    objs.append(obj_fc)

    # Rear Wave Rotor & Caliper
    objs.append(_build_wave_rotor(
        "Brake_Rear_WaveRotor",
        lp.REAR_AXLE,
        outer_r=0.110,
        inner_r=0.075,
        col=col,
        mat=mats["Mat_Chrome_Slider"],
        explode_blender=(0.24, -0.44, 0.02),
        title="220 mm Rear Wave Brake Rotor",
        spec="Laser-cut 420 stainless rear wave disc w/ self-cleaning profile",
    ))

    bm_rc = bmesh.new()
    # Slotted rear caliper at upper-front quadrant of 220mm rotor (X = ROTOR_X = 0.070)
    cal_r_c = lp.REAR_AXLE + Vector((lp.ROTOR_X, 0.078, 0.066))
    ang_rc = math.atan2(0.066, 0.078)
    rad_rc = Vector((0.0, math.cos(ang_rc), math.sin(ang_rc)))
    tan_rc = Vector((0.0, -math.sin(ang_rc), math.cos(ang_rc)))
    for x_off in (-0.014, 0.014):
        _append_oriented_box(bm_rc, cal_r_c + Vector((x_off, 0.0, 0.0)), (0.018, 0.068, 0.040), Vector((1.0, 0.0, 0.0)), tan_rc, rad_rc, chamfer=0.003)
    _append_oriented_box(bm_rc, cal_r_c + rad_rc * 0.022, (0.046, 0.064, 0.012), Vector((1.0, 0.0, 0.0)), tan_rc, rad_rc, chamfer=0.002)
    # Carrier arm reaching cleanly to right swingarm stay without intersecting swingarm box
    _append_oriented_box(
        bm_rc,
        lp.REAR_AXLE + Vector((0.092, 0.056, 0.040)),
        (0.012, 0.072, 0.028),
        Vector((1.0, 0.0, 0.0)),
        tan_rc,
        rad_rc,
        chamfer=0.002,
    )
    lp.append_cylinder_to_bmesh(bm_rc, cal_r_c + Vector((0.006, 0.0, 0.0)), cal_r_c + Vector((0.026, 0.0, 0.0)), radius=0.013, segs=10, chamfer=0.002)
    lp.append_cylinder_to_bmesh(bm_rc, cal_r_c - Vector((0.026, 0.0, 0.0)), cal_r_c - Vector((0.006, 0.0, 0.0)), radius=0.013, segs=10, chamfer=0.002)
    obj_rc = lp.finalize_bmesh_object(bm_rc, "Brake_Rear_Caliper", col, mat=mats["Mat_Anodized_Orange"])
    lp.tag_part(
        obj_rc,
        part_id="Brake_Rear_Caliper",
        subsystem="wheels_brakes",
        explode_blender=(0.36, -0.36, 0.04),
        title="2-Piston Rear Hydraulic Caliper",
        spec="CNC billet floating rear caliper + swingarm-mounted torque carrier",
    )
    objs.append(obj_rc)

    return objs


# ==============================================================================
# 07_COCKPIT_CONTROLS (subsystem="cockpit", 10 parts)
# ==============================================================================
def build_cockpit_controls(mats):
    col = lp.get_or_create_collection("07_Cockpit_Controls")
    objs = []
    x_dir = Vector((1.0, 0.0, 0.0))

    # Shared anchor coordinates derived from Susp_TripleClamp_Upper (s_up = 0.788)
    p_yoke_deck = _fork_pt(0.788, 0.0, lp.HEAD_OFFSET_FWD + 0.014) + lp.FORK_UP * 0.011
    p_bar_center = p_yoke_deck + lp.FORK_UP * 0.046

    def bar_pt(side_s, t_span):
        """Evaluate exact left/right handlebar tube centerline (0..1 from clamp to bar end)."""
        # Control points from clamp -> mid bend -> outer grip end
        p0 = p_bar_center + Vector((side_s * 0.068, 0.0, 0.0))
        p1 = p_bar_center + Vector((side_s * 0.165, -0.028, 0.036))
        p2 = p_bar_center + Vector((side_s * 0.382, -0.078, 0.032))
        if t_span <= 0.32:
            u = t_span / 0.32
            return p0.lerp(p1, u)
        u = (t_span - 0.32) / 0.68
        return p1.lerp(p2, u)

    # 1. Cockpit_TaperedHandlebar
    bar_pts = [
        bar_pt(-1.0, 1.0),
        bar_pt(-1.0, 0.55),
        bar_pt(-1.0, 0.32),
        bar_pt(-1.0, 0.0),
        p_bar_center,
        bar_pt(1.0, 0.0),
        bar_pt(1.0, 0.32),
        bar_pt(1.0, 0.55),
        bar_pt(1.0, 1.0),
    ]
    bar_radii = [0.0111, 0.0111, 0.0124, 0.0143, 0.0143, 0.0143, 0.0124, 0.0111, 0.0111]
    obj_hb = lp.create_tube_chain(
        "Cockpit_TaperedHandlebar",
        bar_pts,
        radius=0.0125,
        collection=col,
        mat=mats["Mat_CNC_Gunmetal"],
        segs=12,
        samples_per_seg=3,
        radii=bar_radii,
    )
    lp.tag_part(
        obj_hb,
        part_id="Cockpit_TaperedHandlebar",
        subsystem="cockpit",
        explode_blender=(0.0, 0.22, 0.42),
        title="760 mm Tapered Tracker Handlebar",
        spec="7075-T6 variable-wall fatbar (28.6 mm center tapering to 22.2 mm ends)",
    )
    objs.append(obj_hb)

    # 2. Cockpit_HandlebarRisers
    bm_hr = bmesh.new()
    for s in (-1.0, 1.0):
        rx = s * 0.052
        pb = p_yoke_deck + Vector((rx, 0.0, 0.0))
        pt = p_bar_center + Vector((rx, 0.0, 0.0))
        lp.append_cylinder_to_bmesh(bm_hr, pb, pt, radius=0.016, segs=12, chamfer=0.002)
        # Split top clamp cap + 2 bolts
        _append_oriented_box(
            bm_hr,
            pt + lp.FORK_UP * 0.007,
            (0.026, 0.044, 0.024),
            x_dir,
            lp.FORK_FWD,
            lp.FORK_UP,
            chamfer=0.003,
        )
    obj_hr = lp.finalize_bmesh_object(bm_hr, "Cockpit_HandlebarRisers", col, mat=mats["Mat_Anodized_Orange"])
    lp.tag_part(
        obj_hr,
        part_id="Cockpit_HandlebarRisers",
        subsystem="cockpit",
        explode_blender=(0.0, 0.22, 0.34),
        title="Billet Bar Risers & Top Clamps",
        spec="46 mm CNC-machined 6061-T6 offset risers w/ 4-bolt clamp caps",
    )
    objs.append(obj_hr)

    # 3 & 4. Cockpit_Grip_L / R
    for side, s in [("L", -1.0), ("R", 1.0)]:
        bm_gr = bmesh.new()
        p_in = bar_pt(s, 0.56)
        p_out = bar_pt(s, 0.96)
        lp.append_tube_to_bmesh(bm_gr, [p_in, p_out], radius=0.0168, segs=12, samples_per_seg=2)
        # Inner grip flange & outer lock-on ring
        g_axis = (p_out - p_in).normalized()
        lp.append_cylinder_to_bmesh(bm_gr, p_in - g_axis * 0.004, p_in + g_axis * 0.005, radius=0.022, segs=12, chamfer=0.0015)
        lp.append_cylinder_to_bmesh(bm_gr, p_out - g_axis * 0.005, p_out + g_axis * 0.004, radius=0.0185, segs=12, chamfer=0.001)
        name = f"Cockpit_Grip_{side}"
        obj_gr = lp.finalize_bmesh_object(bm_gr, name, col, mat=mats["Mat_Tire_MatteRubber"])
        lp.tag_part(
            obj_gr,
            part_id=name,
            subsystem="cockpit",
            explode_blender=(s * 0.44, 0.14, 0.38),
            title="Left Lock-On Waffle Grip" if s < 0 else "Right Ride-by-Wire Throttle Grip",
            spec="Dual-density Kraton scrambler grip" if s < 0 else "Dual-Hall contactless twist throttle grip (0-5V redundant)",
        )
        objs.append(obj_gr)

    # 5. Cockpit_Lever_FrontBrake (+X) & 6. Cockpit_Lever_RegenClutch (-X)
    lever_specs = [
        (
            "Cockpit_Lever_FrontBrake",
            1.0,
            (0.36, 0.28, 0.38),
            "Radial Front Brake Master & Lever",
            "16 mm radial master cylinder w/ 6-position CNC dog-leg lever",
        ),
        (
            "Cockpit_Lever_RegenClutch",
            -1.0,
            (-0.36, 0.28, 0.38),
            "Variable Regen / Rear Brake Lever",
            "Hall-sensor progressive regenerative braking lever + CNC perch",
        ),
    ]
    for name, s, exp_v, title, spec in lever_specs:
        bm_lv = bmesh.new()
        p_clamp = bar_pt(s, 0.37)
        # Perch clamp + master body
        lp.append_cylinder_to_bmesh(
            bm_lv,
            p_clamp - Vector((s * 0.012, 0.0, 0.0)),
            p_clamp + Vector((s * 0.012, 0.0, 0.0)),
            radius=0.016,
            segs=10,
            chamfer=0.002,
        )
        p_pivot = p_clamp + Vector((s * 0.018, 0.024, -0.004))
        lp.append_chamfer_box_to_bmesh(bm_lv, (p_clamp + p_pivot) * 0.5, (0.028, 0.036, 0.020), chamfer=0.002)
        if s > 0:
            # Fluid reservoir cup on front brake master
            lp.append_cylinder_to_bmesh(
                bm_lv,
                p_clamp + Vector((-0.014, 0.012, 0.016)),
                p_clamp + Vector((-0.014, 0.012, 0.042)),
                radius=0.014,
                segs=10,
                chamfer=0.0015,
            )
        # Swept lever blade + ball end
        blade_pts = [
            p_pivot,
            p_pivot + Vector((s * 0.038, 0.024, -0.002)),
            p_pivot + Vector((s * 0.095, 0.012, -0.004)),
            p_pivot + Vector((s * 0.128, -0.006, -0.005)),
        ]
        lp.append_tube_to_bmesh(
            bm_lv,
            blade_pts,
            radius=0.005,
            segs=8,
            samples_per_seg=2,
            radii=[0.006, 0.0055, 0.0048, 0.008],
        )
        obj_lv = lp.finalize_bmesh_object(bm_lv, name, col, mat=mats["Mat_CNC_Gunmetal"])
        lp.tag_part(obj_lv, part_id=name, subsystem="cockpit", explode_blender=exp_v, title=title, spec=spec)
        objs.append(obj_lv)

    # 7. Cockpit_TFT_DisplayCluster
    bm_tft = bmesh.new()
    tft_c = p_bar_center + lp.FORK_FWD * 0.056 + lp.FORK_UP * 0.028
    # Tilted 45 deg toward rider
    tilt = math.radians(-42.0)
    tft_y = Vector((0.0, math.cos(tilt), math.sin(tilt))).normalized()
    tft_z = Vector((0.0, -math.sin(tilt), math.cos(tilt))).normalized()
    _append_oriented_box(bm_tft, tft_c, (0.112, 0.016, 0.064), x_dir, tft_y, tft_z, chamfer=0.003)
    # Rear mounting arm back to upper risers
    lp.append_tube_to_bmesh(
        bm_tft,
        [p_bar_center + Vector((0.0, 0.010, 0.0)), tft_c - tft_y * 0.010],
        radius=0.008,
        segs=8,
        samples_per_seg=1,
    )
    obj_tft = lp.finalize_bmesh_object(bm_tft, "Cockpit_TFT_DisplayCluster", col, mat=mats["Mat_Emissive_Cyan"])
    lp.tag_part(
        obj_tft,
        part_id="Cockpit_TFT_DisplayCluster",
        subsystem="cockpit",
        explode_blender=(0.0, 0.34, 0.44),
        title="5-Inch Sun-Readable TFT Dash",
        spec="800x480 IP67 CAN-bus display | SOC, cell temps, mode & GPS speed",
    )
    objs.append(obj_tft)

    # 8 & 9. Cockpit_BarEndMirror_L / R
    for side, s in [("L", -1.0), ("R", 1.0)]:
        bm_mr = bmesh.new()
        p_end = bar_pt(s, 1.0)
        p_plug = p_end + Vector((s * 0.014, -0.003, 0.0))
        p_elbow = p_plug + Vector((s * 0.018, -0.008, 0.055))
        p_pod = p_elbow + Vector((s * 0.018, -0.012, 0.048))
        lp.append_cylinder_to_bmesh(bm_mr, p_end - Vector((s * 0.010, 0.0, 0.0)), p_plug, radius=0.013, segs=10, chamfer=0.0015)
        lp.append_tube_to_bmesh(bm_mr, [p_plug, p_elbow, p_pod], radius=0.0055, segs=8, samples_per_seg=2)
        # Circular beveled mirror head angled slightly inward toward rider
        m_norm = Vector((-s * 0.18, -0.96, -0.18)).normalized()
        lp.append_cylinder_to_bmesh(
            bm_mr,
            p_pod - m_norm * 0.007,
            p_pod + m_norm * 0.006,
            radius=0.044,
            segs=16,
            chamfer=0.002,
            radius2=0.040,
        )
        name = f"Cockpit_BarEndMirror_{side}"
        obj_mr = lp.finalize_bmesh_object(bm_mr, name, col, mat=mats["Mat_CNC_Gunmetal"])
        lp.tag_part(
            obj_mr,
            part_id=name,
            subsystem="cockpit",
            explode_blender=(s * 0.50, 0.06, 0.46),
            title=f"{'Left' if s < 0 else 'Right'} Billet Bar-End Mirror",
            spec="CNC 6061-T6 88 mm convex anti-glare bar-end scrambler mirror",
        )
        objs.append(obj_mr)

    # 10. Cockpit_MDS_KillSwitch (spaced cleanly between brake perch 0.37 and right grip 0.56)
    bm_mds = bmesh.new()
    p_sw = bar_pt(1.0, 0.49)
    lp.append_chamfer_box_to_bmesh(bm_mds, p_sw + Vector((0.0, -0.004, 0.002)), (0.020, 0.032, 0.034), chamfer=0.003)
    # Raised emergency kill paddle + mode button
    lp.append_chamfer_box_to_bmesh(bm_mds, p_sw + Vector((0.0, -0.024, 0.010)), (0.018, 0.012, 0.014), chamfer=0.0015)
    lp.append_cylinder_to_bmesh(
        bm_mds,
        p_sw + Vector((0.0, -0.020, -0.008)),
        p_sw + Vector((0.0, -0.027, -0.008)),
        radius=0.006,
        segs=8,
    )
    obj_mds = lp.finalize_bmesh_object(bm_mds, "Cockpit_MDS_KillSwitch", col, mat=mats["Mat_Emissive_Red"])
    lp.tag_part(
        obj_mds,
        part_id="Cockpit_MDS_KillSwitch",
        subsystem="cockpit",
        explode_blender=(0.34, 0.14, 0.46),
        title="Handlebar MDS E-Stop & Mode Switch",
        spec="IP67 thumb-actuated HV drive-enable kill switch + 3-map mode selector",
    )
    objs.append(obj_mds)

    return objs


# ==============================================================================
# 08_BODYWORK_LIGHTING (subsystem="bodywork", 12 parts)
# ==============================================================================
def build_bodywork_lighting(mats):
    col = lp.get_or_create_collection("08_Bodywork_Lighting")
    objs = []

    # 1. Body_ScramblerTank_Shell
    # Sculpted teardrop scrambler shell cleanly straddling backbone & upper cradle rails (zero clipping!)
    bm_tk = bmesh.new()
    tank_slices = [
        # (y, z_bot, z_waist, z_top, hwb, hwm, hwt, z_tun)
        (0.262, 0.876, 0.922, 0.968, 0.104, 0.124, 0.068, 0.916),
        (0.215, 0.838, 0.908, 0.985, 0.138, 0.160, 0.095, 0.896),
        (0.140, 0.806, 0.892, 0.986, 0.152, 0.174, 0.106, 0.858),
        (0.045, 0.782, 0.865, 0.952, 0.146, 0.152, 0.090, 0.818),
        (-0.048, 0.774, 0.826, 0.876, 0.122, 0.124, 0.070, 0.794),
    ]
    tank_rings = []
    for cy, zb, zw, zt, hwb, hwm, hwt, z_tun in tank_slices:
        # 11-point faceted scrambler cross-section with high inner tunnel clearing 34mm backbone + cradle rails
        tank_rings.append([
            Vector((0.0, cy, z_tun)),
            Vector((0.042, cy, z_tun - 0.008)),
            Vector((hwb, cy, zb)),
            Vector((hwm, cy, zw)),
            Vector((hwt, cy, zt - 0.016)),
            Vector((hwt * 0.42, cy, zt)),
            Vector((-hwt * 0.42, cy, zt)),
            Vector((-hwt, cy, zt - 0.016)),
            Vector((-hwm, cy, zw)),
            Vector((-hwb, cy, zb)),
            Vector((-0.042, cy, z_tun - 0.008)),
        ])
    lp.append_loft_to_bmesh(bm_tk, tank_rings, cap_ends=True)
    # Recessed asymmetric CNC Monza filler / telemetry cap on right upper tank crest (clears center strap)
    lp.append_cylinder_to_bmesh(bm_tk, (0.048, 0.175, 0.968), (0.048, 0.175, 0.988), radius=0.026, segs=12, chamfer=0.002)
    obj_tk = lp.finalize_bmesh_object(bm_tk, "Body_ScramblerTank_Shell", col, mat=mats["Mat_Paint_Orange"])
    lp.tag_part(
        obj_tk,
        part_id="Body_ScramblerTank_Shell",
        subsystem="bodywork",
        explode_blender=(0.0, 0.04, 0.42),
        title="Faceted Scrambler Tank Shroud",
        spec="Vacuum-formed ABS-PC composite teardrop shell w/ knee indents & Monza cap",
    )
    objs.append(obj_tk)

    # 2 & 3. Body_Tank_KneePad_L / R — contoured directly to the tank_slices flank normal (+2mm clearance!)
    def _eval_tank_flank(y_val):
        """Interpolate exact tank flank lower & waist (hw, z) at longitudinal station y_val."""
        for i in range(len(tank_slices) - 1):
            y0, zb0, zw0, _, hwb0, hwm0, _, _ = tank_slices[i]
            y1, zb1, zw1, _, hwb1, hwm1, _, _ = tank_slices[i + 1]
            if y1 <= y_val <= y0:
                u = (y0 - y_val) / (y0 - y1)
                return (
                    hwb0 + (hwb1 - hwb0) * u,
                    zb0 + (zb1 - zb0) * u,
                    hwm0 + (hwm1 - hwm0) * u,
                    zw0 + (zw1 - zw0) * u,
                )
        s0 = tank_slices[-1]
        return s0[4], s0[1], s0[5], s0[2]

    for side, s in [("L", -1.0), ("R", 1.0)]:
        bm_kp = bmesh.new()
        pad_ys = [0.165, 0.115, 0.065, 0.015]
        pad_rings = []
        for py in pad_ys:
            hwb, zb, hwm, zw = _eval_tank_flank(py)
            p_lo = Vector((s * hwb, py, zb))
            p_hi = Vector((s * hwm, py, zw))
            flank_up = (p_hi - p_lo).normalized()
            out_n = Vector((s * flank_up.z, 0.0, -s * flank_up.x)).normalized()
            # Keep pad vertically centered on lower-mid flank (0.20..0.82 along segment)
            q_lo = p_lo.lerp(p_hi, 0.16)
            q_hi = p_lo.lerp(p_hi, 0.78)
            clearance = 0.0025
            thick = 0.0085
            pad_rings.append([
                q_lo + out_n * clearance,
                q_hi + out_n * clearance,
                q_hi + out_n * (clearance + thick),
                q_lo + out_n * (clearance + thick),
            ])
        lp.append_loft_to_bmesh(bm_kp, pad_rings, cap_ends=True)
        # 3 surface-conforming raised grip ribs offset cleanly outside the pad face
        for ry in (0.135, 0.090, 0.045):
            hwb, zb, hwm, zw = _eval_tank_flank(ry)
            p_lo = Vector((s * hwb, ry, zb))
            p_hi = Vector((s * hwm, ry, zw))
            flank_up = (p_hi - p_lo).normalized()
            out_n = Vector((s * flank_up.z, 0.0, -s * flank_up.x)).normalized()
            q_mid = p_lo.lerp(p_hi, 0.47) + out_n * 0.0125
            _append_oriented_box(
                bm_kp,
                q_mid,
                (0.005, 0.014, 0.044),
                out_n,
                Vector((0.0, 1.0, 0.0)),
                flank_up,
                chamfer=0.0012,
            )
        name = f"Body_Tank_KneePad_{side}"
        obj_kp = lp.finalize_bmesh_object(bm_kp, name, col, mat=mats["Mat_Tire_MatteRubber"])
        lp.tag_part(
            obj_kp,
            part_id=name,
            subsystem="bodywork",
            explode_blender=(s * 0.36, 0.04, 0.26),
            title=f"{'Left' if s < 0 else 'Right'} Ribbed Tank Knee Pad",
            spec="Molded EPDM anti-slip knee grip pad contoured to tank flank",
        )
        objs.append(obj_kp)

    # 4. Body_Tank_CenterStrap (resting +3mm clear above tank spine)
    bm_st = bmesh.new()
    strap_pts = [
        (0.0, 0.256, 0.978),
        (0.0, 0.215, 0.996),
        (0.0, 0.140, 0.998),
        (0.0, 0.045, 0.964),
        (0.0, -0.042, 0.888),
    ]
    strap_rings = []
    for i, pt in enumerate(strap_pts):
        v = Vector(pt)
        if i == 0:
            tang = (Vector(strap_pts[1]) - v).normalized()
        elif i == len(strap_pts) - 1:
            tang = (v - Vector(strap_pts[-2])).normalized()
        else:
            tang = (Vector(strap_pts[i + 1]) - Vector(strap_pts[i - 1])).normalized()
        up = tang.cross(Vector((1.0, 0.0, 0.0))).normalized()
        hw, ht = 0.020, 0.0045
        strap_rings.append([
            v + Vector((-hw, 0.0, 0.0)),
            v + Vector((hw, 0.0, 0.0)),
            v + Vector((hw, 0.0, 0.0)) + up * ht,
            v + Vector((-hw, 0.0, 0.0)) + up * ht,
        ])
    lp.append_loft_to_bmesh(bm_st, strap_rings, cap_ends=True)
    # Leather strap buckle raised cleanly above strap surface
    lp.append_chamfer_box_to_bmesh(bm_st, (0.0, 0.015, 0.952), (0.048, 0.026, 0.010), rotation=(-0.58, 0.0, 0.0), chamfer=0.002)
    obj_st = lp.finalize_bmesh_object(bm_st, "Body_Tank_CenterStrap", col, mat=mats["Mat_Seat_Leather"])
    lp.tag_part(
        obj_st,
        part_id="Body_Tank_CenterStrap",
        subsystem="bodywork",
        explode_blender=(0.0, 0.04, 0.54),
        title="Heritage Leather Tank Spine Strap",
        spec="Full-grain saddle leather center belt w/ brushed brass-alloy buckle",
    )
    objs.append(obj_st)

    # 5. Body_PleatedSeat_Bench (SEAT_HEIGHT = 0.820; pan sits cleanly at Z>=0.774 above subframe Z=0.768)
    bm_sb = bmesh.new()
    seat_slices = [
        # (y, z_pan_center, z_pan_side, z_top, hw_bot, hw_top)
        (-0.056, 0.784, 0.774, 0.858, 0.104, 0.088),
        (-0.125, 0.778, 0.772, 0.822, 0.116, 0.104),
        (-0.280, 0.776, 0.772, 0.820, 0.122, 0.108),
        (-0.460, 0.788, 0.772, 0.820, 0.118, 0.104),
        (-0.580, 0.788, 0.772, 0.826, 0.110, 0.096),
        (-0.698, 0.778, 0.772, 0.840, 0.092, 0.074),
    ]
    seat_rings = []
    for cy, zpc, zps, zt, hwb, hwt in seat_slices:
        seat_rings.append([
            Vector((0.0, cy, zpc)),
            Vector((hwb, cy, zps)),
            Vector((hwb + 0.006, cy, zps + 0.022)),
            Vector((hwt, cy, zt)),
            Vector((-hwt, cy, zt)),
            Vector((-hwb - 0.006, cy, zps + 0.022)),
            Vector((-hwb, cy, zps)),
        ])
    lp.append_loft_to_bmesh(bm_sb, seat_rings, cap_ends=True)
    # 7 tuck-and-roll pleated ribs across the rider & pillion surface
    for idx in range(7):
        py = -0.140 - idx * 0.072
        lp.append_chamfer_box_to_bmesh(bm_sb, (0.0, py, 0.821), (0.194, 0.048, 0.014), chamfer=0.005)
    obj_sb = lp.finalize_bmesh_object(bm_sb, "Body_PleatedSeat_Bench", col, mat=mats["Mat_Seat_Leather"])
    lp.tag_part(
        obj_sb,
        part_id="Body_PleatedSeat_Bench",
        subsystem="bodywork",
        explode_blender=(0.0, -0.18, 0.38),
        title="Tuck-and-Roll Scrambler Bench Seat",
        spec="820 mm seat height | Dual-density foam & weatherproof pleated leather",
    )
    objs.append(obj_sb)

    # Shared Headlight Alignment
    hl_c = Vector((0.0, 0.502, 0.896))
    hl_aim = Vector((0.0, math.cos(math.radians(-6.0)), math.sin(math.radians(-6.0)))).normalized()
    hl_up = Vector((0.0, -hl_aim.z, hl_aim.y)).normalized()

    # 6. Body_Headlight_Bucket
    bm_hb = bmesh.new()
    lp.append_cylinder_to_bmesh(
        bm_hb,
        hl_c - hl_aim * 0.075,
        hl_c + hl_aim * 0.042,
        radius=0.064,
        segs=16,
        chamfer=0.004,
        radius2=0.092,
    )
    # Outer bezel ring lip
    lp.append_cylinder_to_bmesh(
        bm_hb,
        hl_c + hl_aim * 0.036,
        hl_c + hl_aim * 0.052,
        radius=0.094,
        segs=16,
        chamfer=0.002,
    )
    # Twin side fork mounting ear brackets connecting cleanly to outer face of USD fork tubes
    for s in (-1.0, 1.0):
        p_ear_hl = hl_c + Vector((s * 0.090, -0.025, 0.0))
        p_ear_fk = _fork_pt(0.655, s * lp.FORK_HALF_W, 0.0)
        p_ear_clamp = p_ear_fk + Vector((s * 0.026, -0.008, 0.0))
        lp.append_tube_to_bmesh(bm_hb, [p_ear_hl, p_ear_clamp], radius=0.007, segs=8, samples_per_seg=1)
    obj_hlight = lp.finalize_bmesh_object(bm_hb, "Body_Headlight_Bucket", col, mat=mats["Mat_CNC_Gunmetal"])
    lp.tag_part(
        obj_hlight,
        part_id="Body_Headlight_Bucket",
        subsystem="bodywork",
        explode_blender=(0.0, 0.42, 0.14),
        title="7-Inch Alloy Headlight Bucket",
        spec="Spun aluminum retro-modern housing w/ CNC fork-ear clamp brackets",
    )
    objs.append(obj_hlight)

    # 7. Body_Headlight_DRL_Halo (2mm clear in front of bezel lip)
    bm_drl = bmesh.new()
    drl_c = hl_c + hl_aim * 0.058
    halo_pts = []
    for i in range(18):
        ang = (i / 18.0) * 2.0 * math.pi
        halo_pts.append(drl_c + Vector((math.cos(ang) * 0.080, 0.0, 0.0)) + hl_up * (math.sin(ang) * 0.080))
    lp.append_tube_to_bmesh(bm_drl, halo_pts, radius=0.0048, segs=8, samples_per_seg=1, closed=True)
    # Central LED projector lens disk + horizontal DRL bar
    lp.append_cylinder_to_bmesh(bm_drl, drl_c - hl_aim * 0.003, drl_c + hl_aim * 0.005, radius=0.036, segs=14, chamfer=0.002)
    _append_oriented_box(bm_drl, drl_c + hl_aim * 0.002, (0.148, 0.007, 0.012), Vector((1.0, 0.0, 0.0)), hl_aim, hl_up, chamfer=0.002)
    obj_drl = lp.finalize_bmesh_object(bm_drl, "Body_Headlight_DRL_Halo", col, mat=mats["Mat_Emissive_Halo"])
    lp.tag_part(
        obj_drl,
        part_id="Body_Headlight_DRL_Halo",
        subsystem="bodywork",
        explode_blender=(0.0, 0.54, 0.14),
        title="LED Halo DRL & Bi-LED Projector",
        spec="2,400 lm DOT-compliant bi-LED projector w/ wrap-around DRL halo",
    )
    objs.append(obj_drl)

    # 8. Body_Headlight_XGrill
    bm_xg = bmesh.new()
    xg_c = hl_c + hl_aim * 0.068
    ring_pts = []
    for i in range(18):
        ang = (i / 18.0) * 2.0 * math.pi
        ring_pts.append(xg_c + Vector((math.cos(ang) * 0.090, 0.0, 0.0)) + hl_up * (math.sin(ang) * 0.090))
    lp.append_tube_to_bmesh(bm_xg, ring_pts, radius=0.0042, segs=6, samples_per_seg=1, closed=True)
    # Signature X-bars
    diag1 = (Vector((1.0, 0.0, 0.0)) + hl_up).normalized()
    diag2 = (Vector((1.0, 0.0, 0.0)) - hl_up).normalized()
    lp.append_cylinder_to_bmesh(bm_xg, xg_c - diag1 * 0.088, xg_c + diag1 * 0.088, radius=0.004, segs=6)
    lp.append_cylinder_to_bmesh(bm_xg, xg_c - diag2 * 0.088, xg_c + diag2 * 0.088, radius=0.004, segs=6)
    obj_xg = lp.finalize_bmesh_object(bm_xg, "Body_Headlight_XGrill", col, mat=mats["Mat_Frame_Charcoal"])
    lp.tag_part(
        obj_xg,
        part_id="Body_Headlight_XGrill",
        subsystem="bodywork",
        explode_blender=(0.0, 0.64, 0.14),
        title="Scrambler Steel X-Rock Guard",
        spec="Laser-cut 2 mm powder-coated steel headlight stone-impact grille",
    )
    objs.append(obj_xg)

    # 9. Body_FrontFender_High (mounts cleanly just below lower triple clamp boss at Z~0.735, clears 19" tire at Z=0.616)
    bm_ff = bmesh.new()
    fender_slices = [
        # (y, z_edge, z_crest, hw)
        (0.478, 0.716, 0.732, 0.062),
        (0.545, 0.712, 0.730, 0.074),
        (0.645, 0.702, 0.724, 0.076),
        (0.765, 0.686, 0.710, 0.068),
        (0.875, 0.668, 0.686, 0.052),
        (0.925, 0.656, 0.666, 0.032),
    ]
    ff_rings = []
    for fy, ze, zc, hw in fender_slices:
        thick = 0.006
        ff_rings.append([
            Vector((0.0, fy, zc - thick)),
            Vector((hw, fy, ze - thick)),
            Vector((hw, fy, ze)),
            Vector((hw * 0.35, fy, zc)),
            Vector((-hw * 0.35, fy, zc)),
            Vector((-hw, fy, ze)),
            Vector((-hw, fy, ze - thick)),
        ])
    lp.append_loft_to_bmesh(bm_ff, ff_rings, cap_ends=True)
    obj_ff = lp.finalize_bmesh_object(bm_ff, "Body_FrontFender_High", col, mat=mats["Mat_Paint_Orange"])
    lp.tag_part(
        obj_ff,
        part_id="Body_FrontFender_High",
        subsystem="bodywork",
        explode_blender=(0.0, 0.48, -0.02),
        title="High-Mount Motard Front Beak",
        spec="Under-clamp mounted ABS-PC mudguard w/ 108 mm front tire clearance",
    )
    objs.append(obj_ff)

    # 10. Body_TailTidy_LEDStrip
    bm_tt = bmesh.new()
    # Curved wrap-around LED tail/brake bar tucked neatly under subframe hoop (Z=0.742)
    tail_pts = [
        (-0.088, -0.702, 0.742),
        (-0.056, -0.728, 0.742),
        (0.0, -0.738, 0.742),
        (0.056, -0.728, 0.742),
        (0.088, -0.702, 0.742),
    ]
    lp.append_tube_to_bmesh(bm_tt, tail_pts, radius=0.0085, segs=8, samples_per_seg=2)
    # Minimalist angled plate hanger + twin micro indicator pods
    lp.append_chamfer_box_to_bmesh(bm_tt, (0.0, -0.752, 0.692), (0.118, 0.006, 0.084), rotation=(0.45, 0.0, 0.0), chamfer=0.002)
    for s in (-1.0, 1.0):
        lp.append_cylinder_to_bmesh(
            bm_tt,
            (s * 0.095, -0.688, 0.738),
            (s * 0.115, -0.692, 0.738),
            radius=0.007,
            segs=8,
        )
    obj_tt = lp.finalize_bmesh_object(bm_tt, "Body_TailTidy_LEDStrip", col, mat=mats["Mat_Emissive_Red"])
    lp.tag_part(
        obj_tt,
        part_id="Body_TailTidy_LEDStrip",
        subsystem="bodywork",
        explode_blender=(0.0, -0.48, 0.12),
        title="Wrap-Around LED Tail Tidy & Signals",
        spec="180-deg curved sequential LED brake/tail array + minimalist plate bracket",
    )
    objs.append(obj_tt)

    # 11 & 12. Body_SideNumberPlate_L / R
    for side, s in [("L", -1.0), ("R", 1.0)]:
        bm_np = bmesh.new()
        # Stadium/oval scrambler number plate over rear subframe triangle (X = +-0.136)
        plate_prof_yz = [
            (-0.245, 0.715),
            (-0.228, 0.640),
            (-0.285, 0.562),
            (-0.440, 0.578),
            (-0.545, 0.645),
            (-0.525, 0.722),
            (-0.375, 0.734),
        ]
        x_in = s * 0.132
        x_out = s * 0.141
        # Slight inward tuck at bottom
        ring_in = [Vector((x_in - s * 0.006 * (1.0 - (pz - 0.56) / 0.18), py, pz)) for py, pz in plate_prof_yz]
        ring_out = [Vector((x_out - s * 0.006 * (1.0 - (pz - 0.56) / 0.18), py, pz)) for py, pz in plate_prof_yz]
        if s < 0:
            lp.append_loft_to_bmesh(bm_np, [ring_out, ring_in], cap_ends=True)
        else:
            lp.append_loft_to_bmesh(bm_np, [ring_in, ring_out], cap_ends=True)
        # 2 CNC standoff spacers anchoring to subframe rails
        for sy, sz in [(-0.285, 0.722), (-0.495, 0.718)]:
            lp.append_cylinder_to_bmesh(bm_np, (s * 0.118, sy, sz), (s * 0.136, sy, sz), radius=0.006, segs=8)
        name = f"Body_SideNumberPlate_{side}"
        obj_np = lp.finalize_bmesh_object(bm_np, name, col, mat=mats["Mat_Titanium_Monocoque"])
        lp.tag_part(
            obj_np,
            part_id=name,
            subsystem="bodywork",
            explode_blender=(s * 0.42, -0.22, 0.10),
            title=f"{'Left' if s < 0 else 'Right'} Brushed Alloy Number Plate",
            spec="2 mm 5052 aluminum scrambler side race plate on billet standoffs",
        )
        objs.append(obj_np)

    return objs


# ==============================================================================
# PUBLIC ENTRYPOINT
# ==============================================================================
def build_all_rolling_body_parts(mats=None):
    """Build all 43 rolling-chassis & bodywork objects across collections 05..08."""
    if mats is None:
        mats = lp.init_materials()
    created = []
    created.extend(build_suspension(mats))
    created.extend(build_wheels_brakes(mats))
    created.extend(build_cockpit_controls(mats))
    created.extend(build_bodywork_lighting(mats))
    return created


def _self_test():
    lp.clear_scene()
    mats = lp.init_materials()
    objs = build_all_rolling_body_parts(mats)
    depsgraph = bpy.context.evaluated_depsgraph_get()
    total_tris = 0
    for col_name in ("05_Suspension", "06_Wheels_Brakes", "07_Cockpit_Controls", "08_Bodywork_Lighting"):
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
        total_tris += c_tris
        print(f"  {col_name}: {len(col.objects)} objects, {c_tris} tris")
    print(f"ROLLING_BODY_SELF_TEST_OK: objects={len(objs)}, total_tris={total_tris}")


if __name__ == "__main__":
    _self_test()
