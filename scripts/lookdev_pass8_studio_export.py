"""
Look-Dev Pass 8: Studio Lighting, Final Posters & WebGL GLB Export
Loads /Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass7_UnifiedWear.blend and:
1. Sets up a clean neutral studio HDRI (0 blue cast), 3-point soft key / silhouette rim / low ground fill,
   matte dark ground contact shadow sweep, and AgX Medium High Contrast color management.
2. Saves /Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass8_Final.blend.
3. Renders desktop hero (1920x1080), left drivetrain beauty (1400x933), and mobile Chapter 00 poster (780x1040),
   copying the Chapter 00 fallback posters into web/public/images/.
4. Creates an in-memory glTF-clean WebGL export pass (syncing calibrated PBR scalar values on procedural
   nodes while preserving all packed Image Textures), removes Studio objects, and exports Draco-compressed
   /Users/parth/Desktop/Technical Projects/SIEP Website/web/public/siep_scrambler_twin.glb.
"""

import math
import os
import shutil
import sys
import bpy
import numpy as np
from mathutils import Vector


def setup_neutral_studio_hdri_and_lights():
    scene = bpy.context.scene

    # Build a clean neutral 2048x1024 studio lightroom HDRI (floating-point, zero blue cast)
    w, h = 1024, 512
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    u = xx / w        # 0..1 azimuth
    v = yy / h        # 0..1 elevation (0=bottom nadir, 1=top zenith)

    # Neutral base ambient ramp: dark floor (0.04) -> mid slate horizon (0.14) -> warm-neutral ceiling (0.42)
    lum = np.where(v < 0.48, 0.04 + 0.08 * (v / 0.48), 0.12 + 0.34 * (np.maximum(0.0, v - 0.48) / 0.52) ** 1.2)

    # Overhead studio softbox strips for crisp metallic specular wrap along tank, fork & frame tubes
    strip1 = np.exp(-((v - 0.80) / 0.075) ** 2) * np.exp(-((u - 0.28) / 0.14) ** 2) * 3.8
    strip2 = np.exp(-((v - 0.72) / 0.065) ** 2) * np.exp(-((u - 0.76) / 0.12) ** 2) * 2.9
    rim_band = np.exp(-((v - 0.58) / 0.05) ** 2) * np.exp(-((u - 0.52) / 0.16) ** 2) * 2.4
    tot = lum + strip1 + strip2 + rim_band

    rgba = np.zeros((h, w, 4), dtype=np.float32)
    rgba[:, :, 0] = tot * 1.005   # Warm-neutral studio white (zero blue bias!)
    rgba[:, :, 1] = tot * 0.995
    rgba[:, :, 2] = tot * 0.975
    rgba[:, :, 3] = 1.0

    img = bpy.data.images.new("Studio_Neutral_HDRI", width=w, height=h, alpha=False, float_buffer=True)
    img.pixels.foreach_set(rgba.ravel())
    img.pack()

    world = scene.world or bpy.data.worlds.new("Studio_Neutral_World")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.85
    env = nt.nodes.new("ShaderNodeTexEnvironment")
    env.image = img
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nt.links.new(tc.outputs["Generated"], env.inputs["Vector"])
    nt.links.new(env.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    # Remove old lights cleanly
    for o in list(bpy.data.objects):
        if o.type == 'LIGHT':
            data = o.data
            bpy.data.objects.remove(o, do_unlink=True)
            if data and data.users == 0:
                bpy.data.lights.remove(data)

    col_studio = bpy.data.collections.get("00_Studio") or bpy.context.scene.collection

    def add_area(name, loc, target, energy, size, size_y=None, color=(1.0, 0.985, 0.96)):
        ld = bpy.data.lights.new(name=name, type='AREA')
        ld.energy = energy
        ld.color = color
        if size_y is not None:
            ld.shape = 'RECTANGLE'
            ld.size = size
            ld.size_y = size_y
        else:
            ld.shape = 'SQUARE'
            ld.size = size
        lo = bpy.data.objects.new(name, ld)
        col_studio.objects.link(lo)
        lo.location = Vector(loc)
        lo.rotation_euler = (Vector(target) - Vector(loc)).normalized().to_track_quat('-Z', 'Y').to_euler()
        return lo

    # 1) Soft Diffused Front-Right 3/4 Key Light
    add_area("Light_Key_Softbox", (3.4, 2.8, 2.5), (0.0, 0.0, 0.50), energy=360.0, size=3.2, color=(1.0, 0.98, 0.95))
    # 2) Crisp Back-Left Silhouette Rim Light
    add_area("Light_Rim_BackEdge", (-2.7, -2.5, 1.9), (0.0, 0.0, 0.55), energy=520.0, size=2.8, size_y=0.9, color=(1.0, 0.99, 0.97))
    # 3) Restrained Front-Left Ground Fill
    add_area("Light_Fill_Soft", (-3.0, 2.1, 1.0), (0.0, 0.0, 0.45), energy=110.0, size=3.6, color=(0.96, 0.95, 0.93))

    # Calibrate Studio_Floor / backdrop for clean neutral grounded contact shadow
    for o in bpy.data.objects:
        if o.type == 'MESH' and ("studio" in o.name.lower() or "floor" in o.name.lower() or "backdrop" in o.name.lower()):
            if o.data.materials:
                mat = o.data.materials[0]
                if mat and mat.use_nodes:
                    bsdf = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
                    if bsdf:
                        for l in list(mat.node_tree.links):
                            if l.to_node == bsdf and l.to_socket.name in ("Base Color", "Roughness", "Metallic"):
                                mat.node_tree.links.remove(l)
                        bsdf.inputs["Base Color"].default_value = (0.042, 0.041, 0.040, 1.0)
                        bsdf.inputs["Metallic"].default_value = 0.0
                        bsdf.inputs["Roughness"].default_value = 0.54

    # Color management: AgX neutral filmic contrast
    try:
        scene.view_settings.view_transform = 'AgX'
        scene.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        scene.view_settings.view_transform = 'Filmic'
    scene.view_settings.exposure = 0.08


def prepare_gltf_clean_materials_and_export(glb_out_path):
    """Strip studio objects & simplify procedural-only shader nodes to crisp glTF PBR + packed image maps."""
    # Remove studio/light meshes from current in-memory copy before export
    for o in list(bpy.data.objects):
        if o.type == 'LIGHT' or "studio" in o.name.lower() or "floor" in o.name.lower() or "backdrop" in o.name.lower():
            bpy.data.objects.remove(o, do_unlink=True)

    # Batch non-animated, scalar-material static detail meshes per (subsystem, hotspot, material)
    # so draw calls stay low AND neither subsystem nor hotspot highlighting ever leaks across groups!
    keep_prefixes = (
        "Tank_", "Seat_", "NumberPlate_", "Battery_TopLid", "Battery_Lid", "Battery_Container",
        "Battery_SwapHandle", "Sticker_", "ScatterShield_", "Cable_Controller_Cover", "CableCover_",
        "Fastener_CableCover", "BrakeCaliper_", "BrakeDisc_", "Headlight_", "TailLight_", "HVS_Active",
        "Dashboard_", "TurnSignal_", "Drive_", "Motor_Housing_IP67", "Controller_Box",
        "FuseHolder_", "MCB_", "Battery_Casing_Body", "HVCable_", "BrakeHose_",
        "Battery_ChargingPort", "Battery_Air", "KillSwitch_",
    )

    def infer_group(n):
        # Exact hotspot group first (keeps individual hotspot buttons cleanly isolated!)
        if n.startswith("PaddockStand_"):
            return ("chassis", "paddock-stand")
        if n.startswith(("Mudguard_Front_High", "Fastener_FrontFender_", "ForkBrace_")):
            return ("brakes", "high-fender")
        if n.startswith(("SteeringStop_", "TripleClamp_StopStriker_", "Fastener_SteeringStop_")):
            return ("chassis", "steering-stop")
        if n.startswith(("BashPlate_", "Fastener_BashPlate_")):
            return ("chassis", "bash-plate")
        if n.startswith("Battery_ChargingPort"):
            return ("battery", "charge-port")
        if n.startswith(("Battery_AirInlet_", "Battery_AirOutlet_")):
            return ("battery", "air-inlet")
        if n.startswith(("ScatterShield_", "Fastener_Scatter_", "TorqueStripe_Fastener_Scatter_")):
            return ("powertrain", "scatter-shield")
        if n.startswith(("ChainTensioner_", "Fastener_ChainTensioner", "Rear_ChainAdjuster_", "Fastener_ChainAdjuster_", "Drive_")):
            return ("powertrain", "chain-tensioner")
        if n.startswith(("HV_MCB_", "MCB_", "Fastener_MCB_", "FuseHolder_", "Fastener_FuseBracket")):
            return ("hv_protection", "mcb-fuse")
        if n.startswith(("Cable_Controller_Cover_", "CableCover_", "Fastener_CableCover_", "Controller_", "Fastener_CtrlTray_")):
            return ("hv_protection", "hv-armor")
        if n.startswith(("BrakeDisc_Front_", "BrakeCaliper_Front_", "BrakeCaliper_Bracket_Front", "BrakeCarrier_Front_", "BrakeHose_Front", "BrakeLever_Front_", "MasterCylinder_Front_", "Fork_HoseGuide_R", "Fastener_Front_260mmRotor_", "Fastener_FrontBracket_", "Fastener_FrontBrakeLever")):
            return ("brakes", "front-brake")
        if n.startswith(("BrakeDisc_Rear_", "BrakeCaliper_Rear_", "BrakeCaliper_Bracket_Rear", "BrakeCarrier_Rear_", "BrakeHose_Rear", "BrakePedal_", "MasterCylinder_Rear", "RearBrakeHose_", "RearMaster_", "Fastener_Rear_220mmRotor_", "Fastener_RearBracket_")):
            return ("brakes", "rear-brake")
        if n.startswith(("Dashboard_", "HVS_", "Sticker_HVS_Active")):
            return ("cockpit", "hud-hvs")
        if n.startswith(("KillSwitch_", "MountTab_KillSwitch_Frame", "Sticker_KillSwitch_")):
            return ("cockpit", "kill-switches")

        # Remaining subsystem assignment (zero bleed into chassis!)
        if n.startswith(("Battery_", "Sticker_HV_Battery", "Fastener_BatteryBracket_", "MountTab_Battery_", "TorqueStripe_Fastener_BatteryBracket_")):
            return ("battery", "none")
        if n.startswith(("Motor_", "Swingarm_Chain", "MountTab_Motor_", "Fastener_MotorMount_", "Fastener_RearSprocket_", "Fastener_SprocketRing_", "TorqueStripe_Fastener_MotorMount_")):
            return ("powertrain", "none")
        if n.startswith(("HV", "HVCable_", "CableClamp_", "CableBoot_", "Sticker_HV_Controller_")):
            return ("hv_protection", "none")
        if n.startswith(("Fork", "Fastener_ForkBrace_", "TripleClamp_", "SteeringStem_", "RearShock_", "Shock", "Swingarm_", "Fastener_Shock", "Fastener_Linkage", "Fastener_Swingarm", "TorqueStripe_Fastener_Shock", "TorqueStripe_Fastener_Linkage", "TorqueStripe_Fastener_Swingarm")):
            return ("suspension", "none")
        if n.startswith(("Wheel_", "Tire_", "Hub_", "Rim_", "Spokes_", "SpokeNipples_", "ValveStem_", "Axle_", "Fastener_Axle", "TorqueStripe_Fastener_Axle", "Mudguard_Rear", "Fastener_RearFender_", "Headlight_", "Fastener_Headlight_", "TurnSignal_", "TailLight_", "Horn_", "Rear_NumberPlate", "Rear_Plate_", "Fastener_RearPlate_")):
            return ("exterior", "none")
        if n.startswith(("Handlebar", "HandleGrip_", "Switch", "Throttle")):
            return ("cockpit", "none")
        return ("chassis", "none")

    buckets = {}
    for o in list(bpy.data.objects):
        if o.type != 'MESH' or o.name.startswith(keep_prefixes):
            continue
        if len(o.data.materials) != 1 or not o.data.materials[0]:
            continue
        sub, hs = infer_group(o.name)
        mat_name = o.data.materials[0].name
        buckets.setdefault((sub, hs, mat_name), []).append(o)

    if bpy.context.mode != 'OBJECT':
        bpy.ops.object.mode_set(mode='OBJECT')

    merged_count = 0
    for (sub, hs, mat_name), objs in buckets.items():
        if len(objs) < 2:
            continue
        bpy.ops.object.select_all(action='DESELECT')
        valid_objs = []
        for o in objs:
            if o.name not in bpy.data.objects:
                continue
            bpy.context.view_layer.objects.active = o
            o.select_set(True)
            if o.data.users > 1:
                o.data = o.data.copy()
            if len(o.modifiers) > 0:
                try:
                    bpy.ops.object.convert(target='MESH')
                except Exception:
                    pass
            if not o.data.uv_layers:
                o.data.uv_layers.new(name="UVMap")
            elif o.data.uv_layers[0].name != "UVMap":
                o.data.uv_layers[0].name = "UVMap"
            valid_objs.append(o)
            o.select_set(False)
        if len(valid_objs) < 2:
            continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in valid_objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = valid_objs[0]
        bpy.ops.object.join()
        valid_objs[0].name = f"Static__{sub}__{hs}__{mat_name}"
        merged_count += len(valid_objs) - 1
    print(f"MERGED_STATIC_OBJECTS => collapsed {merged_count} static meshes")

    # Exact calibrated glTF PBR scalars for every procedural material (preserve Image Textures where direct!)
    pbr_overrides = {
        "Mat_Frame_MatteBlack": ((0.032, 0.032, 0.034, 1.0), 0.0, 0.52),
        "Mat_Weld_PowderBlack": ((0.028, 0.028, 0.030, 1.0), 0.0, 0.56),
        "Mat_Alloy_Machined": ((0.72, 0.73, 0.75, 1.0), 0.94, 0.28),
        "Mat_Alloy_BeadBlasted": ((0.56, 0.57, 0.59, 1.0), 0.90, 0.42),
        "Mat_Alloy_Cast": ((0.50, 0.51, 0.52, 1.0), 0.88, 0.40),
        "Mat_Stainless_Spokes": ((0.78, 0.79, 0.81, 1.0), 0.96, 0.25),
        "Mat_Bolt_BlackOxide": ((0.06, 0.06, 0.065, 1.0), 0.85, 0.36),
        "Mat_Bolt_ZincPlated": ((0.64, 0.63, 0.58, 1.0), 0.92, 0.30),
        "Mat_Stainless_A2": ((0.74, 0.75, 0.77, 1.0), 0.95, 0.26),
        "Mat_BashPlate_Alloy.001": ((0.46, 0.47, 0.48, 1.0), 0.88, 0.42),
        "Mat_Motor_IP67Cast": ((0.18, 0.17, 0.16, 1.0), 0.88, 0.34),
        "Mat_GoldFork_Anodized": ((0.86, 0.56, 0.14, 1.0), 0.95, 0.22),
        "Mat_Fork_StanchionChrome": ((0.86, 0.86, 0.85, 1.0), 0.98, 0.07),
        "Mat_BrakeDisc_Front_260mm_Solid_LookDev": ((0.66, 0.67, 0.68, 1.0), 0.95, 0.20),
        "Mat_BrakeDisc_Rear_220mm_Solid_LookDev": ((0.66, 0.67, 0.68, 1.0), 0.95, 0.20),
        "Mat_Caliper_Graphite": ((0.13, 0.13, 0.14, 1.0), 0.84, 0.34),
        "Mat_Swingarm_Arm_L_ChainLube": ((0.46, 0.47, 0.48, 1.0), 0.85, 0.38),
        "Mat_ScatterShield_Chain_ChainLube": ((0.50, 0.51, 0.52, 1.0), 0.85, 0.40),
        "Mat_Sprocket_HardSteel": ((0.22, 0.22, 0.24, 1.0), 0.90, 0.30),
        "Mat_Fender_Dark": ((0.055, 0.055, 0.060, 1.0), 0.08, 0.48),
        "Mat_BatteryCasing": ((0.14, 0.14, 0.15, 1.0), 0.35, 0.42),
        "Mat_BatteryContainer": ((0.42, 0.43, 0.44, 1.0), 0.80, 0.32),
        "Mat_Tank_Steel": ((0.085, 0.086, 0.090, 1.0), 0.48, 0.24),
        "Mat_TankPanel_Dark": ((0.11, 0.11, 0.12, 1.0), 0.32, 0.40),
        "Mat_Gunmetal": ((0.11, 0.11, 0.12, 1.0), 0.72, 0.38),
        "Mat_Cover_MatteArmor": ((0.09, 0.09, 0.10, 1.0), 0.25, 0.42),
        "Mat_NylonBlack": ((0.035, 0.035, 0.038, 1.0), 0.0, 0.58),
        "Mat_Seat_BenchLeather": ((0.115, 0.072, 0.044, 1.0), 0.0, 0.56),
        "Mat_Seat_Piping": ((0.042, 0.026, 0.017, 1.0), 0.0, 0.56),
        "Mat_Tire_Front_19in_Knobby_LookDev": ((0.028, 0.028, 0.029, 1.0), 0.0, 0.78),
        "Mat_Tire_Rear_17in_Knobby_LookDev": ((0.028, 0.028, 0.029, 1.0), 0.0, 0.78),
        "Mat_Accent_Orange": ((0.86, 0.34, 0.05, 1.0), 0.72, 0.28),
        "Mat_CopperBus": ((0.82, 0.42, 0.18, 1.0), 0.98, 0.20),
        "Mat_MCB_ToggleRed": ((0.76, 0.05, 0.04, 1.0), 0.0, 0.34),
    }

    # Image-backed materials that SHOULD export directly via clean Principled + TexImage
    image_direct_mats = {
        "Mat_Chain_520", "Mat_BrakeHose_Braided", "Mat_HV_Orange", "Mat_Dashboard_HUD",
        "Mat_Sticker_HighVoltage", "Mat_Sticker_BatterySwap", "Mat_Sticker_KillSwitch",
        "Mat_Sticker_HVSActive", "Mat_SidePlate_07",
    }

    for mat in bpy.data.materials:
        if not mat.use_nodes or not mat.node_tree:
            continue
        nt = mat.node_tree
        bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not bsdf:
            continue

        if mat.name in pbr_overrides:
            col, met, rough = pbr_overrides[mat.name]
            for l in list(nt.links):
                if l.to_node == bsdf and l.to_socket.name in ("Base Color", "Metallic", "Roughness", "Normal"):
                    nt.links.remove(l)
            bsdf.inputs["Base Color"].default_value = col
            bsdf.inputs["Metallic"].default_value = met
            bsdf.inputs["Roughness"].default_value = rough

        elif mat.name in image_direct_mats:
            # Find first TexImage node driving Base Color (unwrap any Mix/trapped-dirt wrappers so glTF exports texture!)
            tex_nodes = [n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image is not None]
            if tex_nodes:
                col_tex = next((n for n in tex_nodes if n.image.colorspace_settings.name == 'sRGB'), tex_nodes[0])
                for l in list(nt.links):
                    if l.to_node == bsdf and l.to_socket.name in ("Base Color", "Roughness", "Metallic", "Normal", "Emission Color"):
                        nt.links.remove(l)
                nt.links.new(col_tex.outputs["Color"], bsdf.inputs["Base Color"])
                if mat.name == "Mat_Dashboard_HUD":
                    nt.links.new(col_tex.outputs["Color"], bsdf.inputs["Emission Color"])
                    bsdf.inputs["Emission Strength"].default_value = 1.6
                    bsdf.inputs["Roughness"].default_value = 0.35
                elif mat.name == "Mat_HV_Orange":
                    bsdf.inputs["Roughness"].default_value = 0.34
                    bsdf.inputs["Metallic"].default_value = 0.0
                elif mat.name == "Mat_Chain_520":
                    bsdf.inputs["Metallic"].default_value = 0.85
                    bsdf.inputs["Roughness"].default_value = 0.30
                else:
                    bsdf.inputs["Roughness"].default_value = 0.24
                    bsdf.inputs["Metallic"].default_value = 0.0

    os.makedirs(os.path.dirname(glb_out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=glb_out_path,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_materials='EXPORT',
        export_image_format='AUTO',
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    print(f"EXPORTED_WEB_GLB => {glb_out_path} ({os.path.getsize(glb_out_path) / (1024*1024):.2f} MB)")


def main():
    glb_only = "--glb-only" in sys.argv
    in_blend = "/Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass7_UnifiedWear.blend"
    bpy.ops.wm.open_mainfile(filepath=in_blend)

    if not glb_only:
        setup_neutral_studio_hdri_and_lights()

        out_blend = "/Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass8_Final.blend"
        bpy.ops.wm.save_as_mainfile(filepath=out_blend)
        print(f"SAVED_PASS8_BLEND => {out_blend}")

        scene = bpy.context.scene
        cam = scene.camera
        cam.data.dof.use_dof = False

        # 1) Final Desktop Hero / Chapter 00 Poster (1920x1080, 128 samples)
        scene.cycles.samples = 128
        scene.render.resolution_x = 1920
        scene.render.resolution_y = 1080
        cam.location = Vector((3.10, 2.25, 1.12))
        cam.rotation_euler = (Vector((0.08, -0.18, 0.50)) - cam.location).normalized().to_track_quat('-Z', 'Y').to_euler()
        hero_png = "/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/siep_lookdev_pass8_hero.png"
        scene.render.filepath = hero_png
        bpy.ops.render.render(write_still=True)

        # 2) Final Left Drivetrain Beauty (1400x933, 96 samples)
        scene.cycles.samples = 96
        scene.render.resolution_x = 1400
        scene.render.resolution_y = 933
        cam.location = Vector((-2.95, -1.95, 1.04))
        cam.rotation_euler = (Vector((0.0, -0.08, 0.50)) - cam.location).normalized().to_track_quat('-Z', 'Y').to_euler()
        left_png = "/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/siep_lookdev_pass8_left.png"
        scene.render.filepath = left_png
        bpy.ops.render.render(write_still=True)

        # 3) Final Mobile Poster Frame (780x1040, 96 samples)
        scene.cycles.samples = 96
        scene.render.resolution_x = 780
        scene.render.resolution_y = 1040
        cam.location = Vector((2.95, 2.45, 1.15))
        cam.rotation_euler = (Vector((0.0, 0.12, 0.42)) - cam.location).normalized().to_track_quat('-Z', 'Y').to_euler()
        mob_png = "/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/siep_lookdev_pass8_mobile.png"
        scene.render.filepath = mob_png
        bpy.ops.render.render(write_still=True)

        # Copy fallback posters into web/public/images/
        pub_img_dir = "/Users/parth/Desktop/Technical Projects/SIEP Website/web/public/images"
        os.makedirs(pub_img_dir, exist_ok=True)
        shutil.copy2(hero_png, os.path.join(pub_img_dir, "hero-poster-desktop.png"))
        shutil.copy2(mob_png, os.path.join(pub_img_dir, "hero-poster-mobile.png"))

    # 4) Export Draco-compressed WebGL GLB for the website
    glb_path = "/Users/parth/Desktop/Technical Projects/SIEP Website/web/public/siep_scrambler_twin.glb"
    prepare_gltf_clean_materials_and_export(glb_path)


if __name__ == "__main__":
    main()
