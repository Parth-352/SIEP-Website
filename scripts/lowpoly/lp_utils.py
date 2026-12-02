"""
Riders Bay Smart Scrambler E-Bike (SIEP Season 7.0) — Low-Poly 3D Pipeline Utilities
Blender 5.2.2 LTS compatible | Units: 1 BU = 1 m | +Y Forward | Z=0 Ground Plane
"""

import math
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

# ==============================================================================
# SHARED ENGINEERING CONSTANTS (METERS, BLENDER Z-UP, +Y FORWARD)
# ==============================================================================
WHEELBASE = 1.400
FRONT_Y = 0.700
REAR_Y = -0.700

FRONT_TIRE_R = 0.308
REAR_TIRE_R = 0.305
FRONT_RIM_R = 0.2413         # 19-inch front rim
REAR_RIM_R = 0.2159          # 17-inch rear rim
FRONT_TIRE_W = 0.110
REAR_TIRE_W = 0.148

FRONT_AXLE = Vector((0.0, FRONT_Y, FRONT_TIRE_R))
REAR_AXLE = Vector((0.0, REAR_Y, REAR_TIRE_R))
SWINGARM_PIVOT = Vector((0.0, -0.200, 0.315))

RAKE_DEG = 27.0
RAKE_RAD = math.radians(RAKE_DEG)
FORK_UP = Vector((0.0, -math.sin(RAKE_RAD), math.cos(RAKE_RAD))).normalized()
FORK_FWD = Vector((0.0, math.cos(RAKE_RAD), math.sin(RAKE_RAD))).normalized()

FRAME_X = 0.128
MAIN_TUBE_R = 0.016          # 32 mm OD seamless 4130 chromoly main/cradle tubes
SUB_TUBE_R = 0.0125          # 25 mm OD rear subframe & cross-brace tubes
GROUND_CLEARANCE = 0.180
SEAT_HEIGHT = 0.820

CHAIN_X = -0.092             # Left-side 520 drive chain plane
ROTOR_X = 0.070              # Right-side hydraulic brake rotor plane
FORK_HALF_W = 0.098          # USD fork stanchion centerline X = +-0.098 m

HEAD_OFFSET_FWD = -0.036     # Triple-clamp offset behind fork stanchions
HEAD_BOT = FRONT_AXLE + FORK_UP * 0.540 + FORK_FWD * HEAD_OFFSET_FWD
HEAD_TOP = FRONT_AXLE + FORK_UP * 0.770 + FORK_FWD * HEAD_OFFSET_FWD

MATERIAL_NAMES = (
    "Mat_Frame_Charcoal",
    "Mat_Anodized_Orange",
    "Mat_Paint_Orange",
    "Mat_Titanium_Monocoque",
    "Mat_Fork_Gold",
    "Mat_CNC_Gunmetal",
    "Mat_Chrome_Slider",
    "Mat_Tire_MatteRubber",
    "Mat_Seat_Leather",
    "Mat_PCB_Emerald",
    "Mat_Copper_Fuse",
    "Mat_Glass_Smoked",
    "Mat_Emissive_Cyan",
    "Mat_Emissive_Halo",
    "Mat_Emissive_Red",
    "Mat_Emissive_Amber",
)


