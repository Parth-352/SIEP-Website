"""
Fix rear & front sprocket + 520 chain alignment (eliminates Catmull-Rom spline overshoot,
aligns 520 chain rollers cleanly on pitch radius R=0.175 & R=0.034 with co-planar rear sprocket spider
and face-aligned 520 plate/roller UVs) in both Pass 4 and Pass 5 Look-Dev blends.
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


def remove_obj(name):
    o = bpy.data.objects.get(name)
    if o:
        m = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if m and m.users == 0:
            bpy.data.meshes.remove(m)


def poke_ngons(obj):
    if obj.type != 'MESH':
        return
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    ng = [f for f in bm.faces if len(f.verts) > 4]
    if ng:
        bmesh.ops.poke(bm, faces=ng)
    bm.to_mesh(obj.data)
    bm.free()


def patch_blend(filepath):
    bpy.ops.wm.open_mainfile(filepath=filepath)
    mats = {m.name: m for m in bpy.data.materials}
    col = bpy.data.collections.get("03_Powertrain_ChainDrive") or bpy.context.scene.collection

    prev_mat = {o.name: o.data.materials[0] for o in bpy.data.objects if o.type == 'MESH' and o.data.materials}

    for n in [
        "Drive_Sprocket_15T", "Drive_Sprocket_75T", "Drive_Sprocket_RearCarrier",
        "Drive_Chain_520", "ChainTensioner_Arm", "ChainTensioner_Roller",
    ] + [f"Drive_Sprocket_Spider_{i}" for i in range(1, 6)] + [f"Fastener_SprocketRing_{i}" for i in range(1, 6)]:
        remove_obj(n)

    chain_x = -0.092
    sprocket_f_y, sprocket_f_z = -0.168, 0.328
    r_front, r_rear = 0.034, 0.175

    s15 = p2.make_toothed_sprocket("Drive_Sprocket_15T", chain_x, (sprocket_f_y, sprocket_f_z), r_front, 15, 0.006, col, mats["Mat_Sprocket_HardSteel"], hole_r=0.015)
    s75 = p2.make_toothed_sprocket("Drive_Sprocket_75T", chain_x, (p1.REAR_AXLE.y, p1.REAR_AXLE.z), r_rear, 75, 0.006, col, mats["Mat_Sprocket_HardSteel"], hole_r=r_rear - 0.027)
    rc = p1.make_quad_cyl("Drive_Sprocket_RearCarrier", (-0.063, p1.REAR_AXLE.y, p1.REAR_AXLE.z), (chain_x + 0.003, p1.REAR_AXLE.y, p1.REAR_AXLE.z), 0.072, col, prev_mat.get("Drive_Sprocket_RearCarrier", mats["Mat_Alloy_Machined"]), 28)
    for o in (s15, s75, rc):
        poke_ngons(o)

    for idx_s in range(5):
        ang_s = math.radians(idx_s * 72)
        p_in = (chain_x + 0.002, p1.REAR_AXLE.y + math.cos(ang_s) * 0.064, p1.REAR_AXLE.z + math.sin(ang_s) * 0.064)
        p_out = (chain_x + 0.002, p1.REAR_AXLE.y + math.cos(ang_s) * (r_rear - 0.020), p1.REAR_AXLE.z + math.sin(ang_s) * (r_rear - 0.020))
        sp = p1.make_quad_cyl(f"Drive_Sprocket_Spider_{idx_s+1}", p_in, p_out, 0.0065, col, mats["Mat_Sprocket_HardSteel"], 12)
        b_y = p1.REAR_AXLE.y + math.cos(ang_s) * (r_rear - 0.021)
        b_z = p1.REAR_AXLE.z + math.sin(ang_s) * (r_rear - 0.021)
        rb = p1.make_hex_bolt_nut(f"Fastener_SprocketRing_{idx_s+1}", (chain_x, b_y, b_z), (1, 0, 0), 0.010, col, prev_mat.get(f"Fastener_SprocketRing_{idx_s+1}", mats["Mat_Bolt_BlackOxide"]), r=0.0032)
        poke_ngons(sp)
        poke_ngons(rb)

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
        rad_out = tang.cross(Vector((1.0, 0.0, 0.0))).normalized()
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
    p1.attach_obj(ch_obj, col, mats["Mat_Chain_520"])

    # Lower chain tensioner tangent cleanly below straight bottom span
    t_bot = (-0.382 - p_bot_f.y) / (p_bot_r.y - p_bot_f.y)
    z_bot_chain = p_bot_f.z + t_bot * (p_bot_r.z - p_bot_f.z)
    roller_z = z_bot_chain - 0.0074 - 0.017 - 0.0003  # Kiss cleanly 0.3mm tangent below bottom chain run!
    ta = p1.make_quad_cyl("ChainTensioner_Arm", (-0.112, -0.340, 0.285), (-0.106, -0.382, roller_z), 0.006, col, mats["Mat_Gunmetal"], 12)
    tr = p1.make_quad_cyl("ChainTensioner_Roller", (chain_x - 0.008, -0.382, roller_z), (chain_x + 0.008, -0.382, roller_z), 0.017, col, mats["Mat_NylonBlack"], 20)
    poke_ngons(ta)
    poke_ngons(tr)

    # Measure concentric rear & front wrap radii
    rch = [math.hypot((ch_obj.matrix_world @ v.co).y - p1.REAR_AXLE.y, (ch_obj.matrix_world @ v.co).z - p1.REAR_AXLE.z) for v in ch_obj.data.vertices if (ch_obj.matrix_world @ v.co).y < -0.65]
    fch = [math.hypot((ch_obj.matrix_world @ v.co).y - sprocket_f_y, (ch_obj.matrix_world @ v.co).z - sprocket_f_z) for v in ch_obj.data.vertices if (ch_obj.matrix_world @ v.co).y > -0.158]

    deps = bpy.context.evaluated_depsgraph_get()
    def ov_count(n1, n2):
        o1, o2 = bpy.data.objects[n1], bpy.data.objects[n2]
        bm1, bm2 = bmesh.new(), bmesh.new()
        bm1.from_object(o1, deps); bm1.transform(o1.matrix_world)
        bm2.from_object(o2, deps); bm2.transform(o2.matrix_world)
        h = BVHTree.FromBMesh(bm1).overlap(BVHTree.FromBMesh(bm2))
        bm1.free(); bm2.free()
        return len(h)

    bad = [(a, b, ov_count(a, b)) for a, b in [
        ("Drive_Chain_520", "Fastener_SprocketRing_2"),
        ("Drive_Chain_520", "Fastener_SprocketRing_5"),
        ("Drive_Chain_520", "Drive_Sprocket_Spider_2"),
        ("Drive_Chain_520", "Drive_Sprocket_Spider_5"),
        ("Drive_Chain_520", "ChainTensioner_Roller"),
        ("Drive_Chain_520", "ScatterShield_Chain"),
        ("ScatterShield_Chain", "Tire_Rear_17in_Knobby"),
    ]]
    print(f"CHAIN_SPROCKET_ALIGN_AUDIT ({os.path.basename(filepath)}) => rear_R=[{min(rch):.4f},{max(rch):.4f}], front_R=[{min(fch):.4f},{max(fch):.4f}], overlaps={[x for x in bad if x[2]>0]}")
    bpy.ops.wm.save_as_mainfile(filepath=filepath)


def main():
    patch_blend("/Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass4_Drivetrain.blend")
    patch_blend("/Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass5_RubberSeat.blend")

    # Render side + rear 3/4 alignment close-ups on Pass 5 blend
    scene = bpy.context.scene
    cam = scene.camera
    cam.data.dof.use_dof = False
    scene.cycles.samples = 64
    scene.render.resolution_x = 1200
    scene.render.resolution_y = 850
    for fn, loc, tgt in [
        ("check_rearsprocket_side.png", Vector((-0.82, -0.70, 0.30)), Vector((-0.09, -0.71, 0.30))),
        ("check_rearsprocket_34.png", Vector((-0.55, -1.25, 0.44)), Vector((-0.09, -0.70, 0.30))),
    ]:
        cam.location = loc
        cam.rotation_euler = (tgt - loc).normalized().to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = f"/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/{fn}"
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
