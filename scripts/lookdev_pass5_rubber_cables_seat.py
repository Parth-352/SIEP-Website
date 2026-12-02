"""
Look-Dev Pass 5: Rubber, Cables & Seat
Loads SIEP_LookDev_Pass4_Drivetrain.blend (with clean powertrain geometry) and upgrades:
1. Dusty Dark-Grey Dual-Sport Tires (Tire_Front_19in_Knobby & Tire_Rear_17in_Knobby):
   - 2048x2048 crisp embossed sidewall lettering textures ("110/80-19 M/C 59P" / "130/80-17 M/C 65P",
     "SIEP 7.0 SCRAMBLER", "DOT HB7E", directional rotation arrow) driven by SidewallUV polar coords
   - Dusty dark-grey worn rubber color, pale trail dust in tread roots, and scuffed knob edges
   - Rubber moulding vent-spew nibs scattered around outer shoulder knobs
2. Rulebook-Compliant Orange HV Cables + Heat-Shrink Boots + Printed Markings (ZERO Zip Ties!):
   - Packed 512x1024 repeating printed HV jacket strip along arc-length UV + satin XLPO sheath sheen
   - Matte dark heat-shrink cable-sleeve boots at every battery, MCB, fuse, controller & motor entry
   - Metal cushion clips for Throttle_Cable along Frame_MainPipe_R
3. Grained, Pleat-Creased & Waxed-Stitched Leather Bench Seat (Seat_Bench_Flat830, Seat_Piping, Seat_Pleat_1..6):
   - Dual-scale pebble leather grain normal + thigh/crown wear polish vs recessed seam shading
   - Tuck-and-roll pleat creasing & gather wrinkles along all 6 cross pleats
   - Physical waxed-thread stitching mesh seated cleanly along piping perimeter & pleat grooves
Saves /Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass5_RubberSeat.blend and renders hero + 3 close-ups.
"""

import math
import os
import sys
import bpy
import bmesh
import numpy as np
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import build_siep_pass1 as p1
import build_siep_pass2 as p2


# Minimal clean 5x7 bitmap glyphs for crisp upscaled sidewall & cable printing
FONT_5X7 = {
    'A': ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    'B': ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    'C': ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    'D': ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    'E': ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    'G': ["01111", "10000", "10000", "10111", "10001", "10001", "01110"],
    'H': ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    'I': ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
    'L': ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    'M': ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    'N': ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    'O': ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    'P': ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    'R': ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    'S': ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    'T': ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    'U': ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    'V': ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    'X': ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    '0': ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
    '1': ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    '2': ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    '3': ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    '5': ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    '7': ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    '8': ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    '9': ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
    '-': ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    '/': ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
    '.': ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
    '>': ["10000", "01000", "00100", "00010", "00100", "01000", "10000"],
    ' ': ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
}


def stamp_text_np(arr, text, x0, y0, sx, sy, val=1.0, vertical=False):
    cx, cy = x0, y0
    for ch in text:
        g = FONT_5X7.get(ch.upper(), FONT_5X7[' '])
        for row_i, row_str in enumerate(g):
            for col_i, bit in enumerate(row_str):
                if bit == '1':
                    if not vertical:
                        px = cx + col_i * sx
                        py = cy + (6 - row_i) * sy
                        arr[max(0, py):py + sy, max(0, px):px + sx] = val
                    else:
                        # Rotate 90 deg so text reads along +Y
                        px = cx + (6 - row_i) * sx
                        py = cy + col_i * sy
                        arr[max(0, py):py + sy, max(0, px):px + sx] = val
        if not vertical:
            cx += 6 * sx
        else:
            cy += 6 * sy


def smooth_box_blur(img, radius=2):
    out = img.copy()
    for _ in range(2):
        acc = np.zeros_like(out)
        cnt = 0
        for dy in range(-radius, radius + 1):
            for dx in range(-radius, radius + 1):
                shifted = np.roll(np.roll(out, dy, axis=0), dx, axis=1)
                acc += shifted
                cnt += 1
        out = acc / cnt
    return out


def ensure_collection(name):
    col = bpy.data.collections.get(name)
    if not col:
        col = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(col)
    return col


def build_tire_sidewall_texture(label_size, out_path):
    """Generate 2048x2048 polar sidewall relief texture (raised ribs + sharp embossed lettering + arrow)."""
    res = 2048
    mask = np.zeros((res, res), dtype=np.float32)

    # Outer & inner concentric sidewall mould parting rings (V around 0.20..0.80 mapped to full canvas)
    for y_band, thick in [(320, 8), (360, 4), (1680, 6), (1730, 10)]:
        mask[y_band:y_band + thick, :] = 0.65

    # Circumferential radial serration ribs between text blocks
    for deg_i in range(0, 360, 2):
        x = int((deg_i / 360.0) * res)
        if not ((20 <= deg_i <= 115) or (145 <= deg_i <= 215) or (245 <= deg_i <= 335)):
            mask[620:1420, max(0, x):min(res, x + 3)] = 0.35

    # Bold embossed lettering repeated cleanly in 3 quadrants around tire circumference
    stamp_text_np(mask, f"SIEP 7.0 SCRAMBLER   {label_size}", 90, 820, 7, 36, val=1.0)
    stamp_text_np(mask, "DOT HB7E   DUAL SPORT 80/20", 1120, 820, 7, 34, val=0.95)
    # Direction rotation arrow on lower sidewall band
    stamp_text_np(mask, "ROTATION  >>>", 740, 520, 8, 28, val=1.0)
    # Filled arrow chevron
    mask[560:615, 1180:1360] = 1.0
    for k in range(75):
        mask[587 - k:588 + k, 1360 + (75 - k)] = 1.0

    # Slight smooth bevel blur so raised rubber catches crisp specular rim highlights without harsh pixel stairs
    bump = smooth_box_blur(mask, radius=2)
    bump = np.clip(bump * 0.85 + mask * 0.35, 0.0, 1.0)

    rgb = np.zeros((res, res, 3), dtype=np.uint8)
    b8 = (bump * 255.0).astype(np.uint8)
    rgb[:, :, 0] = b8
    rgb[:, :, 1] = b8
    rgb[:, :, 2] = b8
    p2.write_png_rgb(out_path, res, res, rgb.tobytes())
    img = bpy.data.images.load(out_path, check_existing=False)
    img.colorspace_settings.name = 'Non-Color'
    img.pack()
    return img


