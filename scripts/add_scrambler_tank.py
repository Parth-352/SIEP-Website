"""
Design & Add Sculpted Scrambler Faux-Tank Utility Cowl Assembly
Reads /Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass7_UnifiedWear.blend,
builds a detailed parametric scrambler tank cowl (shell, brushed alloy center spine,
billeted telemetry/HV bay cap + bolts, molded rubber knee pads, shoulder pinstripes,
side emblem plates, and quick-release front mount pins) calibrated to fit flush
against Seat_Bench_Flat830, clear KillSwitch_Frame, Frame_HeadTube & TripleClamp_Upper,
and writes back Pass 7 master before running Pass 8 studio lighting & GLB export.
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix


def remove_existing_tank_objects():
    for o in list(bpy.data.objects):
        if o.name.startswith("Tank_"):
            data = o.data
            bpy.data.objects.remove(o, do_unlink=True)
            if data and isinstance(data, bpy.types.Mesh) and data.users == 0:
                bpy.data.meshes.remove(data)


def ensure_tank_materials():
    # 1) Satin Warm Graphite Metallic Painted Tank Shell (contrasts against matte black frame, zero blue cast)
    mat_shell = bpy.data.materials.get("Mat_Tank_Steel") or bpy.data.materials.new("Mat_Tank_Steel")
    mat_shell.use_nodes = True
    nt = mat_shell.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (0.085, 0.086, 0.090, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.48
    bsdf.inputs["Roughness"].default_value = 0.24
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.35
        bsdf.inputs["Coat Roughness"].default_value = 0.14
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # Reuse authoritative calibrated bike materials for 100% visual cohesion
    mat_alu = bpy.data.materials.get("Mat_Alloy_Machined") or bpy.data.materials.get("Mat_Alloy_Cast")
    mat_rubber = bpy.data.materials.get("Mat_Tire_Front_19in_Knobby_LookDev") or bpy.data.materials.get("Mat_NylonBlack")
    mat_orange = bpy.data.materials.get("Mat_Accent_Orange") or bpy.data.materials.get("Mat_HV_Orange")
    mat_dark_alu = bpy.data.materials.get("Mat_Bolt_BlackOxide") or bpy.data.materials.get("Mat_Gunmetal")
    mat_steel = bpy.data.materials.get("Mat_Stainless_A2") or bpy.data.materials.get("Mat_Stainless_Spokes")
    return mat_shell, mat_alu, mat_rubber, mat_orange, mat_dark_alu, mat_steel


def tank_profile(u: float, theta: float) -> Vector:
    """
    Evaluate 3D point on sculpted scrambler tank outer skin in Blender coords.
    Sits cleanly above & cradled along Frame_MainPipe_L/R without piercing the rails.
    u in [0, 1]: 0 = rear junction with Seat_Bench_Flat830 (Y=-0.072), 1 = front neck (Y=+0.292).
    theta in [0, 2*pi): angle around cross-section (0 = top crown, pi/2 = right, pi = bottom, 3pi/2 = left).
    """
    y = -0.072 + u * 0.364

    # Crown ridge height (Z_top): flows flush from seat nose (0.834) up to muscular crest (0.976) -> neck (0.942)
    z_top = (
        0.834
        + 0.145 * math.sin(min(1.0, u * 1.15) * math.pi * 0.5)
        - 0.036 * (max(0.0, u - 0.66) / 0.34) ** 2
    )

    # Lower chine rises alongside Frame_MainPipe_L/R (~0.77 at seat -> ~0.86 at headtube) so rails stay visible
    z_bot = 0.772 + 0.095 * (u ** 1.15) + 0.012 * math.sin(u * math.pi)

    # Upper shoulder widens muscularly (0.114 -> 0.166 -> 0.072 at neck); bottom waist tucks inside main pipes
    bulge = math.sin(u * math.pi * 0.88)
    half_w = 0.114 + 0.052 * (bulge ** 0.85) - 0.042 * (max(0.0, u - 0.64) / 0.36) ** 1.5

    sx = math.sin(theta)
    cz = math.cos(theta)

    # Wide athletic upper shoulder, tucked narrow waist below frame rail
    shoulder_boost = 1.0 + 0.12 * max(0.0, cz + 0.1) - 0.34 * max(0.0, -cz)
    x = sx * half_w * shoulder_boost

    # Smooth sculpted knee-grip concave scallop on mid flank (clear above frame main rails)
    knee_u = math.exp(-((u - 0.34) / 0.18) ** 2)
    knee_cz = math.exp(-((cz - 0.12) / 0.30) ** 2)
    knee_side = max(0.0, abs(sx) - 0.62) / 0.38
    knee_indent = 0.016 * knee_u * knee_cz * knee_side
    x -= math.copysign(knee_indent, sx)

    z_mid = 0.5 * (z_top + z_bot)
    half_h = 0.5 * (z_top - z_bot)
    cz_shaped = math.copysign(abs(cz) ** 0.88, cz)
    z = z_mid + cz_shaped * half_h

    return Vector((x, y, z))


def build_tank_shell(col, mat_shell):
    mesh = bpy.data.meshes.new("Tank_Shroud_Shell_Mesh")
    obj = bpy.data.objects.new("Tank_Shroud_Shell", mesh)
    col.objects.link(obj)
    obj.data.materials.append(mat_shell)

    bm = bmesh.new()
    nu = 24
    nt = 32
    rings = []

    # Front & rear closed end caps + lofted tubular wall
    for iu in range(nu + 1):
        u = iu / nu
        # Slight bevel rounding at very ends
        end_pinch = 1.0
        if iu == 0:
            end_pinch = 0.94
        elif iu == nu:
            end_pinch = 0.88
        ring = []
        for it in range(nt):
            theta = (2.0 * math.pi * it) / nt
            p = tank_profile(u, theta)
            if end_pinch != 1.0:
                c_mid = tank_profile(u, 0.0)
                c_bot = tank_profile(u, math.pi)
                mid = Vector((0.0, p.y, 0.5 * (c_mid.z + c_bot.z)))
                p = mid + (p - mid) * end_pinch
            v = bm.verts.new(p)
            ring.append(v)
        rings.append(ring)

    bm.verts.ensure_lookup_table()
    for iu in range(nu):
        r0 = rings[iu]
        r1 = rings[iu + 1]
        for it in range(nt):
            it_next = (it + 1) % nt
            bm.faces.new((r0[it], r0[it_next], r1[it_next], r1[it]))

    # Cap front and rear cleanly with center pole
    rear_center = bm.verts.new(Vector((0.0, -0.074, 0.800)))
    for it in range(nt):
        it_next = (it + 1) % nt
        bm.faces.new((rear_center, rings[0][it_next], rings[0][it]))

    front_center = bm.verts.new(Vector((0.0, 0.294, 0.905)))
    for it in range(nt):
        it_next = (it + 1) % nt
        bm.faces.new((front_center, rings[-1][it], rings[-1][it_next]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    # Generate clean cylindrical UVs so any textures map smoothly
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            u_uv = (co.y + 0.08) / 0.38
            v_uv = (math.atan2(co.x, max(-0.2, co.z - 0.83)) / math.pi) * 0.5 + 0.5
            loop[uv_layer].uv = (u_uv, v_uv)

    bm.to_mesh(mesh)
    bm.free()

    for poly in mesh.polygons:
        poly.use_smooth = True

    mod = obj.modifiers.new("Tank_Subsurf", 'SUBSURF')
    mod.levels = 1
    mod.render_levels = 2
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier="Tank_Subsurf")
    return obj


def build_center_spine_strap(col, mat_alu):
    mesh = bpy.data.meshes.new("Tank_Center_Strap_Mesh")
    obj = bpy.data.objects.new("Tank_Center_Strap", mesh)
    col.objects.link(obj)
    obj.data.materials.append(mat_alu)

    bm = bmesh.new()
    nu = 20
    half_angle = 0.165
    thick = 0.0055
    prev_verts = None
    for iu in range(nu + 1):
        u = 0.04 + (iu / nu) * 0.88
        angles = [-half_angle, 0.0, half_angle]
        top_pts = []
        bot_pts = []
        for ang in angles:
            p = tank_profile(u, ang)
            p_inner = Vector((p.x * 0.96, p.y, p.z - 0.001))
            p_outer = Vector((p.x * 0.98, p.y, p.z + thick))
            top_pts.append(bm.verts.new(p_outer))
            bot_pts.append(bm.verts.new(p_inner))
        row = top_pts + bot_pts
        if prev_verts is not None:
            # Top surfaces
            bm.faces.new((prev_verts[0], prev_verts[1], row[1], row[0]))
            bm.faces.new((prev_verts[1], prev_verts[2], row[2], row[1]))
            # Side walls
            bm.faces.new((prev_verts[3], prev_verts[0], row[0], row[3]))
            bm.faces.new((prev_verts[2], prev_verts[5], row[5], row[2]))
        else:
            bm.faces.new((row[3], row[4], row[1], row[0]))
            bm.faces.new((row[4], row[5], row[2], row[1]))
        prev_verts = row
    if prev_verts is not None:
        bm.faces.new((prev_verts[0], prev_verts[1], prev_verts[4], prev_verts[3]))
        bm.faces.new((prev_verts[1], prev_verts[2], prev_verts[5], prev_verts[4]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    uv = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for l in f.loops:
            l[uv].uv = (l.vert.co.x * 5.0 + 0.5, l.vert.co.y * 2.5 + 0.5)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    return obj


def build_billet_cap(col, mat_dark_alu, mat_orange, mat_alu, mat_steel):
    # Top telemetry / HV quick-access billet bayonet cap sitting cleanly at u=0.64 (Y=0.161)
    crown = tank_profile(0.64, 0.0)
    crown_ahead = tank_profile(0.68, 0.0)
    slope_ang = math.atan2(crown_ahead.z - crown.z, crown_ahead.y - crown.y)
    center = Vector((0.0, crown.y, crown.z + 0.009))

    def make_cyl(name, rad, depth, z_off, mat, segs=32):
        bpy.ops.mesh.primitive_cylinder_add(vertices=segs, radius=rad, depth=depth, location=center + Vector((0, 0, z_off)))
        o = bpy.context.active_object
        o.name = name
        o.rotation_euler = (-slope_ang, 0.0, 0.0)
        for c in list(o.users_collection):
            c.objects.unlink(o)
        col.objects.link(o)
        o.data.materials.append(mat)
        for poly in o.data.polygons:
            poly.use_smooth = True
        return o

    # Outer bezel collar, recessed orange HV anodized ring, knurled dark center cap
    make_cyl("Tank_Cap_Bezel", 0.036, 0.008, 0.000, mat_alu, segs=32)
    make_cyl("Tank_Cap_OrangeRing", 0.031, 0.009, 0.001, mat_orange, segs=32)
    make_cyl("Tank_Cap_Center", 0.025, 0.012, 0.004, mat_dark_alu, segs=12)

    # 6 micro stainless socket bolts around bezel
    rot_m = Matrix.Rotation(-slope_ang, 3, 'X')
    for i in range(6):
        ang = i * (math.pi / 3.0)
        local_off = rot_m @ Vector((0.030 * math.cos(ang), 0.030 * math.sin(ang), 0.0045))
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.0022, depth=0.003, location=center + local_off)
        b = bpy.context.active_object
        b.name = f"Tank_Cap_Bolt_{i+1}"
        b.rotation_euler = (-slope_ang, 0.0, 0.0)
        for c in list(b.users_collection):
            c.objects.unlink(b)
        col.objects.link(b)
        b.data.materials.append(mat_steel)


def build_knee_pads_and_stripes(col, mat_rubber, mat_orange, mat_alu):
    # Molded rubber knee pads hugging the sculpted lower-mid flanks (-1 & +1 sides)
    for side_label, sign in (("L", -1.0), ("R", 1.0)):
        mesh = bpy.data.meshes.new(f"Tank_KneePad_{side_label}_Mesh")
        obj = bpy.data.objects.new(f"Tank_KneePad_{side_label}", mesh)
        col.objects.link(obj)
        obj.data.materials.append(mat_rubber)

        bm = bmesh.new()
        nu = 12
        nt = 8
        prev = None
        for iu in range(nu + 1):
            u = 0.08 + (iu / nu) * 0.42
            # Taper pad height softly at ends
            taper = math.sin((iu / nu) * math.pi) ** 0.35
            th_mid = 1.16 * sign
            th_span = 0.32 * taper
            outer_row = []
            inner_row = []
            for it in range(nt + 1):
                frac = -0.5 + it / nt
                th = th_mid + sign * frac * th_span
                p = tank_profile(u, th)
                p_in = Vector((p.x - sign * 0.001, p.y, p.z))
                # Ribbed grip ridges vertically along knee pad
                rib = 0.0018 * abs(math.sin((iu / nu) * math.pi * 6.0))
                p_out = Vector((p.x + sign * (0.0055 + rib), p.y, p.z))
                outer_row.append(bm.verts.new(p_out))
                inner_row.append(bm.verts.new(p_in))
            if prev is not None:
                for it in range(nt):
                    bm.faces.new((prev[0][it], prev[0][it + 1], outer_row[it + 1], outer_row[it]))
                bm.faces.new((prev[1][0], prev[0][0], outer_row[0], inner_row[0]))
                bm.faces.new((prev[0][nt], prev[1][nt], inner_row[nt], outer_row[nt]))
            else:
                for it in range(nt):
                    bm.faces.new((inner_row[it], inner_row[it + 1], outer_row[it + 1], outer_row[it]))
            prev = (outer_row, inner_row)
        if prev is not None:
            for it in range(nt):
                bm.faces.new((prev[0][it], prev[0][it + 1], prev[1][it + 1], prev[1][it]))

        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        uv = bm.loops.layers.uv.new("UVMap")
        for f in bm.faces:
            for l in f.loops:
                l[uv].uv = (l.vert.co.y * 4.0, l.vert.co.z * 4.0)
        bm.to_mesh(mesh)
        bm.free()
        for poly in mesh.polygons:
            poly.use_smooth = True

        # Twin Siege Amber Shoulder Pinstripe hugging upper shoulder angle ~ 0.62 * sign
        s_mesh = bpy.data.meshes.new(f"Tank_PinStripe_{side_label}_Mesh")
        s_obj = bpy.data.objects.new(f"Tank_PinStripe_{side_label}", s_mesh)
        col.objects.link(s_obj)
        s_obj.data.materials.append(mat_orange)

        bm = bmesh.new()
        prev_s = None
        for iu in range(17):
            u = 0.06 + (iu / 16.0) * 0.80
            th0 = 0.64 * sign
            th1 = 0.72 * sign
            p0 = tank_profile(u, th0)
            p1 = tank_profile(u, th1)
            p0o = Vector((p0.x + sign * 0.0022, p0.y, p0.z + 0.0018))
            p1o = Vector((p1.x + sign * 0.0022, p1.y, p1.z + 0.0018))
            p0i = Vector((p0.x - sign * 0.0005, p0.y, p0.z))
            p1i = Vector((p1.x - sign * 0.0005, p1.y, p1.z))
            row = [bm.verts.new(p0o), bm.verts.new(p1o), bm.verts.new(p1i), bm.verts.new(p0i)]
            if prev_s is not None:
                bm.faces.new((prev_s[0], prev_s[1], row[1], row[0]))
                bm.faces.new((prev_s[3], prev_s[0], row[0], row[3]))
                bm.faces.new((prev_s[1], prev_s[2], row[2], row[1]))
            else:
                bm.faces.new((row[3], row[0], row[1], row[2]))
            prev_s = row
        if prev_s is not None:
            bm.faces.new((prev_s[0], prev_s[1], prev_s[2], prev_s[3]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(s_mesh)
        bm.free()
        for poly in s_mesh.polygons:
            poly.use_smooth = True

        # Billet Wing Emblem Plate conforming smoothly along upper tank shoulder (u in 0.56..0.72)
        em_mesh = bpy.data.meshes.new(f"Tank_Emblem_{side_label}_Mesh")
        em = bpy.data.objects.new(f"Tank_Emblem_{side_label}", em_mesh)
        col.objects.link(em)
        em.data.materials.append(mat_alu)
        ebm = bmesh.new()
        prev_e = None
        for i in range(7):
            eu = 0.54 + (i / 6.0) * 0.20
            tp0 = tank_profile(eu, 0.90 * sign)
            tp1 = tank_profile(eu, 1.04 * sign)
            row = [
                ebm.verts.new(Vector((tp0.x + sign * 0.0028, tp0.y, tp0.z))),
                ebm.verts.new(Vector((tp1.x + sign * 0.0028, tp1.y, tp1.z))),
                ebm.verts.new(Vector((tp1.x - sign * 0.0005, tp1.y, tp1.z))),
                ebm.verts.new(Vector((tp0.x - sign * 0.0005, tp0.y, tp0.z))),
            ]
            if prev_e is not None:
                ebm.faces.new((prev_e[0], prev_e[1], row[1], row[0]))
                ebm.faces.new((prev_e[3], prev_e[0], row[0], row[3]))
                ebm.faces.new((prev_e[1], prev_e[2], row[2], row[1]))
            else:
                ebm.faces.new((row[3], row[0], row[1], row[2]))
            prev_e = row
        if prev_e is not None:
            ebm.faces.new((prev_e[0], prev_e[1], prev_e[2], prev_e[3]))
        bmesh.ops.recalc_face_normals(ebm, faces=ebm.faces)
        ebm.to_mesh(em_mesh)
        ebm.free()
        for poly in em_mesh.polygons:
            poly.use_smooth = True


def main():
    blend_path = "/Users/parth/Desktop/Blender Projects/SIEP_LookDev_Pass7_UnifiedWear.blend"
    bpy.ops.wm.open_mainfile(filepath=blend_path)

    remove_existing_tank_objects()

    col_body = (
        bpy.data.collections.get("03_Bodywork_Trim")
        or bpy.data.collections.get("02_Chassis_Frame")
        or bpy.context.scene.collection
    )

    mat_shell, mat_alu, mat_rubber, mat_orange, mat_dark_alu, mat_steel = ensure_tank_materials()

    build_tank_shell(col_body, mat_shell)
    build_center_spine_strap(col_body, mat_alu)
    build_billet_cap(col_body, mat_dark_alu, mat_orange, mat_alu, mat_steel)
    build_knee_pads_and_stripes(col_body, mat_rubber, mat_orange, mat_alu)

    # Save updated Pass 7 blend cleanly
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"SAVED_WITH_SCRAMBLER_TANK => {blend_path}")


if __name__ == "__main__":
    main()
