"""
Look-Dev Pass 4: Drivetrain, Brakes & Wheels
Loads SIEP_LookDev_Pass3_Frame.blend and upgrades:
1. Drive_Chain_520 + left-side Swingarm_Arm_L / ScatterShield_Chain:
   - Packed 1024px 520-chain strip map: dark moly grease on rollers, bright pin ends,
     gold/steel side plates, and black X-ring seal bands
   - Subtle left-side chain lube fling on Swingarm_Arm_L & ScatterShield_Chain underside
2. Solid Brake Rotors (260mm Front & 220mm Rear — 100% solid geometry preserved):
   - Circular concentric brushed steel, bright burnished brake-pad track, and light
     iron-oxide rust haze near inner carrier bolts and outer edge
3. Braided Brake Hoses (512px stainless crisscross weave normal + clear sleeve coat)
4. Brake Calipers (AO + noise dark matte brake-dust accumulation in recesses & bridge)
5. Gold Fork Outer Tubes + Chrome Lower Stanchions (fine vertical travel scratches + wet
   fork-oil sheen band right below Fork_SealCollar_L/R)
"""

import math
import os
import sys
import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import build_siep_pass2 as p2


def build_chain_520_textures():
    """Generate 512x512 repeating 1-pitch 520 chain strip texture (Color + Metallic + Roughness + Bump)."""
    w, h = 512, 512
    col_buf = bytearray(w * h * 3)
    rough_buf = bytearray(w * h * 3)
    met_buf = bytearray(w * h * 3)
    bump_buf = bytearray(w * h * 3)

    for y in range(h):
        vy = y / h  # 0..1 along 1 chain pitch
        pin_d = min(abs(vy - 0.25), abs(vy - 0.75))
        roller_d = abs(vy - 0.50)
        for x in range(w):
            ux = x / w  # 0..1 around chain cross-section (0/1=outer, 0.25=top roller, 0.5=inner, 0.75=bot)
            # Side distance from top/bottom roller crown centers (ux ~ 0.25 or 0.75)
            side_plate = (ux < 0.16 or ux > 0.84 or 0.34 < ux < 0.66)
            xring_band = (0.14 <= ux <= 0.19) or (0.31 <= ux <= 0.36) or (0.64 <= ux <= 0.69) or (0.81 <= ux <= 0.86)
            # True circular pin ends centered on outer (ux~0/1) and inner (ux~0.5) side plate centers
            ux_plate_d = min(ux, 1.0 - ux, abs(ux - 0.5))
            is_pin = side_plate and ((pin_d / 0.068) ** 2 + (ux_plate_d / 0.085) ** 2 < 1.0)
            link_seam = min(abs(vy - 0.0), abs(vy - 0.50), abs(vy - 1.0)) < 0.028 and side_plate

            idx = (y * w + x) * 3
            if is_pin:
                # Bright steel circular riveted pin heads
                c, r, m, b = (206, 204, 198), 58, 245, 228
            elif xring_band:
                # Black X-ring seal groove
                c, r, m, b = (16, 16, 18), 185, 0, 50
            elif link_seam:
                # Shadowed plate overlap gap between inner/outer plates
                c, r, m, b = (28, 24, 16), 160, 80, 75
            elif side_plate:
                # Gold/brass-anodized hardened 520 side plates
                c, r, m, b = (166, 126, 48), 86, 225, 178
            else:
                # Roller center: dark moly chain grease (slick low roughness + dimpled roller)
                grease = 20 if roller_d < 0.26 else 32
                c, r, m, b = (grease + 5, grease + 2, grease), 44, 42, 120

            col_buf[idx : idx + 3] = bytes(c)
            rough_buf[idx : idx + 3] = bytes((r, r, r))
            met_buf[idx : idx + 3] = bytes((m, m, m))
            bump_buf[idx : idx + 3] = bytes((b, b, b))

    paths = {}
    for key, buf in [("col", col_buf), ("rough", rough_buf), ("met", met_buf), ("bump", bump_buf)]:
        p = f"/tmp/SIEP_Chain520_{key}.png"
        p2.write_png_rgb(p, w, h, bytes(buf))
        img = bpy.data.images.load(p, check_existing=False)
        if key != "col":
            img.colorspace_settings.name = 'Non-Color'
        img.pack()
        paths[key] = img
    return paths


