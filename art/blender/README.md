# art/blender — 教室与角色模型生成脚本

本目录保存**自制**（Blender 程序化生成）的美术资产生成脚本。目标：解决验收反馈
“教室内部与角色建模太糙，像一堆方块”。所有资产均为原创几何，不复制任何受版权保护
的角色或模型。

## 为什么是 Blender 脚本而不是手工场景文件

游戏运行时（Three.js r160）只读取导出的 `.glb`。把建模过程写成可重复执行的 Python
脚本有三个好处：改一个倒角半径不必重新手工建模；资产可被任何人用同一条命令复现；
脚本进版本库后，几何来源完全可审计（没有来源不明的外部模型）。

## 精确调用方式（headless，唯一受支持的方式）

Blender 5.2.1：`D:/3D_simready/software/blender/blender-5.2.1-windows-x64/blender.exe`

```powershell
# 教室家具套件 -> frontend/assets/models/classroom-kit.glb
& 'D:/3D_simready/software/blender/blender-5.2.1-windows-x64/blender.exe' -b --factory-startup --python art/blender/furniture.py

# 角色（学生基础网格 + 老师变体）-> frontend/assets/models/student-base.glb, teacher.glb
& 'D:/3D_simready/software/blender/blender-5.2.1-windows-x64/blender.exe' -b --factory-startup --python art/blender/characters.py
```

约定：
- 必须带 `-b`（无窗口）与 `--factory-startup`（忽略本机用户配置，保证结果可复现）。
- 脚本自己解析仓库根目录（脚本文件位置向上两级），不依赖调用时的工作目录。
- 脚本把三角数、物体数、输出字节数打印到 stdout，便于验证与记录文档。
- 导出使用 glTF 2.0 二进制（`.glb`），`+Y up`（glTF 默认），单位米，与 Three.js 场景
  一致，无需在运行时缩放或旋转根节点。

## 必须保持不变的既有契约（集成时逐条核对）

以下来自 `frontend/js/scene.js`、`npc.js`、`character-style.js`、`main.js` 的现有实现。
替换几何**不得**改变这些接口，否则对话、交互、物理、测试全部会坏。

### 房间与尺度
- `export const ROOM = { width: 14, depth: 10, height: 3.6 }`（米）。房间中心为原点，
  地面 y=0，-Z 方向是黑板/讲台一侧，+X 墙有门和侧墙展板，-X 墙是窗户。
- 学生桌阵列：`cols = [-4.5,-2.7,-0.9,0.9,2.7,4.5]`，`rows = [-1.8,-0.4,1.0,2.4,3.8]`
  （30 套桌椅）；桌面高 0.75 m，椅面高 0.45 m，椅子位于 `z + 0.6`。
- 角色身高约 1.7 m（头顶约 1.88 m；眼/气泡锚点见下）。

### `buildClassroom(scene, physics)` 返回值
必须继续返回 `{ interactables, pickables, staticColliders, dynamicProps, ROOM }`。
- `room.pickables`：`main.js` 的 `getAllPickables()` 直接用它做 raycast 目标。
- `room.staticColliders`：`{minX,maxX,minZ,maxZ}` 的 AABB 列表，`Player` 用于碰撞。
- `room.dynamicProps`：物理体列表，`main.js` 读 `prop.body.position` 做动态碰撞。

### mesh.userData 契约
- 可交互网格：`interactive: true`、`kind`、`label`。`main.js` 向上遍历 parent 找
  `userData.interactive`，所以把 mark 打在被击中的子网格上即可。
- `kind` 取值被 `doInteract()` 的 switch 使用，必须保留原字符串：
  `npc, chair, desk, blackboard, door, podium, teacher_desk, bookshelf, trash, broom,`
  `window, clock, projector, poster, surface, prop`。
- NPC 网格：`{interactive:true, kind:'npc', npcId, label}`，`npcId` 必须等于 `NPC_DEFS.id`。
- 门：`door.userData.open` 布尔，交互时 `rotation.y` 在 0 / π/2 之间切换。

### 椅子物理（可抓可踢）
- 每把椅子：`physics.addDynamicBox(chair, {mass:3, position:(x,0.45,z+0.6), halfExtents:[0.25,0.45,0.25]})`，
  随后 `body.sleep()`。
- 椅子视觉子组必须下移 `-0.45`（物理体绕质心旋转，不绕脚底）。
- 座面与靠背网格都要挂 `userData.physics = chairBody`，`kind:'chair'`；
  `main.js` 读 `ud.physics.body` 施加冲量，`mousedown` 读 `ud.physics` 抓取。

### NPC 类 API（`npc.js`）
- `NPC_DEFS`：10 位（1 老师 + 9 学生），每条含 `id,name,pos,shirt,pants,role`。
- `new NPC(def)` 必须提供：`group`（THREE.Group，加入 scene）、`setPosition`、
  `setExpression(expr)`、`guessExpression(text)`、`faceTo(point)`、`advanceExpression(dt)`、
  `update(dt)`、`playIdle()`，以及字段 `id,name,role,expression,expressionRemaining`。
- `setExpression` 必须继续操作 `this.mouth`（`rotation.z`、`scale.set`）与
  `this.brows[0..1]`（`rotation.z`）。`tests/test_npc_expression.mjs` 用
  `new Function` 抽取源码里 `  setExpression(expr){` 到 `\n  guessExpression` 以及
  `  advanceExpression(dt){` 到 `\n  update(dt)` 之间的文本单独求值，**所以这两个方法体
  内不能引用 this.mouth / this.brows 之外的实例字段或模块作用域变量**，缩进与方法名
  必须保持两空格 + 原名。
- `characterStyle(id)` 返回 `{hair, iris, fringe, ponytail}`；`tests/test_character_style.mjs`
  依赖该文件。每个 NPC 的差异必须靠**运行时材质着色**实现，不是 10 份网格。
- `buildAllNPCs(scene)` 是 async，返回 `{[id]: npc}`；`main.js` 里 `await` 它。
  这给 GLTF 异步加载留了位置。
- 气泡锚点：`main.js` 用 `npc.group.getWorldPosition()` + 2.2 m。
- 玩家动态碰撞：每个 NPC ±0.31 m 的 AABB。

### 加载策略（降级要求）
`three` 与 `three/addons/` 已在 `frontend/index.html` 的 importmap 中映射到
unpkg `three@0.160.0`，因此 `GLTFLoader` 用 `import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'`
即可，无需改 importmap。GLB 加载失败（文件缺失/网络不可达/解析错误）时必须
`console.warn` 并回退到现有程序化几何，游戏保持可玩。

## 文件产出
- `art/blender/furniture.py` -> `frontend/assets/models/classroom-kit.glb`
- `art/blender/characters.py` -> `frontend/assets/models/student-base.glb`、`teacher.glb`
- `frontend/assets/characters/` 下的 Xbot/Soldier/RobotExpressive 是第三方示例资产，
  **不使用、不删除**。
