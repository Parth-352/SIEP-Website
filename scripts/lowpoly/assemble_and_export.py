"""
Riders Bay Smart Scrambler E-Bike (SIEP Season 7.0) — Scene Assembly, Verification, GLB Export & Studio Previews
Blender 5.2.2 LTS | Units: 1 BU = 1 m | +Y Forward | Z = 0 Ground Plane
"""

import json
import math
import os
import struct
import sys
import bpy
import bmesh
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import lp_utils as lp
from build_core_parts import build_all_core_parts
from build_rolling_body import build_all_rolling_body_parts

BLEND_OUT_PATH = "/Users/parth/Desktop/Blender Projects/LowPoly_Smart_Scrambler.blend"
GLB_OUT_PATH = "/Users/parth/Desktop/Technical Projects/SIEP Website/web/public/lowpoly_scrambler.glb"
SCRATCH_DIR = "/Users/parth/.gemini/antigravity/brain/55db01be-1de8-44a6-9431-ec7bde2161db/scratch"
PREVIEW_ASSEMBLED_PATH = os.path.join(SCRATCH_DIR, "preview_assembled.png")
PREVIEW_EXPLODED_PATH = os.path.join(SCRATCH_DIR, "preview_exploded.png")


# ==============================================================================
# GEOMETRY & METADATA VERIFICATION
# ==============================================================================
def verify_bike_scene(bike_objs):
    """Verify scale (1,1,1), outward normals, custom properties, mesh count >= 75, tri budget 25k-45k."""
    mesh_objs = [o for o in bike_objs if o.type == 'MESH']
    assert len(mesh_objs) >= 75, f"Expected >= 75 mesh objects, got {len(mesh_objs)}"

    depsgraph = bpy.context.evaluated_depsgraph_get()
    total_tris = 0
    bad_normals = []
    tire_min_z = {}

    for obj in mesh_objs:
        scale_t = tuple(round(s, 4) for s in obj.scale)
        assert scale_t == (1.0, 1.0, 1.0), f"Unapplied scale on {obj.name}: {scale_t}"

        for key in ("part_id", "subsystem", "title", "spec", "explode_vec"):
            assert key in obj, f"Missing custom property '{key}' on {obj.name}"
        ev = list(obj["explode_vec"])
        assert len(ev) == 3, f"Invalid explode_vec on {obj.name}: {ev}"

        # Verify outward normals via signed volume of raw mesh
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        vol = bm.calc_volume(signed=True)
        if vol < -1e-6:
            bad_normals.append((obj.name, vol))
        bm.free()

        eval_obj = obj.evaluated_get(depsgraph)
        emesh = eval_obj.to_mesh()
        emesh.calc_loop_triangles()
        total_tris += len(emesh.loop_triangles)
        if obj.name in ("Wheel_Front_Tire", "Wheel_Rear_Tire"):
            tire_min_z[obj.name] = min(v.co.z for v in emesh.vertices)
        eval_obj.to_mesh_clear()

    assert not bad_normals, f"Negative signed volume (inward normals) detected: {bad_normals}"
    assert 25000 <= total_tris <= 45000, f"Total triangles {total_tris} outside 25,000-45,000 target"

    return len(mesh_objs), total_tris, tire_min_z


def inspect_glb_chunk(glb_path):
    """Read glTF JSON header from exported GLB to verify node/mesh/extras counts."""
    with open(glb_path, "rb") as f:
        magic, version, length = struct.unpack("<III", f.read(12))
        assert magic == 0x46546C67, "Invalid GLB magic header"
        chunk_len, chunk_type = struct.unpack("<II", f.read(8))
        assert chunk_type == 0x4E4F534A, "First GLB chunk is not JSON"
        gltf = json.loads(f.read(chunk_len).decode("utf-8"))

    nodes = gltf.get("nodes", [])
    meshes = gltf.get("meshes", [])
    extras_ok = sum(1 for n in nodes if isinstance(n.get("extras"), dict) and "part_id" in n["extras"])
    return len(nodes), len(meshes), extras_ok


