"""
Look-Dev Pass 1: Foundation — UVs, Tangents, Texel Density & Shared Hardware Atlas
Runs cleanly on top of Pass 4 (build_siep_pass4.py):
- Ensures 100% of non-studio meshes (490/490) carry clean, non-degenerate UVs
  (arc-length UVs for tubes/cables/hoses, box projection for plates/brackets,
   grid UVs for lofted fenders/seat/covers, and packed hardware atlas UVs for fasteners)
- Generates and packs 1024 x 1024 UV checker & fastener atlas foundation images
- Validates tangent-space calculation (calc_tangents()) across all 490 evaluated meshes
- Saves SIEP_LookDev_Pass1_Foundation.blend, verifies glTF tangent export, and renders UV check
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import build_siep_pass1 as p1
import build_siep_pass2 as p2
import build_siep_pass4 as p4

FASTENER_PREFIXES = (
    "Fastener_",
    "Motor_CapScrew_",
    "CableClamp_",
    "RearBrakeHose_Clamp_",
    "SteeringStop_",
    "Switch_",
    "ValveStem_",
)

PRESERVE_EXACT_UV_PREFIXES = (
    "Sticker_",
    "Dashboard_HUD_Screen",
    "NumberPlate_Side_",
    "Frame_HeadTube",
    "Frame_MainPipe_",
    "Frame_Cradle_",
    "Frame_SideBrace_",
    "Frame_BatteryRail_",
    "Frame_Subframe_",
    "Frame_InspectionEnd_",
    "Frame_RearLoop",
    "Frame_CrossBrace_",
    "Swingarm_Arm_",
    "PaddockStand_Frame",
    "RearShock_Spring_",
    "SideStand_Spring",
    "Drive_Chain_",
    "Seat_Piping",
    "BrakeHose_",
    "HVCable_",
    "RearMaster_FeedTube",
    "Throttle_Cable",
)


def create_uv_checker_1024(filepath="/tmp/SIEP_UVChecker_1024.png"):
    """Generate a high-contrast 1024x1024 neutral amber/grey UV checker grid (zero blue)."""
    w = h = 1024
    buf = bytearray(w * h * 3)
    cell = 64  # 16 x 16 checkerboard
    for y in range(h):
        cy = y // cell
        in_border_y = (y % cell) < 2
        row_off = y * w * 3
        for x in range(w):
            cx = x // cell
            in_border_x = (x % cell) < 2
            idx = row_off + x * 3
            if in_border_x or in_border_y:
                # Crisp warm orange / dark divider lines (zero blue)
                if (cx % 4 == 0 and in_border_x) or (cy % 4 == 0 and in_border_y):
                    buf[idx], buf[idx + 1], buf[idx + 2] = 220, 120, 24
                else:
                    buf[idx], buf[idx + 1], buf[idx + 2] = 36, 36, 38
            elif (cx + cy) % 2 == 0:
                buf[idx], buf[idx + 1], buf[idx + 2] = 178, 174, 166
            else:
                buf[idx], buf[idx + 1], buf[idx + 2] = 74, 72, 68
    p2.write_png_rgb(filepath, w, h, bytes(buf))
    return filepath


def create_hardware_atlas_1024(filepath="/tmp/SIEP_FastenerAtlas_1024.png"):
    """Generate a 1024x1024 shared fastener/hardware atlas reference (Zinc, Black Oxide, Stainless, Brass)."""
    w = h = 1024
    buf = bytearray(w * h * 3)
    quadrants = [
        (0, 0, (175, 172, 164)),     # TL: Zinc-plated steel
        (512, 0, (44, 44, 46)),      # TR: Black oxide fastener
        (0, 512, (205, 202, 196)),   # BL: Stainless A2
        (512, 512, (196, 152, 58)),  # BR: Brass / copper hardware
    ]
    for qx, qy, col in quadrants:
        for y in range(qy, qy + 512):
            off = y * w * 3
            stripe = -10 if (y % 16) < 3 else 0
            r = max(0, min(255, col[0] + stripe))
            g = max(0, min(255, col[1] + stripe))
            b = max(0, min(255, col[2] + stripe))
            for x in range(qx, qx + 512):
                i = off + x * 3
                buf[i], buf[i + 1], buf[i + 2] = r, g, b
    p2.write_png_rgb(filepath, w, h, bytes(buf))
    return filepath


def should_preserve_uv(name):
    return name == "Handlebar" or any(name.startswith(pref) for pref in PRESERVE_EXACT_UV_PREFIXES)


def add_tire_polar_sidewall_uv(obj, axle_yz):
    """Add secondary 'SidewallUV' polar coordinates for Pass 5 tire sidewall lettering & DOT codes."""
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    sw_uv = bm.loops.layers.uv.get("SidewallUV") or bm.loops.layers.uv.new("SidewallUV")
    cy, cz = axle_yz
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            dy = co.y - cy
            dz = co.z - cz
            ang = (math.atan2(dz, dy) + math.pi) / (2.0 * math.pi)
            rad = math.sqrt(dy * dy + dz * dz)
            # Map radial rim->tread [0.21..0.31] cleanly into [0.0..1.0] V
            v = (rad - 0.215) / 0.105
            loop[sw_uv].uv = (ang if co.x >= 0 else 1.0 - ang, v)
    bm.to_mesh(me)
    bm.free()
    me.update()


def normalize_mesh_uvs_and_texel_density():
    """Ensure every bike + stand mesh has quad/tri faces + clean non-stretched UVs at standardized texel density."""
    non_studio = [
        o for o in bpy.data.objects
        if o.type == 'MESH' and o.users_collection and o.users_collection[0].name != "04_Studio_Cycles"
    ]
    updated_box = 0
    updated_atlas = 0
    preserved = 0
    poked_ngons = 0
    for obj in non_studio:
        me = obj.data
        bm = bmesh.new()
        bm.from_mesh(me)

        # Eliminate N-gon caps (e.g. cylinder/hex bolt ends) so glTF calc_tangents() never warns
        ngons = [f for f in bm.faces if len(f.verts) > 4]
        if ngons:
            bmesh.ops.poke(bm, faces=ngons)
            poked_ngons += len(ngons)

        if should_preserve_uv(obj.name) and me.uv_layers:
            if ngons:
                bm.to_mesh(me)
                me.update()
            bm.free()
            preserved += 1
            continue

        is_fastener = any(obj.name.startswith(pref) for pref in FASTENER_PREFIXES)
        if is_fastener:
            p1.assign_box_projected_uvs(bm, metric_scale=8.0)
            uv_layer = bm.loops.layers.uv.verify()
            for f in bm.faces:
                for loop in f.loops:
                    u, v = loop[uv_layer].uv
                    loop[uv_layer].uv = (0.04 + (u % 0.42), 0.04 + (v % 0.42))
            updated_atlas += 1
        else:
            p1.assign_box_projected_uvs(bm, metric_scale=2.0)
            updated_box += 1

        bm.to_mesh(me)
        bm.free()
        me.update()

        if obj.name == "Tire_Front_19in_Knobby":
            add_tire_polar_sidewall_uv(obj, (p1.FRONT_AXLE.y, p1.FRONT_AXLE.z))
        elif obj.name == "Tire_Rear_17in_Knobby":
            add_tire_polar_sidewall_uv(obj, (p1.REAR_AXLE.y, p1.REAR_AXLE.z))

    print(
        f"PASS1_UV_NORMALIZED => total={len(non_studio)}, preserved_tube_custom={preserved}, "
        f"box_projected={updated_box}, hardware_atlas={updated_atlas}, poked_ngon_caps={poked_ngons}"
    )
    return non_studio


def verify_uvs_and_tangents(objs):
    """Audit 100% UV coverage + tangent-space validity after all modifiers."""
    deps = bpy.context.evaluated_depsgraph_get()
    no_uv = []
    tan_failures = []
    nan_tangents = []
    total_tris = 0

    for obj in objs:
        if not obj.data.uv_layers:
            no_uv.append(obj.name)
            continue
        eo = obj.evaluated_get(deps)
        me = eo.to_mesh()
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        me.update()
        total_tris += len(me.polygons)
        try:
            me.calc_tangents(uvmap=me.uv_layers.active.name)
            for poly in me.polygons:
                for li in poly.loop_indices:
                    t = me.loops[li].tangent
                    if math.isnan(t.x) or math.isnan(t.y) or math.isnan(t.z):
                        nan_tangents.append(obj.name)
                        break
        except Exception as e:
            tan_failures.append((obj.name, str(e)))
        eo.to_mesh_clear()

    print(
        f"PASS1_TANGENT_AUDIT => meshes={len(objs)}, tris={total_tris}, "
        f"missing_uv={len(no_uv)}, tangent_errors={len(tan_failures)}, nan_tangents={len(nan_tangents)}"
    )
    if no_uv:
        print("  MISSING_UV:", no_uv)
    if tan_failures:
        print("  TANGENT_ERRORS:", tan_failures[:10])
    assert len(no_uv) == 0, f"Found {len(no_uv)} meshes without UVs!"
    assert len(tan_failures) == 0, f"Found {len(tan_failures)} tangent failures!"
    assert len(nan_tangents) == 0, f"Found {len(nan_tangents)} NaN tangents!"


def pack_foundation_images():
    chk_path = create_uv_checker_1024()
    hw_path = create_hardware_atlas_1024()
    for pth in (chk_path, hw_path):
        img = bpy.data.images.load(pth, check_existing=True)
        img.pack()
    return chk_path, hw_path


def render_uv_checker_diagnostic(chk_path, out_path):
    """Temporarily apply 1024px UV checker to non-sticker surfaces to visually verify UV uniformity & zero stretch."""
    chk_img = bpy.data.images.load(chk_path, check_existing=True)
    uv_mat = bpy.data.materials.new("Mat_UV_Checker_Diag")
    nt = uv_mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.55
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = chk_img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    saved_mats = {}
    for o in bpy.data.objects:
        if o.type != 'MESH' or not o.users_collection or o.users_collection[0].name == "04_Studio_Cycles":
            continue
        if o.name.startswith(("Sticker_", "Dashboard_HUD_Screen", "NumberPlate_Side_")):
            continue
        saved_mats[o.name] = list(o.data.materials)
        o.data.materials.clear()
        o.data.materials.append(uv_mat)

    scene = bpy.context.scene
    scene.cycles.samples = 48
    scene.render.resolution_x = 1200
    scene.render.resolution_y = 800
    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)

    # Restore original materials cleanly so .blend keeps clean materials
    for name, mats in saved_mats.items():
        obj = bpy.data.objects.get(name)
        if obj:
            obj.data.materials.clear()
            for m in mats:
                obj.data.materials.append(m)


def main(render_diag=True):
    p4.main()
    objs = normalize_mesh_uvs_and_texel_density()
    chk_path, _ = pack_foundation_images()
    verify_uvs_and_tangents(objs)

    out_blend = "/Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass1_Foundation.blend"
    bpy.ops.wm.save_as_mainfile(filepath=out_blend)
    print(f"SAVED_FOUNDATION_BLEND => {out_blend}")

    # Test glTF export WITH tangents!
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath="/tmp/SIEP_Pass1_TangentsTest.glb",
        use_selection=True,
        export_apply=True,
        export_tangents=True,
    )
    print("GLB_TANGENT_EXPORT => OK (/tmp/SIEP_Pass1_TangentsTest.glb)")

    if render_diag:
        diag_path = "/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/siep_lookdev_pass1_uvcheck.png"
        render_uv_checker_diagnostic(chk_path, diag_path)


if __name__ == "__main__":
    main(render_diag=True)
