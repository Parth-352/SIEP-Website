"""
SIEP E-Bike Challenge (Self-Manufactured Class) — PASS 1: Frame & Stance Only
Units: 1 Blender Unit = 1 Meter | Forward: +Y | Origin: Ground Midpoint of Wheelbase (0,0,0)

Hard Targets:
- Double cradle seamless frame (~30 mm OD main/cradle tubes, ~25 mm OD subframe/braces)
- Continuous head-tube junctions with welded steering-head gussets
- Fully triangulated / tied-in rear subframe + open inspection tube end near swingarm pivot
- Flat, level conventional bench seat @ ~830 mm height (Z = 0.830 m)
- Wide, high scrambler handlebar with crossbar (total width <= 40 in / 1.016 m)
- 19" front & 17" rear spoked wheels with dual-sport knobby tyres (width <= 178 mm)
- Wheelbase 1420 mm (1.420 m), Rake 28.0 deg, Ground clearance 200 mm (0.200 m)
- Long-travel gold USD fork (~170 mm travel) + swingarm w/ pivot & rising-rate linkage + copper mono-shock (~160 mm travel)
- Bolted aluminum bash plate / skid plate under battery & motor bay (bottom at Z = 0.200 m)
- Overall bounds <= 80 in (2.032 m) L x 40 in (1.016 m) W x 60 in (1.524 m) H | Zero Blue
"""

import math
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

# ==============================================================================
# PASS 1 ENGINEERING CONSTANTS (ALL METERS)
# ==============================================================================
WHEELBASE = 1.420            # 1420 mm exact
FRONT_Y = WHEELBASE * 0.5    # +0.710 m (+Y forward)
REAR_Y = -WHEELBASE * 0.5    # -0.710 m

FRONT_RIM_R = 0.2413         # 19" rim (482.6 mm bead seat OD)
FRONT_TIRE_R = 0.306         # 612 mm OD (~65 mm dual-sport sidewall + knobs)
FRONT_TIRE_W = 0.112         # 112 mm <= 178 mm

REAR_RIM_R = 0.2159          # 17" rim (431.8 mm bead seat OD)
REAR_TIRE_R = 0.296          # 592 mm OD (~80 mm dual-sport sidewall + knobs)
REAR_TIRE_W = 0.152          # 152 mm <= 178 mm
# Total tyre-to-tyre length = 1.420 + 0.306 + 0.296 = 2.022 m (79.6 in <= 80 in)

FRONT_AXLE = Vector((0.0, FRONT_Y, FRONT_TIRE_R))
REAR_AXLE = Vector((0.0, REAR_Y, REAR_TIRE_R))

RAKE_DEG = 28.0
RAKE_RAD = math.radians(RAKE_DEG)
FORK_UP = Vector((0.0, -math.sin(RAKE_RAD), math.cos(RAKE_RAD))).normalized()
FORK_FWD = Vector((0.0, math.cos(RAKE_RAD), math.sin(RAKE_RAD))).normalized()

MAIN_OD = 0.030              # 30 mm OD seamless main & cradle tubes
MAIN_R = MAIN_OD * 0.5       # 15 mm radius
SUB_OD = 0.025               # 25 mm OD subframe & cross-braces
SUB_R = SUB_OD * 0.5         # 12.5 mm radius
TUBE_WALL = 0.0012           # 1.2 mm hollow wall thickness

FRAME_INNER_HALF_W = 0.112   # 0.224 m clear internal bay width
FRAME_X = FRAME_INNER_HALF_W + MAIN_R  # 0.127 m main rail centerline

SWINGARM_PIVOT = Vector((0.0, -0.220, 0.335))
GROUND_CLEARANCE = 0.200     # Exact 200 mm under bash plate
SEAT_TOP_Z = 0.830           # Flat level bench seat @ ~830 mm


# ==============================================================================
# SCENE & MATERIALS (ZERO BLUE PALETTE)
# ==============================================================================
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0


def get_col(name):
    col = bpy.data.collections.get(name)
    if not col:
        col = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(col)
    return col


def attach_obj(obj, col, mat=None):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    if obj.type == 'MESH' and obj.data.polygons:
        obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
        obj.data.update()
    if mat:
        if len(obj.data.materials):
            obj.data.materials[0] = mat
        else:
            obj.data.materials.append(mat)
    return obj


def make_mat(name, base_color, metallic=0.0, roughness=0.45, clearcoat=0.0):
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = clearcoat
    return mat


def init_materials():
    return {
        "frame_powder": make_mat("Mat_Frame_MatteBlack", (0.042, 0.042, 0.045), metallic=0.22, roughness=0.44),
        "weld_bead": make_mat("Mat_WeldBead_Steel", (0.26, 0.25, 0.23), metallic=0.88, roughness=0.34),
        "alloy": make_mat("Mat_BrushedAlloy", (0.58, 0.58, 0.56), metallic=0.92, roughness=0.28),
        "bash_plate": make_mat("Mat_BashPlate_Alloy", (0.48, 0.48, 0.47), metallic=0.86, roughness=0.35),
        "gunmetal": make_mat("Mat_Gunmetal", (0.12, 0.12, 0.13), metallic=0.82, roughness=0.32),
        "gold_fork": make_mat("Mat_GoldFork_Anodized", (0.86, 0.56, 0.14), metallic=0.95, roughness=0.22),
        "chrome": make_mat("Mat_Chrome", (0.86, 0.86, 0.85), metallic=1.0, roughness=0.08),
        "spring_copper": make_mat("Mat_Spring_Copper", (0.88, 0.34, 0.05), metallic=0.88, roughness=0.24),
        "brass": make_mat("Mat_BrassNipple", (0.76, 0.56, 0.20), metallic=0.95, roughness=0.24),
        "rubber_tire": make_mat("Mat_KnobbyTire", (0.030, 0.030, 0.032), metallic=0.0, roughness=0.78),
        "nylon_black": make_mat("Mat_NylonBlack", (0.045, 0.045, 0.048), metallic=0.0, roughness=0.52),
        "seat_brown": make_mat("Mat_Seat_BenchLeather", (0.14, 0.088, 0.058), metallic=0.0, roughness=0.56),
        "seat_stitch": make_mat("Mat_Seat_Piping", (0.07, 0.045, 0.030), metallic=0.0, roughness=0.62),
        "floor_gloss": make_mat("Mat_StudioFloor_Gloss03", (0.032, 0.032, 0.034), metallic=0.06, roughness=0.30),
    }


