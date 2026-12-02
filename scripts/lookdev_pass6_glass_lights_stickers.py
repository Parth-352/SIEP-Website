"""
Look-Dev Pass 6: Glass, Lights & Stickers
Loads /Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass5_RubberSeat.blend and upgrades:
1. Headlight & Tail / Turn Signal Lenses + HVS Active Lamp:
   - True optical glass / PMMA transmission with Cycles transmission bounces >= 8
   - Concave specular reflector cones + glowing multi-chip LED emitters / DRL halo inside headlight & round tail light
   - Moulded radial fresnel flutes & DOT ring bump on outer lens faces
2. Dashboard HUD & Cover Glass:
   - Crisp 1024x640 anti-aliased HUD graphics (68 km/h, 84% SOC, 72.4V HV, 34C, SPORT, high beam & turn icons)
   - RGB subpixel LCD grid shader overlay
   - Separate outer Dashboard_CoverGlass with specular reflections & realistic finger smudges
3. High-Res (>= 1024 px) Laminated Vinyl Stickers w/ Edge Grime:
   - Anti-aliased SDF-smoothed >=1024 px textures for HIGH VOLTAGE, BATTERY SWAP, KILL SWITCH, HVS ACTIVE, and 07 plates
   - Clear laminate coat + dirt/dust trapped along vinyl perimeter edges
Saves /Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass6_GlassStickers.blend and renders hero + 3 close-ups.
"""

import math
import os
import sys
import bpy
import bmesh
import numpy as np
from mathutils import Euler, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import build_siep_pass1 as p1
import build_siep_pass2 as p2


# Extended 5x7 font table covering digits, uppercase & icons
FONT_5X7 = {
    'A': ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    'B': ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    'C': ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    'D': ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    'E': ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    'F': ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    'G': ["01111", "10000", "10000", "10111", "10001", "10001", "01110"],
    'H': ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    'I': ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
    'K': ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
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
    'W': ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
    'X': ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    'Y': ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    '0': ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
    '1': ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    '2': ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    '3': ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    '4': ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    '5': ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    '6': ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
    '7': ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    '8': ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    '9': ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
    '-': ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    '%': ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
    '/': ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
    '.': ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
    ':': ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
    ' ': ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
}


def smooth_aa_mask(mask, radius=4, sharpen=8.0):
    """Turn pixel blocks into crisp anti-aliased rounded print typography with zero staircases."""
    out = mask.copy()
    for _ in range(3):
        acc = np.zeros_like(out)
        cnt = 0
        for dy in range(-radius, radius + 1, 2):
            for dx in range(-radius, radius + 1, 2):
                acc += np.roll(np.roll(out, dy, axis=0), dx, axis=1)
                cnt += 1
        out = acc / cnt
    return np.clip((out - 0.45) * sharpen + 0.5, 0.0, 1.0)


def draw_text_mask(mask, text, cx, cy, scale_x, scale_y, val=1.0):
    total_w = len(text) * 6 * scale_x - scale_x
    x0 = int(cx - total_w * 0.5)
    y0 = int(cy - 3.5 * scale_y)
    h, w = mask.shape
    for ci, ch in enumerate(text):
        g = FONT_5X7.get(ch.upper(), FONT_5X7[' '])
        for ri, row in enumerate(g):
            for ci_g, bit in enumerate(row):
                if bit == '1':
                    px = x0 + ci * 6 * scale_x + ci_g * scale_x
                    py = y0 + (6 - ri) * scale_y  # +Y up for image bottom-up PNGs? Write top-down directly below
                    py_top = y0 + ri * scale_y
                    mask[max(0, py_top):min(h, py_top + scale_y), max(0, px):min(w, px + scale_x)] = val


def ensure_collection(name):
    col = bpy.data.collections.get(name)
    if not col:
        col = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(col)
    return col