# ==============================================================================
# SCENE & COLLECTION HELPERS
# ==============================================================================
def clear_scene():
    """Reset scene to an empty metric workspace (1 BU = 1 m)."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0


def get_or_create_collection(name, parent=None):
    """Fetch existing collection by name or create and link it."""
    col = bpy.data.collections.get(name)
    if col is None:
        col = bpy.data.collections.new(name)
        target = parent if parent is not None else bpy.context.scene.collection
        target.children.link(col)
    return col


def apply_smooth_sharp(obj, angle_deg=35.0):
    """
    Blender 5.2+ smooth-low-poly shading without removed mesh.use_auto_smooth.
    Applies smooth polygon shading + EdgeSplit modifier so export_apply=True
    bakes crisp machined edges and smooth curved surfaces into glTF normals.
    """
    if obj.type != 'MESH':
        return obj
    mesh = obj.data
    if mesh.polygons:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
        mesh.update()

    es = obj.modifiers.get("EdgeSplit")
    if es is None:
        es = obj.modifiers.new("EdgeSplit", 'EDGE_SPLIT')
    es.split_angle = math.radians(angle_deg)
    es.use_edge_angle = True
    es.use_edge_sharp = True

    obj.scale = (1.0, 1.0, 1.0)
    return obj


def _assign_box_uvs(bm, scale=2.0):
    """Assign distortion-free dominant-axis metric UVs directly in bmesh."""
    uv_layer = bm.loops.layers.uv.verify()
    bm.normal_update()
    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = loop.vert.co
            if ax >= ay and ax >= az:
                u, v = co.y * scale, co.z * scale
            elif ay >= ax and ay >= az:
                u, v = co.x * scale, co.z * scale
            else:
                u, v = co.x * scale, co.y * scale
            loop[uv_layer].uv = (u, v)


def finalize_bmesh_object(bm, name, collection, mat=None, smooth_angle=35.0):
    """Recalculate outward normals, generate UVs, attach to collection, apply shading."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    _assign_box_uvs(bm, scale=2.0)

    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)

    if mat is not None:
        if len(obj.data.materials):
            obj.data.materials[0] = mat
        else:
            obj.data.materials.append(mat)

    apply_smooth_sharp(obj, angle_deg=smooth_angle)
    return obj


# ==============================================================================
# METADATA TAGGING (GLTF EXTRAS)
# ==============================================================================
def tag_part(obj, part_id, subsystem, explode_blender, title, spec):
    """
    Tag a Blender object with glTF extras metadata for the interactive 3D twin.
    Converts explode_blender (Blender Z-up) -> glTF Y-up [x, z, -y].
    """
    obj["part_id"] = str(part_id)
    obj["subsystem"] = str(subsystem)
    obj["title"] = str(title)
    obj["spec"] = str(spec)
    obj["explode_vec"] = [
        round(float(explode_blender[0]), 5),
        round(float(explode_blender[2]), 5),
        round(float(-explode_blender[1]), 5),
    ]
    return obj


# ==============================================================================
# SHARED PBR MATERIALS PALETTE
# ==============================================================================
def _make_pbr_mat(
    name,
    base_color,
    metallic=0.0,
    roughness=0.45,
    coat=0.0,
    emission_color=None,
    emission_strength=0.0,
    alpha=1.0,
):
    existing = bpy.data.materials.get(name)
    if existing is not None:
        return existing

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf is None:
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")

    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    if emission_color is not None and emission_strength > 0.0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission_color, 1.0)
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = emission_strength

    return mat


