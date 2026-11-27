"""bkit — art/blender 共享几何助手（Blender 5.2 headless）。

坐标约定
--------
脚本内部一律按 **Three.js 房间坐标** 思考：`x` 左右、`z` 前后（-Z 是黑板侧）、
`h` 高度（地面 h=0）。`P(x, z, h)` 把它转成 Blender 的 Z-up 坐标，
glTF 导出再转回 +Y up，于是运行时无需旋转或缩放根节点。

每个 kit 零件都只带一个材质、几何直接建在"装配局部坐标"里、物体 location 保持
(0,0,0)，因此物体原点就是装配原点（桌椅取地面中心、黑板/窗取板面中心、门取合页）。
所有零件的正面朝 Three +Z；贴在别的墙上时由 JS 侧旋转。
"""

import json
import math
import os
import sys

import bpy
import bmesh
from mathutils import Matrix, Vector


# ---------- 路径 ----------

def repo_root():
    """仓库根目录（本文件位于 <root>/art/blender/）。不依赖调用时的工作目录。"""
    here = os.path.dirname(os.path.abspath(__file__))
    return os.path.normpath(os.path.join(here, "..", ".."))


def models_dir():
    path = os.path.join(repo_root(), "frontend", "assets", "models")
    os.makedirs(path, exist_ok=True)
    return path


# ---------- 坐标 ----------

def P(x, z, h):
    """Three.js (x, z, height) -> Blender (x, y, z)。"""
    return Vector((x, -z, h))


def D(sx, sz, sh):
    """Three.js 尺寸 (x, depth_z, height) -> Blender 尺寸。"""
    return Vector((sx, sz, sh))


# ---------- 场景 ----------

def reset_scene():
    """清掉 --factory-startup 自带的 Cube/Camera/Light 以及一切残留数据。"""
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.armatures,
                  bpy.data.cameras, bpy.data.lights, bpy.data.images):
        for item in list(block):
            if item.users == 0:
                block.remove(item)


def material(name, rgb, roughness=0.65, metallic=0.0):
    """Principled BSDF 材质；glTF 导出成 Three.js 的 MeshStandardMaterial。"""
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.diffuse_color = (rgb[0], rgb[1], rgb[2], 1.0)
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
        if "Roughness" in bsdf.inputs:
            bsdf.inputs["Roughness"].default_value = roughness
        if "Metallic" in bsdf.inputs:
            bsdf.inputs["Metallic"].default_value = metallic
    return mat


def srgb(hex_value):
    """0xRRGGBB -> linear RGB 三元组（Blender 的 Base Color 是线性空间）。"""
    def to_linear(c):
        c = c / 255.0
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(to_linear((hex_value >> shift) & 0xFF) for shift in (16, 8, 0))


# ---------- Builder：把多块几何累加进同一个 bmesh，最后出一个单材质物体 ----------