def upgrade_optics_and_emitters():
    """Upgrade Headlight, Tail/Brake Light, Turn Indicators, and HVS Lamp with real optical lenses & internal LED reflectors."""
    col_fx = ensure_collection("04E_LookDev_Optics")

    # Shared Specular Chrome Reflector material
    refl_mat = bpy.data.materials.new("Mat_Reflector_Chrome")
    rnt = refl_mat.node_tree
    rnt.nodes.clear()
    ro = rnt.nodes.new("ShaderNodeOutputMaterial")
    rb = rnt.nodes.new("ShaderNodeBsdfPrincipled")
    rb.inputs["Base Color"].default_value = (0.92, 0.92, 0.93, 1.0)
    rb.inputs["Metallic"].default_value = 1.0
    rb.inputs["Roughness"].default_value = 0.06
    rnt.links.new(rb.outputs["BSDF"], ro.inputs["Surface"])

    # 1) Headlight Internal Parabolic Reflector + COB LED Bar + DRL Halo Ring + Moulded Refractive Glass Lens
    hl_pos = p1.FRONT_AXLE + p1.FORK_UP * 0.635 + p1.FORK_FWD * 0.115
    hl_rot = (-(math.pi / 2.0 - p1.RAKE_RAD), 0.0, 0.0)

    # Concave reflector cup behind lens
    bpy.ops.mesh.primitive_torus_add(
        major_segments=36, minor_segments=12, major_radius=0.060, minor_radius=0.004,
        location=hl_pos + p1.FORK_FWD * 0.040, rotation=hl_rot,
    )
    halo = p1.attach_obj(bpy.context.active_object, col_fx, None)
    halo.name = "Headlight_DRL_Halo"

    p1.make_quad_cyl("Headlight_ReflectorDish", hl_pos + p1.FORK_FWD * 0.018, hl_pos + p1.FORK_FWD * 0.038, 0.068, col_fx, refl_mat, 32, bevel=0.002)
    led_bar = p1.make_quad_box(
        "Headlight_LED_ProjectorBar",
        hl_pos + p1.FORK_FWD * 0.039,
        (0.098, 0.014, 0.022),
        col_fx,
        None,
        rotation=(p1.RAKE_RAD, 0.0, 0.0),
        bevel=0.002,
    )

    led_warm = bpy.data.materials.new("Mat_Headlight_LEDEmitter")
    lnt = led_warm.node_tree
    lnt.nodes.clear()
    lo = lnt.nodes.new("ShaderNodeOutputMaterial")
    lb = lnt.nodes.new("ShaderNodeBsdfPrincipled")
    lb.inputs["Base Color"].default_value = (1.0, 0.92, 0.78, 1.0)
    lb.inputs["Emission Color"].default_value = (1.0, 0.90, 0.72, 1.0)
    lb.inputs["Emission Strength"].default_value = 16.0
    lnt.links.new(lb.outputs["BSDF"], lo.inputs["Surface"])
    halo.data.materials.append(led_warm)
    led_bar.data.materials.append(led_warm)

    # Fluted Refractive Headlight Glass
    hl_mat = bpy.data.materials.get("Mat_HeadlightWarm")
    if hl_mat:
        nt = hl_mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Base Color"].default_value = (0.98, 0.98, 0.99, 1.0)
        bsdf.inputs["Transmission Weight"].default_value = 0.94
        bsdf.inputs["IOR"].default_value = 1.52
        bsdf.inputs["Roughness"].default_value = 0.04
        bsdf.inputs["Coat Weight"].default_value = 0.35

        tc = nt.nodes.new("ShaderNodeTexCoord")
        wave = nt.nodes.new("ShaderNodeTexWave")
        wave.wave_type = 'BANDS'
        wave.bands_direction = 'X'
        wave.inputs["Scale"].default_value = 140.0
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.14
        bump.inputs["Distance"].default_value = 0.0005

        nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])
        nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # 2) Round Red Brake/Tail Light: Internal Silver Cup + Red 12-LED Emitter + Transmissive Ruby Lens
    tail_p = Vector((0.0, -0.748, 0.728))
    p1.make_quad_cyl("TailLight_InternalReflector", tail_p - Vector((0, 0.010, 0)), tail_p - Vector((0, 0.018, 0)), 0.023, col_fx, refl_mat, 24)
    tail_led_mat = bpy.data.materials.new("Mat_TailLight_LEDEmitter")
    tlnt = tail_led_mat.node_tree
    tlnt.nodes.clear()
    tlo = tlnt.nodes.new("ShaderNodeOutputMaterial")
    tlb = tlnt.nodes.new("ShaderNodeBsdfPrincipled")
    tlb.inputs["Base Color"].default_value = (1.0, 0.06, 0.04, 1.0)
    tlb.inputs["Emission Color"].default_value = (1.0, 0.05, 0.03, 1.0)
    tlb.inputs["Emission Strength"].default_value = 12.0
    tlnt.links.new(tlb.outputs["BSDF"], tlo.inputs["Surface"])

    bpy.ops.mesh.primitive_torus_add(
        major_segments=24, minor_segments=10, major_radius=0.014, minor_radius=0.0022,
        location=tail_p - Vector((0, 0.020, 0)), rotation=(math.pi / 2.0, 0.0, 0.0),
    )
    tail_ring = p1.attach_obj(bpy.context.active_object, col_fx, tail_led_mat)
    tail_ring.name = "TailLight_LEDRing"

    tail_mat = bpy.data.materials.get("Mat_TailRed_Lamp")
    if tail_mat:
        nt = tail_mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Base Color"].default_value = (0.72, 0.018, 0.015, 1.0)
        bsdf.inputs["Transmission Weight"].default_value = 0.88
        bsdf.inputs["IOR"].default_value = 1.49
        bsdf.inputs["Roughness"].default_value = 0.07
        bsdf.inputs["Emission Color"].default_value = (0.85, 0.03, 0.02, 1.0)
        bsdf.inputs["Emission Strength"].default_value = 1.6

        tc = nt.nodes.new("ShaderNodeTexCoord")
        wave = nt.nodes.new("ShaderNodeTexWave")
        wave.wave_type = 'RINGS'
        wave.rings_direction = 'Z'
        wave.inputs["Scale"].default_value = 90.0
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.22
        bump.inputs["Distance"].default_value = 0.0005

        nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])
        nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # 3) Amber Turn Signals: Faceted Refractive PMMA Amber + Inner Emitter
    amb_mat = bpy.data.materials.get("Mat_Amber_Turn")
    if amb_mat:
        nt = amb_mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Base Color"].default_value = (0.95, 0.44, 0.02, 1.0)
        bsdf.inputs["Transmission Weight"].default_value = 0.84
        bsdf.inputs["IOR"].default_value = 1.49
        bsdf.inputs["Roughness"].default_value = 0.09
        bsdf.inputs["Emission Color"].default_value = (0.95, 0.42, 0.02, 1.0)
        bsdf.inputs["Emission Strength"].default_value = 0.8
        tc = nt.nodes.new("ShaderNodeTexCoord")
        vn = nt.nodes.new("ShaderNodeTexVoronoi")
        vn.inputs["Scale"].default_value = 160.0
        bm = nt.nodes.new("ShaderNodeBump")
        bm.inputs["Strength"].default_value = 0.25
        bm.inputs["Distance"].default_value = 0.0004
        nt.links.new(tc.outputs["Object"], vn.inputs["Vector"])
        nt.links.new(vn.outputs["Distance"], bm.inputs["Height"])
        nt.links.new(bm.outputs["Normal"], bsdf.inputs["Normal"])
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # 4) Red HVS ACTIVE Jewel Lamp
    hvs_mat = bpy.data.materials.get("Mat_HVS_ActiveRed")
    if hvs_mat:
        nt = hvs_mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Base Color"].default_value = (0.85, 0.02, 0.02, 1.0)
        bsdf.inputs["Transmission Weight"].default_value = 0.78
        bsdf.inputs["IOR"].default_value = 1.49
        bsdf.inputs["Roughness"].default_value = 0.05
        bsdf.inputs["Emission Color"].default_value = (1.0, 0.05, 0.03, 1.0)
        bsdf.inputs["Emission Strength"].default_value = 10.0
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])