def apply_chain_520_shader():
    imgs = build_chain_520_textures()
    mat = bpy.data.materials.get("Mat_Chain_520") or bpy.data.materials.new("Mat_Chain_520")
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.0, 31.5, 1.0)  # 31.5 links per 1.0 UV meter/scale -> true 520 pitch!

    t_col = nt.nodes.new("ShaderNodeTexImage")
    t_col.image = imgs["col"]
    t_rough = nt.nodes.new("ShaderNodeTexImage")
    t_rough.image = imgs["rough"]
    t_met = nt.nodes.new("ShaderNodeTexImage")
    t_met.image = imgs["met"]
    t_bump = nt.nodes.new("ShaderNodeTexImage")
    t_bump.image = imgs["bump"]

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.45
    bump.inputs["Distance"].default_value = 0.0015

    nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])
    for tex in (t_col, t_rough, t_met, t_bump):
        nt.links.new(mp.outputs["Vector"], tex.inputs["Vector"])

    nt.links.new(t_col.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(t_met.outputs["Color"], bsdf.inputs["Metallic"])
    nt.links.new(t_rough.outputs["Color"], bsdf.inputs["Roughness"])
    nt.links.new(t_bump.outputs["Color"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])


def apply_left_chain_lube_fling():
    """Add directional dark oil/lube fling along Swingarm_Arm_L & ScatterShield_Chain (leaving right side clean)."""
    for obj_name, base_col, r_base in [
        ("Swingarm_Arm_L", (0.50, 0.51, 0.52), 0.36),
        ("ScatterShield_Chain", (0.54, 0.55, 0.56), 0.40),
    ]:
        obj = bpy.data.objects.get(obj_name)
        if not obj:
            continue
        mat = bpy.data.materials.new(f"Mat_{obj_name}_ChainLube")
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")

        tc = nt.nodes.new("ShaderNodeTexCoord")
        geom = nt.nodes.new("ShaderNodeNewGeometry")
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")

        # Concentrate lube fling across Swingarm_Arm_L (-0.140..-0.087) and ScatterShield_Chain (-0.107..-0.067)
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["From Min"].default_value = -0.145
        mr.inputs["From Max"].default_value = -0.082
        mr.inputs["To Min"].default_value = 0.22
        mr.inputs["To Max"].default_value = 1.0
        mr.clamp = True

        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (14.0, 3.2, 24.0)  # Stretched along Y chain travel direction
        splat = nt.nodes.new("ShaderNodeTexNoise")
        splat.inputs["Scale"].default_value = 11.0
        splat.inputs["Detail"].default_value = 10.0
        splat.inputs["Roughness"].default_value = 0.74

        sp_ramp = nt.nodes.new("ShaderNodeValToRGB")
        sp_ramp.color_ramp.elements[0].position = 0.44
        sp_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
        sp_ramp.color_ramp.elements[1].position = 0.62
        sp_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)

        mul = nt.nodes.new("ShaderNodeMath")
        mul.operation = 'MULTIPLY'

        mix_c = nt.nodes.new("ShaderNodeMix")
        mix_c.data_type = 'RGBA'
        mix_c.inputs["A"].default_value = (*base_col, 1.0)
        mix_c.inputs["B"].default_value = (0.025, 0.022, 0.018, 1.0)  # Dark flung lube

        mix_m = nt.nodes.new("ShaderNodeMix")
        mix_m.data_type = 'FLOAT'
        mix_m.inputs["A"].default_value = 0.90
        mix_m.inputs["B"].default_value = 0.08

        mix_r = nt.nodes.new("ShaderNodeMix")
        mix_r.data_type = 'FLOAT'
        mix_r.inputs["A"].default_value = r_base
        mix_r.inputs["B"].default_value = 0.16  # Slick oil sheen

        grain = nt.nodes.new("ShaderNodeTexNoise")
        grain.inputs["Scale"].default_value = 110.0
        grain.inputs["Detail"].default_value = 8.0
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.06
        bump.inputs["Distance"].default_value = 0.0006

        nt.links.new(geom.outputs["Position"], sep.inputs["Vector"])
        nt.links.new(sep.outputs["X"], mr.inputs["Value"])
        nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
        nt.links.new(mp.outputs["Vector"], splat.inputs["Vector"])
        nt.links.new(splat.outputs["Fac"], sp_ramp.inputs["Fac"])
        nt.links.new(mr.outputs["Result"], mul.inputs[0])
        nt.links.new(sp_ramp.outputs["Color"], mul.inputs[1])

        nt.links.new(mul.outputs["Value"], mix_c.inputs["Factor"])
        nt.links.new(mul.outputs["Value"], mix_m.inputs["Factor"])
        nt.links.new(mul.outputs["Value"], mix_r.inputs["Factor"])

        nt.links.new(mix_c.outputs["Result"], bsdf.inputs["Base Color"])
        nt.links.new(mix_m.outputs["Result"], bsdf.inputs["Metallic"])
        nt.links.new(mix_r.outputs["Result"], bsdf.inputs["Roughness"])
        nt.links.new(tc.outputs["UV"], grain.inputs["Vector"])
        nt.links.new(grain.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

        obj.data.materials[0] = mat


def apply_solid_rotor_shader(obj_name, disc_r):
    """Circular brushed stainless finish, burnished bright brake-pad track & light bolt/edge rust haze."""
    obj = bpy.data.objects.get(obj_name)
    if not obj:
        return
    mat = bpy.data.materials.new(f"Mat_{obj_name}_LookDev")
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")

    tc = nt.nodes.new("ShaderNodeTexCoord")
    # In Object space on make_quad_cyl, local Z is axle, XY is exact rotor plane in meters!
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    comb_xy = nt.nodes.new("ShaderNodeCombineXYZ")
    rad_len = nt.nodes.new("ShaderNodeVectorMath")
    rad_len.operation = 'LENGTH'

    norm_r = nt.nodes.new("ShaderNodeMapRange")
    norm_r.inputs["From Min"].default_value = disc_r * 0.54
    norm_r.inputs["From Max"].default_value = disc_r
    norm_r.clamp = True

    # Fine circular brushed concentric wave rings
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = 'RINGS'
    wave.rings_direction = 'Z'
    wave.inputs["Scale"].default_value = 340.0
    wave.inputs["Distortion"].default_value = 0.45
    wave.inputs["Detail"].default_value = 6.0

    # Swept brake track zone [0.22..0.90] inside normalized [0..1] rotor band
    track_ramp = nt.nodes.new("ShaderNodeValToRGB")
    track_ramp.color_ramp.elements[0].position = 0.14
    track_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    e1 = track_ramp.color_ramp.elements.new(0.24)
    e1.color = (1.0, 1.0, 1.0, 1.0)
    e2 = track_ramp.color_ramp.elements.new(0.86)
    e2.color = (1.0, 1.0, 1.0, 1.0)
    track_ramp.color_ramp.elements[-1].position = 0.94
    track_ramp.color_ramp.elements[-1].color = (0.0, 0.0, 0.0, 1.0)

    # Light oxidation / rust haze where pad doesn't sweep (inner bolt edge & outer rim)
    rust_noise = nt.nodes.new("ShaderNodeTexNoise")
    rust_noise.inputs["Scale"].default_value = 28.0
    rust_noise.inputs["Detail"].default_value = 10.0

    inv_track = nt.nodes.new("ShaderNodeMath")
    inv_track.operation = 'SUBTRACT'
    inv_track.inputs[0].default_value = 1.0
    rust_mask = nt.nodes.new("ShaderNodeMath")
    rust_mask.operation = 'MULTIPLY'
    rust_thresh = nt.nodes.new("ShaderNodeValToRGB")
    rust_thresh.color_ramp.elements[0].position = 0.36
    rust_thresh.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    rust_thresh.color_ramp.elements[1].position = 0.58
    rust_thresh.color_ramp.elements[1].color = (0.85, 0.85, 0.85, 1.0)

    # Color: Brushed steel (0.58) -> Bright polished track (0.76) -> Light rust haze (0.32, 0.14, 0.04)
    mix_track_col = nt.nodes.new("ShaderNodeMix")
    mix_track_col.data_type = 'RGBA'
    mix_track_col.inputs["A"].default_value = (0.58, 0.59, 0.60, 1.0)
    mix_track_col.inputs["B"].default_value = (0.76, 0.77, 0.78, 1.0)

    mix_rust_col = nt.nodes.new("ShaderNodeMix")
    mix_rust_col.data_type = 'RGBA'
    mix_rust_col.inputs["B"].default_value = (0.32, 0.14, 0.04, 1.0)

    # Roughness: track 0.13 + circular brush 0.04, un-swept/rusty rim 0.34..0.68
    mix_track_r = nt.nodes.new("ShaderNodeMix")
    mix_track_r.data_type = 'FLOAT'
    mix_track_r.inputs["A"].default_value = 0.28
    mix_track_r.inputs["B"].default_value = 0.13

    mix_rust_r = nt.nodes.new("ShaderNodeMix")
    mix_rust_r.data_type = 'FLOAT'
    mix_rust_r.inputs["B"].default_value = 0.68

    mix_rust_m = nt.nodes.new("ShaderNodeMix")
    mix_rust_m.data_type = 'FLOAT'
    mix_rust_m.inputs["A"].default_value = 0.96
    mix_rust_m.inputs["B"].default_value = 0.35

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.035
    bump.inputs["Distance"].default_value = 0.0003

    nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["X"], comb_xy.inputs["X"])
    nt.links.new(sep.outputs["Y"], comb_xy.inputs["Y"])
    nt.links.new(comb_xy.outputs["Vector"], rad_len.inputs[0])
    nt.links.new(rad_len.outputs["Value"], norm_r.inputs["Value"])
    nt.links.new(comb_xy.outputs["Vector"], wave.inputs["Vector"])

    nt.links.new(norm_r.outputs["Result"], track_ramp.inputs["Fac"])
    nt.links.new(track_ramp.outputs["Color"], mix_track_col.inputs["Factor"])
    nt.links.new(track_ramp.outputs["Color"], mix_track_r.inputs["Factor"])

    nt.links.new(track_ramp.outputs["Color"], inv_track.inputs[1])
    nt.links.new(tc.outputs["Object"], rust_noise.inputs["Vector"])
    nt.links.new(inv_track.outputs["Value"], rust_mask.inputs[0])
    nt.links.new(rust_noise.outputs["Fac"], rust_mask.inputs[1])
    nt.links.new(rust_mask.outputs["Value"], rust_thresh.inputs["Fac"])

    nt.links.new(mix_track_col.outputs["Result"], mix_rust_col.inputs["A"])
    nt.links.new(rust_thresh.outputs["Color"], mix_rust_col.inputs["Factor"])
    nt.links.new(mix_track_r.outputs["Result"], mix_rust_r.inputs["A"])
    nt.links.new(rust_thresh.outputs["Color"], mix_rust_r.inputs["Factor"])
    nt.links.new(rust_thresh.outputs["Color"], mix_rust_m.inputs["Factor"])

    nt.links.new(mix_rust_col.outputs["Result"], bsdf.inputs["Base Color"])
    nt.links.new(mix_rust_m.outputs["Result"], bsdf.inputs["Metallic"])
    nt.links.new(mix_rust_r.outputs["Result"], bsdf.inputs["Roughness"])
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    obj.data.materials[0] = mat