class Part:
    """一个 kit 零件 = 一个 bmesh + 一个材质 + 一个名字。"""

    def __init__(self, name, mat):
        self.name = name
        self.mat = mat
        self.bm = bmesh.new()

    # --- 基本体，全部用 Three.js 坐标描述 ---

    def box(self, center, dims, bevel=0.0, segments=2, rot_h=0.0, rot_x=0.0):
        """长方体。center/dims 用 (x, z, h) 约定。bevel 给出圆边半径。"""
        work = bmesh.new()
        bmesh.ops.create_cube(work, size=1.0)
        bmesh.ops.scale(work, vec=D(*dims), verts=work.verts)
        if bevel > 0.0:
            offset = min(bevel, min(dims) * 0.45)
            if offset > 1e-5:
                bmesh.ops.bevel(
                    work,
                    geom=work.verts[:] + work.edges[:] + work.faces[:],
                    offset=offset,
                    segments=segments,
                    profile=0.5,
                    affect="EDGES",
                    clamp_overlap=True,
                )
        matrix = Matrix.Translation(P(*center))
        if rot_h:
            matrix = matrix @ Matrix.Rotation(rot_h, 4, "Z")
        if rot_x:
            matrix = matrix @ Matrix.Rotation(rot_x, 4, "X")
        bmesh.ops.transform(work, matrix=matrix, verts=work.verts)
        self._absorb(work)
        return self

    def tube(self, center, radius, length, axis="h", segments=12, taper=1.0):
        """圆柱（桌椅钢管腿、粉笔、把手）。axis: 'h' 竖直 / 'x' 横向 / 'z' 前后。"""
        work = bmesh.new()
        _cone(work, segments, radius, radius * taper, length)
        matrix = Matrix.Translation(P(*center))
        if axis == "x":
            matrix = matrix @ Matrix.Rotation(math.radians(90), 4, "Y")
        elif axis == "z":
            matrix = matrix @ Matrix.Rotation(math.radians(90), 4, "X")
        bmesh.ops.transform(work, matrix=matrix, verts=work.verts)
        self._absorb(work)
        return self

    def sphere(self, center, radius, segments=12, rings=8, scale=(1.0, 1.0, 1.0)):
        work = bmesh.new()
        bmesh.ops.create_uvsphere(work, u_segments=segments, v_segments=rings,
                                  radius=radius)
        bmesh.ops.scale(work, vec=D(*scale), verts=work.verts)
        bmesh.ops.transform(work, matrix=Matrix.Translation(P(*center)), verts=work.verts)
        self._absorb(work)
        return self

    def _absorb(self, work):
        mesh = bpy.data.meshes.new("_tmp")
        work.to_mesh(mesh)
        work.free()
        self.bm.from_mesh(mesh)
        bpy.data.meshes.remove(mesh)

    # --- 收尾 ---

    def finish(self, smooth=False, shade_angle=None):
        bmesh.ops.remove_doubles(self.bm, verts=self.bm.verts[:], dist=1e-5)
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        mesh.materials.append(self.mat)
        for poly in mesh.polygons:
            poly.use_smooth = bool(smooth)
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        if shade_angle is not None:
            _smooth_by_angle(obj, shade_angle)
        return obj


def _cone(bm, segments, radius1, radius2, depth):
    """bmesh.ops.create_cone 在不同版本里参数名不同，这里兜一层。"""
    try:
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segments,
                              radius1=radius1, radius2=radius2, depth=depth)
    except TypeError:
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segments,
                              diameter1=radius1 * 2, diameter2=radius2 * 2, depth=depth)


def _smooth_by_angle(obj, angle_degrees):
    """4.1+ 用 "Smooth by Angle" 修改器代替了 mesh.auto_smooth_angle。"""
    try:
        bpy.context.view_layer.objects.active = obj
        for other in bpy.context.selected_objects:
            other.select_set(False)
        obj.select_set(True)
        bpy.ops.object.shade_auto_smooth(angle=math.radians(angle_degrees))
    except Exception as exc:  # 没有该算子时退回全平滑，不中断导出
        print("[bkit] shade_auto_smooth unavailable (%s); using smooth shading" % exc)
        for poly in obj.data.polygons:
            poly.use_smooth = True


def part(name, mat):
    return Part(name, mat)


# ---------- 统计与导出 ----------

def triangles(obj):
    """求值后（含修改器）三角数，不依赖 calc_loop_triangles 的版本差异。"""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    evaluated = obj.evaluated_get(depsgraph)
    mesh = evaluated.to_mesh()
    total = sum(max(0, len(poly.vertices) - 2) for poly in mesh.polygons)
    evaluated.to_mesh_clear()
    return total


def export_glb(filename):
    """导出整个场景为 .glb，返回 (路径, 字节数)。"""
    path = os.path.join(models_dir(), filename)
    kwargs = dict(
        filepath=path,
        export_format="GLB",
        export_apply=True,
        use_selection=False,
        export_cameras=False,
        export_lights=False,
        export_yup=True,
    )
    try:
        bpy.ops.export_scene.gltf(**kwargs)
    except TypeError as exc:
        print("[bkit] falling back to minimal gltf export args (%s)" % exc)
        bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_apply=True)
    return path, os.path.getsize(path)


def report(title, filename, objects):
    counts = {obj.name: triangles(obj) for obj in objects}
    path, size = export_glb(filename)
    payload = {
        "asset": title,
        "file": path.replace("\\", "/"),
        "bytes": size,
        "objects": len(counts),
        "triangles_total": sum(counts.values()),
        "triangles_by_object": counts,
    }
    print("BKIT_REPORT " + json.dumps(payload, ensure_ascii=False))
    return payload