# ==============================================================================
# CLEAN QUAD MESH & SEAMLESS TUBE PRIMITIVES
# ==============================================================================
def catmull_rom(pts, samples_per_seg=8):
    vpts = [Vector(p) for p in pts]
    if len(vpts) <= 2:
        out = []
        for i in range(samples_per_seg + 1):
            t = i / samples_per_seg
            out.append(vpts[0].lerp(vpts[-1], t))
        return out
    ext = [vpts[0] + (vpts[0] - vpts[1])] + vpts + [vpts[-1] + (vpts[-1] - vpts[-2])]
    res = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        n = samples_per_seg if i == len(ext) - 3 else samples_per_seg - 1
        for s in range(n + 1):
            t = s / samples_per_seg
            t2, t3 = t * t, t * t * t
            pos = 0.5 * (
                (2.0 * p1)
                + (-p0 + p2) * t
                + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
            )
            res.append(pos)
    return res


def parallel_transport_frames(pts):
    tangents = []
    for i in range(len(pts)):
        if i == 0:
            t = (pts[1] - pts[0]).normalized()
        elif i == len(pts) - 1:
            t = (pts[-1] - pts[-2]).normalized()
        else:
            t = (pts[i + 1] - pts[i - 1]).normalized()
        tangents.append(t)

    t0 = tangents[0]
    ref = Vector((1.0, 0.0, 0.0)) if abs(t0.x) < 0.85 else Vector((0.0, 0.0, 1.0))
    n = t0.cross(ref).normalized()
    b = t0.cross(n).normalized()
    frames = [(n, b)]
    for i in range(1, len(tangents)):
        prev_t, cur_t = tangents[i - 1], tangents[i]
        rot_axis = prev_t.cross(cur_t)
        if rot_axis.length > 1e-6:
            ang = prev_t.angle(cur_t)
            q = Matrix.Rotation(ang, 3, rot_axis.normalized())
            n = (q @ n).normalized()
            b = cur_t.cross(n).normalized()
        frames.append((n, b))
    return frames


def assign_box_projected_uvs(bm, metric_scale=2.0):
    """Assign distortion-free dominant-axis box projection UVs in metric space."""
    uv_layer = bm.loops.layers.uv.verify()
    bm.normal_update()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if ax >= ay and ax >= az:
                u, v = co.y * metric_scale, co.z * metric_scale
            elif ay >= ax and ay >= az:
                u, v = co.x * metric_scale, co.z * metric_scale
            else:
                u, v = co.x * metric_scale, co.y * metric_scale
            loop[uv_layer].uv = (u, v)


def build_hollow_quad_tube(name, ctrl_pts, outer_r, wall_t, col, mat, radial_segs=24, samples_per_seg=6, open_end=False):
    pts = catmull_rom(ctrl_pts, samples_per_seg=samples_per_seg)
    frames = parallel_transport_frames(pts)
    inner_r = max(0.002, outer_r - wall_t)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()

    arc_lens = [0.0]
    for i in range(1, len(pts)):
        arc_lens.append(arc_lens[-1] + (pts[i] - pts[i - 1]).length)
    v_scale = 8.0 if any(k in name for k in ("Cable", "Hose", "FeedTube")) else 2.0

    outer_rings, inner_rings = [], []
    for p, (n, b) in zip(pts, frames):
        ro, ri = [], []
        for s in range(radial_segs):
            ang = (s / radial_segs) * 2.0 * math.pi
            d = n * math.cos(ang) + b * math.sin(ang)
            ro.append(bm.verts.new(p + d * outer_r))
            ri.append(bm.verts.new(p + d * inner_r))
        outer_rings.append(ro)
        inner_rings.append(ri)

    for r in range(len(pts) - 1):
        v0, v1 = arc_lens[r] * v_scale, arc_lens[r + 1] * v_scale
        for s in range(radial_segs):
            sn = (s + 1) % radial_segs
            u0, u1 = s / radial_segs, (s + 1) / radial_segs
            f_out = bm.faces.new((outer_rings[r][s], outer_rings[r][sn], outer_rings[r + 1][sn], outer_rings[r + 1][s]))
            f_out.loops[0][uv_layer].uv = (u0, v0)
            f_out.loops[1][uv_layer].uv = (u1, v0)
            f_out.loops[2][uv_layer].uv = (u1, v1)
            f_out.loops[3][uv_layer].uv = (u0, v1)
            f_in = bm.faces.new((inner_rings[r][sn], inner_rings[r][s], inner_rings[r + 1][s], inner_rings[r + 1][sn]))
            f_in.loops[0][uv_layer].uv = (u1, v0)
            f_in.loops[1][uv_layer].uv = (u0, v0)
            f_in.loops[2][uv_layer].uv = (u0, v1)
            f_in.loops[3][uv_layer].uv = (u1, v1)

    for s in range(radial_segs):
        sn = (s + 1) % radial_segs
        u0, u1 = s / radial_segs, (s + 1) / radial_segs
        fc0 = bm.faces.new((outer_rings[0][sn], outer_rings[0][s], inner_rings[0][s], inner_rings[0][sn]))
        fc0.loops[0][uv_layer].uv = (u1, 0.0)
        fc0.loops[1][uv_layer].uv = (u0, 0.0)
        fc0.loops[2][uv_layer].uv = (u0, 0.02)
        fc0.loops[3][uv_layer].uv = (u1, 0.02)
        fc1 = bm.faces.new((outer_rings[-1][s], outer_rings[-1][sn], inner_rings[-1][sn], inner_rings[-1][s]))
        ve = arc_lens[-1] * v_scale
        fc1.loops[0][uv_layer].uv = (u0, ve)
        fc1.loops[1][uv_layer].uv = (u1, ve)
        fc1.loops[2][uv_layer].uv = (u1, ve + 0.02)
        fc1.loops[3][uv_layer].uv = (u0, ve + 0.02)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    attach_obj(obj, col, mat)
    if open_end:
        bev = obj.modifiers.new("Bevel", 'BEVEL')
        bev.width = 0.0003
        bev.segments = 2
        bev.limit_method = 'ANGLE'
    return obj


def make_weld_collar(name, center, axis_vec, tube_r, col, mat):
    axis = Vector(axis_vec).normalized()
    rot = axis.to_track_quat('Z', 'Y').to_euler()
    bpy.ops.mesh.primitive_torus_add(
        major_segments=24, minor_segments=10,
        major_radius=tube_r + 0.0016, minor_radius=0.0034,
        location=center, rotation=rot,
    )
    obj = bpy.context.active_object
    obj.name = name
    return attach_obj(obj, col, mat)


def make_quad_box(name, center, size, col, mat, rotation=(0, 0, 0), bevel=0.003):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=center, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(scale=True)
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
    return build_hollow_quad_tube(name, pts, wire_r, wire_r * 0.45, col, mat, radial_segs=10, samples_per_seg=1)


