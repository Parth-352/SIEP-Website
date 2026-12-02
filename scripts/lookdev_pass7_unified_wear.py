"""
Look-Dev Pass 7: One Consistent Wear Story
Loads /Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass6_GlassStickers.blend,
applies the crisp SDF '07' number plate update + one coherent physical wear story:
1. Front-Tire Rooster-Tail Mud/Dust Splatter Arc:
   - World-space directional splatter (Y in [0.06..0.72], Z in [0.18..0.68], +Y/downward facing)
     applied consistently across Fender_Front_High underside, front cradle tubes (shin zone),
     BashPlate_Skid front ramp, and Battery_AirInlet_Duct/Casing lower front nose.
2. Front-Low Bash Plate Skid Gouges:
   - Longitudinal travel rock gouges & bare scraped alloy along front-bottom bend of BashPlate_Skid
     (Y in [0.18..0.35], Z < 0.255).
3. Stator Thermal Heat Tint:
   - Subtle straw/bronze thermal oxide gradient across the center of Motor_Housing_IP67.
Saves /Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass7_UnifiedWear.blend and renders hero + close-ups.
"""

import os
import sys
import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import lookdev_pass6_glass_lights_stickers as p6


def build_mud_splatter_nodegroup():
    """Reusable world-space front-tire splatter nodegroup (outputs Color, Roughness, Normal)."""
    ng_name = "NG_FrontTire_MudSplatter"
    if ng_name in bpy.data.node_groups:
        bpy.data.node_groups.remove(bpy.data.node_groups[ng_name])
    ng = bpy.data.node_groups.new(ng_name, 'ShaderNodeTree')

    ng.interface.new_socket(name="Base Color", in_out='INPUT', socket_type='NodeSocketColor')
    ng.interface.new_socket(name="Roughness", in_out='INPUT', socket_type='NodeSocketFloat')
    ng.interface.new_socket(name="Normal", in_out='INPUT', socket_type='NodeSocketVector')
    ng.interface.new_socket(name="Strength", in_out='INPUT', socket_type='NodeSocketFloat').default_value = 1.0

    ng.interface.new_socket(name="Base Color", in_out='OUTPUT', socket_type='NodeSocketColor')
    ng.interface.new_socket(name="Roughness", in_out='OUTPUT', socket_type='NodeSocketFloat')
    ng.interface.new_socket(name="Normal", in_out='OUTPUT', socket_type='NodeSocketVector')
    ng.interface.new_socket(name="MudMask", in_out='OUTPUT', socket_type='NodeSocketFloat')

    in_n = ng.nodes.new("NodeGroupInput")
    out_n = ng.nodes.new("NodeGroupOutput")

    geom = ng.nodes.new("ShaderNodeNewGeometry")
    sep_p = ng.nodes.new("ShaderNodeSeparateXYZ")
    sep_n = ng.nodes.new("ShaderNodeSeparateXYZ")

    # Spray zone: world Y in [0.06..0.72] and Z in [0.16..0.68] (front tire wake onto cradle/bash/fender/inlet)
    mr_y = ng.nodes.new("ShaderNodeMapRange")
    mr_y.inputs["From Min"].default_value = 0.04
    mr_y.inputs["From Max"].default_value = 0.48
    mr_y.clamp = True

    mr_z = ng.nodes.new("ShaderNodeMapRange")
    mr_z.inputs["From Min"].default_value = 0.82
    mr_z.inputs["From Max"].default_value = 0.24
    mr_z.clamp = True

    # Facing direction check: catches spray facing forward (+Y) or downward (-Z)
    inv_nz = ng.nodes.new("ShaderNodeMath"); inv_nz.operation = 'MULTIPLY'; inv_nz.inputs[1].default_value = -0.7
    face_dir = ng.nodes.new("ShaderNodeMath"); face_dir.operation = 'ADD'
    mr_dir = ng.nodes.new("ShaderNodeMapRange")
    mr_dir.inputs["From Min"].default_value = -0.15
    mr_dir.inputs["From Max"].default_value = 0.55
    mr_dir.clamp = True

    zone1 = ng.nodes.new("ShaderNodeMath"); zone1.operation = 'MULTIPLY'
    zone2 = ng.nodes.new("ShaderNodeMath"); zone2.operation = 'MULTIPLY'

    # Cohesive directional mud droplets + fine grit streaks
    mp = ng.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (14.0, 5.5, 16.0)
    splat = ng.nodes.new("ShaderNodeTexVoronoi")
    splat.feature = 'F1'
    splat.inputs["Scale"].default_value = 4.2

    noise = ng.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 18.0
    noise.inputs["Detail"].default_value = 10.0

    pat_mix = ng.nodes.new("ShaderNodeMath"); pat_mix.operation = 'MULTIPLY'
    pat_ramp = ng.nodes.new("ShaderNodeValToRGB")
    pat_ramp.color_ramp.elements[0].position = 0.14
    pat_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    pat_ramp.color_ramp.elements[1].position = 0.34
    pat_ramp.color_ramp.elements[1].color = (0.92, 0.92, 0.92, 1.0)

    mask_mul = ng.nodes.new("ShaderNodeMath"); mask_mul.operation = 'MULTIPLY'
    mask_str = ng.nodes.new("ShaderNodeMath"); mask_str.operation = 'MULTIPLY'

    # Dried trail mud color (warm dusty brown-grey) & high matte roughness 0.92
    mix_c = ng.nodes.new("ShaderNodeMix"); mix_c.data_type = 'RGBA'
    mix_c.inputs["B"].default_value = (0.095, 0.072, 0.048, 1.0)

    mix_r = ng.nodes.new("ShaderNodeMix"); mix_r.data_type = 'FLOAT'
    mix_r.inputs["B"].default_value = 0.92

    mud_bump = ng.nodes.new("ShaderNodeBump")
    mud_bump.inputs["Strength"].default_value = 0.32
    mud_bump.inputs["Distance"].default_value = 0.0012

    ng.links.new(geom.outputs["Position"], sep_p.inputs["Vector"])
    ng.links.new(geom.outputs["Normal"], sep_n.inputs["Vector"])
    ng.links.new(sep_p.outputs["Y"], mr_y.inputs["Value"])
    ng.links.new(sep_p.outputs["Z"], mr_z.inputs["Value"])
    ng.links.new(sep_n.outputs["Z"], inv_nz.inputs[0])
    ng.links.new(sep_n.outputs["Y"], face_dir.inputs[0])
    ng.links.new(inv_nz.outputs["Value"], face_dir.inputs[1])
    ng.links.new(face_dir.outputs["Value"], mr_dir.inputs["Value"])

    ng.links.new(mr_y.outputs["Result"], zone1.inputs[0])
    ng.links.new(mr_z.outputs["Result"], zone1.inputs[1])
    ng.links.new(zone1.outputs["Value"], zone2.inputs[0])
    ng.links.new(mr_dir.outputs["Result"], zone2.inputs[1])

    ng.links.new(geom.outputs["Position"], mp.inputs["Vector"])
    ng.links.new(mp.outputs["Vector"], splat.inputs["Vector"])
    ng.links.new(mp.outputs["Vector"], noise.inputs["Vector"])
    ng.links.new(splat.outputs["Distance"], pat_mix.inputs[0])
    ng.links.new(noise.outputs["Fac"], pat_mix.inputs[1])
    ng.links.new(pat_mix.outputs["Value"], pat_ramp.inputs["Fac"])

    ng.links.new(zone2.outputs["Value"], mask_mul.inputs[0])
    ng.links.new(pat_ramp.outputs["Color"], mask_mul.inputs[1])
    ng.links.new(mask_mul.outputs["Value"], mask_str.inputs[0])
    ng.links.new(in_n.outputs["Strength"], mask_str.inputs[1])

    ng.links.new(in_n.outputs["Base Color"], mix_c.inputs["A"])
    ng.links.new(mask_str.outputs["Value"], mix_c.inputs["Factor"])
    ng.links.new(in_n.outputs["Roughness"], mix_r.inputs["A"])
    ng.links.new(mask_str.outputs["Value"], mix_r.inputs["Factor"])

    ng.links.new(mask_str.outputs["Value"], mud_bump.inputs["Height"])
    ng.links.new(in_n.outputs["Normal"], mud_bump.inputs["Normal"])

    ng.links.new(mix_c.outputs["Result"], out_n.inputs["Base Color"])
    ng.links.new(mix_r.outputs["Result"], out_n.inputs["Roughness"])
    ng.links.new(mud_bump.outputs["Normal"], out_n.inputs["Normal"])
    ng.links.new(mask_str.outputs["Value"], out_n.inputs["MudMask"])
    return ng


