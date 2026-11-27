"""furniture.py — 教室家具 kit（Blender 5.2 headless）。

用户验收反馈："教室内建模像一堆积木"。本脚本用倒角、圆管腿、曲面靠背替换
scene.js 里的纯 BoxGeometry 拼接，导出 classroom-kit.glb 供 Three.js 装配。

运行：blender.exe -b --factory-startup --python art/blender/furniture.py

尺寸必须与 scene.js 现有碰撞/交互契约一致：
  学生桌 0.95(x) x 0.60(z)，桌面高 0.75；椅面 0.45，靠背顶 ~0.85。
  讲台桌面 1.5 x 0.75，高 0.78。房间 14 x 10 x 3.6。
每个零件原点 = 装配原点（桌椅取地面中心），正面朝 Three +Z。
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bkit


WOOD = (0.84, 0.66, 0.42)
WOOD_DARK = (0.62, 0.42, 0.26)
STEEL = (0.74, 0.77, 0.80)
SEAT = (0.93, 0.78, 0.72)
BOARD = (0.16, 0.30, 0.26)
FRAME = (0.80, 0.63, 0.42)
CHALK = (0.96, 0.96, 0.92)


def student_desk():
    """桌面带倒角与前后包边，圆钢管腿 + 斜撑 + 书槽。"""
    mat = bkit.material("DeskWood", WOOD, roughness=0.55)
    part = bkit.part("desk_top", mat)
    part.box((0, 0, 0.735), (0.95, 0.60, 0.03), bevel=0.012, segments=3)
    part.box((0, 0.285, 0.712), (0.95, 0.035, 0.022), bevel=0.008, segments=2)
    part.box((0, -0.285, 0.712), (0.95, 0.035, 0.022), bevel=0.008, segments=2)
    part.box((0, -0.02, 0.545), (0.80, 0.44, 0.016), bevel=0.006, segments=2)
    top = part.finish(shade_angle=38)

    steel = bkit.material("DeskSteel", STEEL, roughness=0.35, metallic=0.75)
    legs = bkit.part("desk_frame", steel)
    for dx in (-0.42, 0.42):
        for dz in (-0.24, 0.24):
            legs.tube((dx, dz, 0.36), 0.016, 0.72, axis="h", segments=12)
        legs.tube((dx, 0, 0.06), 0.013, 0.48, axis="z", segments=10)
        legs.tube((dx, 0, 0.50), 0.012, 0.48, axis="z", segments=10)
    legs.tube((0, -0.24, 0.70), 0.012, 0.84, axis="x", segments=10)
    legs.tube((0, 0.24, 0.70), 0.012, 0.84, axis="x", segments=10)
    frame = legs.finish(shade_angle=55)
    return [top, frame]


def student_chair():
    """坐垫前缘圆润，靠背略向后倾斜且带倒角，钢管腿。"""
    seat_mat = bkit.material("ChairSeat", SEAT, roughness=0.80)
    seat = bkit.part("chair_seat", seat_mat)
    seat.box((0, 0, 0.428), (0.45, 0.44, 0.045), bevel=0.018, segments=3)
    seat.box((0, -0.19, 0.69), (0.42, 0.035, 0.28), bevel=0.016, segments=3, rot_x=-0.14)
    body = seat.finish(shade_angle=40)

    steel = bkit.material("ChairSteel", STEEL, roughness=0.35, metallic=0.75)
    legs = bkit.part("chair_frame", steel)
    for dx in (-0.185, 0.185):
        for dz in (-0.185, 0.185):
            legs.tube((dx, dz, 0.205), 0.014, 0.41, axis="h", segments=12)
        legs.tube((dx, 0, 0.12), 0.011, 0.37, axis="z", segments=10)
        legs.tube((dx, -0.20, 0.58), 0.013, 0.33, axis="h", segments=10)
    legs.tube((0, -0.185, 0.12), 0.011, 0.37, axis="x", segments=10)
    legs.tube((0, 0.185, 0.12), 0.011, 0.37, axis="x", segments=10)
    frame = legs.finish(shade_angle=55)
    return [body, frame]


def teacher_desk():
    """讲台：带侧板、踢脚线与抽屉面的实木讲桌。"""
    mat = bkit.material("TeacherWood", WOOD_DARK, roughness=0.52)
    part = bkit.part("teacher_desk", mat)
    part.box((0, 0, 0.762), (1.52, 0.78, 0.036), bevel=0.014, segments=3)
    part.box((0, 0.30, 0.50), (1.44, 0.03, 0.50), bevel=0.008, segments=2)
    for dx in (-0.73, 0.73):
        part.box((dx, 0, 0.39), (0.04, 0.74, 0.74), bevel=0.010, segments=2)
    part.box((0, -0.12, 0.055), (1.44, 0.50, 0.07), bevel=0.010, segments=2)
    for dz in (0.0,):
        part.box((0, 0.285, 0.62), (0.56, 0.02, 0.18), bevel=0.008, segments=2)
    handle = bkit.part("teacher_handle", bkit.material("DeskSteel", STEEL, roughness=0.35, metallic=0.75))
    handle.tube((0, 0.30, 0.62), 0.010, 0.22, axis="x", segments=10)
    return [part.finish(shade_angle=38), handle.finish(shade_angle=55)]


def blackboard():
    """黑板：板面微内凹的框 + 粉笔槽 + 两支粉笔。原点在板面中心。"""
    frame_mat = bkit.material("BoardFrame", FRAME, roughness=0.5)
    frame = bkit.part("board_frame", frame_mat)
    frame.box((0, 0.045, 0), (4.40, 0.09, 1.70), bevel=0.020, segments=3)
    frame.box((0, 0.10, -0.95), (4.40, 0.20, 0.08), bevel=0.016, segments=3)
    frame.box((0, 0.185, -1.00), (4.40, 0.03, 0.06), bevel=0.010, segments=2)

    board_mat = bkit.material("BoardFace", BOARD, roughness=0.88)
    face = bkit.part("board_face", board_mat)
    face.box((0, -0.004, 0), (4.20, 0.012, 1.50), bevel=0.004, segments=2)

    chalk_mat = bkit.material("Chalk", CHALK, roughness=0.9)
    chalk = bkit.part("board_chalk", chalk_mat)
    chalk.tube((-0.40, 0.12, -0.925), 0.009, 0.08, axis="x", segments=8)
    chalk.tube((-0.20, 0.12, -0.925), 0.009, 0.07, axis="x", segments=8)
    return [frame.finish(shade_angle=35), face.finish(), chalk.finish(shade_angle=50)]


def window_unit():
    """窗框：外框 + 中竖框 + 窗台。原点在窗面中心，正面朝 +Z。"""
    mat = bkit.material("WindowFrame", (0.94, 0.95, 0.96), roughness=0.4)
    part = bkit.part("window_frame", mat)
    for h in (-0.72, 0.72):
        part.box((0, 0, h), (2.00, 0.10, 0.07), bevel=0.014, segments=2)
    for x in (-0.965, 0.0, 0.965):
        part.box((x, 0, 0), (0.07, 0.10, 1.44), bevel=0.014, segments=2)
    part.box((0, 0.06, -0.78), (2.08, 0.22, 0.045), bevel=0.012, segments=3)
    return [part.finish(shade_angle=40)]


def door_unit():
    """门：门扇带凹板与把手，门框带贴脸。原点在门底中心。"""
    wood = bkit.material("DoorWood", WOOD, roughness=0.5)
    part = bkit.part("door", wood)
    part.box((0, 0, 1.02), (0.90, 0.045, 2.04), bevel=0.014, segments=3)
    part.box((0, 0.028, 1.45), (0.66, 0.012, 0.76), bevel=0.012, segments=2)
    part.box((0, 0.028, 0.60), (0.66, 0.012, 0.60), bevel=0.012, segments=2)
    for dx in (-0.50, 0.50):
        part.box((dx, 0.01, 1.05), (0.09, 0.10, 2.12), bevel=0.012, segments=2)
    part.box((0, 0.01, 2.13), (1.09, 0.10, 0.09), bevel=0.012, segments=2)
    steel = bkit.material("DoorSteel", STEEL, roughness=0.3, metallic=0.8)
    handle = bkit.part("door_handle", steel)
    handle.tube((0.34, 0.055, 1.02), 0.016, 0.055, axis="z", segments=10)
    handle.tube((0.30, 0.085, 1.02), 0.013, 0.10, axis="x", segments=10)
    return [part.finish(shade_angle=38), handle.finish(shade_angle=55)]


def lockers():
    """储物柜：三列两层，柜门带把手与缝隙。原点在底部中心。"""
    body_mat = bkit.material("LockerBody", (0.80, 0.86, 0.90), roughness=0.45)
    body = bkit.part("locker_body", body_mat)
    body.box((0, 0, 0.90), (1.80, 0.42, 1.80), bevel=0.014, segments=2)
    door_mat = bkit.material("LockerDoor", (0.68, 0.79, 0.87), roughness=0.42)
    doors = bkit.part("locker_doors", door_mat)
    steel = bkit.material("LockerSteel", STEEL, roughness=0.32, metallic=0.75)
    knobs = bkit.part("locker_knobs", steel)
    for col, dx in enumerate((-0.60, 0.0, 0.60)):
        for row, h in enumerate((0.46, 1.34)):
            doors.box((dx, -0.215, h), (0.56, 0.02, 0.84), bevel=0.010, segments=2)
            knobs.tube((dx + 0.22, -0.235, h), 0.014, 0.03, axis="z", segments=8)
    return [body.finish(shade_angle=35), doors.finish(shade_angle=35), knobs.finish(shade_angle=50)]


def ceiling_light():
    """吸顶灯：灯盘 + 两根灯管 + 吊杆。原点在天花板安装面。"""
    shell = bkit.material("LightShell", (0.92, 0.93, 0.95), roughness=0.45)
    part = bkit.part("light_shell", shell)
    part.box((0, 0, -0.05), (1.28, 0.42, 0.07), bevel=0.016, segments=3)
    for dx in (-0.30, 0.30):
        part.tube((dx, 0, -0.03), 0.012, 0.06, axis="h", segments=8)
    tube_mat = bkit.material("LightTube", (1.0, 0.98, 0.90), roughness=0.25)
    tubes = bkit.part("light_tubes", tube_mat)
    for dz in (-0.11, 0.11):
        tubes.tube((0, dz, -0.095), 0.028, 1.16, axis="x", segments=12)
    return [part.finish(shade_angle=40), tubes.finish(smooth=True)]


def skirting():
    """踢脚线：一段 1 m 的模块，JS 侧沿墙重复。原点在段中心地面。"""
    mat = bkit.material("Skirting", (0.90, 0.88, 0.82), roughness=0.55)
    part = bkit.part("skirting", mat)
    part.box((0, 0, 0.055), (1.0, 0.025, 0.11), bevel=0.008, segments=2)
    part.box((0, 0.004, 0.115), (1.0, 0.018, 0.016), bevel=0.006, segments=2)
    return [part.finish(shade_angle=35)]


def main():
    bkit.reset_scene()
    groups = {
        "student_desk": student_desk(),
        "student_chair": student_chair(),
        "teacher_desk": teacher_desk(),
        "blackboard": blackboard(),
        "window_unit": window_unit(),
        "door_unit": door_unit(),
        "lockers": lockers(),
        "ceiling_light": ceiling_light(),
        "skirting": skirting(),
    }
    report = {}
    for name, objs in groups.items():
        report[name] = sum(bkit.triangles(o) for o in objs)
    path, size = bkit.export_glb("classroom-kit.glb")
    total = sum(report.values())
    print("[furniture] parts=%d tris_total=%d size=%d bytes" % (len(bpy.data.objects), total, size))
    for name in sorted(report):
        print("[furniture]   %-16s %6d tris" % (name, report[name]))
    print("[furniture] exported %s" % path)


import bpy  # noqa: E402  (bkit 已导入 bpy，这里只为 main 的统计)

if __name__ == "__main__":
    main()