def init_materials():
    """Create (or return existing) shared 16-material PBR palette keyed by exact name."""
    return {
        "Mat_Frame_Charcoal": _make_pbr_mat(
            "Mat_Frame_Charcoal", (0.055, 0.058, 0.064), metallic=0.35, roughness=0.42
        ),
        "Mat_Anodized_Orange": _make_pbr_mat(
            "Mat_Anodized_Orange", (0.90, 0.28, 0.03), metallic=0.85, roughness=0.25
        ),
        "Mat_Paint_Orange": _make_pbr_mat(
            "Mat_Paint_Orange", (0.94, 0.30, 0.02), metallic=0.14, roughness=0.22, coat=0.65
        ),
        "Mat_Titanium_Monocoque": _make_pbr_mat(
            "Mat_Titanium_Monocoque", (0.50, 0.51, 0.53), metallic=0.88, roughness=0.28
        ),
        "Mat_Fork_Gold": _make_pbr_mat(
            "Mat_Fork_Gold", (0.86, 0.58, 0.14), metallic=0.94, roughness=0.22
        ),
        "Mat_CNC_Gunmetal": _make_pbr_mat(
            "Mat_CNC_Gunmetal", (0.14, 0.145, 0.16), metallic=0.85, roughness=0.28
        ),
        "Mat_Chrome_Slider": _make_pbr_mat(
            "Mat_Chrome_Slider", (0.88, 0.88, 0.90), metallic=1.0, roughness=0.08
        ),
        "Mat_Tire_MatteRubber": _make_pbr_mat(
            "Mat_Tire_MatteRubber", (0.035, 0.035, 0.038), metallic=0.0, roughness=0.78
        ),
        "Mat_Seat_Leather": _make_pbr_mat(
            "Mat_Seat_Leather", (0.16, 0.095, 0.055), metallic=0.0, roughness=0.54
        ),
        "Mat_PCB_Emerald": _make_pbr_mat(
            "Mat_PCB_Emerald", (0.02, 0.32, 0.14), metallic=0.15, roughness=0.32, coat=0.30
        ),
        "Mat_Copper_Fuse": _make_pbr_mat(
            "Mat_Copper_Fuse", (0.85, 0.42, 0.18), metallic=0.98, roughness=0.20
        ),
        "Mat_Glass_Smoked": _make_pbr_mat(
            "Mat_Glass_Smoked", (0.06, 0.07, 0.08), metallic=0.05, roughness=0.10, coat=0.5, alpha=0.55
        ),
        "Mat_Emissive_Cyan": _make_pbr_mat(
            "Mat_Emissive_Cyan", (0.04, 0.78, 0.95), metallic=0.0, roughness=0.20,
            emission_color=(0.05, 0.85, 1.0), emission_strength=4.5
        ),
        "Mat_Emissive_Halo": _make_pbr_mat(
            "Mat_Emissive_Halo", (0.98, 0.96, 0.90), metallic=0.0, roughness=0.15,
            emission_color=(1.0, 0.95, 0.85), emission_strength=5.0
        ),
        "Mat_Emissive_Red": _make_pbr_mat(
            "Mat_Emissive_Red", (0.90, 0.04, 0.03), metallic=0.0, roughness=0.22,
            emission_color=(1.0, 0.06, 0.03), emission_strength=3.5
        ),
        "Mat_Emissive_Amber": _make_pbr_mat(
            "Mat_Emissive_Amber", (0.95, 0.45, 0.02), metallic=0.0, roughness=0.22,
            emission_color=(1.0, 0.52, 0.02), emission_strength=3.5
        ),
    }


# ==============================================================================
# LOW-POLY GEOMETRY BUILDERS (BMESH-NATIVE, SCALE=(1,1,1), OUTWARD NORMALS)
# ==============================================================================
def _catmull_rom(pts, samples_per_seg=4, closed=False):
    vpts = [Vector(p) for p in pts]
    if len(vpts) < 2:
        return vpts
    if samples_per_seg <= 1:
        return vpts
    if len(vpts) == 2 and not closed:
        return [vpts[0].lerp(vpts[1], i / samples_per_seg) for i in range(samples_per_seg + 1)]

    if closed:
        n_pts = len(vpts)
        res = []
        for i in range(n_pts):
            p0 = vpts[(i - 1) % n_pts]
            p1 = vpts[i]
            p2 = vpts[(i + 1) % n_pts]
            p3 = vpts[(i + 2) % n_pts]
            for s in range(samples_per_seg):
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


def _parallel_transport_frames(pts, closed=False):
    n_pts = len(pts)
    tangents = []
    for i in range(n_pts):
        if closed:
            t = pts[(i + 1) % n_pts] - pts[(i - 1) % n_pts]
        elif i == 0:
            t = pts[1] - pts[0]
        elif i == n_pts - 1:
            t = pts[-1] - pts[-2]
        else:
            t = pts[i + 1] - pts[i - 1]
        if t.length < 1e-8:
            t = Vector((0.0, 1.0, 0.0))
        tangents.append(t.normalized())

    t0 = tangents[0]
    ref = Vector((1.0, 0.0, 0.0)) if abs(t0.x) < 0.85 else Vector((0.0, 0.0, 1.0))
    n = t0.cross(ref).normalized()
    b = t0.cross(n).normalized()
    frames = [(n, b)]
    for i in range(1, n_pts):
        prev_t, cur_t = tangents[i - 1], tangents[i]
        rot_axis = prev_t.cross(cur_t)
        if rot_axis.length > 1e-6:
            ang = prev_t.angle(cur_t)
            q = Matrix.Rotation(ang, 3, rot_axis.normalized())
            n = (q @ n).normalized()
            b = cur_t.cross(n).normalized()
        frames.append((n, b))
    return frames