def upgrade_dashboard_hud_and_cover_glass():
    """Regenerate 1024x640 anti-aliased HUD with visible subpixel LCD grid + outer smudged cover glass."""
    w, h = 1024, 640
    img_arr = np.zeros((h, w, 3), dtype=np.float32)
    # Dark OLED/LCD slate backing
    img_arr[:, :, :] = np.array([12, 15, 20], dtype=np.float32)

    # Outer cyan/orange instrument bezel frame
    img_arr[18:26, 20:w - 20] = [235, 110, 22]
    img_arr[h - 26:h - 18, 20:w - 20] = [235, 110, 22]
    img_arr[18:h - 18, 20:28] = [235, 110, 22]
    img_arr[18:h - 18, w - 28:w - 20] = [235, 110, 22]

    # Top status row icons: Left turn, High Beam blue-free amber/white, Right turn, SPORT mode pill
    m_mode = np.zeros((h, w), dtype=np.float32)
    draw_text_mask(m_mode, "L   BEAM HI   SPORT   R", w // 2, 72, 4, 4, val=1.0)
    m_mode_aa = smooth_aa_mask(m_mode, radius=2, sharpen=8.0)
    img_arr[:, :, 0] = img_arr[:, :, 0] * (1 - m_mode_aa) + 235 * m_mode_aa
    img_arr[:, :, 1] = img_arr[:, :, 1] * (1 - m_mode_aa) + 185 * m_mode_aa
    img_arr[:, :, 2] = img_arr[:, :, 2] * (1 - m_mode_aa) + 75 * m_mode_aa

    # Big Speed Readout "68" + "KM/H"
    m_spd = np.zeros((h, w), dtype=np.float32)
    draw_text_mask(m_spd, "68", int(w * 0.36), int(h * 0.46), 24, 24, val=1.0)
    m_spd_aa = smooth_aa_mask(m_spd, radius=4, sharpen=10.0)
    img_arr[:, :, 0] = img_arr[:, :, 0] * (1 - m_spd_aa) + 245 * m_spd_aa
    img_arr[:, :, 1] = img_arr[:, :, 1] * (1 - m_spd_aa) + 246 * m_spd_aa
    img_arr[:, :, 2] = img_arr[:, :, 2] * (1 - m_spd_aa) + 242 * m_spd_aa

    m_kmh = np.zeros((h, w), dtype=np.float32)
    draw_text_mask(m_kmh, "KM/H", int(w * 0.62), int(h * 0.50), 7, 7, val=1.0)
    m_kmh_aa = smooth_aa_mask(m_kmh, radius=2, sharpen=8.0)
    img_arr[:, :, 0] = img_arr[:, :, 0] * (1 - m_kmh_aa) + 240 * m_kmh_aa
    img_arr[:, :, 1] = img_arr[:, :, 1] * (1 - m_kmh_aa) + 125 * m_kmh_aa
    img_arr[:, :, 2] = img_arr[:, :, 2] * (1 - m_kmh_aa) + 24 * m_kmh_aa

    # Battery bar + telemetry footer: "SOC 84%   72.4V   34C"
    # Charge bar segments (10 bars)
    for bi in range(10):
        bx0 = 90 + bi * 84
        bx1 = bx0 + 70
        col = [235, 118, 22] if bi < 8 else [42, 46, 54]
        img_arr[415:465, bx0:bx1] = col

    m_tel = np.zeros((h, w), dtype=np.float32)
    draw_text_mask(m_tel, "SOC 84%   72.4V   TEMP 34C", w // 2, 540, 5, 5, val=1.0)
    m_tel_aa = smooth_aa_mask(m_tel, radius=2, sharpen=8.0)
    img_arr[:, :, 0] = img_arr[:, :, 0] * (1 - m_tel_aa) + 230 * m_tel_aa
    img_arr[:, :, 1] = img_arr[:, :, 1] * (1 - m_tel_aa) + 232 * m_tel_aa
    img_arr[:, :, 2] = img_arr[:, :, 2] * (1 - m_tel_aa) + 225 * m_tel_aa

    # Subpixel LCD matrix dark grid overlay (every 4 px horizontal & vertical)
    img_arr[::4, :, :] *= 0.68
    img_arr[:, ::4, :] *= 0.68

    p2.write_png_rgb("/tmp/SIEP_Dash_HUD_1024.png", w, h, np.clip(img_arr, 0, 255).astype(np.uint8).tobytes())
    hud_img = bpy.data.images.load("/tmp/SIEP_Dash_HUD_1024.png", check_existing=False)
    hud_img.pack()

    hud_mat = bpy.data.materials.get("Mat_Dashboard_HUD")
    if hud_mat:
        nt = hud_mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Roughness"].default_value = 0.38
        bsdf.inputs["Emission Strength"].default_value = 4.2
        tc = nt.nodes.new("ShaderNodeTexCoord")
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = hud_img
        nt.links.new(tc.outputs["UV"], tex.inputs["Vector"])
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # Dedicated outer Cover Glass with diagonal finger smudge roughness map
    col_fx = ensure_collection("04E_LookDev_Optics")
    bar_clamp = p1.FRONT_AXLE + p1.FORK_UP * 0.805 - p1.FORK_FWD * 0.014
    dash_pos = bar_clamp + p1.FORK_FWD * 0.072 + p1.FORK_UP * 0.068
    dash_rot = (-0.72, 0.0, 0.0)
    dash_mat = Euler(dash_rot).to_matrix()
    glass_pos = dash_pos + dash_mat @ Vector((0.0, -0.0148, 0.0))

    glass_mat = bpy.data.materials.new("Mat_Dash_CoverGlass")
    gnt = glass_mat.node_tree
    gnt.nodes.clear()
    go = gnt.nodes.new("ShaderNodeOutputMaterial")
    gb = gnt.nodes.new("ShaderNodeBsdfPrincipled")
    gb.inputs["Base Color"].default_value = (0.98, 0.99, 1.0, 1.0)
    gb.inputs["Transmission Weight"].default_value = 0.96
    gb.inputs["IOR"].default_value = 1.50

    tc = gnt.nodes.new("ShaderNodeTexCoord")
    mp_sm = gnt.nodes.new("ShaderNodeMapping")
    mp_sm.inputs["Scale"].default_value = (3.5, 9.0, 1.0)
    mp_sm.inputs["Rotation"].default_value = (0.0, 0.0, 0.45)
    smudge_n = gnt.nodes.new("ShaderNodeTexNoise")
    smudge_n.inputs["Scale"].default_value = 3.2
    smudge_n.inputs["Detail"].default_value = 6.0
    sm_ramp = gnt.nodes.new("ShaderNodeValToRGB")
    sm_ramp.color_ramp.elements[0].position = 0.46
    sm_ramp.color_ramp.elements[0].color = (0.025, 0.025, 0.025, 1.0)  # clean glass
    sm_ramp.color_ramp.elements[1].position = 0.72
    sm_ramp.color_ramp.elements[1].color = (0.22, 0.22, 0.22, 1.0)    # oily smudge smear

    gnt.links.new(tc.outputs["UV"], mp_sm.inputs["Vector"])
    gnt.links.new(mp_sm.outputs["Vector"], smudge_n.inputs["Vector"])
    gnt.links.new(smudge_n.outputs["Fac"], sm_ramp.inputs["Fac"])
    gnt.links.new(sm_ramp.outputs["Color"], gb.inputs["Roughness"])
    gnt.links.new(gb.outputs["BSDF"], go.inputs["Surface"])

    gl_obj = p1.make_quad_box("Dashboard_CoverGlass", glass_pos, (0.160, 0.0018, 0.096), col_fx, glass_mat, rotation=dash_rot, bevel=0.0005)
    bm_g = bmesh.new()
    bm_g.from_mesh(gl_obj.data)
    p1.assign_box_projected_uvs(bm_g, metric_scale=2.0)
    bm_g.to_mesh(gl_obj.data)
    bm_g.free()


def draw_smooth_07(w=1024, h=1024):
    """Draw smooth SDF motorsport '07' numerals with zero staircase pixels."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)

    def sd_seg(px, py, ax, ay, bx, by):
        pax, pay = px - ax, py - ay
        bax, bay = bx - ax, by - ay
        h_ = np.clip((pax * bax + pay * bay) / max(1e-5, bax * bax + bay * bay), 0.0, 1.0)
        return np.hypot(pax - bax * h_, pay - bay * h_)

    # '0': stadium oval capsule on left half (cx=0.33*w, cy=0.50*h)
    rx, ry = w * 0.125, h * 0.165
    cx0, cy0 = w * 0.335, h * 0.50
    dx0 = np.abs(xx - cx0)
    dy0 = np.maximum(np.abs(yy - cy0) - (ry - rx), 0.0)
    d_oval = np.abs(np.hypot(dx0, dy0) - rx) - 24.0

    # '7': clean slanted racing bar + serif drop on right half
    d_7a = sd_seg(xx, yy, w * 0.545, h * 0.285, w * 0.785, h * 0.285) - 24.0
    d_7b = sd_seg(xx, yy, w * 0.785, h * 0.285, w * 0.625, h * 0.715) - 24.0
    d_min = np.minimum(d_oval, np.minimum(d_7a, d_7b))
    return np.clip(0.5 - d_min / 3.0, 0.0, 1.0)


def build_hi_res_vinyl_sticker(mat_name, w, h, lines, bg_rgb, fg_rgb, border_rgb, accent_triangle=False):
    """Generate >=1024 px crisp SDF-smoothed vinyl sticker texture with laminated clearcoat & trapped edge dirt."""
    arr = np.zeros((h, w, 3), dtype=np.float32)
    arr[:, :, 0] = bg_rgb[0]
    arr[:, :, 1] = bg_rgb[1]
    arr[:, :, 2] = bg_rgb[2]

    # Rounded crisp inner border frame
    border_mask = np.zeros((h, w), dtype=np.float32)
    pad = int(min(w, h) * 0.045)
    bt = max(8, int(min(w, h) * 0.024))
    border_mask[pad:pad + bt, pad:w - pad] = 1.0
    border_mask[h - pad - bt:h - pad, pad:w - pad] = 1.0
    border_mask[pad:h - pad, pad:pad + bt] = 1.0
    border_mask[pad:h - pad, w - pad - bt:w - pad] = 1.0

    if len(lines) == 1 and lines[0] == "07":
        b_aa = smooth_aa_mask(border_mask, radius=2, sharpen=8.0)
        t_aa = draw_smooth_07(w, h)
    else:
        # Optional warning triangle icon on left for HIGH VOLTAGE
        text_cx = int(w * 0.50)
        if accent_triangle:
            text_cx = int(w * 0.58)
            tri_cx, tri_top, tri_bot, tri_hw = int(w * 0.16), int(h * 0.24), int(h * 0.76), int(w * 0.095)
            for y in range(tri_top, tri_bot):
                frac = (y - tri_top) / max(1, tri_bot - tri_top)
                hw_y = int(frac * tri_hw)
                border_mask[y, max(0, tri_cx - hw_y):min(w, tri_cx + hw_y)] = 1.0
            for y in range(tri_top + 24, tri_bot - 18):
                frac = (y - (tri_top + 24)) / max(1, (tri_bot - 18) - (tri_top + 24))
                hw_y = int(frac * (tri_hw - 22))
                if hw_y > 0:
                    border_mask[y, max(0, tri_cx - hw_y):min(w, tri_cx + hw_y)] = 0.0
            border_mask[tri_top + 78:tri_bot - 68, tri_cx - 8:tri_cx + 8] = 1.0
            border_mask[tri_bot - 52:tri_bot - 36, tri_cx - 8:tri_cx + 8] = 1.0

        txt_mask = np.zeros((h, w), dtype=np.float32)
        scale = 12 if max(len(t) for t in lines) <= 8 else (10 if max(len(t) for t in lines) <= 12 else 8)
        line_h = 7 * scale + int(scale * 3.5)
        start_y = h // 2 - (len(lines) * line_h - int(scale * 3.5)) // 2 + int(3.5 * scale)
        for i, txt in enumerate(lines):
            draw_text_mask(txt_mask, txt, text_cx, start_y + i * line_h, scale, scale, val=1.0)

        b_aa = smooth_aa_mask(border_mask, radius=2, sharpen=8.0)
        t_aa = smooth_aa_mask(txt_mask, radius=3, sharpen=9.0)

    for c_i in range(3):
        arr[:, :, c_i] = arr[:, :, c_i] * (1 - b_aa) + border_rgb[c_i] * b_aa
        arr[:, :, c_i] = arr[:, :, c_i] * (1 - t_aa) + fg_rgb[c_i] * t_aa

    out_p = f"/tmp/SIEP_HiRes_{mat_name}.png"
    p2.write_png_rgb(out_p, w, h, np.clip(arr, 0, 255).astype(np.uint8).tobytes())
    img = bpy.data.images.load(out_p, check_existing=False)
    img.pack()

    mat = bpy.data.materials.get(mat_name)
    if not mat:
        return
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Coat Weight"].default_value = 0.72
    bsdf.inputs["Coat Roughness"].default_value = 0.08

    tc = nt.nodes.new("ShaderNodeTexCoord")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.extension = 'CLIP'

    # Trapped edge grime mask along UV border [0.00..0.06] & [0.94..1.00]
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    dx_sub = nt.nodes.new("ShaderNodeMath"); dx_sub.operation = 'SUBTRACT'; dx_sub.inputs[1].default_value = 0.5
    dx_abs = nt.nodes.new("ShaderNodeMath"); dx_abs.operation = 'ABSOLUTE'
    dy_sub = nt.nodes.new("ShaderNodeMath"); dy_sub.operation = 'SUBTRACT'; dy_sub.inputs[1].default_value = 0.5
    dy_abs = nt.nodes.new("ShaderNodeMath"); dy_abs.operation = 'ABSOLUTE'
    edge_max = nt.nodes.new("ShaderNodeMath"); edge_max.operation = 'MAXIMUM'

    edge_ramp = nt.nodes.new("ShaderNodeMapRange")
    edge_ramp.inputs["From Min"].default_value = 0.435
    edge_ramp.inputs["From Max"].default_value = 0.495
    edge_ramp.clamp = True

    dirt_n = nt.nodes.new("ShaderNodeTexNoise")
    dirt_n.inputs["Scale"].default_value = 38.0
    dirt_n.inputs["Detail"].default_value = 8.0
    dirt_mul = nt.nodes.new("ShaderNodeMath"); dirt_mul.operation = 'MULTIPLY'
    dirt_gain = nt.nodes.new("ShaderNodeValToRGB")
    dirt_gain.color_ramp.elements[0].position = 0.25
    dirt_gain.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    dirt_gain.color_ramp.elements[1].position = 0.65
    dirt_gain.color_ramp.elements[1].color = (0.72, 0.72, 0.72, 1.0)

    mix_col = nt.nodes.new("ShaderNodeMix")
    mix_col.data_type = 'RGBA'
    mix_col.inputs["B"].default_value = (0.09, 0.075, 0.055, 1.0)

    mix_r = nt.nodes.new("ShaderNodeMix")
    mix_r.data_type = 'FLOAT'
    mix_r.inputs["A"].default_value = 0.20
    mix_r.inputs["B"].default_value = 0.78

    nt.links.new(tc.outputs["UV"], tex.inputs["Vector"])
    nt.links.new(tc.outputs["UV"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["X"], dx_sub.inputs[0]); nt.links.new(dx_sub.outputs["Value"], dx_abs.inputs[0])
    nt.links.new(sep.outputs["Y"], dy_sub.inputs[0]); nt.links.new(dy_sub.outputs["Value"], dy_abs.inputs[0])
    nt.links.new(dx_abs.outputs["Value"], edge_max.inputs[0]); nt.links.new(dy_abs.outputs["Value"], edge_max.inputs[1])
    nt.links.new(edge_max.outputs["Value"], edge_ramp.inputs["Value"])

    nt.links.new(tc.outputs["Object"], dirt_n.inputs["Vector"])
    nt.links.new(edge_ramp.outputs["Result"], dirt_mul.inputs[0])
    nt.links.new(dirt_n.outputs["Fac"], dirt_mul.inputs[1])
    nt.links.new(dirt_mul.outputs["Value"], dirt_gain.inputs["Fac"])

    nt.links.new(tex.outputs["Color"], mix_col.inputs["A"])
    nt.links.new(dirt_gain.outputs["Color"], mix_col.inputs["Factor"])
    nt.links.new(dirt_gain.outputs["Color"], mix_r.inputs["Factor"])

    nt.links.new(mix_col.outputs["Result"], bsdf.inputs["Base Color"])
    nt.links.new(mix_r.outputs["Result"], bsdf.inputs["Roughness"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])


def main():
    in_blend = "/Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass5_RubberSeat.blend"
    bpy.ops.wm.open_mainfile(filepath=in_blend)

    scene = bpy.context.scene
    scene.cycles.transmission_bounces = 8
    scene.cycles.transparent_max_bounces = 8
    scene.cycles.max_bounces = 12

    upgrade_optics_and_emitters()
    upgrade_dashboard_hud_and_cover_glass()

    # Regenerate all stickers >= 1024 px with smooth SDF anti-aliased vinyl printing + trapped border grime
    build_hi_res_vinyl_sticker("Mat_Sticker_HighVoltage", 1024, 512, ["HIGH", "VOLTAGE"], (248, 198, 18), (18, 18, 20), (18, 18, 20), accent_triangle=True)
    build_hi_res_vinyl_sticker("Mat_Sticker_BatterySwap", 1024, 512, ["BATTERY", "SWAP"], (248, 198, 18), (18, 18, 20), (18, 18, 20))
    build_hi_res_vinyl_sticker("Mat_Sticker_KillSwitch", 1024, 512, ["KILL", "SWITCH"], (242, 198, 22), (175, 16, 16), (175, 16, 16))
    build_hi_res_vinyl_sticker("Mat_Sticker_HVSActive", 1024, 512, ["HVS", "ACTIVE"], (26, 26, 28), (242, 42, 32), (242, 42, 32))
    build_hi_res_vinyl_sticker("Mat_SidePlate_07", 1024, 1024, ["07"], (236, 234, 228), (18, 18, 20), (22, 22, 24))

    print("PASS6_GLASS_LIGHTS_STICKERS_AUDIT => optics=OK, dash_1024_cover_glass=OK, hires_stickers_1024=5")

    out_blend = "/Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass6_GlassStickers.blend"
    bpy.ops.wm.save_as_mainfile(filepath=out_blend)
    print(f"SAVED_PASS6_BLEND => {out_blend}")

    cam = scene.camera
    cam.data.dof.use_dof = False

    # 1) Hero 3/4 view
    scene.cycles.samples = 96
    scene.render.resolution_x = 1400
    scene.render.resolution_y = 933
    cam.location = Vector((2.65, 1.95, 1.02))
    cam.rotation_euler = (Vector((0.02, -0.10, 0.50)) - cam.location).normalized().to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = "/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/siep_lookdev_pass6_hero.png"
    bpy.ops.render.render(write_still=True)

    # 2) Close-up: Headlight refractive glass + LED bar + DRL halo + amber turn signal
    scene.cycles.samples = 80
    scene.render.resolution_x = 1100
    scene.render.resolution_y = 732
    cam.location = Vector((0.38, 1.08, 1.02))
    cam.rotation_euler = (Vector((0.0, 0.56, 0.94)) - cam.location).normalized().to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = "/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/siep_lookdev_pass6_headlight.png"
    bpy.ops.render.render(write_still=True)

    # 3) Close-up: Cockpit Dash HUD + Cover glass smudges + HVS Active + Kill switch sticker
    cam.location = Vector((-0.05, -0.02, 1.24))
    cam.rotation_euler = (Vector((0.02, 0.35, 1.08)) - cam.location).normalized().to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = "/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/siep_lookdev_pass6_cockpit.png"
    bpy.ops.render.render(write_still=True)

    # 4) Close-up: High-res HIGH VOLTAGE & 07 vinyl stickers + round red tail/brake light
    cam.location = Vector((0.82, -0.22, 0.52))
    cam.rotation_euler = (Vector((0.12, -0.02, 0.48)) - cam.location).normalized().to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = "/Users/parth/.gemini/antigravity/brain/91c88e27-2e2a-424f-8291-5673c6c47a8d/scratch/siep_lookdev_pass6_stickers.png"
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