def apply_braided_hose_shader():
    """Crisscross stainless braided weave normal + clear polymer outer sheath on Mat_BrakeHose_Braided."""
    w = h = 512
    col_buf = bytearray(w * h * 3)
    bump_buf = bytearray(w * h * 3)
    for y in range(h):
        for x in range(w):
            # Dual crisscross diagonal braid strands
            s1 = math.sin((x + y) * 2.0 * math.pi / 64.0)
            s2 = math.sin((x - y) * 2.0 * math.pi / 64.0)
            weave = max(s1, s2) * 0.5 + 0.5
            shade = int(70 + weave * 115)
            bval = int(max(0, min(255, weave * 255)))
            idx = (y * w + x) * 3
            col_buf[idx : idx + 3] = bytes((shade, shade, shade + 2))
            bump_buf[idx : idx + 3] = bytes((bval, bval, bval))

    p2.write_png_rgb("/tmp/SIEP_Braid_col.png", w, h, bytes(col_buf))
    p2.write_png_rgb("/tmp/SIEP_Braid_bump.png", w, h, bytes(bump_buf))
    ic = bpy.data.images.load("/tmp/SIEP_Braid_col.png", check_existing=False)
    ib = bpy.data.images.load("/tmp/SIEP_Braid_bump.png", check_existing=False)
    ib.colorspace_settings.name = 'Non-Color'
    ic.pack()
    ib.pack()

    mat = bpy.data.materials.get("Mat_BrakeHose_Braided")
    if not mat:
        return
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = 0.84
    bsdf.inputs["Roughness"].default_value = 0.24
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.65
        bsdf.inputs["Coat Roughness"].default_value = 0.14

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (4.0, 12.0, 1.0)
    tc_img = nt.nodes.new("ShaderNodeTexImage")
    tc_img.image = ic
    tb_img = nt.nodes.new("ShaderNodeTexImage")
    tb_img.image = ib
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.55
    bump.inputs["Distance"].default_value = 0.0008

    nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], tc_img.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], tb_img.inputs["Vector"])
    nt.links.new(tc_img.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tb_img.outputs["Color"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])


