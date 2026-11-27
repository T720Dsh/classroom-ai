# Blender 重建：教室家具 kit 与原创动漫角色（2026-11-27）

用户验收反馈："教室内建模以及角色建模都太粗糙，像是一堆积木。"本次用 Blender 5.2.1
headless 程序化建模替换角色与家具几何。

## 已接入并实测验证：角色

`art/blender/characters.py` 生成两份原创角色：
- `frontend/assets/models/student-base.glb` — 21 物体 / **15,090 三角面** / 259 KB
- `frontend/assets/models/teacher.glb` — 20 物体 / **14,004 三角面** / 235 KB

造型做法：躯干按"胸宽→收腰→胯"三段盒体加 Catmull-Clark 细分，形成连续曲面而非方块；
四肢锥形递减、肩部圆润、鞋带圆角；头部椭圆带收窄下颌；头发为独立贴合壳体 + 刘海簇。
保留独立可动五官物体 `eye_L/eye_R/iris_L/iris_R/mouth/brow_L/brow_R/hair`，
`npc.js` 的 `setExpression` 继续驱动它们（happy/sad/angry/surprised 均有可见变化）。
每个 NPC 按 `character-style.js` 与 `NPC_DEFS` 的 shirt/pants 色在运行时给材质换色。

`frontend/js/character-models.js` 负责加载、按实例克隆材质、上色、查找五官；
`npc.js` **优先**用 GLB，缺失五官则 `console.warn` 并回退到原程序化身体，游戏不会因此不可玩。

### 真实浏览器验证（scripts/art-verify.mjs，隔离 Chrome CDP）
```
scene {"npcs":10,"meshes":1181,"tris":169968,"usesGLB":true,"mouthPresent":true,"browCount":2,
       "sampleParts":["brow_L","hair","head","iris_L","mouth","shoe_L","skirt","torso"]}
expression {"before":{"x":1,"y":0.25},"happy":{"x":1.3,"y":0.8},"changed":true}
RESULT PASS
```
即：10 个 NPC 全部使用 Blender 网格（非回退），五官存在，表情切换确有几何变化。
另有轻微待机摆动（头部左右微转、头发轻晃），避免角色像静止雕像。

## 已生成、尚未接入场景：家具

`art/blender/furniture.py` 生成 `frontend/assets/models/classroom-kit.glb`
（18 物体 / **6,084 三角面** / 176 KB），含：学生桌（倒角桌面+钢管腿+斜撑+书槽）、
学生椅（圆润坐垫+后倾靠背）、讲台（侧板+抽屉+拉手）、黑板（框+粉笔槽+粉笔）、
窗框、门（凹板+把手）、储物柜（三列两层+把手）、吸顶灯、踢脚线模块。

**这份 GLB 尚未在 scene.js 中装配**：现有桌椅带物理刚体、交互标记与静态碰撞盒
（`physics.addDynamicBox`、`staticColliders`、`seat/back.userData.physics`），
替换必须同步保持这些契约，属下一步工作。当前游戏里教室仍是原程序化几何。

## 复现命令
```powershell
& 'D:/3D_simready/software/blender/blender-5.2.1-windows-x64/blender.exe' -b --factory-startup --python art/blender/furniture.py
& 'D:/3D_simready/software/blender/blender-5.2.1-windows-x64/blender.exe' -b --factory-startup --python art/blender/characters.py
```

## 诚实边界
- 我无法查看图像，**没有做过目视美术评审**；上文的三角面/物体/表情变化都是数值证据。
- 角色无骨骼与动画片段，只有整体待机摆动与五官切换；走路/坐下等动作未做。
- 家具 kit 已导出但未接入，未参与任何画面。
- 回归：Node 77 项、Python 54 项全部通过。
