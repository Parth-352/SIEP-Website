"""
Look-Dev Pass 3: Frame & Welds
Loads SIEP_LookDev_Pass2_Metals.blend and upgrades:
1. Mat_Frame_MatteBlack (50 parts): True dielectric powder coat (metallic=0.0) with
   fine orange-peel bump + Pointiness/Attribute-targeted bare-steel edge chips at
   the open inspection tube end, mounting tabs, footpeg brackets, and swingarm pivot.
2. Mat_WeldBead_Steel -> Mat_Weld_PowderBlack (41 weld collars): Restores exact torus
   circumferential UVs and coats all welds in matte black powder with directional
   "stack-of-dimes" TIG ripple bump (per user "all black" approval).
3. Saves SIEP_LookDev_Pass3_Frame.blend and renders hero + close-up audit images.
"""

import math
import bpy
import bmesh
from mathutils import Vector

HIGH_CHIP_PREFIXES = (
    "Footpeg_Bracket_",
    "Frame_SwingarmPivotPlate_",
    "MountTab_",
    "Frame_LinkageMount_",
    "SideStand_Clevis",
    "ShockMount_TopClevis_",
    "SteeringStop_NeckBracket",
    "Rear_Plate_Bracket",
    "MCB_MountBracket",
    "RearMaster_MountTab",
    "TailLight_MountBracket",
)


def paint_frame_edge_wear_attributes(frame_objs):
    """Apply Bevel + 4mm perimeter inset on flat bracket plates so bare-steel edge chips stay strictly on edges/rims."""
    deps = bpy.context.evaluated_depsgraph_get()
    for obj in frame_objs:
        me = obj.data
        n = obj.name
        is_high_part = n.startswith(HIGH_CHIP_PREFIXES)

        if is_high_part:
            # Apply existing Bevel modifier first, then inset large flat faces 4mm so interior has EdgeWearBias=0
            bpy.ops.object.select_all(action='DESELECT')
            obj.select_set(True)
            bpy.context.view_layer.objects.active = obj
            for mod in list(obj.modifiers):
                if mod.type == 'BEVEL':
                    bpy.ops.object.modifier_apply(modifier=mod.name)

            bm = bmesh.new()
            bm.from_mesh(me)
            bm.normal_update()
            flat_big = [
                f for f in bm.faces
                if f.calc_area() > 0.0004 and min(e.calc_length() for e in f.edges) > 0.009
            ]
            if flat_big:
                bmesh.ops.inset_individual(bm, faces=flat_big, thickness=0.0025, use_even_offset=True)
            bm.normal_update()
            # Keep UV intact cleanly
            bm.to_mesh(me)
            bm.free()

        attr = me.attributes.get("EdgeWearBias") or me.attributes.new(name="EdgeWearBias", type='FLOAT', domain='POINT')
        vals = [0.0] * len(me.vertices)

        if n == "Frame_InspectionEnd_OpenWall_L":
            xs = [(obj.matrix_world @ v.co).x for v in me.vertices]
            min_x = min(xs)
            for idx, wx in enumerate(xs):
                vals[idx] = 1.0 if wx < min_x + 0.007 else 0.0
        elif is_high_part:
            bm = bmesh.new()
            bm.from_mesh(me)
            for v in bm.verts:
                max_ang = 0.0
                for e in v.link_edges:
                    if len(e.link_faces) == 2:
                        ang = e.link_faces[0].normal.angle(e.link_faces[1].normal, 0.0)
                        if ang > max_ang:
                            max_ang = ang
                # Only outer bevel/corner vertices (>= 18 deg bend) get edge wear!
                vals[v.index] = 1.0 if max_ang > math.radians(18.0) else 0.0
            bm.free()
        elif n.startswith("Frame_Cradle_"):
            for idx, v in enumerate(me.vertices):
                wz = (obj.matrix_world @ v.co).z
                vals[idx] = 0.22 if wz < 0.230 else 0.0

        attr.data.foreach_set("value", vals)
        me.update()