def make_gusset_plate(name, p_verts, thickness, col, mat):
    """Build a solid beveled triangular/polygonal steel gusset plate in XZ/YZ/3D."""
    bm = bmesh.new()
    verts_3d = [Vector(p) for p in p_verts]
    n = (verts_3d[1] - verts_3d[0]).cross(verts_3d[2] - verts_3d[0]).normalized()
    half_t = n * (thickness * 0.5)
    f_verts = [bm.verts.new(v + half_t) for v in verts_3d]
    b_verts = [bm.verts.new(v - half_t) for v in verts_3d]
    bm.faces.new(f_verts)
    bm.faces.new(b_verts[::-1])
    k = len(verts_3d)
    for i in range(k):
        inext = (i + 1) % k
        bm.faces.new((f_verts[i], f_verts[inext], b_verts[inext], b_verts[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    assign_box_projected_uvs(bm, metric_scale=2.0)
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    bev = obj.modifiers.new("Bevel", 'BEVEL')
    bev.width = 0.0012
    bev.segments = 2
    bev.limit_method = 'ANGLE'
    return attach_obj(obj, col, mat)


# ==============================================================================
# 1. DOUBLE-CRADLE SEAMLESS FRAME (~30mm MAIN / 25mm SUBFRAME / GUSSETS / OPEN END)
# ==============================================================================
def build_frame(mats):
    col = get_col("01_Chassis_DoubleCradle")

    # 28 deg Rake Steering Head Tube (offset 36 mm behind fork stanchion centerline)
    head_bot = FRONT_AXLE + FORK_UP * 0.530 - FORK_FWD * 0.036
    head_top = FRONT_AXLE + FORK_UP * 0.760 - FORK_FWD * 0.036
    build_hollow_quad_tube("Frame_HeadTube", [head_bot, head_top], 0.027, 0.004, col, mats["frame_powder"], 28, 2)

    # Nylon / Alloy Steering Stops on lower head tube area
    for side, s in [("L", -1.0), ("R", 1.0)]:
        stop_pos = head_bot + FORK_FWD * 0.029 + Vector((s * 0.026, 0.0, 0.012))
        make_quad_box(f"SteeringStop_Nylon_{side}", stop_pos, (0.014, 0.018, 0.020), col, mats["nylon_black"], rotation=(RAKE_RAD, 0, s * 0.25), bevel=0.002)

    # Clean Recessed Steering-Head Gussets (tucked strictly inside the V-pocket between HeadTube, MainPipe & Cradle)
    p_head_u = head_top - FORK_UP * 0.036 + Vector((0.0, -0.010, 0.0))
    p_head_l = head_bot + FORK_UP * 0.034 + Vector((0.0, -0.010, 0.0))
    make_gusset_plate(
        "HeadGusset_CenterWeb",
        [
            p_head_u + Vector((0.0, -0.006, -0.008)),
            p_head_l + Vector((0.0, -0.006, 0.016)),
            (0.0, 0.355, 0.720),
            (0.0, 0.285, 0.855),
        ],
        0.008,
        col,
        mats["frame_powder"],
    )

    for side, s in [("L", -1.0), ("R", 1.0)]:
        fx = s * FRAME_X  # 0.127 m centerline -> 0.224 m clear inner bay

        # Continuous join vectors on side of HeadTube
        p_head_u = head_top - FORK_UP * 0.032 + Vector((s * 0.021, -0.008, 0.0))
        p_head_l = head_bot + FORK_UP * 0.030 + Vector((s * 0.021, -0.008, 0.0))

        # 1) Upper Main Pipe (30 mm OD seamless tube — keeps full 0.224m inner width forward past Battery_TopLid!)
        upper_pts = [
            p_head_u,
            (fx * 0.65, 0.280, 0.870),
            (fx, 0.195, 0.800),
            (fx, 0.040, 0.765),
            (fx, -0.060, 0.755),
            (fx, -0.220, 0.755),
        ]
        build_hollow_quad_tube(f"Frame_MainPipe_{side}", upper_pts, MAIN_R, TUBE_WALL, col, mats["frame_powder"], 24, 7)

        # 2) Lower Cradle Main Pipe (30 mm OD seamless tube) — bottom centerline Z=0.228 (above 200 mm bash plate)
        cradle_pts = [
            p_head_l,
            (fx * 0.62, 0.370, 0.630),
            (fx * 0.95, 0.345, 0.335),
            (fx, 0.265, 0.228),
            (fx, 0.040, 0.228),
            (fx, -0.175, 0.232),
            (fx, -0.225, 0.335),
            (fx, -0.220, 0.755),
        ]
        build_hollow_quad_tube(f"Frame_Cradle_{side}", cradle_pts, MAIN_R, TUBE_WALL, col, mats["frame_powder"], 24, 7)

        # Side Neck Gussets tucked strictly between HeadTube, Upper MainPipe & Lower Cradle (no jutting overhang)
        make_gusset_plate(
            f"HeadGusset_Side_{side}",
            [
                (s * 0.021, p_head_u.y - 0.010, p_head_u.z - 0.014),
                (s * 0.021, p_head_l.y - 0.010, p_head_l.z + 0.012),
                (fx * 0.56, 0.348, 0.712),
                (fx * 0.58, 0.282, 0.862),
            ],
            0.006,
            col,
            mats["frame_powder"],
        )

        # Side Truss Braces (25 mm OD) bridging Upper MainPipe & Lower Cradle + Mid Cradle Battery Rail
        side_braces = [
            (f"Frame_SideBrace_Front_{side}", (fx, 0.195, 0.800), (fx * 0.98, 0.320, 0.330)),
            (f"Frame_SideBrace_Rear_{side}", (fx, -0.055, 0.755), (fx, -0.220, 0.375)),
            (f"Frame_BatteryRail_{side}", (fx * 0.96, 0.300, 0.390), (fx, -0.212, 0.390)),
        ]
        for bname, p1, p2 in side_braces:
            r_tube = SUB_R * (0.82 if "BatteryRail" in bname else 1.0)
            build_hollow_quad_tube(bname, [p1, p2], r_tube, TUBE_WALL, col, mats["frame_powder"], 20, 2)
            make_weld_collar(f"WeldBead_{bname}_A", p1, Vector(p2) - Vector(p1), r_tube, col, mats["weld_bead"])
            make_weld_collar(f"WeldBead_{bname}_B", p2, Vector(p2) - Vector(p1), r_tube, col, mats["weld_bead"])

        # Triangulated Rear Subframe (25 mm OD, level @ Z = 0.755 m under flat bench seat!)
        sub_top_pts = [
            (fx, -0.220, 0.755),
            (fx * 0.96, -0.450, 0.755),
            (fx * 0.88, -0.660, 0.755),
        ]
        build_hollow_quad_tube(f"Frame_Subframe_Upper_{side}", sub_top_pts, SUB_R, TUBE_WALL, col, mats["frame_powder"], 20, 4)

        sub_low_p1 = (fx, -0.225, 0.370)
        sub_low_p2 = (fx * 0.88, -0.640, 0.752)
        build_hollow_quad_tube(f"Frame_Subframe_Lower_{side}", [sub_low_p1, sub_low_p2], SUB_R, TUBE_WALL, col, mats["frame_powder"], 20, 2)

        sub_mid_p1 = (fx * 0.95, -0.390, 0.520)
        sub_mid_p2 = (fx * 0.96, -0.450, 0.755)
        build_hollow_quad_tube(f"Frame_Subframe_TriBrace_{side}", [sub_mid_p1, sub_mid_p2], SUB_R * 0.88, TUBE_WALL, col, mats["frame_powder"], 16, 2)

        # Swingarm Pivot Plates (outside swingarm @ X = +-0.133) + Linkage Frame Bracket
        make_quad_box(f"Frame_SwingarmPivotPlate_{side}", (s * 0.133, SWINGARM_PIVOT.y, SWINGARM_PIVOT.z), (0.012, 0.088, 0.155), col, mats["frame_powder"], bevel=0.003)

        # Weld Beads at main frame junctions
        make_weld_collar(f"WeldBead_HeadTop_{side}", p_head_u, (s * 0.4, -1.0, -0.2), MAIN_R, col, mats["weld_bead"])
        make_weld_collar(f"WeldBead_HeadBot_{side}", p_head_l, (s * 0.4, -0.4, -1.0), MAIN_R, col, mats["weld_bead"])
        make_weld_collar(f"WeldBead_MainRear_{side}", (fx, -0.220, 0.755), (0.0, 0.0, 1.0), MAIN_R, col, mats["weld_bead"])
        make_weld_collar(f"WeldBead_SubLowerA_{side}", sub_low_p1, Vector(sub_low_p2) - Vector(sub_low_p1), SUB_R, col, mats["weld_bead"])
        make_weld_collar(f"WeldBead_SubLowerB_{side}", sub_low_p2, Vector(sub_low_p2) - Vector(sub_low_p1), SUB_R, col, mats["weld_bead"])
        make_weld_collar(f"WeldBead_TriMidA_{side}", sub_mid_p1, Vector(sub_mid_p2) - Vector(sub_mid_p1), SUB_R * 0.88, col, mats["weld_bead"])
        make_weld_collar(f"WeldBead_TriMidB_{side}", sub_mid_p2, Vector(sub_mid_p2) - Vector(sub_mid_p1), SUB_R * 0.88, col, mats["weld_bead"])

    # ONE OPEN TUBE END NEAR SWINGARM PIVOT (30 mm OD, 1.2 mm hollow wall, clear rearward/outboard stub)
    inspect_p1 = (-FRAME_X - 0.008, -0.258, 0.365)
    inspect_p2 = (-FRAME_X - 0.044, -0.312, 0.372)
    build_hollow_quad_tube(
        "Frame_InspectionEnd_OpenWall_L",
        [inspect_p1, inspect_p2],
        MAIN_R,
        TUBE_WALL,
        col,
        mats["frame_powder"],
        radial_segs=32,
        samples_per_seg=2,
        open_end=True,
    )
    make_weld_collar("WeldBead_InspectStub_L", inspect_p1, Vector(inspect_p2) - Vector(inspect_p1), MAIN_R, col, mats["weld_bead"])

    # Flat Level Rear Subframe Loop (25 mm OD, Z = 0.755 m)
    hoop_pts = [
        (-FRAME_X * 0.88, -0.655, 0.755),
        (-FRAME_X * 0.74, -0.715, 0.755),
        (0.0, -0.735, 0.755),
        (FRAME_X * 0.74, -0.715, 0.755),
        (FRAME_X * 0.88, -0.655, 0.755),
    ]
    build_hollow_quad_tube("Frame_RearLoop", hoop_pts, SUB_R, TUBE_WALL, col, mats["frame_powder"], 20, 5)

    # 25 mm OD Cross-Braces
    crosses = [
        ("Frame_CrossBrace_DownFront", (-FRAME_X * 0.85, 0.352, 0.420), (FRAME_X * 0.85, 0.352, 0.420)),
        ("Frame_CrossBrace_CradleFront", (-FRAME_X, 0.265, 0.228), (FRAME_X, 0.265, 0.228)),
        ("Frame_CrossBrace_CradleMid", (-FRAME_X, 0.040, 0.228), (FRAME_X, 0.040, 0.228)),
        ("Frame_CrossBrace_CradleRear", (-FRAME_X, -0.175, 0.232), (FRAME_X, -0.175, 0.232)),
        ("Frame_CrossBrace_SeatFront", (-FRAME_X, -0.060, 0.755), (FRAME_X, -0.060, 0.755)),
        ("Frame_CrossBrace_ShockTop", (-FRAME_X, -0.220, 0.755), (FRAME_X, -0.220, 0.755)),
        ("Frame_CrossBrace_SubMid", (-FRAME_X * 0.96, -0.450, 0.755), (FRAME_X * 0.96, -0.450, 0.755)),
    ]
    for cname, p1, p2 in crosses:
        build_hollow_quad_tube(cname, [p1, p2], SUB_R, TUBE_WALL, col, mats["frame_powder"], 20, 2)
        make_weld_collar(f"WeldBead_{cname}_L", p1, (1, 0, 0), SUB_R, col, mats["weld_bead"])
        make_weld_collar(f"WeldBead_{cname}_R", p2, (1, 0, 0), SUB_R, col, mats["weld_bead"])

    # Swingarm Pivot Shaft + Lock Nuts
    make_quad_cyl("Frame_SwingarmPivot", (-0.150, SWINGARM_PIVOT.y, SWINGARM_PIVOT.z), (0.150, SWINGARM_PIVOT.y, SWINGARM_PIVOT.z), 0.014, col, mats["alloy"], 24)
    make_hex_bolt_nut("Fastener_SwingarmPivot", (0.0, SWINGARM_PIVOT.y, SWINGARM_PIVOT.z), (1, 0, 0), 0.310, col, mats["alloy"], r=0.010)

    # Linkage Frame Clevis Bracket (hangs cleanly under Rear Cradle CrossBrace for rising-rate bellcrank!)
    for sx in (-0.028, 0.028):
        lbl = 'L' if sx < 0 else 'R'
        make_quad_box(f"Frame_LinkageMount_{lbl}", (sx, -0.205, 0.240), (0.010, 0.068, 0.042), col, mats["frame_powder"], bevel=0.002)

    # Welded Inner Cradle Mounting Tabs (bolted directly onto BatteryRails & Lower Cradle, ZERO floating!)
    tabs = [
        ("MountTab_Battery_FL", (-0.112, 0.245, 0.390), (0.024, 0.032, 0.024)),
        ("MountTab_Battery_FR", (0.112, 0.245, 0.390), (0.024, 0.032, 0.024)),
        ("MountTab_Battery_RL", (-0.112, 0.020, 0.390), (0.024, 0.032, 0.024)),
        ("MountTab_Battery_RR", (0.112, 0.020, 0.390), (0.024, 0.032, 0.024)),
        ("MountTab_Motor_L", (-0.116, -0.065, 0.246), (0.024, 0.056, 0.046)),
        ("MountTab_Motor_R", (0.116, -0.065, 0.246), (0.024, 0.056, 0.046)),
    ]
    for tname, pos, sz in tabs:
        make_quad_box(tname, pos, sz, col, mats["frame_powder"], bevel=0.002)

    # Bash Plate / Skid Plate under Battery & Motor Bay (bottom exact Z = 0.200 m -> 200 mm ground clearance!)
    bm_sk = bmesh.new()
    # Profile from angled front rock guard down to flat 200mm belly under cradle & motor
    skid_profile = [
        (0.352, 0.305, 0.092),
        (0.285, 0.206, 0.110),
        (0.245, 0.200, 0.114),
        (-0.175, 0.200, 0.114),
        (-0.205, 0.214, 0.104),
    ]
    rings_sk = []
    for sy, sz, hw in skid_profile:
        rings_sk.append([
            bm_sk.verts.new((-hw, sy, sz + 0.032)),
            bm_sk.verts.new((-hw * 0.84, sy, sz)),
            bm_sk.verts.new((hw * 0.84, sy, sz)),
            bm_sk.verts.new((hw, sy, sz + 0.032)),
        ])
    for r in range(len(rings_sk) - 1):
        for c in range(3):
            bm_sk.faces.new((rings_sk[r][c], rings_sk[r][c + 1], rings_sk[r + 1][c + 1], rings_sk[r + 1][c]))
    bmesh.ops.recalc_face_normals(bm_sk, faces=bm_sk.faces)
    assign_box_projected_uvs(bm_sk, metric_scale=2.0)
    sk_m = bpy.data.meshes.new("BashPlateMesh")
    bm_sk.to_mesh(sk_m)
    bm_sk.free()
    sk_o = bpy.data.objects.new("BashPlate_Skid", sk_m)
    bpy.context.scene.collection.objects.link(sk_o)
    sk_o.modifiers.new("Solidify", 'SOLIDIFY').thickness = 0.004
    sk_o.modifiers.new("Bevel", 'BEVEL').width = 0.002
    attach_obj(sk_o, col, mats["bash_plate"])

    # Bolted Bash Plate Mounting Brackets tying Skid Plate cleanly to Cradle CrossBraces (recessed fasteners Z>=0.200!)
    for side, s in [("L", -1.0), ("R", 1.0)]:
        make_quad_box(f"BashPlate_Bracket_Up_{side}", (s * 0.098, 0.340, 0.320), (0.022, 0.026, 0.028), col, mats["alloy"], bevel=0.002)
        make_quad_box(f"BashPlate_Bracket_Front_{side}", (s * 0.085, 0.265, 0.214), (0.022, 0.026, 0.028), col, mats["alloy"], bevel=0.002)
        make_quad_box(f"BashPlate_Bracket_Rear_{side}", (s * 0.085, -0.175, 0.216), (0.022, 0.026, 0.030), col, mats["alloy"], bevel=0.002)
        make_hex_bolt_nut(f"Fastener_BashPlate_Front_{side}", (s * 0.085, 0.265, 0.213), (0, 0, 1), 0.020, col, mats["alloy"], r=0.0038)
        make_hex_bolt_nut(f"Fastener_BashPlate_Rear_{side}", (s * 0.085, -0.175, 0.213), (0, 0, 1), 0.020, col, mats["alloy"], r=0.0038)


# ==============================================================================
# 2. 19" FRONT / 17" REAR DUAL-SPORT WHEELS, 28 deg 170mm GOLD FORK,
#    SWINGARM WITH PIVOT + LINKAGE & 160mm COPPER MONO-SHOCK
# ==============================================================================
def build_wheel(prefix, axle, rim_r, tire_r, tire_w, col, mats):
    ax = Vector(axle)
    tube_r = (tire_r - rim_r) * 0.54
    major_r = tire_r - tube_r

    bpy.ops.mesh.primitive_torus_add(
        major_segments=60, minor_segments=18,
        major_radius=major_r, minor_radius=tube_r,
        location=ax, rotation=(0.0, math.pi / 2.0, 0.0),
    )
    tire = bpy.context.active_object
    # Rotate=(0, pi/2, 0) places local Z along world X -> scale Z controls tire width
    tire.scale = (1.0, 1.0, tire_w / (tube_r * 2.0))
    bpy.ops.object.transform_apply(scale=True)

    # Dual-Sport Knobby Blocks (dense 44 staggered tread pitches w/ shoulder lugs + rim valve stem)
    bm = bmesh.new()
    for i in range(44):
        ang = (i / 44) * 2.0 * math.pi
        cy = ax.y + math.cos(ang) * (tire_r - 0.009)
        cz = ax.z + math.sin(ang) * (tire_r - 0.009)
        rot_q = Vector((0.0, math.cos(ang), math.sin(ang))).to_track_quat('Z', 'X').to_matrix().to_4x4()
        offsets = [0.0, -tire_w * 0.31, tire_w * 0.31] if i % 2 == 0 else [-tire_w * 0.16, tire_w * 0.16]
        for ox in offsets:
            m = Matrix.Translation((ax.x + ox, cy, cz)) @ rot_q @ Matrix.Diagonal((tire_w * 0.25, 0.026, 0.015, 1.0))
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
    attach_obj(tire, col, mats["rubber_tire"])

    # Alloy Spoked Rim
    bpy.ops.mesh.primitive_torus_add(
        major_segments=60, minor_segments=14,
        major_radius=rim_r, minor_radius=0.015,
        location=ax, rotation=(0.0, math.pi / 2.0, 0.0),
    )
    rim = bpy.context.active_object
    rim.name = f"Rim_{prefix}"
    rim.scale = (1.0, 1.0, 1.95)
    bpy.ops.object.transform_apply(scale=True)
    attach_obj(rim, col, mats["gunmetal"])

    # Hub & Wire Spokes
    make_quad_cyl(f"Hub_{prefix}", (ax.x - 0.064, ax.y, ax.z), (ax.x + 0.064, ax.y, ax.z), 0.044, col, mats["alloy"], 28)

    bm_sp, bm_np = bmesh.new(), bmesh.new()
    for idx in range(36):
        side = -1.0 if idx % 2 == 0 else 1.0
        a_rim = (idx / 36) * 2.0 * math.pi
        a_hub = a_rim + side * 0.42
        p_hub = Vector((ax.x + side * 0.048, ax.y + math.cos(a_hub) * 0.036, ax.z + math.sin(a_hub) * 0.036))
        p_rim = Vector((ax.x + side * 0.012, ax.y + math.cos(a_rim) * (rim_r - 0.008), ax.z + math.sin(a_rim) * (rim_r - 0.008)))
        mid = (p_hub + p_rim) * 0.5
        diff = p_rim - p_hub
        rot_q = diff.normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4()
        bmesh.ops.create_cone(bm_sp, cap_ends=False, segments=6, radius1=0.0017, radius2=0.0017, depth=diff.length, matrix=Matrix.Translation(mid) @ rot_q)
        nip_p = p_rim - diff.normalized() * 0.007
        bmesh.ops.create_cone(bm_np, cap_ends=True, segments=6, radius1=0.0030, radius2=0.0030, depth=0.011, matrix=Matrix.Translation(nip_p) @ rot_q)

    assign_box_projected_uvs(bm_sp, metric_scale=4.0)
    sm = bpy.data.meshes.new(f"{prefix}_SpokesMesh")
    bm_sp.to_mesh(sm)
    bm_sp.free()
    attach_obj(bpy.data.objects.new(f"Spokes_{prefix}", sm), col, mats["chrome"])

    assign_box_projected_uvs(bm_np, metric_scale=8.0)
    nm = bpy.data.meshes.new(f"{prefix}_NipplesMesh")
    bm_np.to_mesh(nm)
    bm_np.free()
    attach_obj(bpy.data.objects.new(f"SpokeNipples_{prefix}", nm), col, mats["brass"])
    # Brass Schrader Valve Stem on Rim
    make_quad_cyl(f"ValveStem_{prefix}", (ax.x, ax.y, ax.z + rim_r - 0.010), (ax.x, ax.y, ax.z + rim_r - 0.032), 0.0035, col, mats["brass"], 10)


def build_suspension_and_wheels(mats, rear_arm_x=0.105):
    col = get_col("02_Wheels_Suspension")

    # 19" Front & 17" Rear Knobby Wheels
    build_wheel("Front_19in", FRONT_AXLE, FRONT_RIM_R, FRONT_TIRE_R, FRONT_TIRE_W, col, mats)
    build_wheel("Rear_17in", REAR_AXLE, REAR_RIM_R, REAR_TIRE_R, REAR_TIRE_W, col, mats)

    # Long-Travel Gold USD Fork (28 deg rake, ~170+ mm visible travel stroke)
    for cname, s_len in [("TripleClamp_Lower", 0.545), ("TripleClamp_Upper", 0.755)]:
        pos = FRONT_AXLE + FORK_UP * s_len - FORK_FWD * 0.015
        make_quad_box(cname, pos, (0.246, 0.084, 0.025), col, mats["alloy"], rotation=(RAKE_RAD, 0, 0), bevel=0.004)
    make_quad_cyl("SteeringStem_Nut", FRONT_AXLE + FORK_UP * 0.770 - FORK_FWD * 0.036, FRONT_AXLE + FORK_UP * 0.786 - FORK_FWD * 0.036, 0.018, col, mats["alloy"], 6, bevel=0.001)

    for side, sx in [("L", -0.098), ("R", 0.098)]:
        p0 = FRONT_AXLE + Vector((sx, 0, 0))
        p_seal = p0 + FORK_UP * 0.275    # 220 mm stanchion travel below outer gold tube seal
        p_top = p0 + FORK_UP * 0.775
        make_quad_cyl(f"Fork_LowerStanchion_{side}", p0, p_seal + FORK_UP * 0.06, 0.0215, col, mats["chrome"], 24)
        make_quad_cyl(f"Fork_SealCollar_{side}", p_seal - FORK_UP * 0.012, p_seal + FORK_UP * 0.012, 0.0285, col, mats["nylon_black"], 24)
        make_quad_cyl(f"Fork_GoldOuterTube_{side}", p_seal, p_top, 0.027, col, mats["gold_fork"], 24)
        make_quad_box(f"Fork_AxleLug_{side}", p0, (0.034, 0.052, 0.062), col, mats["alloy"], rotation=(RAKE_RAD, 0, 0), bevel=0.003)

    make_quad_cyl("Axle_Front", FRONT_AXLE + Vector((-0.118, 0, 0)), FRONT_AXLE + Vector((0.118, 0, 0)), 0.012, col, mats["alloy"], 18)
    make_hex_bolt_nut("Fastener_AxleFront", FRONT_AXLE, (1, 0, 0), 0.244, col, mats["alloy"], r=0.010)

    # Rear Swingarm INSIDE Pivot Plates (pivot X = +-0.105 m, rear arms at +-rear_arm_x)
    for side, s in [("L", -1.0), ("R", 1.0)]:
        sx_piv = s * 0.105
        sx_rear = s * rear_arm_x
        build_hollow_quad_tube(
            f"Swingarm_Arm_{side}",
            [(sx_piv, SWINGARM_PIVOT.y, SWINGARM_PIVOT.z), (sx_rear, -0.375, 0.320), (sx_rear, REAR_AXLE.y - 0.012, REAR_AXLE.z)],
            0.0185, 0.003, col, mats["alloy"], 16, 4
        )
        make_quad_cyl(f"Swingarm_PivotSpacer_{side}", (sx_piv, SWINGARM_PIVOT.y, SWINGARM_PIVOT.z), (s * 0.127, SWINGARM_PIVOT.y, SWINGARM_PIVOT.z), 0.018, col, mats["alloy"], 16)
        make_quad_box(f"Rear_ChainAdjuster_{side}", (sx_rear, REAR_AXLE.y - 0.016, REAR_AXLE.z), (0.024, 0.050, 0.040), col, mats["gunmetal"], bevel=0.002)

    make_quad_box("Swingarm_CrossBridge", (0.0, -0.405, 0.318), (rear_arm_x * 2.0 - 0.010, 0.080, 0.044), col, mats["alloy"], bevel=0.004)
    make_quad_cyl("Axle_Rear", REAR_AXLE + Vector((-rear_arm_x - 0.023, 0, 0)), REAR_AXLE + Vector((rear_arm_x + 0.023, 0, 0)), 0.012, col, mats["alloy"], 18)
    make_hex_bolt_nut("Fastener_AxleRear", REAR_AXLE, (1, 0, 0), rear_arm_x * 2.0 + 0.054, col, mats["alloy"], r=0.010)

    # PROGRESSIVE REAR LINKAGE + 160mm TRAVEL COPPER MONO-SHOCK (clear of Swingarm_CrossBridge @ Y=-0.405!)
    p_lnk_frame = Vector((0.0, -0.205, 0.232))
    p_lnk_shock = Vector((0.0, -0.275, 0.322))
    p_lnk_rod_a = Vector((0.0, -0.320, 0.255))
    p_lnk_swing = Vector((0.0, -0.405, 0.286))
    sh_top = Vector((0.0, -0.220, 0.740))

    # Top Frame Shock Clevis & Under-Swingarm Linkage Clevis
    for sx in (-0.020, 0.020):
        lbl = 'L' if sx < 0 else 'R'
        make_quad_box(f"ShockMount_TopClevis_{lbl}", (sx, sh_top.y, sh_top.z + 0.005), (0.008, 0.036, 0.044), col, mats["frame_powder"], bevel=0.002)
        make_quad_box(f"Swingarm_LinkageClevis_{lbl}", (sx, p_lnk_swing.y, p_lnk_swing.z + 0.012), (0.008, 0.036, 0.038), col, mats["alloy"], bevel=0.002)

    # Triangular Rocker Bellcrank Plates (L/R at X = +-0.018)
    for side, sx in [("L", -0.018), ("R", 0.018)]:
        make_gusset_plate(
            f"ShockLinkage_Rocker_{side}",
            [(sx, p_lnk_frame.y, p_lnk_frame.z), (sx, p_lnk_shock.y, p_lnk_shock.z), (sx, p_lnk_rod_a.y, p_lnk_rod_a.z)],
            0.008,
            col,
            mats["alloy"],
        )
        # Dogbone Pull-Rods connecting Rocker Rear Eye to Swingarm Linkage Clevis
        p_rod1 = Vector((sx * 1.45, p_lnk_rod_a.y, p_lnk_rod_a.z))
        p_rod2 = Vector((sx * 1.45, p_lnk_swing.y, p_lnk_swing.z))
        make_quad_cyl(f"ShockLinkage_PullRod_{side}", p_rod1, p_rod2, 0.0085, col, mats["gunmetal"], 14)

    # Linkage Hex Pivot Bolts & Lock Nuts
    make_hex_bolt_nut("Fastener_ShockTop", sh_top, (1, 0, 0), 0.056, col, mats["alloy"], r=0.005)
    make_hex_bolt_nut("Fastener_LinkageFrame", p_lnk_frame, (1, 0, 0), 0.068, col, mats["alloy"], r=0.005)
    make_hex_bolt_nut("Fastener_ShockBottom", p_lnk_shock, (1, 0, 0), 0.054, col, mats["alloy"], r=0.005)
    make_hex_bolt_nut("Fastener_LinkageRodFront", p_lnk_rod_a, (1, 0, 0), 0.068, col, mats["alloy"], r=0.005)
    make_hex_bolt_nut("Fastener_LinkageRodSwingarm", p_lnk_swing, (1, 0, 0), 0.068, col, mats["alloy"], r=0.005)

    # Long-Travel Mono-Shock (~72 mm shock stroke -> ~160 mm wheel travel) + Copper Spring
    sh_dir = (sh_top - p_lnk_shock).normalized()
    make_quad_cyl("RearShock_Body", sh_top - sh_dir * 0.195, sh_top, 0.025, col, mats["gunmetal"], 24)
    make_quad_cyl("RearShock_Reservoir", sh_top - sh_dir * 0.075 + Vector((0.036, 0.020, 0.0)), sh_top - sh_dir * 0.015 + Vector((0.036, 0.020, 0.0)), 0.017, col, mats["alloy"], 20)
    make_quad_cyl("RearShock_Shaft", p_lnk_shock, sh_top - sh_dir * 0.145, 0.010, col, mats["chrome"], 16)
    make_helix("RearShock_Spring_Copper", p_lnk_shock + sh_dir * 0.048, sh_top - sh_dir * 0.062, 0.037, 0.0082, 8, col, mats["spring_copper"])


# ==============================================================================
# 3. FLAT BENCH SEAT (~830mm HIGH) & WIDE HIGH SCRAMBLER HANDLEBAR WITH CROSSBAR
# ==============================================================================
def build_seat_and_handlebar(mats):
    col = get_col("03_Seat_Handlebars")

    # Conventional Flat, Level Bench Seat sitting @ Z = 0.830 m (830 mm)
    # Seat Pan rests directly on Subframe_Upper (Z = 0.755 + 0.0125 = 0.7675 m)
    # Bench Cushion rises cleanly from Z = 0.768 m to flat level Z = 0.830 m
    seat_slices = [
        (-0.070, 0.088, 0.768, 0.822),  # Slightly tapered front nose meeting spine
        (-0.140, 0.105, 0.768, SEAT_TOP_Z),
        (-0.340, 0.118, 0.768, SEAT_TOP_Z),
        (-0.560, 0.118, 0.768, SEAT_TOP_Z),
        (-0.675, 0.110, 0.768, SEAT_TOP_Z),
        (-0.725, 0.085, 0.772, SEAT_TOP_Z - 0.004),
    ]

    bm_c = bmesh.new()
    rings_c = []
    n_arc = 20
    for sy, hw, zb, zt in seat_slices:
        row = []
        for i in range(n_arc):
            ang = (i / n_arc) * 2.0 * math.pi
            # Squarish flat-top bench cross section (flat top, rounded shoulders)
            sx = math.sin(ang)
            cz = math.cos(ang)
            x = math.copysign(abs(sx) ** 0.75, sx) * hw
            z_norm = 0.5 + 0.5 * math.copysign(abs(cz) ** 0.65, cz)
            z = zb + (zt - zb) * z_norm
            row.append(bm_c.verts.new((x, sy, z)))
        rings_c.append(row)
    for r in range(len(rings_c) - 1):
        for c in range(n_arc):
            cn = (c + 1) % n_arc
            bm_c.faces.new((rings_c[r][c], rings_c[r][cn], rings_c[r + 1][cn], rings_c[r + 1][c]))
    bm_c.faces.new(rings_c[0][::-1])
    bm_c.faces.new(rings_c[-1])
    bmesh.ops.recalc_face_normals(bm_c, faces=bm_c.faces)
    assign_box_projected_uvs(bm_c, metric_scale=2.0)
    cm = bpy.data.meshes.new("BenchSeatCushionMesh")
    bm_c.to_mesh(cm)
    bm_c.free()
    co = bpy.data.objects.new("Seat_Bench_Flat830", cm)
    bpy.context.scene.collection.objects.link(co)
    co.modifiers.new("Subsurf", 'SUBSURF').levels = 1
    attach_obj(co, col, mats["seat_brown"])

    # Molded Seat Pan & Bolted Mounting Brackets onto Subframe_Upper
    bm_p = bmesh.new()
    rings_p = []
    for sy, hw, zb, _ in seat_slices:
        rings_p.append([
            bm_p.verts.new((-hw * 0.96, sy, zb + 0.004)),
            bm_p.verts.new((-hw * 0.88, sy, zb - 0.010)),
            bm_p.verts.new((hw * 0.88, sy, zb - 0.010)),
            bm_p.verts.new((hw * 0.96, sy, zb + 0.004)),
        ])
    for r in range(len(rings_p) - 1):
        for c in range(4):
            cn = (c + 1) % 4
            bm_p.faces.new((rings_p[r][c], rings_p[r][cn], rings_p[r + 1][cn], rings_p[r + 1][c]))
    bm_p.faces.new(rings_p[0][::-1])
    bm_p.faces.new(rings_p[-1])
    bmesh.ops.recalc_face_normals(bm_p, faces=bm_p.faces)
    assign_box_projected_uvs(bm_p, metric_scale=2.0)
    pm = bpy.data.meshes.new("SeatPanMesh")
    bm_p.to_mesh(pm)
    bm_p.free()
    po = bpy.data.objects.new("Seat_Pan", pm)
    bpy.context.scene.collection.objects.link(po)
    po.modifiers.new("Bevel", 'BEVEL').width = 0.0025
    attach_obj(po, col, mats["nylon_black"])

    pipe_pts = [(-hw * 0.98, sy, zb + 0.008) for sy, hw, zb, _ in seat_slices] + [(hw * 0.98, sy, zb + 0.008) for sy, hw, zb, _ in reversed(seat_slices)]
    pipe_pts.append(pipe_pts[0])
    build_hollow_quad_tube("Seat_Piping", pipe_pts, 0.004, 0.002, col, mats["seat_stitch"], 10, 3)

    # Subtle stitched tuck-and-roll pleats across bench top
    for idx_pl, py in enumerate((-0.20, -0.28, -0.36, -0.44, -0.52, -0.60)):
        make_quad_box(f"Seat_Pleat_{idx_pl+1}", (0.0, py, SEAT_TOP_Z - 0.001), (0.175, 0.004, 0.003), col, mats["seat_stitch"], bevel=0.001)

    # Wide, High Scrambler Handlebar with Crossbar (total width ~0.83 m <= 40 in / 1.016 m)
    bar_clamp = FRONT_AXLE + FORK_UP * 0.805 - FORK_FWD * 0.014
    for side, sx in [("L", -0.056), ("R", 0.056)]:
        make_quad_cyl(f"Handlebar_Riser_{side}", bar_clamp - FORK_UP * 0.055 + Vector((sx, 0, 0)), bar_clamp + Vector((sx, 0, 0)), 0.015, col, mats["alloy"], 16)
        make_quad_box(f"Handlebar_ClampCap_{side}", bar_clamp + Vector((sx, 0, 0.008)), (0.032, 0.038, 0.022), col, mats["gunmetal"], bevel=0.003)

    # High-rise scrambler bend with braced crossbar (830 mm total width tip-to-tip)
    bar_pts = [
        (-0.415, bar_clamp.y - 0.088, bar_clamp.z + 0.072),
        (-0.240, bar_clamp.y - 0.028, bar_clamp.z + 0.075),
        (-0.135, bar_clamp.y - 0.006, bar_clamp.z + 0.012),
        (0.0, bar_clamp.y, bar_clamp.z),
        (0.135, bar_clamp.y - 0.006, bar_clamp.z + 0.012),
        (0.240, bar_clamp.y - 0.028, bar_clamp.z + 0.075),
        (0.415, bar_clamp.y - 0.088, bar_clamp.z + 0.072),
    ]
    build_hollow_quad_tube("Handlebar", bar_pts, 0.012, 0.002, col, mats["gunmetal"], 18, 6)

    # Welded / Clamped Scrambler Crossbar
    cb_y = bar_clamp.y - 0.022
    cb_z = bar_clamp.z + 0.072
    make_quad_cyl("Handlebar_CrossBrace", (-0.215, cb_y, cb_z), (0.215, cb_y, cb_z), 0.007, col, mats["alloy"], 14)
    for side, sx in [("L", -0.215), ("R", 0.215)]:
        make_quad_box(f"Handlebar_CrossBraceClamp_{side}", (sx, cb_y, cb_z), (0.024, 0.026, 0.026), col, mats["gunmetal"], bevel=0.002)

    for side, s in [("L", -1.0), ("R", 1.0)]:
        make_quad_cyl(f"HandleGrip_{side}", (s * 0.275, bar_clamp.y - 0.040, bar_clamp.z + 0.074), (s * 0.415, bar_clamp.y - 0.088, bar_clamp.z + 0.072), 0.0175, col, mats["nylon_black"], 18)


# ==============================================================================
# 4. STUDIO HDRI, SOFTBOX KEY, RIM LIGHT, GLOSSY FLOOR (0.3), 70mm CAM, AgX
# ==============================================================================
def setup_studio_and_cycles(mats):
    col = get_col("04_Studio_Cycles")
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
    bg.inputs["Strength"].default_value = 0.90
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (0.028, 0.028, 0.030, 1.0)
    mid = ramp.color_ramp.elements.new(0.45)
    mid.color = (0.10, 0.095, 0.090, 1.0)
    ramp.color_ramp.elements[-1].position = 0.92
    ramp.color_ramp.elements[-1].color = (0.50, 0.48, 0.44, 1.0)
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

    add_area("Light_Softbox_Key", (2.8, 2.2, 2.6), (0.0, 0.0, 0.52), 480.0, (1.0, 0.97, 0.93), 4.2, 2.6)
    add_area("Light_Rim", (-2.2, -2.8, 1.7), (0.0, 0.0, 0.54), 360.0, (1.0, 0.78, 0.48), 2.4, 1.4)
    add_area("Light_Fill_Soft", (-3.0, 2.0, 1.4), (0.0, 0.0, 0.48), 120.0, (0.94, 0.93, 0.91), 3.6, 2.2)

    cam_d = bpy.data.cameras.new("Camera_70mm_LowFront3Q")
    cam_d.lens = 70.0
    cam_d.dof.use_dof = True
    cam_d.dof.focus_distance = 3.95
    cam_d.dof.aperture_fstop = 5.6
    cam_o = bpy.data.objects.new("Camera_70mm_LowFront3Q", cam_d)
    col.objects.link(cam_o)
    cam_loc = Vector((2.98, 2.86, 0.58))
    cam_tgt = Vector((0.0, 0.0, 0.54))
    cam_o.location = cam_loc
    cam_o.rotation_euler = (cam_tgt - cam_loc).normalized().to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam_o


def verify_pass1_bounds():
    bike_cols = ["01_Chassis_DoubleCradle", "02_Wheels_Suspension", "03_Seat_Handlebars"]
    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    min_chassis_z = 1e9
    seat_top_z = 0.0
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
                if cname == "01_Chassis_DoubleCradle":
                    min_chassis_z = min(min_chassis_z, w.z)
                if o.name == "Seat_Bench_Flat830":
                    seat_top_z = max(seat_top_z, w.z)

    length = max_v.y - min_v.y
    width = max_v.x - min_v.x
    height = max_v.z - min_v.z
    print(
        f"PASS1_DIMS => Length={length:.3f}m (<=2.032), Width={width:.3f}m (<=1.016), "
        f"Height={height:.3f}m (<=1.524), Wheelbase={WHEELBASE:.3f}m, "
        f"GroundClearance={min_chassis_z:.3f}m (~0.200), SeatHeight={seat_top_z:.3f}m (~0.830)"
    )


def main():
    clear_scene()
    mats = init_materials()
    build_frame(mats)
    build_suspension_and_wheels(mats)
    build_seat_and_handlebar(mats)
    setup_studio_and_cycles(mats)
    verify_pass1_bounds()


if __name__ == "__main__":
    main()