def append_tube_to_bmesh(
    bm,
    points,
    radius,
    segs=12,
    samples_per_seg=4,
    cap_ends=True,
    closed=False,
    radii=None,
):
    """Append a swept circular tube along `points` into an existing bmesh."""
    pts = _catmull_rom(points, samples_per_seg=samples_per_seg, closed=closed)
    if len(pts) < 2:
        return
    frames = _parallel_transport_frames(pts, closed=closed)

    rings = []
    n_pts = len(pts)
    for idx, (p, (n, b)) in enumerate(zip(pts, frames)):
        if radii is not None and len(radii) == len(points):
            t = idx / max(1, n_pts - 1)
            fi = t * (len(radii) - 1)
            i0 = min(int(fi), len(radii) - 1)
            i1 = min(i0 + 1, len(radii) - 1)
            r_cur = radii[i0] + (radii[i1] - radii[i0]) * (fi - i0)
        else:
            r_cur = radius

        ring = []
        for s in range(segs):
            ang = (s / segs) * 2.0 * math.pi
            offset = (n * math.cos(ang) + b * math.sin(ang)) * r_cur
            ring.append(bm.verts.new(p + offset))
        rings.append(ring)

    ring_count = n_pts if closed else n_pts - 1
    for r in range(ring_count):
        rn = (r + 1) % n_pts
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((rings[r][s], rings[r][sn], rings[rn][sn], rings[rn][s]))

    if cap_ends and not closed:
        f_start = bm.faces.new(list(reversed(rings[0])))
        f_end = bm.faces.new(rings[-1])
        for e in f_start.edges:
            e.smooth = False
        for e in f_end.edges:
            e.smooth = False


def create_tube_chain(
    name,
    points,
    radius,
    collection,
    mat=None,
    segs=12,
    samples_per_seg=4,
    cap_ends=True,
    closed=False,
    smooth_angle=35.0,
    radii=None,
):
    """Build a single-object swept tube along `points` (Catmull-Rom smoothed if samples_per_seg>1)."""
    bm = bmesh.new()
    append_tube_to_bmesh(
        bm,
        points,
        radius=radius,
        segs=segs,
        samples_per_seg=samples_per_seg,
        cap_ends=cap_ends,
        closed=closed,
        radii=radii,
    )
    return finalize_bmesh_object(bm, name, collection, mat=mat, smooth_angle=smooth_angle)


def append_chamfer_box_to_bmesh(bm, center, size, rotation=(0.0, 0.0, 0.0), chamfer=0.004):
    """Append a chamfered box in world coordinates into an existing bmesh."""
    sx, sy, sz = float(size[0]), float(size[1]), float(size[2])
    ret = bmesh.ops.create_cube(bm, size=1.0)
    verts = ret["verts"]
    for v in verts:
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz

    if chamfer > 0.0:
        max_c = min(sx, sy, sz) * 0.42
        c_val = min(float(chamfer), max_c)
        if c_val > 1e-5:
            vert_set = set(verts)
            box_edges = [e for e in bm.edges if e.verts[0] in vert_set and e.verts[1] in vert_set]
            bev = bmesh.ops.bevel(
                bm,
                geom=box_edges,
                offset=c_val,
                offset_type='OFFSET',
                segments=1,
                profile=0.5,
                affect='EDGES',
                clamp_overlap=True,
            )
            verts = [v for v in (set(verts) | set(bev.get("verts", []))) if v.is_valid]

    xform = Matrix.Translation(Vector(center)) @ Euler(rotation, 'XYZ').to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=xform, verts=verts)


def create_chamfer_box(
    name,
    center,
    size,
    collection,
    mat=None,
    rotation=(0.0, 0.0, 0.0),
    chamfer=0.004,
    smooth_angle=35.0,
):
    """Build a crisp chamfered low-poly box object with applied scale (1,1,1)."""
    bm = bmesh.new()
    append_chamfer_box_to_bmesh(bm, center, size, rotation=rotation, chamfer=chamfer)
    return finalize_bmesh_object(bm, name, collection, mat=mat, smooth_angle=smooth_angle)