def get_sidewall_v_bounds(obj):
    uv = obj.data.uv_layers.get("SidewallUV")
    if not uv:
        return (0.35, 0.82)
    sw_vs = []
    for poly in obj.data.polygons:
        n_w = obj.matrix_world.to_3x3() @ poly.normal
        # Pick relatively vertical sidewall strip away from tread crown & inner rim lip
        if abs(n_w.x) > 0.72:
            for li in poly.loop_indices:
                sw_vs.append(uv.data[li].uv[1])
    if not sw_vs:
        return (0.35, 0.82)
    lo = float(np.percentile(sw_vs, 6))
    hi = float(np.percentile(sw_vs, 94))
    return (lo, max(lo + 0.05, hi))


def apply_dusty_tires_and_nibs():
    col_fx = ensure_collection("04D_LookDev_TiresAndCables")
    specs = [
        ("Tire_Front_19in_Knobby", "110/80-19 M/C 59P", 0.345),
        ("Tire_Rear_17in_Knobby", "130/80-17 M/C 65P", 0.296),
    ]
    nib_mat = bpy.data.materials.get("Mat_Tire_Nib") or bpy.data.materials.new("Mat_Tire_Nib")
    n_nt = nib_mat.node_tree
    n_nt.nodes.clear()
    nout = n_nt.nodes.new("ShaderNodeOutputMaterial")
    nbsdf = n_nt.nodes.new("ShaderNodeBsdfPrincipled")
    nbsdf.inputs["Base Color"].default_value = (0.045, 0.044, 0.043, 1.0)
    nbsdf.inputs["Roughness"].default_value = 0.76
    n_nt.links.new(nbsdf.outputs["BSDF"], nout.inputs["Surface"])

    nib_count = 0
    for tname, size_lbl, tire_r in specs:
        obj = bpy.data.objects.get(tname)
        if not obj:
            continue
        v_lo, v_hi = get_sidewall_v_bounds(obj)
        sw_img = build_tire_sidewall_texture(size_lbl, f"/tmp/SIEP_{tname}_sidewall_2k.png")

        mat = bpy.data.materials.new(f"Mat_{tname}_LookDev")
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")

        # Polar SidewallUV remapped into exact flat sidewall [0.05..0.95] band
        uv_sw = nt.nodes.new("ShaderNodeUVMap")
        uv_sw.uv_map = "SidewallUV"
        sep_uv = nt.nodes.new("ShaderNodeSeparateXYZ")
        mr_v = nt.nodes.new("ShaderNodeMapRange")
        mr_v.inputs["From Min"].default_value = v_lo
        mr_v.inputs["From Max"].default_value = v_hi
        mr_v.inputs["To Min"].default_value = 0.05
        mr_v.inputs["To Max"].default_value = 0.95
        mr_v.clamp = True
        comb_uv = nt.nodes.new("ShaderNodeCombineXYZ")
        tex_sw = nt.nodes.new("ShaderNodeTexImage")
        tex_sw.image = sw_img
        tex_sw.extension = 'REPEAT'

        # Micro-rubber pore texture + trail dust inside tread valleys (radial R < crown, Object space!)
        tc = nt.nodes.new("ShaderNodeTexCoord")
        sep_o = nt.nodes.new("ShaderNodeSeparateXYZ")
        comb_yz = nt.nodes.new("ShaderNodeCombineXYZ")
        rad_len = nt.nodes.new("ShaderNodeVectorMath")
        rad_len.operation = 'LENGTH'

        # Tread crown scuff zone vs sidewall/valley dust zone
        scuff_ramp = nt.nodes.new("ShaderNodeValToRGB")
        scuff_ramp.color_ramp.elements[0].position = 0.0
        scuff_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
        scuff_ramp.color_ramp.elements[1].position = 1.0
        mr_crown = nt.nodes.new("ShaderNodeMapRange")
        mr_crown.inputs["From Min"].default_value = tire_r * 0.88
        mr_crown.inputs["From Max"].default_value = tire_r * 0.99
        mr_crown.clamp = True

        dust_noise = nt.nodes.new("ShaderNodeTexNoise")
        dust_noise.inputs["Scale"].default_value = 26.0
        dust_noise.inputs["Detail"].default_value = 10.0
        dust_noise.inputs["Roughness"].default_value = 0.72
        dust_ramp = nt.nodes.new("ShaderNodeValToRGB")
        dust_ramp.color_ramp.elements[0].position = 0.44
        dust_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
        dust_ramp.color_ramp.elements[1].position = 0.72
        dust_ramp.color_ramp.elements[1].color = (0.68, 0.68, 0.68, 1.0)

        grain_noise = nt.nodes.new("ShaderNodeTexNoise")
        grain_noise.inputs["Scale"].default_value = 340.0
        grain_noise.inputs["Detail"].default_value = 8.0

        # Base rubber (Linear RGB!): dusty dark charcoal rubber (0.019) -> scuffed lighter edge (0.038) -> subtle dry trail dust (0.072, 0.062, 0.048)
        mix_scuff = nt.nodes.new("ShaderNodeMix")
        mix_scuff.data_type = 'RGBA'
        mix_scuff.inputs["A"].default_value = (0.018, 0.018, 0.019, 1.0)
        mix_scuff.inputs["B"].default_value = (0.038, 0.037, 0.035, 1.0)

        mix_dust = nt.nodes.new("ShaderNodeMix")
        mix_dust.data_type = 'RGBA'
        mix_dust.inputs["B"].default_value = (0.072, 0.062, 0.048, 1.0)

        # Raised sidewall lettering slightly cleaner/glossier on letter tops (0.50) vs matte dusty casing (0.82)
        mix_r1 = nt.nodes.new("ShaderNodeMix")
        mix_r1.data_type = 'FLOAT'
        mix_r1.inputs["A"].default_value = 0.82
        mix_r1.inputs["B"].default_value = 0.58  # Scuffed knob crowns

        mix_r2 = nt.nodes.new("ShaderNodeMix")
        mix_r2.data_type = 'FLOAT'
        mix_r2.inputs["B"].default_value = 0.46  # Embossed sidewall text sheen

        # Combine sidewall relief + fine rubber grain bump
        bump_comb = nt.nodes.new("ShaderNodeMath")
        bump_comb.operation = 'ADD'
        sw_gain = nt.nodes.new("ShaderNodeMath")
        sw_gain.operation = 'MULTIPLY'
        sw_gain.inputs[1].default_value = 0.90
        gr_gain = nt.nodes.new("ShaderNodeMath")
        gr_gain.operation = 'MULTIPLY'
        gr_gain.inputs[1].default_value = 0.12
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.78
        bump.inputs["Distance"].default_value = 0.0022

        nt.links.new(uv_sw.outputs["UV"], sep_uv.inputs["Vector"])
        nt.links.new(sep_uv.outputs["X"], comb_uv.inputs["X"])
        nt.links.new(sep_uv.outputs["Y"], mr_v.inputs["Value"])
        nt.links.new(mr_v.outputs["Result"], comb_uv.inputs["Y"])
        nt.links.new(comb_uv.outputs["Vector"], tex_sw.inputs["Vector"])

        nt.links.new(tc.outputs["Object"], sep_o.inputs["Vector"])
        nt.links.new(sep_o.outputs["Y"], comb_yz.inputs["Y"])
        nt.links.new(sep_o.outputs["Z"], comb_yz.inputs["Z"])
        nt.links.new(comb_yz.outputs["Vector"], rad_len.inputs[0])
        nt.links.new(rad_len.outputs["Value"], mr_crown.inputs["Value"])

        nt.links.new(tc.outputs["Object"], dust_noise.inputs["Vector"])
        nt.links.new(dust_noise.outputs["Fac"], dust_ramp.inputs["Fac"])
        nt.links.new(tc.outputs["UV"], grain_noise.inputs["Vector"])

        nt.links.new(mr_crown.outputs["Result"], mix_scuff.inputs["Factor"])
        nt.links.new(mix_scuff.outputs["Result"], mix_dust.inputs["A"])
        nt.links.new(dust_ramp.outputs["Color"], mix_dust.inputs["Factor"])

        nt.links.new(mr_crown.outputs["Result"], mix_r1.inputs["Factor"])
        nt.links.new(mix_r1.outputs["Result"], mix_r2.inputs["A"])
        nt.links.new(tex_sw.outputs["Color"], mix_r2.inputs["Factor"])

        nt.links.new(tex_sw.outputs["Color"], sw_gain.inputs[0])
        nt.links.new(grain_noise.outputs["Fac"], gr_gain.inputs[0])
        nt.links.new(sw_gain.outputs["Value"], bump_comb.inputs[0])
        nt.links.new(gr_gain.outputs["Value"], bump_comb.inputs[1])
        nt.links.new(bump_comb.outputs["Value"], bump.inputs["Height"])

        nt.links.new(mix_dust.outputs["Result"], bsdf.inputs["Base Color"])
        nt.links.new(mix_r2.outputs["Result"], bsdf.inputs["Roughness"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

        obj.data.materials[0] = mat

        # Build batched moulding vent-spew nibs along outer shoulder knobs!
        bm_nib = bmesh.new()
        center_w = obj.location.copy()
        if center_w.length < 0.01:
            # Origin at world 0 -> compute bbox center
            pts_w = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
            center_w = sum(pts_w, Vector((0, 0, 0))) / 8.0

        # Sample shoulder vertices evenly by polar angle (every 20 degrees on L & R shoulders)
        best_by_bin = {}
        for v in obj.data.vertices:
            pw = obj.matrix_world @ v.co
            rel = pw - center_w
            rad_yz = math.hypot(rel.y, rel.z)
            if abs(rel.x) > 0.036 and rad_yz > tire_r * 0.90:
                ang_bin = int((math.atan2(rel.z, rel.y) + math.pi) / (2 * math.pi) * 18)
                side_k = 1 if rel.x > 0 else -1
                key = (side_k, ang_bin)
                if key not in best_by_bin or rad_yz > best_by_bin[key][0]:
                    best_by_bin[key] = (rad_yz, pw, rel.normalized())

        for (side_k, _), (_, pw, r_dir) in sorted(best_by_bin.items()):
            dir_out = (r_dir * 0.72 + Vector((side_k * 0.68, 0.0, 0.0))).normalized()
            p0 = pw - dir_out * 0.001
            p1_n = pw + dir_out * 0.0065
            mat_b = bmesh.ops.create_cone(
                bm_nib,
                cap_ends=True,
                cap_tris=True,
                segments=6,
                radius1=0.00075,
                radius2=0.00045,
                depth=(p1_n - p0).length,
            )
            mid = (p0 + p1_n) * 0.5
            q = dir_out.to_track_quat('Z', 'Y').to_matrix().to_4x4()
            q.translation = mid
            bmesh.ops.transform(bm_nib, matrix=q, verts=mat_b["verts"])
            nib_count += 1

        p1.assign_box_projected_uvs(bm_nib, metric_scale=2.0)
        nm_mesh = bpy.data.meshes.new(f"TireVentNibsMesh_{tname}")
        bm_nib.to_mesh(nm_mesh)
        bm_nib.free()
        nm_obj = bpy.data.objects.new(f"TireVentNibs_{tname}", nm_mesh)
        bpy.context.scene.collection.objects.link(nm_obj)
        p1.attach_obj(nm_obj, col_fx, nib_mat)

    return nib_count


def apply_hv_cable_print_and_boots():
    """Upgrade Mat_HV_Orange with repeating XLPO printed strip + satin coat + add heat-shrink boots & control clips."""
    w, h = 512, 1024
    # Base satin XLPO safety orange RGB ~ (242, 95, 16)
    mask = np.zeros((h, w), dtype=np.float32)
    # Stamp repeating text longitudinally along Y (V) on two opposite flanks (x=95 and x=350)
    stamp_text_np(mask, "SIEP EV  72V HV  35MM2 XLPO  125C", 85, 45, 5, 5, val=1.0, vertical=True)
    stamp_text_np(mask, "HIGH VOLTAGE  72V-120V  XLPO", 340, 80, 5, 5, val=1.0, vertical=True)

    col_arr = np.zeros((h, w, 3), dtype=np.uint8)
    col_arr[:, :, 0] = 242
    col_arr[:, :, 1] = 96
    col_arr[:, :, 2] = 16
    # Dark charcoal crisp ink markings
    ink = mask > 0.5
    col_arr[ink, 0] = 28
    col_arr[ink, 1] = 24
    col_arr[ink, 2] = 22

    out_p = "/tmp/SIEP_HVCable_Strip.png"
    p2.write_png_rgb(out_p, w, h, col_arr.tobytes())
    img = bpy.data.images.load(out_p, check_existing=False)
    img.pack()

    mat = bpy.data.materials.get("Mat_HV_Orange") or bpy.data.materials.new("Mat_HV_Orange")
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.34
    bsdf.inputs["Coat Weight"].default_value = 0.18
    bsdf.inputs["Coat Roughness"].default_value = 0.22

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.0, 1.35, 1.0)
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.extension = 'REPEAT'

    # Fine longitudinal extrusion micro-striations along wire
    mp_ext = nt.nodes.new("ShaderNodeMapping")
    mp_ext.inputs["Scale"].default_value = (65.0, 2.0, 1.0)
    ext_n = nt.nodes.new("ShaderNodeTexNoise")
    ext_n.inputs["Scale"].default_value = 6.0
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.06
    bump.inputs["Distance"].default_value = 0.0003

    nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], tex.inputs["Vector"])
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tc.outputs["UV"], mp_ext.inputs["Vector"])
    nt.links.new(mp_ext.outputs["Vector"], ext_n.inputs["Vector"])
    nt.links.new(ext_n.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # Heat-shrink sleeve boots + control wire metal clips (STRICTLY NO zip ties!)
    col_fx = ensure_collection("04D_LookDev_TiresAndCables")
    hs_mat = bpy.data.materials.get("Mat_HeatShrink_Black") or bpy.data.materials.new("Mat_HeatShrink_Black")
    hs_nt = hs_mat.node_tree
    hs_nt.nodes.clear()
    ho = hs_nt.nodes.new("ShaderNodeOutputMaterial")
    hb = hs_nt.nodes.new("ShaderNodeBsdfPrincipled")
    hb.inputs["Base Color"].default_value = (0.025, 0.025, 0.027, 1.0)
    hb.inputs["Roughness"].default_value = 0.46
    hs_nt.links.new(hb.outputs["BSDF"], ho.inputs["Surface"])

    boot_specs = [
        ("CableBoot_Batt_Pos", (0.072, -0.022, 0.625), (0.080, -0.029, 0.642), 0.0054, 0.0046),
        ("CableBoot_Batt_Neg", (-0.072, -0.022, 0.565), (-0.086, -0.038, 0.572), 0.0054, 0.0046),
        ("CableBoot_MCB_In", (0.145, -0.042, 0.742), (0.143, -0.032, 0.752), 0.0055, 0.0046),
        ("CableBoot_MCB_Out", (0.145, -0.042, 0.674), (0.144, -0.060, 0.662), 0.0055, 0.0046),
        ("CableBoot_Fuse_In", (0.145, -0.118, 0.637), (0.144, -0.115, 0.652), 0.0055, 0.0046),
        ("CableBoot_Fuse_Out", (0.145, -0.118, 0.553), (0.142, -0.130, 0.538), 0.0055, 0.0046),
        ("CableBoot_Ctrl_Pos", (0.056, -0.100, 0.474), (0.072, -0.112, 0.484), 0.0054, 0.0046),
        ("CableBoot_Ctrl_Neg", (-0.056, -0.082, 0.474), (-0.076, -0.098, 0.482), 0.0054, 0.0046),
        ("CableBoot_Ctrl_TPS", (0.056, -0.036, 0.456), (0.066, -0.044, 0.478), 0.0046, 0.0038),
        ("CableBoot_Phase_U_Ctrl", (-0.024, -0.136, 0.420), (-0.024, -0.144, 0.410), 0.0052, 0.0045),
        ("CableBoot_Phase_V_Ctrl", (0.000, -0.136, 0.420), (0.000, -0.144, 0.410), 0.0052, 0.0045),
        ("CableBoot_Phase_W_Ctrl", (0.024, -0.136, 0.420), (0.024, -0.144, 0.410), 0.0052, 0.0045),
        ("CableBoot_Phase_U_Motor", (-0.024, -0.144, 0.372), (-0.024, -0.148, 0.382), 0.0054, 0.0045),
        ("CableBoot_Phase_V_Motor", (0.000, -0.144, 0.372), (0.000, -0.148, 0.382), 0.0054, 0.0045),
        ("CableBoot_Phase_W_Motor", (0.024, -0.144, 0.372), (0.024, -0.148, 0.382), 0.0054, 0.0045),
    ]
    boot_count = 0
    for bname, p0, p1_b, r1, r2 in boot_specs:
        v0, v1 = Vector(p0), Vector(p1_b)
        bm = bmesh.new()
        res_c = bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=True, segments=14,
            radius1=r1, radius2=r2, depth=(v1 - v0).length,
        )
        q = (v1 - v0).normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4()
        q.translation = (v0 + v1) * 0.5
        bmesh.ops.transform(bm, matrix=q, verts=res_c["verts"])
        p1.assign_box_projected_uvs(bm, metric_scale=2.0)
        me = bpy.data.meshes.new(bname)
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new(bname, me)
        bpy.context.scene.collection.objects.link(ob)
        p1.attach_obj(ob, col_fx, hs_mat)
        boot_count += 1

    # Two rulebook-compliant metal/rubber cushion clips anchoring Throttle_Cable along Frame_MainPipe_R
    clip_mat = bpy.data.materials.get("Mat_Alloy_BeadBlasted") or hs_mat
    for idx_t, tpos in enumerate([(p1.FRAME_X - 0.006, 0.195, 0.790), (p1.FRAME_X - 0.006, 0.030, 0.768)]):
        cl_o = p1.make_quad_box(f"ThrottleClip_Metal_{idx_t+1}", tpos, (0.016, 0.012, 0.014), col_fx, clip_mat, bevel=0.0015)
        bm_c = bmesh.new()
        bm_c.from_mesh(cl_o.data)
        p1.assign_box_projected_uvs(bm_c, metric_scale=2.0)
        bm_c.to_mesh(cl_o.data)
        bm_c.free()

    return boot_count