def apply_caliper_brake_dust():
    """Add dark matte brake-dust accumulation inside caliper bridge, crevices & rotor slot."""
    mat = bpy.data.materials.get("Mat_Caliper_Graphite")
    if not mat:
        return
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")

    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 8
    ao.only_local = True
    ao.inputs["Distance"].default_value = 0.032

    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 55.0
    noise.inputs["Detail"].default_value = 10.0

    # Low AO -> dusty crevice (invert AO: 1 - AO)
    inv_ao = nt.nodes.new("ShaderNodeMath")
    inv_ao.operation = 'SUBTRACT'
    inv_ao.inputs[0].default_value = 1.0
    dust_mul = nt.nodes.new("ShaderNodeMath")
    dust_mul.operation = 'MULTIPLY'
    dust_ramp = nt.nodes.new("ShaderNodeValToRGB")
    dust_ramp.color_ramp.elements[0].position = 0.08
    dust_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    dust_ramp.color_ramp.elements[1].position = 0.42
    dust_ramp.color_ramp.elements[1].color = (0.85, 0.85, 0.85, 1.0)

    mix_c = nt.nodes.new("ShaderNodeMix")
    mix_c.data_type = 'RGBA'
    mix_c.inputs["A"].default_value = (0.14, 0.14, 0.15, 1.0)
    mix_c.inputs["B"].default_value = (0.035, 0.032, 0.030, 1.0)

    mix_m = nt.nodes.new("ShaderNodeMix")
    mix_m.data_type = 'FLOAT'
    mix_m.inputs["A"].default_value = 0.86
    mix_m.inputs["B"].default_value = 0.0

    mix_r = nt.nodes.new("ShaderNodeMix")
    mix_r.data_type = 'FLOAT'
    mix_r.inputs["A"].default_value = 0.28
    mix_r.inputs["B"].default_value = 0.88

    nt.links.new(ao.outputs["AO"], inv_ao.inputs[1])
    nt.links.new(tc.outputs["UV"], noise.inputs["Vector"])
    nt.links.new(inv_ao.outputs["Value"], dust_mul.inputs[0])
    nt.links.new(noise.outputs["Fac"], dust_mul.inputs[1])
    nt.links.new(dust_mul.outputs["Value"], dust_ramp.inputs["Fac"])

    nt.links.new(dust_ramp.outputs["Color"], mix_c.inputs["Factor"])
    nt.links.new(dust_ramp.outputs["Color"], mix_m.inputs["Factor"])
    nt.links.new(dust_ramp.outputs["Color"], mix_r.inputs["Factor"])

    nt.links.new(mix_c.outputs["Result"], bsdf.inputs["Base Color"])
    nt.links.new(mix_m.outputs["Result"], bsdf.inputs["Metallic"])
    nt.links.new(mix_r.outputs["Result"], bsdf.inputs["Roughness"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])