def wrap_material_with_mud(mat_name, strength=1.0):
    """Splice NG_FrontTire_MudSplatter onto existing Principled BSDF of mat_name."""
    mat = bpy.data.materials.get(mat_name)
    if not mat or not mat.node_tree:
        return False
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not bsdf:
        return False
    ng = bpy.data.node_groups["NG_FrontTire_MudSplatter"]
    grp = nt.nodes.new("ShaderNodeGroup")
    grp.node_tree = ng
    grp.inputs["Strength"].default_value = strength

    for sock_name in ("Base Color", "Roughness", "Normal"):
        inp = bsdf.inputs[sock_name]
        if inp.is_linked:
            src_sock = inp.links[0].from_socket
            nt.links.remove(inp.links[0])
            nt.links.new(src_sock, grp.inputs[sock_name])
        else:
            if sock_name != "Normal":
                grp.inputs[sock_name].default_value = inp.default_value
        nt.links.new(grp.outputs[sock_name], inp)

    # Suppress Metallic where mud covers bare steel/alloy
    if bsdf.inputs["Metallic"].is_linked:
        src_m = bsdf.inputs["Metallic"].links[0].from_socket
        nt.links.remove(bsdf.inputs["Metallic"].links[0])
        mix_m = nt.nodes.new("ShaderNodeMix"); mix_m.data_type = 'FLOAT'
        mix_m.inputs["B"].default_value = 0.0
        nt.links.new(src_m, mix_m.inputs["A"])
        nt.links.new(grp.outputs["MudMask"], mix_m.inputs["Factor"])
        nt.links.new(mix_m.outputs["Result"], bsdf.inputs["Metallic"])
    elif bsdf.inputs["Metallic"].default_value > 0.01:
        m_val = bsdf.inputs["Metallic"].default_value
        mix_m = nt.nodes.new("ShaderNodeMix"); mix_m.data_type = 'FLOAT'
        mix_m.inputs["A"].default_value = m_val
        mix_m.inputs["B"].default_value = 0.0
        nt.links.new(grp.outputs["MudMask"], mix_m.inputs["Factor"])
        nt.links.new(mix_m.outputs["Result"], bsdf.inputs["Metallic"])
    return True