def append_cylinder_to_bmesh(bm, p1, p2, radius, segs=14, chamfer=0.0, radius2=None):
    """Append a cylinder (or tapered frustum if radius2 is given) from p1 to p2 into bmesh."""
    v1, v2 = Vector(p1), Vector(p2)
    diff = v2 - v1
    length = diff.length
    if length < 1e-6:
        return
    r1 = float(radius)
    r2 = float(radius2) if radius2 is not None else r1
    mid = (v1 + v2) * 0.5
    rot_m = diff.normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4()
    xform = Matrix.Translation(mid) @ rot_m

    ret = bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=r1,
        radius2=r2,
        depth=length,
    )
    verts = ret["verts"]
    if chamfer > 0.0:
        c_val = min(float(chamfer), min(r1, r2) * 0.45, length * 0.35)
        if c_val > 1e-5:
            vert_set = set(verts)
            cap_edges = [
                e for e in bm.edges
                if e.verts[0] in vert_set and e.verts[1] in vert_set
                and abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-5
            ]
            if cap_edges:
                bev = bmesh.ops.bevel(
                    bm,
                    geom=cap_edges,
                    offset=c_val,
                    offset_type='OFFSET',
                    segments=1,
                    profile=0.5,
                    affect='EDGES',
                    clamp_overlap=True,
                )
                verts = [v for v in (set(verts) | set(bev.get("verts", []))) if v.is_valid]

    bmesh.ops.transform(bm, matrix=xform, verts=verts)


def create_cylinder(
    name,
    p1,
    p2,
    radius,
    collection,
    mat=None,
    segs=14,
    chamfer=0.0,
    smooth_angle=35.0,
    radius2=None,
):
    """Build a single-object cylinder/frustum between p1 and p2."""
    bm = bmesh.new()
    append_cylinder_to_bmesh(bm, p1, p2, radius=radius, segs=segs, chamfer=chamfer, radius2=radius2)
    return finalize_bmesh_object(bm, name, collection, mat=mat, smooth_angle=smooth_angle)


def create_sprocket(
    name,
    center_x,
    center_yz,
    pitch_r,
    teeth,
    thickness,
    collection,
    mat=None,
    hole_r=0.016,
    spoke_count=0,
    smooth_angle=35.0,
):
    """Build a toothed sprocket wheel in YZ plane at X = center_x with optional spoke hub."""
    cy, cz = float(center_yz[0]), float(center_yz[1])
    tooth_h = 0.0055
    r_root = pitch_r - tooth_h * 0.45
    r_tip = pitch_r + tooth_h * 0.55
    hx = thickness * 0.5

    bm = bmesh.new()
    steps = teeth * 4
    ring_inner_r = (r_root - 0.022) if spoke_count > 0 else hole_r

    front_outer, back_outer = [], []
    front_inner, back_inner = [], []
    for i in range(steps):
        ang = (i / steps) * 2.0 * math.pi
        phase = i % 4
        r = r_root if phase in (0, 3) else r_tip
        ca, sa = math.cos(ang), math.sin(ang)
        front_outer.append(bm.verts.new((center_x + hx, cy + ca * r, cz + sa * r)))
        back_outer.append(bm.verts.new((center_x - hx, cy + ca * r, cz + sa * r)))
        front_inner.append(bm.verts.new((center_x + hx, cy + ca * ring_inner_r, cz + sa * ring_inner_r)))
        back_inner.append(bm.verts.new((center_x - hx, cy + ca * ring_inner_r, cz + sa * ring_inner_r)))

    for i in range(steps):
        inext = (i + 1) % steps
        bm.faces.new((front_outer[i], front_outer[inext], back_outer[inext], back_outer[i]))
        bm.faces.new((back_inner[i], back_inner[inext], front_inner[inext], front_inner[i]))
        bm.faces.new((front_inner[i], front_inner[inext], front_outer[inext], front_outer[i]))
        bm.faces.new((back_outer[i], back_outer[inext], back_inner[inext], back_inner[i]))

    if spoke_count > 0:
        hub_r = hole_r + 0.020
        # Inner hub ring
        hub_segs = spoke_count * 4
        hf_out, hb_out, hf_in, hb_in = [], [], [], []
        for i in range(hub_segs):
            ang = (i / hub_segs) * 2.0 * math.pi
            ca, sa = math.cos(ang), math.sin(ang)
            hf_out.append(bm.verts.new((center_x + hx, cy + ca * hub_r, cz + sa * hub_r)))
            hb_out.append(bm.verts.new((center_x - hx, cy + ca * hub_r, cz + sa * hub_r)))
            hf_in.append(bm.verts.new((center_x + hx, cy + ca * hole_r, cz + sa * hole_r)))
            hb_in.append(bm.verts.new((center_x - hx, cy + ca * hole_r, cz + sa * hole_r)))
        for i in range(hub_segs):
            inext = (i + 1) % hub_segs
            bm.faces.new((hf_out[i], hf_out[inext], hb_out[inext], hb_out[i]))
            bm.faces.new((hb_in[i], hb_in[inext], hf_in[inext], hf_in[i]))
            bm.faces.new((hf_in[i], hf_in[inext], hf_out[inext], hf_out[i]))
            bm.faces.new((hb_out[i], hb_out[inext], hb_in[inext], hb_in[i]))

        # Radial spokes bridging hub_r to ring_inner_r
        for s in range(spoke_count):
            ang = (s / spoke_count) * 2.0 * math.pi
            rad = Vector((0.0, math.cos(ang), math.sin(ang)))
            tan = Vector((0.0, -math.sin(ang), math.cos(ang)))
            p_mid = Vector((center_x, cy, cz)) + rad * ((hub_r + ring_inner_r) * 0.5)
            spoke_len = (ring_inner_r - hub_r) + 0.008
            ret = bmesh.ops.create_cube(bm, size=1.0)
            for v in ret["verts"]:
                v.co = (
                    Vector((center_x, cy, cz))
                    + Vector((v.co.x * thickness * 0.9, 0.0, 0.0))
                    + rad * (v.co.z * spoke_len + (hub_r + ring_inner_r) * 0.5)
                    + tan * (v.co.y * 0.015)
                )

    return finalize_bmesh_object(bm, name, collection, mat=mat, smooth_angle=smooth_angle)


