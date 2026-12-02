"""
Look-Dev Pass 2: Metals & Fasteners
Loads SIEP_LookDev_Pass1_Foundation.blend and applies:
1. Splits all 158 Mat_BrushedAlloy parts into calibrated Machined, Cast, and Bead-Blasted
   aluminum shaders (UV directional scratches + micro-grain bump + roughness 0.28..0.45)
2. Replaces Mat_Chrome on 64 of 67 parts (keeping mirror chrome ONLY on sliding hydraulic shafts:
   Fork_LowerStanchion_L/R and RearShock_Shaft):
   - Drawn Stainless Steel w/ 0.24 roughness floor on Spokes_* (anti-sparkle/anti-alias)
   - Zinc-Plated, Black Oxide 12.9, and Stainless A2 across all bolts, cap screws, & hardware
3. Adds physical painted Torque Witness Stripes & Thread-Lock Dabs on safety/chassis fasteners
4. Saves SIEP_LookDev_Pass2_Metals.blend and renders hero + macro hardware close-up verification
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


def make_aniso_machined_alloy():
    """Machined CNC billet aluminum: directional UV scratch micro-texture, roughness 0.28-0.34."""
    mat = bpy.data.materials.new("Mat_Alloy_Machined")
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (0.64, 0.64, 0.62, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.94

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (14.0, 260.0, 14.0)  # Fine directional linear tool/brush scratches
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 3.5
    noise.inputs["Detail"].default_value = 10.0
    noise.inputs["Roughness"].default_value = 0.65

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.25
    ramp.color_ramp.elements[0].color = (0.28, 0.28, 0.28, 1.0)
    ramp.color_ramp.elements[1].position = 0.80
    ramp.color_ramp.elements[1].color = (0.35, 0.35, 0.35, 1.0)

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.045
    bump.inputs["Distance"].default_value = 0.0005

    nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Roughness"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_cast_alloy():
    """Sand/die-cast aluminum: isotropic granular micro-texture, roughness 0.35-0.41."""
    mat = bpy.data.materials.new("Mat_Alloy_Cast")
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (0.52, 0.52, 0.50, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.90

    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 85.0
    noise.inputs["Detail"].default_value = 12.0
    noise.inputs["Roughness"].default_value = 0.72

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.2
    ramp.color_ramp.elements[0].color = (0.34, 0.34, 0.34, 1.0)
    ramp.color_ramp.elements[1].position = 0.8
    ramp.color_ramp.elements[1].color = (0.42, 0.42, 0.42, 1.0)

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.085
    bump.inputs["Distance"].default_value = 0.0008

    nt.links.new(tc.outputs["UV"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Roughness"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_bead_blasted_alloy(name="Mat_Alloy_BeadBlasted", base_color=(0.56, 0.56, 0.54)):
    """Bead-blasted matte aluminum sheet/brackets: fine satin grain, roughness 0.40-0.45."""
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.88

    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 180.0
    noise.inputs["Detail"].default_value = 8.0
    noise.inputs["Roughness"].default_value = 0.60

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.2
    ramp.color_ramp.elements[0].color = (0.39, 0.39, 0.39, 1.0)
    ramp.color_ramp.elements[1].position = 0.8
    ramp.color_ramp.elements[1].color = (0.45, 0.45, 0.45, 1.0)

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.055
    bump.inputs["Distance"].default_value = 0.0005

    nt.links.new(tc.outputs["UV"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Roughness"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_fastener_mat(name, base_color, metallic, r_min, r_max, noise_scale=45.0):
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic

    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = noise_scale
    noise.inputs["Detail"].default_value = 6.0

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.2
    ramp.color_ramp.elements[0].color = (r_min, r_min, r_min, 1.0)
    ramp.color_ramp.elements[1].position = 0.8
    ramp.color_ramp.elements[1].color = (r_max, r_max, r_max, 1.0)

    nt.links.new(tc.outputs["UV"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Roughness"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def assign_pass2_metals():
    m_machined = make_aniso_machined_alloy()
    m_cast = make_cast_alloy()
    m_blasted = make_bead_blasted_alloy("Mat_Alloy_BeadBlasted", (0.56, 0.56, 0.54))
    m_bash = make_bead_blasted_alloy("Mat_BashPlate_Alloy", (0.48, 0.48, 0.46))

    m_spokes = make_fastener_mat("Mat_Stainless_Spokes", (0.74, 0.73, 0.71), 0.95, 0.24, 0.29, noise_scale=90.0)
    m_zinc = make_fastener_mat("Mat_Bolt_ZincPlated", (0.64, 0.62, 0.54), 0.91, 0.28, 0.34, noise_scale=50.0)
    m_black_ox = make_fastener_mat("Mat_Bolt_BlackOxide", (0.10, 0.10, 0.11), 0.86, 0.34, 0.40, noise_scale=60.0)
    m_ss_a2 = make_fastener_mat("Mat_Stainless_A2", (0.72, 0.72, 0.70), 0.94, 0.24, 0.29, noise_scale=55.0)

    machined_prefixes = (
        "TripleClamp_", "ForkBrace_", "BrakeCaliper_Bracket_", "BrakeLever_",
        "BrakePedal_", "Footpeg_", "Hub_", "Drive_Sprocket_RearCarrier",
        "Handlebar_Riser_", "Handlebar_CrossBrace", "Battery_MountBracket_",
        "SideStand_FootPad", "SideStand_Spring", "Axle_", "Frame_SwingarmPivot",
        "TripleClamp_StopStriker_",
    )
    cast_prefixes = (
        "Swingarm_", "ShockLinkage_Rocker_", "Fork_AxleLug_", "RearShock_Reservoir",
        "Motor_EndBell_", "Motor_OutputShaft", "Motor_MountPlate_",
        "Controller_MountTray", "Controller_HeatRib_", "Battery_AirInlet_FanShroud",
    )
    black_oxide_prefixes = (
        "Motor_CapScrew_", "Fastener_Front_260mmRotor_", "Fastener_Rear_220mmRotor_",
        "Fastener_FrontBracket_", "Fastener_RearBracket_", "Fastener_MotorMount_",
        "Fastener_LegShield_", "Fastener_RearSprocket_", "Fastener_SprocketRing_",
        "Fastener_Scatter_", "Fastener_ForkBrace_", "Fastener_Headlight_",
    )
    stainless_prefixes = (
        "Fastener_FrontBrakeLever", "Fastener_Footpeg_", "Fastener_FrontFender_",
        "Fastener_RearFender_", "Fastener_NumberPlate_", "Fastener_RearPlate_",
        "Fastener_CableCover_", "CableClamp_Bolt_", "CableClamp_PhaseBolt_",
        "BrakePedal_Pushrod",
    )
    zinc_prefixes = (
        "Fastener_Axle", "Fastener_SwingarmPivot", "Fastener_Shock",
        "Fastener_Linkage", "Fastener_Chain", "Fastener_BashPlate_",
        "Fastener_BatteryBracket_", "Fastener_CtrlTray_", "Fastener_MCB_",
        "Fastener_FuseBracket", "Fastener_SideStand", "Fastener_SteeringStop_",
        "SteeringStem_Nut", "Horn_35W_CenterNut",
    )
    keep_chrome = {"Fork_LowerStanchion_L", "Fork_LowerStanchion_R", "RearShock_Shaft"}

    counts = {}
    for obj in bpy.data.objects:
        if obj.type != 'MESH' or not obj.data.materials:
            continue
        cur = obj.data.materials[0].name
        new_mat = None
        if obj.name == "BashPlate_Skid":
            new_mat = m_bash
        elif cur in ("Mat_BrushedAlloy", "Mat_Chrome"):
            n = obj.name
            if n in keep_chrome:
                continue
            elif n.startswith(("Spokes_Front_", "Spokes_Rear_")):
                new_mat = m_spokes
            elif n.startswith(black_oxide_prefixes):
                new_mat = m_black_ox
            elif n.startswith(stainless_prefixes):
                new_mat = m_ss_a2
            elif n.startswith(zinc_prefixes):
                new_mat = m_zinc
            elif n.startswith(machined_prefixes):
                new_mat = m_machined
            elif n.startswith(cast_prefixes):
                new_mat = m_cast
            else:
                new_mat = m_blasted

        if new_mat is not None:
            obj.data.materials[0] = new_mat
            counts[new_mat.name] = counts.get(new_mat.name, 0) + 1

    print("PASS2_METALS_ASSIGNED =>", counts)


def add_torque_stripes_and_threadlock():
    """Add crisp torque-check paint stripes on safety bolts and thread-lock dabs on nuts."""
    col = p1.get_col("04C_LookDev_HardwareDetails")
    m_tq_y = p1.make_mat("Mat_TorqueStripe_Yellow", (0.95, 0.72, 0.04), metallic=0.0, roughness=0.22)
    m_tq_o = p1.make_mat("Mat_TorqueStripe_Orange", (0.94, 0.32, 0.03), metallic=0.0, roughness=0.22)
    m_tl_r = p1.make_mat("Mat_Threadlock_Red", (0.72, 0.04, 0.03), metallic=0.0, roughness=0.18)
    m_tl_g = p1.make_mat("Mat_Threadlock_Green", (0.06, 0.54, 0.14), metallic=0.0, roughness=0.18)

    # Torque paint lines laid cleanly along bolt head face -> adjacent flange
    torque_targets = [
        ("Fastener_AxleFront", (1, 0, 0), 0.008, m_tq_y),
        ("Fastener_AxleRear", (1, 0, 0), 0.008, m_tq_y),
        ("Fastener_SwingarmPivot", (1, 0, 0), 0.008, m_tq_y),
        ("Fastener_ShockTop", (1, 0, 0), 0.005, m_tq_o),
        ("Fastener_ShockBottom", (1, 0, 0), 0.005, m_tq_o),
        ("Fastener_LinkageFrame", (1, 0, 0), 0.005, m_tq_o),
        ("Fastener_FrontBracket_CalA", (1, 0, 0), 0.004, m_tq_y),
        ("Fastener_FrontBracket_CalB", (1, 0, 0), 0.004, m_tq_y),
        ("Fastener_RearBracket_CalA", (1, 0, 0), 0.004, m_tq_y),
        ("Fastener_RearBracket_CalB", (1, 0, 0), 0.004, m_tq_y),
        ("Fastener_MotorMount_F_R", (1, 0, 0), 0.005, m_tq_o),
        ("Fastener_BatteryBracket_FR", (0, 0, 1), 0.004, m_tq_y),
        ("Fastener_BatteryBracket_RR", (0, 0, 1), 0.004, m_tq_y),
        ("Fastener_Scatter_SwMid", (0, 0, 1), 0.004, m_tq_y),
        ("Fastener_Scatter_SwRear", (0, 0, 1), 0.004, m_tq_y),
    ]

    stripe_count = 0
    for fname, axis_t, sz, mat in torque_targets:
        obj = bpy.data.objects.get(fname)
        if not obj:
            continue
        bb = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
        center = sum(bb, Vector()) / 8.0
        max_x = max(v.x for v in bb)
        max_z = max(v.z for v in bb)
        if axis_t == (1, 0, 0):
            # Place paint stripe on right +X face of fastener head
            p = Vector((max_x - 0.001, center.y, center.z + sz * 0.35))
            dims = (0.0025, 0.0028, sz * 1.4)
        else:
            p = Vector((center.x + sz * 0.3, center.y, max_z - 0.001))
            dims = (sz * 1.3, 0.0028, 0.0025)
        st = p1.make_quad_box(f"TorqueStripe_{fname}", p, dims, col, mat, bevel=0.0005)
        bm = bmesh.new()
        bm.from_mesh(st.data)
        p1.assign_box_projected_uvs(bm, metric_scale=8.0)
        bm.to_mesh(st.data)
        bm.free()
        stripe_count += 1

    # Subtle thread-lock collar rings at exposed lock-nut exits
    tl_targets = [
        ("Fastener_ShockBottom", m_tl_r),
        ("Fastener_LinkageRodFront", m_tl_r),
        ("Fastener_RearSprocket_1", m_tl_g),
        ("Fastener_RearSprocket_4", m_tl_g),
        ("Fastener_ChainAdjuster_R", m_tl_g),
    ]
    tl_count = 0
    for fname, mat in tl_targets:
        obj = bpy.data.objects.get(fname)
        if not obj:
            continue
        bb = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
        center = sum(bb, Vector()) / 8.0
        min_x = min(v.x for v in bb)
        dab_p = Vector((min_x + 0.003, center.y, center.z))
        dab = p1.make_quad_cyl(f"ThreadlockDab_{fname}", dab_p - Vector((0.002, 0, 0)), dab_p + Vector((0.002, 0, 0)), 0.0055, col, mat, segs=12, bevel=0.0004)
        bm = bmesh.new()
        bm.from_mesh(dab.data)
        p1.assign_box_projected_uvs(bm, metric_scale=8.0)
        bm.to_mesh(dab.data)
        bm.free()
        tl_count += 1

    print(f"PASS2_HARDWARE_DETAILS => torque_stripes={stripe_count}, threadlock_dabs={tl_count}")


def main():
    bpy.ops.wm.open_mainfile(filepath="/Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass1_Foundation.blend")
    assign_pass2_metals()
    add_torque_stripes_and_threadlock()

    leftover_alloy = sum(1 for o in bpy.data.objects if o.type == 'MESH' and o.data.materials and o.data.materials[0].name == "Mat_BrushedAlloy")
    leftover_chrome = [o.name for o in bpy.data.objects if o.type == 'MESH' and o.data.materials and o.data.materials[0].name == "Mat_Chrome"]
    print(f"PASS2_AUDIT => remaining_Mat_BrushedAlloy={leftover_alloy}, remaining_Mat_Chrome={leftover_chrome}")
    assert leftover_alloy == 0, "Expected all Mat_BrushedAlloy parts split!"
    assert set(leftover_chrome) == {"Fork_LowerStanchion_L", "Fork_LowerStanchion_R", "RearShock_Shaft"}

    out_blend = "/Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass2_Metals.blend"
    bpy.ops.wm.save_as_mainfile(filepath=out_blend)
    print(f"SAVED_PASS2_BLEND => {out_blend}")

    # Render Hero 128-sample + Macro Close-Up on Rear Brake/Swingarm/Linkage/Spokes/Bolts
    scene = bpy.context.scene
    scene.cycles.samples = 128
    scene.render.resolution_x = 1400
    scene.render.resolution_y = 933
    scene.render.filepath = "/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/siep_lookdev_pass2_metals.png"
    bpy.ops.render.render(write_still=True)

    cam = scene.camera
    cam.data.dof.use_dof = False
    cam.location = Vector((1.22, -0.35, 0.36))
    cam.rotation_euler = (Vector((0.06, -0.62, 0.33)) - cam.location).normalized().to_track_quat('-Z', 'Y').to_euler()
    scene.cycles.samples = 96
    scene.render.resolution_x = 1100
    scene.render.resolution_y = 732
    scene.render.filepath = "/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/siep_lookdev_pass2_closeup.png"
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