# ==============================================================================
# STUDIO LIGHTING, FLOOR & CAMERA
# ==============================================================================
def _point_object_at(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()


def setup_studio_lighting_and_camera():
    """Set up neutral light-studio 3-point lighting, matte floor, and 3/4 camera."""
    scene = bpy.context.scene
    col = lp.get_or_create_collection("99_Studio")

    # Neutral light studio world background matching #f5f8fc web backdrop
    world = bpy.data.worlds.new("Studio_World")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    bg = nt.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.91, 0.935, 0.97, 1.0)
        bg.inputs["Strength"].default_value = 0.85

    # Matte light studio floor at Z = 0.0
    bm_fl = bmesh.new()
    bmesh.ops.create_grid(bm_fl, x_segments=1, y_segments=1, size=8.0)
    fl_mesh = bpy.data.meshes.new("Studio_Floor_Mesh")
    bm_fl.to_mesh(fl_mesh)
    bm_fl.free()
    fl_obj = bpy.data.objects.new("Studio_Floor", fl_mesh)
    col.objects.link(fl_obj)
    fl_mat = bpy.data.materials.new("Mat_Studio_Floor")
    fl_mat.use_nodes = True
    bsdf = fl_mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.90, 0.925, 0.96, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.72
        bsdf.inputs["Metallic"].default_value = 0.0
    fl_obj.data.materials.append(fl_mat)

    # 3-Point Studio Area Lights
    lights = [
        ("Studio_KeyLight", (2.8, 2.4, 2.8), (0.0, 0.05, 0.55), 320.0, 2.4, (1.0, 0.98, 0.95)),
        ("Studio_FillLight", (-2.6, 1.8, 1.8), (0.0, 0.0, 0.55), 140.0, 3.0, (0.90, 0.95, 1.0)),
        ("Studio_RimLight", (-1.8, -2.8, 2.3), (0.0, 0.0, 0.60), 220.0, 1.8, (1.0, 0.99, 0.98)),
    ]
    for lname, loc, tgt, energy, size, color in lights:
        ldata = bpy.data.lights.new(name=lname, type='AREA')
        ldata.energy = energy
        ldata.size = size
        ldata.color = color
        lobj = bpy.data.objects.new(lname, ldata)
        lobj.location = Vector(loc)
        col.objects.link(lobj)
        _point_object_at(lobj, tgt)

    # Camera
    cam_data = bpy.data.cameras.new("Studio_Camera")
    cam_data.lens = 45.0
    cam_data.clip_start = 0.05
    cam_data.clip_end = 50.0
    cam_obj = bpy.data.objects.new("Studio_Camera", cam_data)
    cam_obj.location = Vector((2.58, 2.24, 1.18))
    col.objects.link(cam_obj)
    _point_object_at(cam_obj, (0.0, 0.02, 0.58))
    scene.camera = cam_obj

    # Cycles CPU render settings (headless safe + OpenImageDenoise)
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 40
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 800
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'

    return cam_obj


# ==============================================================================
# MAIN PIPELINE
# ==============================================================================
def main():
    lp.clear_scene()
    mats = lp.init_materials()

    core_objs = build_all_core_parts(mats)
    body_objs = build_all_rolling_body_parts(mats)
    bike_objs = core_objs + body_objs

    mesh_count, total_tris, tire_min_z = verify_bike_scene(bike_objs)
    print(f"VERIFY_OK: meshes={mesh_count}, total_tris={total_tris}, tire_min_z={tire_min_z}")

    # Export clean UNMERGED GLB BEFORE adding studio camera/lights/floor
    os.makedirs(os.path.dirname(GLB_OUT_PATH), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT_PATH,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_extras=True,
        export_materials='EXPORT',
        export_image_format='AUTO',
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    glb_bytes = os.path.getsize(GLB_OUT_PATH)
    nodes_n, meshes_n, extras_n = inspect_glb_chunk(GLB_OUT_PATH)
    print(
        f"GLB_EXPORT_OK: path={GLB_OUT_PATH}, size_kb={glb_bytes / 1024.0:.1f} KB "
        f"({glb_bytes / (1024.0 * 1024.0):.3f} MB), nodes={nodes_n}, meshes={meshes_n}, extras={extras_n}"
    )

    # Set up studio lighting & camera, then save assembled .blend
    cam_obj = setup_studio_lighting_and_camera()
    os.makedirs(os.path.dirname(BLEND_OUT_PATH), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT_PATH)
    print(f"BLEND_SAVED: {BLEND_OUT_PATH}")

    # Render 1: Assembled 3/4 front-right preview
    os.makedirs(SCRATCH_DIR, exist_ok=True)
    bpy.context.scene.render.filepath = PREVIEW_ASSEMBLED_PATH
    bpy.ops.render.render(write_still=True)
    print(f"RENDER_ASSEMBLED_OK: {PREVIEW_ASSEMBLED_PATH}")

    # Render 2: Exploded 3/4 view (convert glTF Y-up explode_vec -> Blender Z-up)
    for obj in bike_objs:
        ev = obj["explode_vec"]
        offset_blender = Vector((float(ev[0]), -float(ev[2]), float(ev[1])))
        obj.location = offset_blender

    cam_obj.data.lens = 38.0
    cam_obj.location = Vector((3.35, 3.00, 1.56))
    _point_object_at(cam_obj, (0.0, 0.0, 0.68))
    bpy.context.scene.render.filepath = PREVIEW_EXPLODED_PATH
    bpy.ops.render.render(write_still=True)
    print(f"RENDER_EXPLODED_OK: {PREVIEW_EXPLODED_PATH}")


if __name__ == "__main__":
    main()