def append_loft_to_bmesh(bm, profiles, cap_ends=True, closed=False):
    """Skin quad rings across a list of closed 3D point loops (equal length per ring)."""
    if len(profiles) < 2:
        return
    n_ring = len(profiles[0])
    v_rings = [[bm.verts.new(Vector(p)) for p in prof] for prof in profiles]
    count = len(v_rings) if closed else len(v_rings) - 1
    for r in range(count):
        rn = (r + 1) % len(v_rings)
        for i in range(n_ring):
            inext = (i + 1) % n_ring
            bm.faces.new((v_rings[r][i], v_rings[r][inext], v_rings[rn][inext], v_rings[rn][i]))

    if cap_ends and not closed:
        f0 = bm.faces.new(list(reversed(v_rings[0])))
        f1 = bm.faces.new(v_rings[-1])
        for e in f0.edges:
            e.smooth = False
        for e in f1.edges:
            e.smooth = False


def create_loft_profiles(name, profiles, collection, mat=None, cap_ends=True, closed=False, smooth_angle=35.0):
    """Build a single-object lofted shell from cross-section vertex rings."""
    bm = bmesh.new()
    append_loft_to_bmesh(bm, profiles, cap_ends=cap_ends, closed=closed)
    return finalize_bmesh_object(bm, name, collection, mat=mat, smooth_angle=smooth_angle)


def create_coil_spring(
    name,
    p1,
    p2,
    coil_r,
    wire_r,
    turns,
    collection,
    mat=None,
    radial_segs=8,
    steps_per_turn=10,
    smooth_angle=35.0,
):
    """Build a helical coil spring between p1 and p2."""
    v1, v2 = Vector(p1), Vector(p2)
    axis = v2 - v1
    z_dir = axis.normalized()
    x_dir = z_dir.orthogonal().normalized()
    y_dir = z_dir.cross(x_dir).normalized()
    steps = max(8, int(turns * steps_per_turn))
    pts = []
    for i in range(steps + 1):
        t = i / steps
        ang = t * turns * 2.0 * math.pi
        pts.append(v1 + z_dir * (t * axis.length) + (x_dir * math.cos(ang) + y_dir * math.sin(ang)) * coil_r)
    return create_tube_chain(
        name,
        pts,
        radius=wire_r,
        collection=collection,
        mat=mat,
        segs=radial_segs,
        samples_per_seg=1,
        cap_ends=True,
        closed=False,
        smooth_angle=smooth_angle,
    )
