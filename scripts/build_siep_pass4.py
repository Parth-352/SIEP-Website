"""
SIEP E-Bike Challenge (Self-Manufactured Class) — PASS 4: Full Legal & Scrambler Trim
Builds cleanly onto Pass 1, Pass 2, and Pass 3:
- Dual red mushroom kill switches w/ rigid mounts & "KILL SWITCH" labels (handlebar + outer frame)
- Rider-visible red "HVS ACTIVE" lamp + label
- RH twist throttle + LH horn button, high/low beam switch, and turn indicator switch
- Dashboard (<= 10 x 7 in) behind headlight line displaying speed, battery %, temp, HV voltage,
  turn indicators, high/low beam, and ride mode (strictly zero-blue amber/emerald/red palette)
- Round scrambler headlight, 35 W disc horn, classic round red brake/tail light (not LED strip),
  and 4 amber turn indicators
- Classic oval scrambler side number plates ("07") + rear license plate bracket
- High-mounted right-side HV cable & controller cover (no fake exhaust)
- Side stand on left cradle + separate wheeled paddock stand beside bike (<= 78 H x 50 L x 54 W cm)
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import build_siep_pass1 as p1
import build_siep_pass2 as p2
import build_siep_pass3 as p3

FONT_FULL = dict(p2.FONT_5X7)
FONT_FULL.update({
    'F': ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    'J': ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
    'M': ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    'N': ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    'Q': ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
    'X': ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    'Z': ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
    '0': ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
    '1': ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    '2': ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    '3': ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    '4': ["10010", "10010", "10010", "11111", "00010", "00010", "00010"],
    '5': ["11111", "10000", "10000", "11110", "00001", "00001", "11110"],
    '6': ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
    '7': ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    '8': ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    '9': ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
    '.': ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
    ':': ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
    '%': ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
    '/': ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
    '-': ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    '<': ["00010", "00100", "01000", "11111", "01000", "00100", "00010"],
    '>': ["01000", "00100", "00010", "11111", "00010", "00100", "01000"],
})


def draw_text(buf, w, h, text, x0, y0, scale, color):
    for ci, ch in enumerate(text):
        glyph = FONT_FULL.get(ch.upper(), FONT_FULL[' '])
        for gy, row in enumerate(glyph):
            for gx, bit in enumerate(row):
                if bit == '1':
                    for dy in range(scale):
                        for dx in range(scale):
                            px = x0 + ci * 6 * scale + gx * scale + dx
                            py = y0 + gy * scale + dy
                            if 0 <= px < w and 0 <= py < h:
                                idx = (py * w + px) * 3
                                buf[idx], buf[idx + 1], buf[idx + 2] = color


def fill_rect(buf, w, h, x0, y0, rw, rh, color):
    for y in range(max(0, y0), min(h, y0 + rh)):
        for x in range(max(0, x0), min(w, x0 + rw)):
            idx = (y * w + x) * 3
            buf[idx], buf[idx + 1], buf[idx + 2] = color


def make_custom_tex_mat(name, w, h, buf, emission_strength=0.0):
    tmp_path = f"/tmp/{name}.png"
    p2.write_png_rgb(tmp_path, w, h, bytes(buf))
    img = bpy.data.images.load(tmp_path, check_existing=False)
    img.pack()
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.22
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.extension = 'CLIP'
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    if emission_strength > 0.0:
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_dashboard_hud_material():
    """Create crisp zero-blue motorsport HUD screen: Speed, Bat %, Temp, HV, Indicators, HI/LO Beam, Ride Mode."""
    w, h = 512, 320
    bg = (14, 15, 16)
    amber = (255, 165, 24)
    orange = (255, 95, 14)
    green = (48, 225, 88)
    warm_w = (242, 236, 224)
    dim = (44, 46, 48)
    buf = bytearray([bg[0], bg[1], bg[2]] * (w * h))

    # Top bar: Left/Right indicators (green), HI/LO beam (warm white/amber), HVS & Mode
    draw_text(buf, w, h, "<", 24, 18, 4, green)
    draw_text(buf, w, h, "HI/LO", 185, 22, 3, warm_w)
    draw_text(buf, w, h, ">", 464, 18, 4, green)
    fill_rect(buf, w, h, 20, 56, 472, 3, dim)

    # Center large Speed readout
    draw_text(buf, w, h, "68", 135, 82, 12, amber)
    draw_text(buf, w, h, "KM/H", 295, 130, 4, warm_w)

    # Ride Mode badge
    fill_rect(buf, w, h, 30, 86, 86, 36, orange)
    draw_text(buf, w, h, "SPORT", 38, 97, 2, (14, 14, 14))

    # Lower 3 telemetry tiles: Battery %, Temp, HV Voltage
    fill_rect(buf, w, h, 20, 198, 472, 3, dim)
    draw_text(buf, w, h, "BAT 84%", 26, 224, 3, green)
    fill_rect(buf, w, h, 30, 260, 125, 18, dim)
    fill_rect(buf, w, h, 32, 262, 102, 14, green)

    draw_text(buf, w, h, "TEMP 38C", 186, 224, 3, warm_w)
    draw_text(buf, w, h, "HV 67.2V", 342, 224, 3, amber)
    draw_text(buf, w, h, "REGEN ON", 342, 262, 2, orange)

    return make_custom_tex_mat("Mat_Dashboard_HUD", w, h, buf, emission_strength=1.4)


def draw_capsule(buf, w, h, x0, y0, x1, y1, radius, color):
    r2 = radius * radius
    dx, dy = x1 - x0, y1 - y0
    seg_len2 = max(1e-6, dx * dx + dy * dy)
    for y in range(max(0, int(min(y0, y1) - radius - 1)), min(h, int(max(y0, y1) + radius + 2))):
        for x in range(max(0, int(min(x0, x1) - radius - 1)), min(w, int(max(x0, x1) + radius + 2))):
            t = max(0.0, min(1.0, ((x - x0) * dx + (y - y0) * dy) / seg_len2))
            px, py = x0 + t * dx, y0 + t * dy
            if (x - px) ** 2 + (y - py) ** 2 <= r2:
                idx = (y * w + x) * 3
                buf[idx], buf[idx + 1], buf[idx + 2] = color


def make_scrambler_plate_material():
    w, h = 512, 384
    buf = bytearray([234, 230, 220] * (w * h))
    # Crisp double oval/rounded border frame
    for x in range(w):
        for y in range(h):
            nx = (x - w * 0.5) / (w * 0.46)
            ny = (y - h * 0.5) / (h * 0.44)
            d = (nx ** 4 + ny ** 4) ** 0.25
            if 0.93 <= d <= 1.02:
                idx = (y * w + x) * 3
                buf[idx], buf[idx + 1], buf[idx + 2] = (24, 24, 26)
            elif d > 1.02:
                idx = (y * w + x) * 3
                buf[idx], buf[idx + 1], buf[idx + 2] = (32, 32, 34)
    col_n = (22, 22, 24)
    # Smooth bold "0"
    for a_deg in range(0, 360, 4):
        a0 = math.radians(a_deg)
        a1 = math.radians(a_deg + 5)
        draw_capsule(buf, w, h, 168 + math.cos(a0) * 44, 192 + math.sin(a0) * 76, 168 + math.cos(a1) * 44, 192 + math.sin(a1) * 76, 15, col_n)
    # Smooth bold "7"
    draw_capsule(buf, w, h, 286, 116, 392, 116, 15, col_n)
    draw_capsule(buf, w, h, 392, 116, 316, 268, 15, col_n)
    return make_custom_tex_mat("Mat_SidePlate_07", w, h, buf, emission_strength=0.0)


def make_kill_label_material(name, lines, bg=(245, 190, 12), fg=(16, 16, 18)):
    w, h = 256, 128
    buf = bytearray([bg[0], bg[1], bg[2]] * (w * h))
    for x in range(w):
        for y in range(h):
            if x < 6 or x >= w - 6 or y < 6 or y >= h - 6:
                idx = (y * w + x) * 3
                buf[idx], buf[idx + 1], buf[idx + 2] = (16, 16, 18)
    scale = 3
    line_h = 7 * scale + 10
    start_y = (h - (len(lines) * line_h - 10)) // 2
    for li, txt in enumerate(lines):
        tw = len(txt) * 6 * scale - scale
        draw_text(buf, w, h, txt, (w - tw) // 2, start_y + li * line_h, scale, fg)
    return make_custom_tex_mat(name, w, h, buf, emission_strength=0.0)


def init_pass4_materials():
    mats = p3.init_pass3_materials()
    mats.update({
        "kill_red": p1.make_mat("Mat_KillSwitch_Red", (0.86, 0.04, 0.03), metallic=0.0, roughness=0.28),
        "amber_lamp": p1.make_mat("Mat_Amber_Turn", (0.98, 0.45, 0.02), metallic=0.0, roughness=0.22),
        "tail_red_lens": p1.make_mat("Mat_TailRed_Lamp", (0.88, 0.03, 0.02), metallic=0.0, roughness=0.18),
        "plate_white": p1.make_mat("Mat_RearPlate_White", (0.86, 0.85, 0.82), metallic=0.0, roughness=0.45),
        "carbon_cover": p1.make_mat("Mat_Cover_MatteArmor", (0.065, 0.065, 0.070), metallic=0.25, roughness=0.42),
        "paddock_stand": p1.make_mat("Mat_PaddockStand_Steel", (0.15, 0.15, 0.16), metallic=0.82, roughness=0.34),
        "sticker_kill": make_kill_label_material("Mat_Sticker_KillSwitch", ["KILL", "SWITCH"]),
        "sticker_hvs": make_kill_label_material("Mat_Sticker_HVSActive", ["HVS", "ACTIVE"], bg=(180, 18, 16), fg=(245, 240, 232)),
        "dash_hud": make_dashboard_hud_material(),
        "side_plate_07": make_scrambler_plate_material(),
    })
    # Add emission to lamps
    for mname, ec, es in [
        ("led_warm", (1.0, 0.90, 0.70), 3.0),
        ("tail_red_lens", (1.0, 0.05, 0.02), 2.4),
        ("amber_lamp", (1.0, 0.48, 0.02), 1.6),
    ]:
        if mname not in mats:
            mats[mname] = p1.make_mat("Mat_HeadlightWarm", ec, roughness=0.12)
        bsdf = mats[mname].node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Emission Color"].default_value = (*ec, 1.0)
        bsdf.inputs["Emission Strength"].default_value = es
    # Rider HVS Active Red Jewel Lamp
    hvs_m = p1.make_mat("Mat_HVS_ActiveRed", (0.95, 0.04, 0.02), roughness=0.15)
    hvs_b = hvs_m.node_tree.nodes.get("Principled BSDF")
    hvs_b.inputs["Emission Color"].default_value = (1.0, 0.04, 0.02, 1.0)
    hvs_b.inputs["Emission Strength"].default_value = 3.5
    mats["hvs_lamp_red"] = hvs_m
    return mats


# ==============================================================================
# 1. KILL SWITCHES, HVS ACTIVE LAMP, GRIP SWITCHGEAR & DASHBOARD (<= 10 x 7 in)
# ==============================================================================
def build_cockpit_controls_and_safety(col, mats):
    bar_clamp = p1.FRONT_AXLE + p1.FORK_UP * 0.805 - p1.FORK_FWD * 0.014

    # RIGHT GRIP: Twist Throttle + Throttle Cable + Handlebar Red Kill Switch w/ "KILL SWITCH" Label
    p1.make_quad_cyl("Throttle_Housing_R", (0.258, bar_clamp.y - 0.034, bar_clamp.z + 0.074), (0.285, bar_clamp.y - 0.042, bar_clamp.z + 0.074), 0.023, col, mats["gunmetal"], 18)
    p1.make_quad_cyl("Throttle_TwistCollar_R", (0.275, bar_clamp.y - 0.040, bar_clamp.z + 0.074), (0.294, bar_clamp.y - 0.046, bar_clamp.z + 0.074), 0.021, col, mats["orange_accent"], 18)
    p1.build_hollow_quad_tube("Throttle_Cable", [(0.268, bar_clamp.y - 0.014, bar_clamp.z + 0.070), (0.195, bar_clamp.y + 0.020, bar_clamp.z + 0.025), (0.042, 0.355, 0.875), (p1.FRAME_X - 0.012, 0.195, 0.790), (p1.FRAME_X - 0.012, 0.030, 0.768), (0.108, -0.072, 0.680), (0.056, -0.036, 0.456)], 0.0028, 0.001, col, mats["brake_hose"], 8, 4)

    # Handlebar Red Mushroom Kill Switch (rigidly clamped inboard of RH master cylinder)
    ks_bar_p = Vector((0.184, bar_clamp.y - 0.012, bar_clamp.z + 0.056))
    p1.make_quad_box("KillSwitch_Handlebar_Bracket", ks_bar_p, (0.038, 0.034, 0.028), col, mats["gunmetal"], bevel=0.002)
    p2.make_uv_box("Sticker_KillSwitch_Bar", ks_bar_p + Vector((0.0, -0.018, 0.0)), (0.036, 0.003, 0.022), col, mats["sticker_kill"], bevel=0.001, uv_axis='-Y')
    p1.make_quad_cyl("KillSwitch_Handlebar", ks_bar_p + Vector((0, 0, 0.014)), ks_bar_p + Vector((0, 0, 0.034)), 0.014, col, mats["kill_red"], 20)

    # Outer Frame Side Red Mushroom Kill Switch (welded tab on Frame_MainPipe_R, clearly visible from outside!)
    ks_fr_p = Vector((p1.FRAME_X + 0.008, 0.145, 0.778))
    p1.make_quad_box("MountTab_KillSwitch_Frame", (p1.FRAME_X - 0.002, 0.145, 0.778), (0.026, 0.048, 0.046), col, mats["frame_powder"], bevel=0.002)
    p2.make_uv_box("Sticker_KillSwitch_Frame", ks_fr_p + Vector((0.014, 0.0, 0.0)), (0.004, 0.062, 0.042), col, mats["sticker_kill"], bevel=0.001, uv_axis='+X')
    p1.make_quad_cyl("KillSwitch_Frame", ks_fr_p + Vector((0.015, 0, 0)), ks_fr_p + Vector((0.038, 0, 0)), 0.016, col, mats["kill_red"], 20)

    # LEFT GRIP: Switchgear Pod w/ Horn Button, High/Low Beam Switch & Turn Indicator Switch
    sw_l = Vector((-0.258, bar_clamp.y - 0.034, bar_clamp.z + 0.074))
    p1.make_quad_box("SwitchPod_Left", sw_l, (0.038, 0.044, 0.044), col, mats["gunmetal"], rotation=(0, 0, -0.28), bevel=0.003)
    p1.make_quad_cyl("Switch_Horn_Btn", sw_l + Vector((0.004, -0.020, -0.012)), sw_l + Vector((0.004, -0.028, -0.012)), 0.006, col, mats["kill_red"], 12)
    p1.make_quad_box("Switch_HighLow_Beam", sw_l + Vector((-0.004, -0.016, 0.014)), (0.012, 0.014, 0.012), col, mats["orange_accent"], bevel=0.0015)
    p1.make_quad_box("Switch_TurnIndicator", sw_l + Vector((-0.004, -0.022, 0.001)), (0.016, 0.010, 0.010), col, mats["alloy"], bevel=0.0015)

    # DASHBOARD (0.176 x 0.112 m <= 10 x 7 in) ABOVE crossbar & BEHIND Headlight Line, tilted UP toward rider (-X rot!)
    dash_pos = bar_clamp + p1.FORK_FWD * 0.072 + p1.FORK_UP * 0.068
    dash_rot = (-0.72, 0.0, 0.0)
    dash_mat = Euler(dash_rot).to_matrix()
    p1.make_quad_box("Dashboard_Housing", dash_pos, (0.176, 0.024, 0.112), col, mats["gunmetal"], rotation=dash_rot, bevel=0.004)
    scr_pos = dash_pos + dash_mat @ Vector((0.0, -0.012, 0.0))
    scr = p1.make_quad_box("Dashboard_HUD_Screen", scr_pos, (0.156, 0.004, 0.092), col, mats["dash_hud"], rotation=dash_rot, bevel=0.001)
    # Planar UV from local -Y face (+X is right, +Z is up!)
    mesh = scr.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv = mesh.uv_layers.active.data
    xs = [v.co.x for v in mesh.vertices]
    zs = [v.co.z for v in mesh.vertices]
    dx = max(1e-5, max(xs) - min(xs))
    dz = max(1e-5, max(zs) - min(zs))
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            co = mesh.vertices[mesh.loops[li].vertex_index].co
            uv[li].uv = ((co.x - min(xs)) / dx, (co.z - min(zs)) / dz)
    p1.make_quad_cyl("Dashboard_Bracket", p1.FRONT_AXLE + p1.FORK_UP * 0.755, dash_pos + dash_mat @ Vector((0.0, 0.004, -0.048)), 0.009, col, mats["alloy"], 12)

    # Red "HVS ACTIVE" Warning Lamp mounted FLUSH on top bezel of Dashboard facing rider
    hvs_pos = dash_pos + dash_mat @ Vector((0.0, 0.0, 0.068))
    p1.make_quad_box("HVS_Active_Pod", hvs_pos, (0.086, 0.024, 0.030), col, mats["gunmetal"], rotation=dash_rot, bevel=0.002)
    lamp_n = dash_mat @ Vector((0.0, -1.0, 0.0))
    lamp_c = hvs_pos + dash_mat @ Vector((-0.026, -0.010, 0.0))
    p1.make_quad_cyl("HVS_Active_Lamp", lamp_c, lamp_c + lamp_n * 0.010, 0.009, col, mats["hvs_lamp_red"], 16)
    p2.make_uv_box("Sticker_HVS_Active", hvs_pos + dash_mat @ Vector((0.014, -0.0125, 0.0)), (0.046, 0.003, 0.022), col, mats["sticker_hvs"], rotation=dash_rot, bevel=0.001, uv_axis='-Y')


# ==============================================================================
# 2. ROUND HEADLIGHT, 35W HORN, ROUND BRAKE/TAIL LIGHT & 4 TURN INDICATORS
# ==============================================================================
def build_lighting_and_horn(col, mats):
    # Classic Round Scrambler Headlight mounted between Gold Fork Tubes (housing scaled Y=0.58 so lens sits cleanly proud!)
    hl_pos = p1.FRONT_AXLE + p1.FORK_UP * 0.635 + p1.FORK_FWD * 0.115
    hl_rot = (-(math.pi / 2.0 - p1.RAKE_RAD), 0.0, 0.0)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.086, location=hl_pos)
    hl = bpy.context.active_object
    hl.name = "Headlight_Housing"
    hl.scale = (1.0, 0.58, 1.0)
    hl.rotation_euler = (p1.RAKE_RAD, 0, 0)
    bpy.ops.object.transform_apply(scale=True)
    p1.attach_obj(hl, col, mats["gunmetal"])

    bpy.ops.mesh.primitive_torus_add(major_segments=36, minor_segments=10, major_radius=0.080, minor_radius=0.009, location=hl_pos + p1.FORK_FWD * 0.056, rotation=hl_rot)
    p1.attach_obj(bpy.context.active_object, col, mats["alloy"]).name = "Headlight_Bezel"
    p1.make_quad_cyl("Headlight_Lens_Warm", hl_pos + p1.FORK_FWD * 0.048, hl_pos + p1.FORK_FWD * 0.064, 0.073, col, mats["led_warm"], 32)

    for ang_deg in (45, -45):
        rad = math.radians(ang_deg)
        d = Vector((math.cos(rad), 0.0, math.sin(rad))) * 0.078
        m_rot = Euler((p1.RAKE_RAD, 0.0, 0.0)).to_matrix()
        gr_pos = hl_pos + p1.FORK_FWD * 0.072
        p1.make_quad_cyl(f"Headlight_Guard_{ang_deg}", gr_pos + m_rot @ d, gr_pos - m_rot @ d, 0.0028, col, mats["alloy"], 10, bevel=0.0)

    for side, sx in [("L", -0.098), ("R", 0.098)]:
        p_fork_ear = p1.FRONT_AXLE + p1.FORK_UP * 0.635 + Vector((sx, 0, 0))
        p_hl_side = hl_pos + Vector((sx * 0.85, 0, 0))
        p1.make_quad_cyl(f"Headlight_ForkBracket_{side}", p_fork_ear, p_hl_side, 0.0085, col, mats["alloy"], 12)
        p1.make_quad_cyl(f"Headlight_ForkCollar_{side}", p_fork_ear - p1.FORK_UP * 0.015, p_fork_ear + p1.FORK_UP * 0.015, 0.030, col, mats["gunmetal"], 20)
        p1.make_hex_bolt_nut(f"Fastener_Headlight_{side}", p_hl_side, (1, 0, 0), 0.022, col, mats["chrome"], r=0.0035)

        # Front Bullet Turn Indicators on Fork Ears
        p_ind = p_fork_ear + Vector((sx * 0.42, 0.012, -0.024))
        p1.make_quad_cyl(f"TurnSignal_FrontStalk_{side}", p_fork_ear, p_ind, 0.006, col, mats["gunmetal"], 10)
        p1.make_quad_cyl(f"TurnSignal_FrontBody_{side}", p_ind + Vector((0, -0.022, 0)), p_ind + Vector((0, 0.014, 0)), 0.016, col, mats["gunmetal"], 16)
        p1.make_quad_cyl(f"TurnSignal_FrontLens_{side}", p_ind + Vector((0, 0.012, 0)), p_ind + Vector((0, 0.024, 0)), 0.014, col, mats["amber_lamp"], 16)

    # 35 W Disc Horn visibly mounted below Left Neck / Downtube (below front fender arc, clear of fork travel)
    horn_p = Vector((-0.078, 0.382, 0.635))
    p1.make_quad_box("Horn_35W_Bracket", (-0.062, 0.365, 0.680), (0.012, 0.020, 0.082), col, mats["alloy"], rotation=(0.25, 0.35, 0), bevel=0.002)
    p1.make_quad_cyl("Horn_35W_Disc", horn_p - Vector((0, 0.014, 0)), horn_p + Vector((0, 0.014, 0)), 0.044, col, mats["gunmetal"], 28, bevel=0.002)
    p1.make_quad_cyl("Horn_35W_Rim", horn_p + Vector((0, 0.012, 0)), horn_p + Vector((0, 0.016, 0)), 0.036, col, mats["alloy"], 24, bevel=0.001)
    p1.make_quad_cyl("Horn_35W_CenterNut", horn_p + Vector((0, 0.015, 0)), horn_p + Vector((0, 0.022, 0)), 0.011, col, mats["chrome"], 6)

    # Round Red Brake + Tail Light (Classic Scrambler Round Housing — NOT an LED strip!)
    tail_p = Vector((0.0, -0.748, 0.728))
    p1.make_quad_box("TailLight_MountBracket", (0.0, -0.735, 0.742), (0.052, 0.036, 0.028), col, mats["frame_powder"], bevel=0.002)
    p1.make_quad_cyl("TailLight_RoundHousing", tail_p + Vector((0, 0.018, 0)), tail_p + Vector((0, -0.022, 0)), 0.031, col, mats["gunmetal"], 24, bevel=0.003)
    p1.make_quad_cyl("TailLight_RedBrakeLens", tail_p + Vector((0, -0.020, 0)), tail_p + Vector((0, -0.042, 0)), 0.027, col, mats["tail_red_lens"], 24, bevel=0.005)

    # Rear Bullet Turn Indicators mounted to Rear Subframe
    for side, s in [("L", -1.0), ("R", 1.0)]:
        p_sub = Vector((s * p1.FRAME_X * 0.85, -0.685, 0.742))
        p_ind = Vector((s * 0.145, -0.705, 0.728))
        p1.make_quad_cyl(f"TurnSignal_RearStalk_{side}", p_sub, p_ind, 0.006, col, mats["gunmetal"], 10)
        p1.make_quad_cyl(f"TurnSignal_RearBody_{side}", p_ind + Vector((0, 0.018, 0)), p_ind + Vector((0, -0.014, 0)), 0.015, col, mats["gunmetal"], 16)
        p1.make_quad_cyl(f"TurnSignal_RearLens_{side}", p_ind + Vector((0, -0.012, 0)), p_ind + Vector((0, -0.024, 0)), 0.013, col, mats["amber_lamp"], 16)


# ==============================================================================
# 3. HIGH CABLE & CONTROLLER COVER (NO FAKE EXHAUST), SIDE NUMBER PLATES,
#    REAR PLATE BRACKET, SIDE STAND & SEPARATE PADDOCK STAND
# ==============================================================================
def build_covers_plates_and_stands(col, mats):
    # High-Mounted Right-Side HV Cable & Controller Cover (Strictly outboard of Frame/Fuse/MCB so MCB & Fuse stay 100% visible!)
    bm_cov = bmesh.new()
    cov_slices = [
        (-0.145, 0.150, 0.166, 0.422, 0.515),
        (-0.205, 0.150, 0.172, 0.440, 0.560),
        (-0.285, 0.150, 0.172, 0.500, 0.610),
        (-0.365, 0.146, 0.164, 0.548, 0.638),
    ]
    rings = []
    for cy, xi, xo, zb, zt in cov_slices:
        rings.append([
            bm_cov.verts.new((xi, cy, zb)),
            bm_cov.verts.new((xo, cy, zb + 0.012)),
            bm_cov.verts.new((xo, cy, zt - 0.012)),
            bm_cov.verts.new((xi, cy, zt)),
        ])
    for r in range(len(rings) - 1):
        for c in range(4):
            cn = (c + 1) % 4
            bm_cov.faces.new((rings[r][c], rings[r][cn], rings[r + 1][cn], rings[r + 1][c]))
    bm_cov.faces.new(rings[0][::-1])
    bm_cov.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm_cov, faces=bm_cov.faces)
    p1.assign_box_projected_uvs(bm_cov, metric_scale=2.0)
    cm = bpy.data.meshes.new("CableControllerCoverMesh")
    bm_cov.to_mesh(cm)
    bm_cov.free()
    co = bpy.data.objects.new("Cable_Controller_Cover_R", cm)
    bpy.context.scene.collection.objects.link(co)
    co.modifiers.new("Bevel", 'BEVEL').width = 0.004
    p1.attach_obj(co, col, mats["carbon_cover"])

    # Brushed Alloy Standoffs & Cooling Louvers on OUTER skin of Cable_Controller_Cover_R (looks unmistakably like HV armor!)
    for idx, (cy, cz) in enumerate([(-0.175, 0.485), (-0.335, 0.585)]):
        p1.make_quad_cyl(f"CableCover_Mount_{idx+1}", (p1.FRAME_X + 0.008, cy, cz), (0.171, cy, cz), 0.008, col, mats["alloy"], 12)
        p1.make_hex_bolt_nut(f"Fastener_CableCover_{idx+1}", (0.168, cy, cz), (1, 0, 0), 0.014, col, mats["chrome"], r=0.0038)
    for idx_v, (ly, lz) in enumerate([(-0.220, 0.502), (-0.255, 0.525), (-0.290, 0.548)]):
        p1.make_quad_box(f"CableCover_Vent_{115 + idx_v*30}", (0.173, ly, lz), (0.005, 0.016, 0.044), col, mats["alloy"], rotation=(0.35, 0, 0), bevel=0.001)

    # Classic Scrambler Side Number Plates ("07") flanking Rear Subframe Triangle (backing box + outer face plate)
    for side, s in [("L", -1.0), ("R", 1.0)]:
        px = s * 0.138
        p1.make_quad_box(f"NumberPlate_Backing_{side}", (px - s * 0.002, -0.495, 0.635), (0.004, 0.244, 0.174), col, mats["gunmetal"], bevel=0.020)
        p2.make_uv_box(f"NumberPlate_Side_{side}", (px + s * 0.001, -0.495, 0.635), (0.003, 0.240, 0.170), col, mats["side_plate_07"], bevel=0.020, uv_axis='+X' if s > 0 else '-X')
        for by in (-0.420, -0.575):
            p1.make_quad_cyl(f"NumberPlate_Standoff_{side}_{int(abs(by)*100)}", (s * p1.FRAME_X * 0.94, by, 0.655), (px + s * 0.004, by, 0.655), 0.0065, col, mats["alloy"], 12)
            p1.make_hex_bolt_nut(f"Fastener_NumberPlate_{side}_{int(abs(by)*100)}", (px + s * 0.002, by, 0.655), (1, 0, 0), 0.014, col, mats["chrome"], r=0.0035)

    # Rear Plate Bracket + White Rear License/Race Plate tucked neatly inside -1.006 m rear wheel bound!
    p1.make_quad_box("Rear_Plate_Bracket", (0.0, -0.778, 0.658), (0.095, 0.010, 0.095), col, mats["frame_powder"], rotation=(-0.48, 0, 0), bevel=0.002)
    p1.make_quad_box("Rear_NumberPlate", (0.0, -0.805, 0.620), (0.175, 0.005, 0.120), col, mats["plate_white"], rotation=(-0.48, 0, 0), bevel=0.003)
    for sx in (-0.055, 0.055):
        p1.make_hex_bolt_nut(f"Fastener_RearPlate_{'L' if sx<0 else 'R'}", (sx, -0.805, 0.640), (0, 1, -0.5), 0.016, col, mats["chrome"], r=0.0032)

    # Side Stand ONLY mounted on Left Cradle Rail (grounded cleanly at Z = 0.000)
    p1.make_quad_box("SideStand_Clevis", (-p1.FRAME_X, -0.175, 0.215), (0.024, 0.032, 0.030), col, mats["frame_powder"], bevel=0.002)
    p1.make_hex_bolt_nut("Fastener_SideStand", (-p1.FRAME_X, -0.175, 0.215), (0, 1, 0), 0.040, col, mats["chrome"], r=0.004)
    p1.make_quad_cyl("SideStand_Leg", (-p1.FRAME_X, -0.175, 0.215), (-0.238, -0.265, 0.008), 0.011, col, mats["gunmetal"], 14)
    p1.make_quad_box("SideStand_FootPad", (-0.242, -0.270, 0.005), (0.044, 0.058, 0.010), col, mats["alloy"], bevel=0.002)
    p1.make_helix("SideStand_Spring", (-p1.FRAME_X + 0.01, -0.160, 0.222), (-0.188, -0.218, 0.122), 0.008, 0.002, 8, col, mats["alloy"])

    # SEPARATE PADDOCK STAND BESIDE BIKE (max 78 cm H x 50 cm L x 54 cm W -> built 47 cm H x 46 cm L x 48 cm W!)
    ps_col = p1.get_col("05_PaddockStand_Accessory")
    ps_c = Vector((0.460, -1.060, 0.0))  # Beside & behind rear wheel (clearly separated in studio view!)
    half_w = 0.215   # 0.43 m tube centerline -> ~0.48 m total outer wheel-to-wheel width (<= 0.54 m!)
    tube_r = 0.015   # 30 mm heavy steel frame
    # U-frame base rails resting on 4 dual caster wheels (Z_wheel = 0..0.052) + upright swingarm lift arms + handle loop
    stand_pts = [
        (ps_c.x - half_w, ps_c.y + 0.145, 0.340),
        (ps_c.x - half_w, ps_c.y + 0.055, 0.068),
        (ps_c.x - half_w, ps_c.y - 0.165, 0.068),
        (ps_c.x - half_w * 0.72, ps_c.y - 0.265, 0.415),
        (ps_c.x + half_w * 0.72, ps_c.y - 0.265, 0.415),
        (ps_c.x + half_w, ps_c.y - 0.165, 0.068),
        (ps_c.x + half_w, ps_c.y + 0.055, 0.068),
        (ps_c.x + half_w, ps_c.y + 0.145, 0.340),
    ]
    p1.build_hollow_quad_tube("PaddockStand_Frame", stand_pts, tube_r, 0.002, ps_col, mats["paddock_stand"], 18, 4)
    p1.make_quad_cyl("PaddockStand_CrossBar", (ps_c.x - half_w, ps_c.y - 0.165, 0.068), (ps_c.x + half_w, ps_c.y - 0.165, 0.068), 0.014, ps_col, mats["paddock_stand"], 16)
    p1.make_quad_cyl("PaddockStand_HandleGrip", (ps_c.x - 0.095, ps_c.y - 0.265, 0.415), (ps_c.x + 0.095, ps_c.y - 0.265, 0.415), 0.020, ps_col, mats["nylon_black"], 18)

    # 4 Caster Wheels (grounded Z = 0.000) + Gussets + Swingarm Cradle L-Cups
    for side, s in [("L", -1.0), ("R", 1.0)]:
        ux = ps_c.x + s * half_w
        p1.make_quad_cyl(f"PaddockStand_SupportBrace_{side}", (ux, ps_c.y + 0.110, 0.240), (ux, ps_c.y - 0.045, 0.068), 0.011, ps_col, mats["paddock_stand"], 14)
        p1.make_quad_box(f"PaddockStand_CradleCup_{side}", (ux, ps_c.y + 0.145, 0.352), (0.048, 0.046, 0.022), ps_col, mats["orange_accent"], bevel=0.003)
        for wy in (ps_c.y + 0.035, ps_c.y - 0.145):
            p1.make_quad_box(f"PaddockStand_WheelFork_{side}_{int(abs(wy)*100)}", (ux, wy, 0.044), (0.036, 0.028, 0.038), ps_col, mats["alloy"], bevel=0.002)
            p1.make_quad_cyl(f"PaddockStand_Wheel_{side}_{int(abs(wy)*100)}", (ux - 0.024, wy, 0.026), (ux + 0.024, wy, 0.026), 0.026, ps_col, mats["nylon_black"], 20)


def verify_pass4_and_stand_bounds():
    bike_cols = [
        "01_Chassis_DoubleCradle",
        "02_Wheels_Suspension",
        "03_Seat_Handlebars",
        "03_Powertrain_ChainDrive",
        "04_Brakes_Fenders_Stops",
        "04B_Cockpit_Lighting_Trim",
    ]
    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    for cname in bike_cols:
        col = bpy.data.collections.get(cname)
        if not col:
            continue
        for o in col.objects:
            if o.type != 'MESH':
                continue
            for corner in o.bound_box:
                w = o.matrix_world @ Vector(corner)
                min_v.x = min(min_v.x, w.x)
                min_v.y = min(min_v.y, w.y)
                min_v.z = min(min_v.z, w.z)
                max_v.x = max(max_v.x, w.x)
                max_v.y = max(max_v.y, w.y)
                max_v.z = max(max_v.z, w.z)

    ps_min = Vector((1e9, 1e9, 1e9))
    ps_max = Vector((-1e9, -1e9, -1e9))
    for o in bpy.data.collections["05_PaddockStand_Accessory"].objects:
        if o.type != 'MESH':
            continue
        for corner in o.bound_box:
            w = o.matrix_world @ Vector(corner)
            ps_min.x = min(ps_min.x, w.x)
            ps_min.y = min(ps_min.y, w.y)
            ps_min.z = min(ps_min.z, w.z)
            ps_max.x = max(ps_max.x, w.x)
            ps_max.y = max(ps_max.y, w.y)
            ps_max.z = max(ps_max.z, w.z)

    print(
        f"PASS4_BIKE_DIMS => Length={max_v.y - min_v.y:.3f}m (<=2.032), Width={max_v.x - min_v.x:.3f}m (<=1.016), "
        f"Height={max_v.z - min_v.z:.3f}m (<=1.524), Wheelbase={p1.WHEELBASE:.3f}m"
    )
    print(
        f"PADDOCK_STAND_DIMS => Length={ps_max.y - ps_min.y:.3f}m (<=0.500), Width={ps_max.x - ps_min.x:.3f}m (<=0.540), "
        f"Height={ps_max.z - ps_min.z:.3f}m (<=0.780)"
    )


def main():
    p1.clear_scene()
    mats = init_pass4_materials()
    p1.build_frame(mats)
    p1.build_suspension_and_wheels(mats, rear_arm_x=p2.SWINGARM_REAR_X)
    p1.build_seat_and_handlebar(mats)

    col_pt = p1.get_col("03_Powertrain_ChainDrive")
    p2.build_battery_system(col_pt, mats)
    p2.build_motor_and_chain_drive(col_pt, mats)
    p2.build_controller_hv_protection_and_cables(col_pt, mats)

    col_p3 = p1.get_col("04_Brakes_Fenders_Stops")
    p3.build_brakes_and_circuits(col_p3, mats)
    p3.build_steering_stops_and_fenders(col_p3, mats)

    col_p4 = p1.get_col("04B_Cockpit_Lighting_Trim")
    build_cockpit_controls_and_safety(col_p4, mats)
    build_lighting_and_horn(col_p4, mats)
    build_covers_plates_and_stands(col_p4, mats)

    p1.setup_studio_and_cycles(mats)
    # Slightly adjust hero camera so bike AND beside-bike paddock stand frame comfortably
    cam = bpy.context.scene.camera
    cam.location = Vector((3.48, 3.16, 0.66))
    cam.rotation_euler = (Vector((-0.09, -0.18, 0.52)) - cam.location).normalized().to_track_quat('-Z', 'Y').to_euler()
    cam.data.dof.focus_distance = 4.55
    cam.data.dof.aperture_fstop = 8.0
    verify_pass4_and_stand_bounds()


if __name__ == "__main__":
    main()
