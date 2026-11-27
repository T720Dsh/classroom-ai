"""characters.py — 原创动漫风格学生/教师角色（Blender 5.2 headless）。

用户验收反馈："角色建模太粗糙，像一堆积木"。本脚本用细分曲面 + 平滑着色的
连续人体（躯干收腰、肩部圆润、四肢锥形）替换 npc.js 里的圆柱/球体拼接，
并保留可动五官（眼/嘴/眉）以便运行时表情。

运行：blender.exe -b --factory-startup --python art/blender/characters.py

契约（必须与 npc.js 兼容）：
  - 身高 ~1.7m，脚在 h=0，面朝 Three +Z
  - 眼睛/嘴/眉各自独立物体，命名 eye_L / eye_R / mouth / brow_L / brow_R
    （JS 侧据此驱动 happy/sad/angry/surprised）
  - 头发为独立物体，JS 侧按角色改材质颜色

导出：student-base.glb（学生）、teacher.glb（教师）。
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy
from mathutils import Vector
import bkit

SKIN = (0.96, 0.80, 0.71)
HAIR = (0.24, 0.22, 0.27)
UNIFORM = (0.94, 0.95, 0.97)
COLLAR = (0.32, 0.45, 0.62)
TROUSER = (0.30, 0.34, 0.45)
SHOE = (0.22, 0.23, 0.26)
WHITE = (1.0, 1.0, 1.0)
IRIS = (0.28, 0.42, 0.56)


def _subdiv(obj, levels=2):
    """给物体加 Catmull-Clark 细分，让几何变成圆润连续曲面。"""
    mod = obj.modifiers.new("Subdiv", "SUBSURF")
    mod.levels = levels
    mod.render_levels = levels
    return obj


def _body_part(name, mat, blocks, levels=1, smooth=True, angle=None):
    """把若干盒子累积成一个连续体，再加细分 —— 圆润但保持人形比例。"""
    part = bkit.part(name, mat)
    for (center, dims, bevel) in blocks:
        part.box(center, dims, bevel=bevel, segments=2)
    obj = part.finish(smooth=smooth, shade_angle=angle)
    if levels > 0:
        _subdiv(obj, levels)
    return obj


def build_body(mat_skin, mat_uniform, mat_trouser, mat_shoe, is_teacher=False):
    """躯干/四肢/头。教师版加宽肩、加高身、去掉裙装。"""
    shoulder = 0.235 if not is_teacher else 0.255
    waist = 0.165 if not is_teacher else 0.205
    hip = 0.175 if not is_teacher else 0.205
    head_z = 1.615 if not is_teacher else 1.680
    head_r = 0.098 if not is_teacher else 0.104

    objs = []

    # 躯干：胸宽 -> 收腰 -> 胯，单块细分体，避免"方块感"
    torso = _body_part("torso", mat_uniform, [
        ((0, 0, 1.330), (shoulder * 1.75, 0.175, 0.150), 0.045),
        ((0, 0, 1.190), (waist * 1.85, 0.150, 0.190), 0.045),
        ((0, 0, 1.045), (hip * 1.80, 0.160, 0.170), 0.040),
    ], levels=1)
    objs.append(torso)

    # 骨盆/腿：大腿锥形 + 小腿 + 鞋；裙装学生用短裙盖住大腿根
    for side in (-1, 1):
        leg = _body_part("leg_%s" % ("L" if side < 0 else "R"), mat_trouser, [
            ((side * 0.082, 0, 0.855), (0.130, 0.135, 0.300), 0.045),
            ((side * 0.078, 0, 0.520), (0.110, 0.115, 0.290), 0.040),
            ((side * 0.075, 0.005, 0.190), (0.098, 0.100, 0.180), 0.035),
        ], levels=1)
        objs.append(leg)
        shoe = _body_part("shoe_%s" % ("L" if side < 0 else "R"), mat_shoe, [
            ((side * 0.075, 0.028, 0.034), (0.100, 0.180, 0.068), 0.026),
        ], levels=0, angle=32)
        objs.append(shoe)

    # 手臂：肩 -> 肘 -> 腕，锥形递减，略微外张
    for side in (-1, 1):
        arm = _body_part("arm_%s" % ("L" if side < 0 else "R"), mat_uniform, [
            ((side * shoulder * 0.98, 0, 1.300), (0.088, 0.098, 0.170), 0.038),
            ((side * (shoulder + 0.020), 0, 1.135), (0.078, 0.086, 0.180), 0.034),
            ((side * (shoulder + 0.035), 0, 0.985), (0.066, 0.074, 0.140), 0.030),
        ], levels=1)
        objs.append(arm)
        hand = _body_part("hand_%s" % ("L" if side < 0 else "R"), mat_skin, [
            ((side * (shoulder + 0.040), 0.006, 0.905), (0.062, 0.070, 0.090), 0.030),
        ], levels=1)
        objs.append(hand)

    # 颈与头：头略呈椭圆（宽>深），下巴收窄
    neck = _body_part("neck", mat_skin, [
        ((0, 0, 1.435), (0.078, 0.078, 0.090), 0.032),
    ], levels=1)
    objs.append(neck)
    head = _body_part("head", mat_skin, [
        ((0, 0, head_z), (head_r * 2.05, head_r * 1.95, head_r * 2.15), 0.055),
        ((0, 0.010, head_z - head_r * 0.62), (head_r * 1.55, head_r * 1.70, head_r * 0.95), 0.045),
    ], levels=2, angle=50)
    objs.append(head)
    return objs, head_z, head_r, shoulder


def build_hair(head_z, head_r, is_teacher=False):
    """头发：贴合头顶的连续外壳 + 前额刘海簇。材料留待 JS 换色。"""
    mat = bkit.material("HairBase", HAIR, roughness=0.72)
    part = bkit.part("hair", mat)
    part.sphere((0, 0.004, head_z + head_r * 0.20), head_r * 1.12, segments=20, rings=14,
                scale=(1.02, 1.00, 0.92))
    # 后脑与两侧：向下延伸，遮住头顶与耳侧
    part.sphere((0, -0.012, head_z + head_r * 0.02), head_r * 1.06, segments=18, rings=12,
                scale=(1.00, 0.98, 0.72))
    if not is_teacher:
        # 刘海：三到五束向下渐尖的发片
        for i, dx in enumerate((-0.052, -0.018, 0.018, 0.052)):
            part.box((dx, head_r * 0.92, head_z + head_r * 0.30),
                     (0.036, 0.030, 0.105), bevel=0.014, segments=2)
        # 侧后马尾（学生在 JS 侧按角色隐藏）
        part.sphere((0.098, -0.070, head_z - 0.010), 0.052, segments=14, rings=10,
                    scale=(0.80, 1.35, 1.20))
    obj = part.finish(smooth=True)
    return [obj]


def build_face(head_z, head_r):
    """可动五官：eyeball/iris/highlight、mouth、brows，独立物体以便 JS 驱动。"""
    objs = []
    eye_mat = bkit.material("Eye", WHITE, roughness=0.25)
    iris_mat = bkit.material("Iris", IRIS, roughness=0.20)
    mouth_mat = bkit.material("Mouth", (0.55, 0.28, 0.28), roughness=0.55)
    brow_mat = bkit.material("Brow", HAIR, roughness=0.70)

    eye_y = head_r * 0.90
    for side in (-1, 1):
        tag = "L" if side < 0 else "R"
        sclera = bkit.part("eye_%s" % tag, eye_mat)
        sclera.sphere((side * head_r * 0.44, eye_y, head_z + head_r * 0.10),
                      head_r * 0.30, segments=16, rings=12, scale=(1.0, 0.55, 1.15))
        objs.append(sclera.finish(smooth=True))

        iris = bkit.part("iris_%s" % tag, iris_mat)
        iris.sphere((side * head_r * 0.44, eye_y + head_r * 0.14, head_z + head_r * 0.10),
                    head_r * 0.19, segments=14, rings=10, scale=(1.0, 0.5, 1.12))
        objs.append(iris.finish(smooth=True))

        brow = bkit.part("brow_%s" % tag, brow_mat)
        brow.box((side * head_r * 0.46, eye_y + head_r * 0.02, head_z + head_r * 0.46),
                 (head_r * 0.52, 0.014, 0.018), bevel=0.007, segments=2)
        objs.append(brow.finish(shade_angle=45))

    mouth = bkit.part("mouth", mouth_mat)
    mouth.box((0, eye_y + head_r * 0.04, head_z - head_r * 0.62),
              (head_r * 0.46, 0.012, 0.016), bevel=0.006, segments=2)
    objs.append(mouth.finish(shade_angle=45))
    return objs


def build_uniform_details(is_teacher=False):
    """领口/领带或领结/裙摆，让制服可读。"""
    mat_collar = bkit.material("Collar", COLLAR, roughness=0.55)
    part = bkit.part("collar", mat_collar)
    if is_teacher:
        part.box((0, -0.088, 1.330), (0.070, 0.030, 0.300), bevel=0.012, segments=2)
    else:
        for side in (-1, 1):
            part.box((side * 0.062, -0.090, 1.395), (0.120, 0.032, 0.046),
                     bevel=0.012, segments=2, rot_h=side * 0.30)
        part.box((0, -0.092, 1.352), (0.056, 0.026, 0.056), bevel=0.016, segments=2)
    objs = [part.finish(shade_angle=38)]
    if not is_teacher:
        skirt_mat = bkit.material("Skirt", TROUSER, roughness=0.60)
        skirt = bkit.part("skirt", skirt_mat)
        skirt.box((0, 0, 0.965), (0.360, 0.230, 0.230), bevel=0.070, segments=3)
        objs.append(skirt.finish(shade_angle=40))
    return objs


def build_character(prefix, is_teacher=False):
    mats = dict(
        skin=bkit.material("Skin_" + prefix, SKIN, roughness=0.62),
        uniform=bkit.material("Uniform_" + prefix, UNIFORM, roughness=0.66),
        trouser=bkit.material("Trouser_" + prefix, TROUSER, roughness=0.68),
        shoe=bkit.material("Shoe_" + prefix, SHOE, roughness=0.45),
    )
    body, head_z, head_r, _ = build_body(
        mats["skin"], mats["uniform"], mats["trouser"], mats["shoe"], is_teacher)
    hair = build_hair(head_z, head_r, is_teacher)
    face = build_face(head_z, head_r)
    details = build_uniform_details(is_teacher)
    return body + hair + face + details, head_z, head_r


def export_group(prefix, filename, is_teacher=False):
    bkit.reset_scene()
    objs, head_z, head_r = build_character(prefix, is_teacher)
    tris = sum(bkit.triangles(o) for o in objs)
    path, size = bkit.export_glb(filename)
    names = sorted(o.name for o in bpy.data.objects)
    print("[characters] %s objects=%d tris=%d size=%d" % (filename, len(objs), tris, size))
    print("[characters]   required=%s" % ",".join(
        n for n in names if n.split("_")[0] in ("eye", "iris", "mouth", "brow", "hair")))
    print("[characters]   head_z=%.3f head_r=%.3f" % (head_z, head_r))
    return dict(file=filename, objects=len(objs), tris=tris, bytes=size)


def main():
    student = export_group("student", "student-base.glb", is_teacher=False)
    teacher = export_group("teacher", "teacher.glb", is_teacher=True)
    print("[characters] summary student=%s teacher=%s" % (student, teacher))


if __name__ == "__main__":
    main()