def apply_leather_seat_and_stitching():
    """Upgrade Seat_Bench_Flat830 + Seat_Piping + Seat_Pleat_* with pebble leather grain, real 3D pleat pillowing & waxed thread."""
    seat_obj = bpy.data.objects.get("Seat_Bench_Flat830")
    if seat_obj:
        # Add clean subdivision along top cushion and sculpt subtle tuck-and-roll pleat dips + pillowing!
        bm_s = bmesh.new()
        bm_s.from_mesh(seat_obj.data)
        bmesh.ops.subdivide_edges(bm_s, edges=bm_s.edges[:], cuts=4, use_grid_fill=True)
        for v in bm_s.verts:
            if v.co.z > 0.822 and abs(v.co.x) < 0.092 and -0.64 <= v.co.y <= -0.16:
                # 6 pleats every 0.08m centered at -0.20, -0.28, -0.36, -0.44, -0.52, -0.60
                phase = ((v.co.y + 0.60) / 0.08) % 1.0
                seam_dist = 0.5 - abs(phase - 0.5)  # 0.0 at seam, 0.5 mid-pleat
                # Edge taper across X
                x_taper = max(0.0, 1.0 - (abs(v.co.x) / 0.092) ** 2)
                # Cushion dip right at seam (-2.8mm) vs bowed pillow mid-pleat (+1.6mm)
                disp = (-0.0028 + 0.0044 * math.sin(min(1.0, seam_dist / 0.5) * (math.pi * 0.5))) * x_taper
                v.co.z += disp
        ng = [f for f in bm_s.faces if len(f.verts) > 4]
        if ng:
            bmesh.ops.poke(bm_s, faces=ng)
        bmesh.ops.recalc_face_normals(bm_s, faces=bm_s.faces)
        p1.assign_box_projected_uvs(bm_s, metric_scale=2.0)
        bm_s.to_mesh(seat_obj.data)
        bm_s.free()
        for pol in seat_obj.data.polygons:
            pol.use_smooth = True

        mat = bpy.data.materials.get("Mat_Seat_BenchLeather") or bpy.data.materials.new("Mat_Seat_BenchLeather")
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Sheen Weight"].default_value = 0.14

        tc = nt.nodes.new("ShaderNodeTexCoord")
        geom = nt.nodes.new("ShaderNodeNewGeometry")
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")

        # Fine dual-scale pebble leather grain
        v_grain = nt.nodes.new("ShaderNodeTexVoronoi")
        v_grain.feature = 'F1'
        v_grain.inputs["Scale"].default_value = 320.0
        v_grain.inputs["Randomness"].default_value = 0.90

        micro_grain = nt.nodes.new("ShaderNodeTexNoise")
        micro_grain.inputs["Scale"].default_value = 460.0
        micro_grain.inputs["Detail"].default_value = 8.0

        # Tuck-and-roll pleat crease factor repeated every 0.080m along Y (aligned with Seat_Pleat_1..6 at -0.20..-0.60!)
        # Wave Bands along Y at period -> Scale = 1 / (2 * 0.080) = 6.25? Check ShaderNodeTexWave period: Bands period = 2 / Scale => Scale = 1 / 0.04 = 12.5!
        # Use Math MODULO cleanly so seams fall EXACTLY at Y = -0.20, -0.28, -0.36, -0.44, -0.52, -0.60!
        y_shift = nt.nodes.new("ShaderNodeMath")
        y_shift.operation = 'ADD'
        y_shift.inputs[1].default_value = 0.60  # -0.60 -> 0.0, -0.52 -> 0.08 ... -0.20 -> 0.40!
        y_div = nt.nodes.new("ShaderNodeMath")
        y_div.operation = 'DIVIDE'
        y_div.inputs[1].default_value = 0.08
        y_frac = nt.nodes.new("ShaderNodeMath")
        y_frac.operation = 'FRACT'
        # Distance from nearest seam (0 or 1): 0.5 - abs(frac - 0.5) => 0 at seam, 0.5 midway
        sub_half = nt.nodes.new("ShaderNodeMath")
        sub_half.operation = 'SUBTRACT'
        sub_half.inputs[1].default_value = 0.5
        abs_h = nt.nodes.new("ShaderNodeMath")
        abs_h.operation = 'ABSOLUTE'
        seam_d = nt.nodes.new("ShaderNodeMath")
        seam_d.operation = 'SUBTRACT'
        seam_d.inputs[0].default_value = 0.5

        # Top pleat zone mask: |X| < 0.092 AND Y in [-0.62..-0.18] AND Z > 0.812
        abs_x = nt.nodes.new("ShaderNodeMath")
        abs_x.operation = 'ABSOLUTE'
        mask_x = nt.nodes.new("ShaderNodeMapRange")
        mask_x.inputs["From Min"].default_value = 0.086
        mask_x.inputs["From Max"].default_value = 0.096
        mask_x.inputs["To Min"].default_value = 1.0
        mask_x.inputs["To Max"].default_value = 0.0
        mask_x.clamp = True

        mask_z = nt.nodes.new("ShaderNodeMapRange")
        mask_z.inputs["From Min"].default_value = 0.808
        mask_z.inputs["From Max"].default_value = 0.822
        mask_z.clamp = True

        top_mask = nt.nodes.new("ShaderNodeMath")
        top_mask.operation = 'MULTIPLY'

        # Sharp crease depth at seam_d < 0.08
        crease_ramp = nt.nodes.new("ShaderNodeValToRGB")
        crease_ramp.color_ramp.elements[0].position = 0.0
        crease_ramp.color_ramp.elements[0].color = (1.0, 1.0, 1.0, 1.0)
        crease_ramp.color_ramp.elements[1].position = 0.14
        crease_ramp.color_ramp.elements[1].color = (0.0, 0.0, 0.0, 1.0)

        masked_crease = nt.nodes.new("ShaderNodeMath")
        masked_crease.operation = 'MULTIPLY'

        # Gather wrinkles radiating perpendicular to seams (high freq along X, fading away from seam)
        mp_wr = nt.nodes.new("ShaderNodeMapping")
        mp_wr.inputs["Scale"].default_value = (135.0, 16.0, 18.0)
        wr_noise = nt.nodes.new("ShaderNodeTexNoise")
        wr_noise.inputs["Scale"].default_value = 1.8
        wr_noise.inputs["Detail"].default_value = 6.0
        wr_mul = nt.nodes.new("ShaderNodeMath")
        wr_mul.operation = 'MULTIPLY'

        # Worn center thigh/sit-bone polish (noise + centered X mask)
        wear_noise = nt.nodes.new("ShaderNodeTexNoise")
        wear_noise.inputs["Scale"].default_value = 14.0
        wear_noise.inputs["Detail"].default_value = 8.0

        # Leather color: espresso brown saddle leather + darker crease cavity
        col_ramp = nt.nodes.new("ShaderNodeValToRGB")
        col_ramp.color_ramp.elements[0].position = 0.25
        col_ramp.color_ramp.elements[0].color = (0.058, 0.036, 0.022, 1.0)
        col_ramp.color_ramp.elements[1].position = 0.78
        col_ramp.color_ramp.elements[1].color = (0.125, 0.080, 0.048, 1.0)

        mix_crease_c = nt.nodes.new("ShaderNodeMix")
        mix_crease_c.data_type = 'RGBA'
        mix_crease_c.inputs["B"].default_value = (0.026, 0.015, 0.009, 1.0)

        # Roughness: polished crown 0.44 -> grain crevice / seam 0.72
        mix_r = nt.nodes.new("ShaderNodeMix")
        mix_r.data_type = 'FLOAT'
        mix_r.inputs["A"].default_value = 0.44
        mix_r.inputs["B"].default_value = 0.74

        # Combine inverted pebble distance (convex pebble dome) minus seam trench + gather wrinkles
        inv_v = nt.nodes.new("ShaderNodeMath")
        inv_v.operation = 'SUBTRACT'
        inv_v.inputs[0].default_value = 1.0
        g_scale = nt.nodes.new("ShaderNodeMath")
        g_scale.operation = 'MULTIPLY'
        g_scale.inputs[1].default_value = 0.35
        h1 = nt.nodes.new("ShaderNodeMath")
        h1.operation = 'SUBTRACT'
        c_scale = nt.nodes.new("ShaderNodeMath")
        c_scale.operation = 'MULTIPLY'
        c_scale.inputs[1].default_value = 0.85
        h2 = nt.nodes.new("ShaderNodeMath")
        h2.operation = 'ADD'
        w_scale = nt.nodes.new("ShaderNodeMath")
        w_scale.operation = 'MULTIPLY'
        w_scale.inputs[1].default_value = 0.30

        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.52
        bump.inputs["Distance"].default_value = 0.0022

        nt.links.new(tc.outputs["Object"], v_grain.inputs["Vector"])
        nt.links.new(tc.outputs["Object"], micro_grain.inputs["Vector"])
        nt.links.new(tc.outputs["Object"], wear_noise.inputs["Vector"])
        nt.links.new(geom.outputs["Position"], sep.inputs["Vector"])
        nt.links.new(tc.outputs["Object"], mp_wr.inputs["Vector"])
        nt.links.new(mp_wr.outputs["Vector"], wr_noise.inputs["Vector"])

        nt.links.new(sep.outputs["Y"], y_shift.inputs[0])
        nt.links.new(y_shift.outputs["Value"], y_div.inputs[0])
        nt.links.new(y_div.outputs["Value"], y_frac.inputs[0])
        nt.links.new(y_frac.outputs["Value"], sub_half.inputs[0])
        nt.links.new(sub_half.outputs["Value"], abs_h.inputs[0])
        nt.links.new(abs_h.outputs["Value"], seam_d.inputs[1])
        nt.links.new(seam_d.outputs["Value"], crease_ramp.inputs["Fac"])

        nt.links.new(sep.outputs["X"], abs_x.inputs[0])
        nt.links.new(abs_x.outputs["Value"], mask_x.inputs["Value"])
        nt.links.new(sep.outputs["Z"], mask_z.inputs["Value"])
        nt.links.new(mask_x.outputs["Result"], top_mask.inputs[0])
        nt.links.new(mask_z.outputs["Result"], top_mask.inputs[1])
        nt.links.new(crease_ramp.outputs["Color"], masked_crease.inputs[0])
        nt.links.new(top_mask.outputs["Value"], masked_crease.inputs[1])

        nt.links.new(masked_crease.outputs["Value"], wr_mul.inputs[0])
        nt.links.new(wr_noise.outputs["Fac"], wr_mul.inputs[1])

        nt.links.new(wear_noise.outputs["Fac"], col_ramp.inputs["Fac"])
        nt.links.new(col_ramp.outputs["Color"], mix_crease_c.inputs["A"])
        nt.links.new(masked_crease.outputs["Value"], mix_crease_c.inputs["Factor"])

        nt.links.new(v_grain.outputs["Distance"], mix_r.inputs["Factor"])

        nt.links.new(v_grain.outputs["Distance"], inv_v.inputs[1])
        nt.links.new(inv_v.outputs["Value"], g_scale.inputs[0])
        nt.links.new(masked_crease.outputs["Value"], c_scale.inputs[0])
        nt.links.new(g_scale.outputs["Value"], h1.inputs[0])
        nt.links.new(c_scale.outputs["Value"], h1.inputs[1])
        nt.links.new(wr_mul.outputs["Value"], w_scale.inputs[0])
        nt.links.new(h1.outputs["Value"], h2.inputs[0])
        nt.links.new(w_scale.outputs["Value"], h2.inputs[1])
        nt.links.new(h2.outputs["Value"], bump.inputs["Height"])

        nt.links.new(mix_crease_c.outputs["Result"], bsdf.inputs["Base Color"])
        nt.links.new(mix_r.outputs["Result"], bsdf.inputs["Roughness"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

        seat_obj.data.materials[0] = mat

    # Upgrade Seat_Piping shader (dark saddle welt w/ stitched texture + subtle grain)
    pip_mat = bpy.data.materials.get("Mat_Seat_Piping")
    if pip_mat:
        nt = pip_mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Base Color"].default_value = (0.042, 0.026, 0.017, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.56
        tc = nt.nodes.new("ShaderNodeTexCoord")
        vn = nt.nodes.new("ShaderNodeTexVoronoi")
        vn.inputs["Scale"].default_value = 220.0
        bm = nt.nodes.new("ShaderNodeBump")
        bm.inputs["Strength"].default_value = 0.25
        bm.inputs["Distance"].default_value = 0.0005
        nt.links.new(tc.outputs["Object"], vn.inputs["Vector"])
        nt.links.new(vn.outputs["Distance"], bm.inputs["Height"])
        nt.links.new(bm.outputs["Normal"], bsdf.inputs["Normal"])
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # Tuck rigid legacy Seat_Pleat_1..6 bars inside cushion so only sculpted 3D seams + stitches show
    for pi in range(1, 7):
        po = bpy.data.objects.get(f"Seat_Pleat_{pi}")
        if po:
            po.location.z -= 0.0065

    # Build fine waxed-tan thread stitches along Seat_Piping perimeter & Seat_Pleat_1..6 seams!
    col_fx = ensure_collection("04D_LookDev_TiresAndCables")
    stitch_mat = bpy.data.materials.get("Mat_Seat_StitchThread") or bpy.data.materials.new("Mat_Seat_StitchThread")
    snt = stitch_mat.node_tree
    snt.nodes.clear()
    so = snt.nodes.new("ShaderNodeOutputMaterial")
    sb = snt.nodes.new("ShaderNodeBsdfPrincipled")
    sb.inputs["Base Color"].default_value = (0.34, 0.24, 0.14, 1.0)
    sb.inputs["Roughness"].default_value = 0.72
    sb.inputs["Sheen Weight"].default_value = 0.35
    snt.links.new(sb.outputs["BSDF"], so.inputs["Surface"])

    bm_st = bmesh.new()
    stitch_cnt = 0

    def add_stitch_dash(p_a, p_b):
        nonlocal stitch_cnt
        v_a, v_b = Vector(p_a), Vector(p_b)
        d = (v_b - v_a)
        if d.length < 1e-4:
            return
        res = bmesh.ops.create_cone(bm_st, cap_ends=True, cap_tris=True, segments=6, radius1=0.00055, radius2=0.00055, depth=d.length)
        q = d.normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4()
        q.translation = (v_a + v_b) * 0.5
        bmesh.ops.transform(bm_st, matrix=q, verts=res["verts"])
        stitch_cnt += 1

    # Single-row waxed stitch following the exact sculpted 3D seam valley curve across all 6 pleats!
    for py in (-0.20, -0.28, -0.36, -0.44, -0.52, -0.60):
        for ix in range(24):
            x0 = -0.088 + ix * 0.0073
            x1 = x0 + 0.0046
            z0 = 0.8300 - 0.0028 * max(0.0, 1.0 - (abs(x0) / 0.092) ** 2) + 0.00025
            z1 = 0.8300 - 0.0028 * max(0.0, 1.0 - (abs(x1) / 0.092) ** 2) + 0.00025
            add_stitch_dash((x0, py, z0), (x1, py, z1))

    # Perimeter waxed stitches running just above Seat_Piping welt (Z = 0.783, L & R flanks)
    for sx in (-0.1185, 0.1185):
        for iy in range(62):
            y0 = -0.715 + iy * 0.0102
            y1 = y0 + 0.0064
            add_stitch_dash((sx, y0, 0.784), (sx, y1, 0.784))

    p1.assign_box_projected_uvs(bm_st, metric_scale=2.0)
    st_mesh = bpy.data.meshes.new("SeatStitchingMesh")
    bm_st.to_mesh(st_mesh)
    bm_st.free()
    st_obj = bpy.data.objects.new("Seat_Stitching_WaxedThread", st_mesh)
    bpy.context.scene.collection.objects.link(st_obj)
    p1.attach_obj(st_obj, col_fx, stitch_mat)

    return stitch_cnt


def main():
    in_blend = "/Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass4_Drivetrain.blend"
    bpy.ops.wm.open_mainfile(filepath=in_blend)

    nib_count = apply_dusty_tires_and_nibs()
    boot_count = apply_hv_cable_print_and_boots()
    stitch_count = apply_leather_seat_and_stitching()

    print(f"PASS5_RUBBER_CABLES_SEAT_AUDIT => sidewall_2k=2, tire_nibs={nib_count}, hv_printed_boots={boot_count}, seat_stitches={stitch_count}, zip_ties=0")

    out_blend = "/Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass5_RubberSeat.blend"
    bpy.ops.wm.save_as_mainfile(filepath=out_blend)
    print(f"SAVED_PASS5_BLEND => {out_blend}")

    scene = bpy.context.scene
    cam = scene.camera
    cam.data.dof.use_dof = False

    # 1) Hero view
    scene.cycles.samples = 96
    scene.render.resolution_x = 1400
    scene.render.resolution_y = 933
    cam.location = Vector((2.15, 1.55, 0.88))
    cam.rotation_euler = (Vector((-0.02, 0.04, 0.44)) - cam.location).normalized().to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = "/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/siep_lookdev_pass5_hero.png"
    bpy.ops.render.render(write_still=True)

    # 2) Front tire sidewall lettering + moulding nibs + scuffed knobs close-up
    scene.cycles.samples = 72
    scene.render.resolution_x = 1100
    scene.render.resolution_y = 732
    cam.location = Vector((1.05, 1.18, 0.42))
    cam.rotation_euler = (Vector((0.04, 0.74, 0.36)) - cam.location).normalized().to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = "/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/siep_lookdev_pass5_tire.png"
    bpy.ops.render.render(write_still=True)

    # 3) Orange HV printed cables, heat-shrink boots & metal clamps close-up
    cam.location = Vector((0.68, -0.38, 0.68))
    cam.rotation_euler = (Vector((0.06, -0.09, 0.56)) - cam.location).normalized().to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = "/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/siep_lookdev_pass5_cables.png"
    bpy.ops.render.render(write_still=True)

    # 4) Leather seat grain, pleat creasing & waxed stitching close-up
    cam.location = Vector((0.56, -0.18, 1.06))
    cam.rotation_euler = (Vector((0.0, -0.40, 0.81)) - cam.location).normalized().to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = "/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/siep_lookdev_pass5_seat.png"
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