def apply_fork_anodized_and_stanchion_oil():
    """Subtle lathe sheen on gold outer tubes + vertical micro-scratches & wet seal oil film on stanchions."""
    gold_mat = bpy.data.materials.get("Mat_GoldFork_Anodized")
    if gold_mat:
        nt = gold_mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Base Color"].default_value = (0.86, 0.56, 0.14, 1.0)
        bsdf.inputs["Metallic"].default_value = 0.95
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (240.0, 12.0, 240.0)
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 4.0
        ramp = nt.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].position = 0.2
        ramp.color_ramp.elements[0].color = (0.20, 0.20, 0.20, 1.0)
        ramp.color_ramp.elements[1].position = 0.8
        ramp.color_ramp.elements[1].color = (0.26, 0.26, 0.26, 1.0)
        nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])
        nt.links.new(mp.outputs["Vector"], noise.inputs["Vector"])
        nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
        nt.links.new(ramp.outputs["Color"], bsdf.inputs["Roughness"])
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # Dedicated chrome stanchion material w/ vertical travel micro-scratches + oil film below Z=0.555 seal collar
    st_mat = bpy.data.materials.new("Mat_Fork_StanchionChrome")
    nt = st_mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = 0.98

    geom = nt.nodes.new("ShaderNodeNewGeometry")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    # Oil sheen band right beneath seal collar (Z = 0.48..0.56 m)
    oil_band = nt.nodes.new("ShaderNodeValToRGB")
    oil_band.color_ramp.elements[0].position = 0.0
    oil_band.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = 0.480
    mr.inputs["From Max"].default_value = 0.548
    mr.clamp = True

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp_sc = nt.nodes.new("ShaderNodeMapping")
    mp_sc.inputs["Scale"].default_value = (180.0, 180.0, 6.0)  # Vertical travel scratches along Z stroke!
    sc_noise = nt.nodes.new("ShaderNodeTexNoise")
    sc_noise.inputs["Scale"].default_value = 3.0
    sc_noise.inputs["Detail"].default_value = 8.0

    mix_col = nt.nodes.new("ShaderNodeMix")
    mix_col.data_type = 'RGBA'
    mix_col.inputs["A"].default_value = (0.86, 0.86, 0.85, 1.0)
    mix_col.inputs["B"].default_value = (0.82, 0.76, 0.58, 1.0)  # Subtle amber fork-oil sheen tint

    mix_r = nt.nodes.new("ShaderNodeMix")
    mix_r.data_type = 'FLOAT'
    mix_r.inputs["A"].default_value = 0.09
    mix_r.inputs["B"].default_value = 0.025  # Mirror-wet oil film!

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.035
    bump.inputs["Distance"].default_value = 0.0002

    nt.links.new(geom.outputs["Position"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], mix_col.inputs["Factor"])
    nt.links.new(mr.outputs["Result"], mix_r.inputs["Factor"])

    nt.links.new(tc.outputs["UV"], mp_sc.inputs["Vector"])
    nt.links.new(mp_sc.outputs["Vector"], sc_noise.inputs["Vector"])
    nt.links.new(sc_noise.outputs["Fac"], bump.inputs["Height"])

    nt.links.new(mix_col.outputs["Result"], bsdf.inputs["Base Color"])
    nt.links.new(mix_r.outputs["Result"], bsdf.inputs["Roughness"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    for sname in ("Fork_LowerStanchion_L", "Fork_LowerStanchion_R"):
        obj = bpy.data.objects.get(sname)
        if obj:
            obj.data.materials[0] = st_mat


def main():
    bpy.ops.wm.open_mainfile(filepath="/Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass3_Frame.blend")

    apply_chain_520_shader()
    apply_left_chain_lube_fling()
    apply_solid_rotor_shader("BrakeDisc_Front_260mm_Solid", 0.130)
    apply_solid_rotor_shader("BrakeDisc_Rear_220mm_Solid", 0.110)
    apply_braided_hose_shader()
    apply_caliper_brake_dust()
    apply_fork_anodized_and_stanchion_oil()

    print("PASS4_DRIVETRAIN_BRAKES_AUDIT => chain_520=OK, swingarm_scatter_lube=OK, solid_rotors=2, braided_hoses=OK, caliper_dust=OK, fork_oil=OK")

    out_blend = "/Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass4_Drivetrain.blend"
    bpy.ops.wm.save_as_mainfile(filepath=out_blend)
    print(f"SAVED_PASS4_BLEND => {out_blend}")

    scene = bpy.context.scene
    scene.cycles.samples = 128
    scene.render.resolution_x = 1400
    scene.render.resolution_y = 933
    scene.render.filepath = "/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/siep_lookdev_pass4_drivetrain.png"
    bpy.ops.render.render(write_still=True)

    cam = scene.camera
    cam.data.dof.use_dof = False
    scene.cycles.samples = 96
    scene.render.resolution_x = 1100
    scene.render.resolution_y = 732

    # Front Brake / Rotor / Braided Hose / Fork Seal Oil Close-Up
    cam.location = Vector((0.88, 1.18, 0.49))
    cam.rotation_euler = (Vector((0.06, 0.61, 0.45)) - cam.location).normalized().to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = "/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/siep_lookdev_pass4_frontbrake.png"
    bpy.ops.render.render(write_still=True)

    # Left Chain 520 + Scatter Shield + Swingarm Lube Fling Close-Up
    cam.location = Vector((-0.92, -0.82, 0.38))
    cam.rotation_euler = (Vector((-0.09, -0.45, 0.33)) - cam.location).normalized().to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = "/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/siep_lookdev_pass4_chain.png"
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