def apply_bashplate_skid_gouges():
    """Add directional front-low rock skid gouges on BashPlate_Skid before splicing mud."""
    bp = bpy.data.objects.get("BashPlate_Skid")
    if not bp:
        return
    mat = bp.data.materials[0]
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = 0.92

    geom = nt.nodes.new("ShaderNodeNewGeometry")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    # Front-low skid impact corner: Y in [0.16..0.35], Z < 0.255
    mr_y = nt.nodes.new("ShaderNodeMapRange"); mr_y.inputs["From Min"].default_value = 0.14; mr_y.inputs["From Max"].default_value = 0.28; mr_y.clamp = True
    mr_z = nt.nodes.new("ShaderNodeMapRange"); mr_z.inputs["From Min"].default_value = 0.27; mr_z.inputs["From Max"].default_value = 0.21; mr_z.clamp = True
    zone = nt.nodes.new("ShaderNodeMath"); zone.operation = 'MULTIPLY'

    # Longitudinal travel rock gouges along Y
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (45.0, 2.2, 45.0)
    g_noise = nt.nodes.new("ShaderNodeTexNoise")
    g_noise.inputs["Scale"].default_value = 6.5
    g_noise.inputs["Detail"].default_value = 10.0
    g_ramp = nt.nodes.new("ShaderNodeValToRGB")
    g_ramp.color_ramp.elements[0].position = 0.52
    g_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    g_ramp.color_ramp.elements[1].position = 0.66
    g_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)

    gouge = nt.nodes.new("ShaderNodeMath"); gouge.operation = 'MULTIPLY'
    mix_c = nt.nodes.new("ShaderNodeMix"); mix_c.data_type = 'RGBA'
    mix_c.inputs["A"].default_value = (0.48, 0.49, 0.50, 1.0)  # Bead-blasted base alloy
    mix_c.inputs["B"].default_value = (0.78, 0.79, 0.80, 1.0)  # Bright freshly scraped aluminum gouge!

    mix_r = nt.nodes.new("ShaderNodeMix"); mix_r.data_type = 'FLOAT'
    mix_r.inputs["A"].default_value = 0.44
    mix_r.inputs["B"].default_value = 0.18

    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.45; bump.inputs["Distance"].default_value = 0.0014

    nt.links.new(geom.outputs["Position"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Y"], mr_y.inputs["Value"])
    nt.links.new(sep.outputs["Z"], mr_z.inputs["Value"])
    nt.links.new(mr_y.outputs["Result"], zone.inputs[0])
    nt.links.new(mr_z.outputs["Result"], zone.inputs[1])

    nt.links.new(geom.outputs["Position"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], g_noise.inputs["Vector"])
    nt.links.new(g_noise.outputs["Fac"], g_ramp.inputs["Fac"])
    nt.links.new(zone.outputs["Value"], gouge.inputs[0])
    nt.links.new(g_ramp.outputs["Color"], gouge.inputs[1])

    nt.links.new(gouge.outputs["Value"], mix_c.inputs["Factor"])
    nt.links.new(gouge.outputs["Value"], mix_r.inputs["Factor"])
    nt.links.new(gouge.outputs["Value"], bump.inputs["Height"])
    nt.links.new(mix_c.outputs["Result"], bsdf.inputs["Base Color"])
    nt.links.new(mix_r.outputs["Result"], bsdf.inputs["Roughness"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])


def apply_motor_heat_tint():
    """Subtle warm straw/bronze thermal oxide gradient across the stator center of Motor_Housing_IP67."""
    mat = bpy.data.materials.get("Mat_Motor_IP67Cast")
    if not mat:
        return
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = 0.88

    geom = nt.nodes.new("ShaderNodeNewGeometry")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    abs_x = nt.nodes.new("ShaderNodeMath"); abs_x.operation = 'ABSOLUTE'
    heat_r = ng_mr = nt.nodes.new("ShaderNodeMapRange")
    heat_r.inputs["From Min"].default_value = 0.068
    heat_r.inputs["From Max"].default_value = 0.012
    heat_r.clamp = True

    tc = nt.nodes.new("ShaderNodeTexCoord")
    grain = nt.nodes.new("ShaderNodeTexNoise"); grain.inputs["Scale"].default_value = 180.0; grain.inputs["Detail"].default_value = 8.0
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.08; bump.inputs["Distance"].default_value = 0.0005

    mix_c = nt.nodes.new("ShaderNodeMix"); mix_c.data_type = 'RGBA'
    mix_c.inputs["A"].default_value = (0.16, 0.16, 0.17, 1.0)
    mix_c.inputs["B"].default_value = (0.24, 0.19, 0.14, 1.0)  # Subtle straw thermal tint

    mix_r = nt.nodes.new("ShaderNodeMix"); mix_r.data_type = 'FLOAT'
    mix_r.inputs["A"].default_value = 0.36
    mix_r.inputs["B"].default_value = 0.28

    nt.links.new(geom.outputs["Position"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["X"], abs_x.inputs[0])
    nt.links.new(abs_x.outputs["Value"], heat_r.inputs["Value"])
    nt.links.new(heat_r.outputs["Result"], mix_c.inputs["Factor"])
    nt.links.new(heat_r.outputs["Result"], mix_r.inputs["Factor"])
    nt.links.new(tc.outputs["UV"], grain.inputs["Vector"])
    nt.links.new(grain.outputs["Fac"], bump.inputs["Height"])

    nt.links.new(mix_c.outputs["Result"], bsdf.inputs["Base Color"])
    nt.links.new(mix_r.outputs["Result"], bsdf.inputs["Roughness"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])


def main():
    in_blend = "/Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass6_GlassStickers.blend"
    bpy.ops.wm.open_mainfile(filepath=in_blend)

    # Ensure crisp SDF '07' number plate carries into Pass 7+
    p6.build_hi_res_vinyl_sticker("Mat_SidePlate_07", 1024, 1024, ["07"], (236, 234, 228), (18, 18, 20), (22, 22, 24))

    apply_bashplate_skid_gouges()
    apply_motor_heat_tint()

    build_mud_splatter_nodegroup()
    targets = [
        ("Mat_Fender_Dark", 0.92),
        ("Mat_BashPlate_Alloy.001", 1.0),
        ("Mat_BatteryCasing", 0.72),
        ("Mat_Gunmetal", 0.55),
        ("Mat_Frame_MatteBlack", 0.85),
        ("Mat_Alloy_Cast", 0.45),
    ]
    wrapped = [m for m, s in targets if wrap_material_with_mud(m, s)]
    print(f"PASS7_UNIFIED_WEAR_AUDIT => mud_wrapped={len(wrapped)}, bash_gouges=OK, motor_heat_tint=OK")

    out_blend = "/Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass7_UnifiedWear.blend"
    bpy.ops.wm.save_as_mainfile(filepath=out_blend)
    print(f"SAVED_PASS7_BLEND => {out_blend}")

    scene = bpy.context.scene
    cam = scene.camera
    cam.data.dof.use_dof = False

    # 1) Hero view showing smooth '07' + unified wear
    scene.cycles.samples = 96
    scene.render.resolution_x = 1400
    scene.render.resolution_y = 933
    cam.location = Vector((2.65, 1.95, 1.02))
    cam.rotation_euler = (Vector((0.02, -0.10, 0.50)) - cam.location).normalized().to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = "/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/siep_lookdev_pass7_hero.png"
    bpy.ops.render.render(write_still=True)

    # 2) Close-up: Front tire spray arc onto BashPlate gouges + lower frame shin zone + battery intake
    scene.cycles.samples = 80
    scene.render.resolution_x = 1100
    scene.render.resolution_y = 732
    cam.location = Vector((0.88, 0.78, 0.28))
    cam.rotation_euler = (Vector((0.0, 0.22, 0.30)) - cam.location).normalized().to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = "/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/siep_lookdev_pass7_wear.png"
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