def build_powder_coat_with_edge_chips():
    """True metallic=0 matte black powder coat with orange-peel normal + strictly edge-bound bare-steel chips."""
    mat = bpy.data.materials.get("Mat_Frame_MatteBlack") or bpy.data.materials.new("Mat_Frame_MatteBlack")
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")

    tc = nt.nodes.new("ShaderNodeTexCoord")
    attr = nt.nodes.new("ShaderNodeAttribute")
    attr.attribute_name = "EdgeWearBias"

    # Orange-peel powder-coat micro-bump
    peel = nt.nodes.new("ShaderNodeTexNoise")
    peel.inputs["Scale"].default_value = 340.0
    peel.inputs["Detail"].default_value = 5.0
    peel.inputs["Roughness"].default_value = 0.55

    # Strict EdgeWearBias (0.0 on flat faces, 1.0 on outer bevel rims & open cut rim) * crisp organic chip breakup
    chip_noise = nt.nodes.new("ShaderNodeTexNoise")
    chip_noise.inputs["Scale"].default_value = 85.0
    chip_noise.inputs["Detail"].default_value = 12.0
    chip_noise.inputs["Roughness"].default_value = 0.78

    mul_edge = nt.nodes.new("ShaderNodeMath")
    mul_edge.operation = 'MULTIPLY'

    chip_thresh = nt.nodes.new("ShaderNodeValToRGB")
    chip_thresh.color_ramp.elements[0].position = 0.44
    chip_thresh.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    chip_thresh.color_ramp.elements[1].position = 0.52
    chip_thresh.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)

    # Mix Base Color: Matte Black Polymer (0.022) -> Cold-Rolled Steel (0.50)
    mix_col = nt.nodes.new("ShaderNodeMix")
    mix_col.data_type = 'RGBA'
    mix_col.inputs["A"].default_value = (0.022, 0.022, 0.024, 1.0)
    mix_col.inputs["B"].default_value = (0.50, 0.50, 0.49, 1.0)

    # Mix Metallic: 0.0 (powder coat) -> 0.92 (bare steel)
    mix_met = nt.nodes.new("ShaderNodeMix")
    mix_met.data_type = 'FLOAT'
    mix_met.inputs["A"].default_value = 0.0
    mix_met.inputs["B"].default_value = 0.92

    # Mix Roughness: 0.48 (powder coat) -> 0.28 (bare steel)
    mix_rough = nt.nodes.new("ShaderNodeMix")
    mix_rough.data_type = 'FLOAT'
    mix_rough.inputs["A"].default_value = 0.48
    mix_rough.inputs["B"].default_value = 0.28

    # Step bump height down where paint chipped away + orange-peel on paint
    inv_chip = nt.nodes.new("ShaderNodeMath")
    inv_chip.operation = 'SUBTRACT'
    inv_chip.inputs[0].default_value = 1.0

    mul_peel = nt.nodes.new("ShaderNodeMath")
    mul_peel.operation = 'MULTIPLY'
    scale_paint_step = nt.nodes.new("ShaderNodeMath")
    scale_paint_step.operation = 'MULTIPLY'
    scale_paint_step.inputs[1].default_value = 2.2
    add_bump = nt.nodes.new("ShaderNodeMath")
    add_bump.operation = 'ADD'

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.08
    bump.inputs["Distance"].default_value = 0.0005

    nt.links.new(tc.outputs["UV"], peel.inputs["Vector"])
    nt.links.new(tc.outputs["UV"], chip_noise.inputs["Vector"])
    nt.links.new(attr.outputs["Fac"], mul_edge.inputs[0])
    nt.links.new(chip_noise.outputs["Fac"], mul_edge.inputs[1])
    nt.links.new(mul_edge.outputs["Value"], chip_thresh.inputs["Fac"])

    nt.links.new(chip_thresh.outputs["Color"], mix_col.inputs["Factor"])
    nt.links.new(chip_thresh.outputs["Color"], mix_met.inputs["Factor"])
    nt.links.new(chip_thresh.outputs["Color"], mix_rough.inputs["Factor"])

    nt.links.new(chip_thresh.outputs["Color"], inv_chip.inputs[1])
    nt.links.new(peel.outputs["Fac"], mul_peel.inputs[0])
    nt.links.new(inv_chip.outputs["Value"], mul_peel.inputs[1])
    nt.links.new(inv_chip.outputs["Value"], scale_paint_step.inputs[0])
    nt.links.new(mul_peel.outputs["Value"], add_bump.inputs[0])
    nt.links.new(scale_paint_step.outputs["Value"], add_bump.inputs[1])
    nt.links.new(add_bump.outputs["Value"], bump.inputs["Height"])

    nt.links.new(mix_col.outputs["Result"], bsdf.inputs["Base Color"])
    nt.links.new(mix_met.outputs["Result"], bsdf.inputs["Metallic"])
    nt.links.new(mix_rough.outputs["Result"], bsdf.inputs["Roughness"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def restore_torus_uvs_on_welds(weld_objs):
    """Restore clean circumferential U (major circle) & cross-section V (minor circle) UVs on all weld toruses."""
    for obj in weld_objs:
        me = obj.data
        bm = bmesh.new()
        bm.from_mesh(me)
        uv_layer = bm.loops.layers.uv.verify()
        # In local space, torus lies in XY plane revolved around Z
        radii = [math.hypot(v.co.x, v.co.y) for v in bm.verts]
        major_r = (min(radii) + max(radii)) * 0.5
        for f in bm.faces:
            # Handle seam wrapping cleanly per face around U=0/1
            us = []
            vs = []
            for loop in f.loops:
                x, y, z = loop.vert.co
                u = (math.atan2(y, x) + math.pi) / (2.0 * math.pi)
                r_xy = math.hypot(x, y) - major_r
                v = (math.atan2(z, r_xy) + math.pi) / (2.0 * math.pi)
                us.append(u)
                vs.append(v)
            # Unwrap seam jumps > 0.5 inside single face
            u_ref = us[0]
            for idx, loop in enumerate(f.loops):
                u = us[idx]
                if u - u_ref > 0.5:
                    u -= 1.0
                elif u_ref - u > 0.5:
                    u += 1.0
                loop[uv_layer].uv = (u, vs[idx])
        bm.to_mesh(me)
        bm.free()
        me.update()


def build_black_tig_weld_material():
    """All-black matte powder-coated weld material with circumferential stack-of-dimes TIG ripple."""
    mat = bpy.data.materials.new("Mat_Weld_PowderBlack")
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (0.024, 0.024, 0.026, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Roughness"].default_value = 0.45

    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    # Crescent phase curve across bead width V (adds gentle arc to each dime ripple!)
    mul_v = nt.nodes.new("ShaderNodeMath")
    mul_v.operation = 'MULTIPLY'
    mul_v.inputs[1].default_value = math.pi
    sin_v = nt.nodes.new("ShaderNodeMath")
    sin_v.operation = 'SINE'
    mul_crescent = nt.nodes.new("ShaderNodeMath")
    mul_crescent.operation = 'MULTIPLY'
    mul_crescent.inputs[1].default_value = 0.025
    add_u = nt.nodes.new("ShaderNodeMath")
    add_u.operation = 'ADD'

    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = 'BANDS'
    wave.bands_direction = 'X'
    wave.wave_profile = 'SIN'
    wave.inputs["Scale"].default_value = 12.0
    wave.inputs["Distortion"].default_value = 1.2
    wave.inputs["Detail"].default_value = 2.0

    # Combine TIG ripple with fine powder-coat orange peel
    peel = nt.nodes.new("ShaderNodeTexNoise")
    peel.inputs["Scale"].default_value = 320.0
    peel.inputs["Detail"].default_value = 4.0

    mul_peel = nt.nodes.new("ShaderNodeMath")
    mul_peel.operation = 'MULTIPLY'
    mul_peel.inputs[1].default_value = 0.16
    add_h = nt.nodes.new("ShaderNodeMath")
    add_h.operation = 'ADD'

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.95
    bump.inputs["Distance"].default_value = 0.0040

    nt.links.new(tc.outputs["UV"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Y"], mul_v.inputs[0])
    nt.links.new(mul_v.outputs["Value"], sin_v.inputs[0])
    nt.links.new(sin_v.outputs["Value"], mul_crescent.inputs[0])
    nt.links.new(sep.outputs["X"], add_u.inputs[0])
    nt.links.new(mul_crescent.outputs["Value"], add_u.inputs[1])
    nt.links.new(add_u.outputs["Value"], comb.inputs["X"])
    nt.links.new(sep.outputs["Y"], comb.inputs["Y"])
    nt.links.new(comb.outputs["Vector"], wave.inputs["Vector"])

    nt.links.new(tc.outputs["UV"], peel.inputs["Vector"])
    nt.links.new(peel.outputs["Fac"], mul_peel.inputs[0])
    nt.links.new(wave.outputs["Fac"], add_h.inputs[0])
    nt.links.new(mul_peel.outputs["Value"], add_h.inputs[1])
    nt.links.new(add_h.outputs["Value"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def main():
    bpy.ops.wm.open_mainfile(filepath="/Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass2_Metals.blend")

    frame_objs = [
        o for o in bpy.data.objects
        if o.type == 'MESH' and o.data.materials and o.data.materials[0].name == "Mat_Frame_MatteBlack"
    ]
    weld_objs = [
        o for o in bpy.data.objects
        if o.type == 'MESH' and o.data.materials and o.data.materials[0].name == "Mat_WeldBead_Steel"
    ]

    paint_frame_edge_wear_attributes(frame_objs)
    build_powder_coat_with_edge_chips()

    restore_torus_uvs_on_welds(weld_objs)
    m_weld = build_black_tig_weld_material()
    for o in weld_objs:
        o.data.materials[0] = m_weld

    remaining_grey_welds = sum(
        1 for o in bpy.data.objects if o.type == 'MESH' and o.data.materials and o.data.materials[0].name == "Mat_WeldBead_Steel"
    )
    print(
        f"PASS3_FRAME_WELD_AUDIT => frame_powder_parts={len(frame_objs)} (metallic=0), "
        f"black_tig_welds={len(weld_objs)}, remaining_grey_welds={remaining_grey_welds}"
    )
    assert remaining_grey_welds == 0

    out_blend = "/Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass3_Frame.blend"
    bpy.ops.wm.save_as_mainfile(filepath=out_blend)
    print(f"SAVED_PASS3_BLEND => {out_blend}")

    # Render Hero 128-sample + Close-up on Left Swingarm Pivot, Open Tube End, Welds & Footpeg Bracket
    scene = bpy.context.scene
    scene.cycles.samples = 128
    scene.render.resolution_x = 1400
    scene.render.resolution_y = 933
    scene.render.filepath = "/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/siep_lookdev_pass3_frame.png"
    bpy.ops.render.render(write_still=True)

    cam = scene.camera
    cam.data.dof.use_dof = False
    cam.location = Vector((-0.78, -0.58, 0.42))
    cam.rotation_euler = (Vector((-0.12, -0.22, 0.34)) - cam.location).normalized().to_track_quat('-Z', 'Y').to_euler()
    scene.cycles.samples = 96
    scene.render.resolution_x = 1100
    scene.render.resolution_y = 732
    scene.render.filepath = "/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/siep_lookdev_pass3_closeup.png"
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
