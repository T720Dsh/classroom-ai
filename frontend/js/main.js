// main.js — 入口
import * as THREE from 'three';
import { buildClassroom } from './scene.js?v=27';
import { loadFurnitureKit } from './furniture.js?v=3';
import { PhysicsWorld } from './physics.js?v=20';
import { Player } from './player.js?v=20';
import { buildAllNPCs } from './npc.js?v=25';
import { Dialogue } from './dialogue.js?v=20';
import { Audio } from './audio.js?v=20';
import { createVisualTour } from './visual-tour.js?v=20';
import { postJSON } from './api.js?v=20';
import { chatStream } from './chat-stream.js?v=20';
import { ChatRequest } from './chat-request.js?v=20';
import * as CANNON from 'cannon-es';
import { RelationshipPanel } from './relationship-panel.js?v=26';
import { downloadRelationshipSave, readRelationshipSave } from './save-download.js?v=2';
import { restoreSession, newWeekSession } from './session.js?v=23';

// ---------- 基础 ----------
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
THREE.ColorManagement.enabled = false;
window.__renderer = renderer;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, window.innerWidth/window.innerHeight, 0.1, 100);
window.__camera = camera;

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth/window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- 系统 ----------
const physics = new PhysicsWorld();
// Blender furniture kit; on failure the scene keeps its procedural furniture.
let furnitureKit = null;
try { furnitureKit = await loadFurnitureKit(); }
catch (err) { console.warn('[scene] classroom-kit.glb unavailable, using procedural furniture', err); }
window.__furnitureKitLoaded = !!furnitureKit;
const room = buildClassroom(scene, physics, furnitureKit);
window.__scene = scene; // debug
const player = new Player(camera, canvas, room.staticColliders, room.ROOM);
const qaParams = new URLSearchParams(location.search);
const visualTour = qaParams.has('visualTour') ? createVisualTour(player) : null;
const chairCheck = qaParams.has('chairCheck');
if (chairCheck) {
  player.yaw = 2.08;
  player.pitch = -0.78;
  player.update(0);
  document.getElementById('start-menu').classList.add('hidden');
  document.getElementById('help-overlay').classList.add('hidden');
}
window.__player = player;
player.setDynamicColliders(() => {
  const blocks = [];
  for (const npc of Object.values(npcs)) {
    const { x, z } = npc.group.position;
    blocks.push({ minX:x-0.31, maxX:x+0.31, minZ:z-0.31, maxZ:z+0.31 });
  }
  for (const prop of room.dynamicProps) {
    const { x, z } = prop.body.position;
    // Ignore chairs being held above the player's head.
    if (prop.body.position.y > 1.7) continue;
    blocks.push({ minX:x-0.25, maxX:x+0.25, minZ:z-0.25, maxZ:z+0.25 });
  }
  return blocks;
});
const dialogue = new Dialogue(camera, player);
window.__dialogue = dialogue;
const streamedChat = new ChatRequest(chatStream);
dialogue.onCancel = () => streamedChat.cancel();
const streamChatPreview = qaParams.get('streamChat') === '1';
const audio = new Audio();

const speechLayer = document.getElementById('speech-layer');
const bubbles = [];
const eventToast = document.getElementById('event-toast');
let eventToastTimer = null;
function showEventToast(speaker, line, duration = 8500) {
  document.getElementById('event-speaker').textContent = speaker;
  document.getElementById('event-line').textContent = line;
  eventToast.classList.remove('hidden');
  clearTimeout(eventToastTimer);
  if (duration) eventToastTimer = setTimeout(() => eventToast.classList.add('hidden'), duration);
}

let npcs = {};
let sessionStorageForTab;
try { sessionStorageForTab = globalThis.sessionStorage; } catch {}
const session = restoreSession(sessionStorageForTab, () => globalThis.crypto.randomUUID());
let sessionId = session.id;
document.getElementById("session-status").textContent = session.retained
  ? "同一标签页刷新可恢复；关闭标签页或服务重启可能丢失进度。"
  : "浏览器未允许会话保留，刷新可能丢失进度。";
const relationshipPanel = new RelationshipPanel(document.getElementById("relationships-panel"), sessionId, () => {
  if (dialogue.active) dialogue.close();
  document.getElementById("help-overlay").classList.add("hidden");
  player.keys = {};
  if (document.pointerLockElement) document.exitPointerLock();
}, postJSON, () => {
  sessionId = newWeekSession(sessionStorageForTab, () => globalThis.crypto.randomUUID());
  return sessionId;
}, () => {
  if (relationshipPanel.busy) return;
  const input = document.querySelector("[data-import-file]");
  input.value = "";
  input.onchange = async () => {
    if (relationshipPanel.busy || !input.files?.[0]) return;
    const importGeneration = relationshipPanel.viewGeneration;
    relationshipPanel.busy = true; relationshipPanel.render();
    const message = relationshipPanel.root.querySelector("[data-message]");
    try {
      const save = await readRelationshipSave(input.files[0]);
      if (importGeneration !== relationshipPanel.viewGeneration) return;
      const destination = globalThis.crypto.randomUUID();
      const imported = await postJSON("/api/relationships/import", {session_id:destination, save});
      if (imported.session_id !== destination || !imported.state || typeof imported.state !== "object") throw new Error("Invalid import response");
      if (importGeneration !== relationshipPanel.viewGeneration) return;
      relationshipPanel.validateState(imported.state);
      relationshipPanel.sessionId = destination;
      relationshipPanel.state = imported.state;
      relationshipPanel.needsRefresh = false;
      newWeekSession(sessionStorageForTab, () => destination);
      relationshipPanel.onSessionChanged?.(destination);
      message.textContent = "已恢复到新会话，旧进度未覆盖。";
    } catch { message.textContent = "备份无效或导入未确认，当前会话未切换；旧进度未覆盖。"; }
    finally { relationshipPanel.busy = false; relationshipPanel.render(); }
  };
  input.click();
});
relationshipPanel.onSessionChanged = (id) => {
  sessionId = id;
  streamedChat.cancel();
  dialogue._requestId++; // Also invalidate the default non-streaming chat callback.
  eventReqSeq++; // In-flight old-week events must not restore an old session ID.
  clearSceneFeedback();
};
relationshipPanel.onExport = downloadRelationshipSave;
relationshipPanel.onChat = id => {
  const npc = npcs[id];
  if (!npc) return;
  document.getElementById("start-menu").classList.add("hidden");
  document.getElementById("help-overlay").classList.add("hidden");
  player.keys = {};
  startDialogue(npc);
};
relationshipPanel.onReaction = reaction => {
  const npc = npcs[reaction.npc];
  if (!npc) return;
  npc.setExpression(reaction.expression);
  showBubble(npc, reaction.line);
};
player.isInputBlocked = () => dialogue.active || relationshipPanel.active ||
  !document.getElementById("start-menu").classList.contains("hidden") ||
  !document.getElementById("help-overlay").classList.contains("hidden");
document.getElementById("relations-btn").addEventListener("click", () => relationshipPanel.open());
document.getElementById("start-relations-btn").addEventListener("click", () => {
  relationshipPanel.open();
});

// ---------- API ----------
async function api(path, body) {
  return postJSON(path, body);
}

async function fetchState() {
  try {
    const r = await fetch('/api/state');
    const s = await r.json();
    document.getElementById('mode-badge').textContent =
      s.llm_mode === 'local' ? '本地 LLM' :
      s.llm_mode === 'openai' ? `LLM: ${s.model}` : 'MOCK（未配 LLM）';
  } catch {
    document.getElementById('mode-badge').textContent = '后端未启动';
  }
}

// ---------- 射线 ----------
const raycaster = new THREE.Raycaster();
raycaster.far = 2.6;
const center = new THREE.Vector2(0,0);
let hovered = null;

function getAllPickables() {
  const arr = [...room.pickables];
  for (const id in npcs) arr.push(npcs[id].group);
  return arr;
}

function pick() {
  if (player.isInputBlocked() || !player.locked) {
    hovered = null; setHover(null);
    document.getElementById("crosshair").classList.add("hidden");
    return;
  }
  document.getElementById("crosshair").classList.remove("hidden");
  raycaster.setFromCamera(center, camera);
  const targets = getAllPickables();
  const hits = raycaster.intersectObjects(targets, true);
  if (!hits.length) { hovered = null; setHover(null); return; }
  let obj = hits[0].object;
  while (obj && !obj.userData.interactive) obj = obj.parent;
  if (obj && obj.userData.interactive) {
    hovered = obj;
    setHover({ object: obj, distance: hits[0].distance });
  } else {
    hovered = null; setHover(null);
  }
}

function setHover(hit) {
  const hint = document.getElementById('interact-hint');
  const label = document.getElementById('interact-label');
  const cross = document.getElementById('crosshair');
  if (!hit) { hint.classList.add('hidden'); cross.classList.remove('active','hover-npc'); return; }
  const ud = hit.object.userData;
  label.textContent = ud.label || '交互';
  hint.classList.remove('hidden');
  cross.classList.add(ud.kind === 'npc' ? 'hover-npc' : 'active');
}

// ---------- 气泡 ----------
function showBubble(npc, text, ms = 4500) {
  for (let i = bubbles.length-1; i >= 0; i--) {
    if (bubbles[i].npc === npc) { bubbles[i].el.remove(); bubbles.splice(i,1); }
  }
  const el = document.createElement('div');
  el.className = 'speech-bubble';
  el.textContent = text;
  speechLayer.appendChild(el);
  const b = { el, npc, expire: performance.now() + ms };
  bubbles.push(b);
  setTimeout(() => { el.remove(); const i = bubbles.indexOf(b); if (i>=0) bubbles.splice(i,1); }, ms);
}

function clearSceneFeedback() {
  for (const bubble of bubbles) bubble.el.remove();
  bubbles.length = 0;
  clearTimeout(eventToastTimer);
  eventToastTimer = null;
  eventToast.classList.add("hidden");
}

function updateBubbles() {
  for (const b of bubbles) {
    const pos = new THREE.Vector3();
    b.npc.group.getWorldPosition(pos);
    pos.y += 2.2;
    pos.project(camera);
    b.el.style.left = `${(pos.x*0.5+0.5)*window.innerWidth}px`;
    b.el.style.top = `${(-pos.y*0.5+0.5)*window.innerHeight}px`;
    b.el.style.opacity = pos.z > 1 ? 0 : 1;
  }
}

// ---------- 事件 ----------
let eventReqSeq = 0;
function triggerEvent(desc, sfx) {
  if (sfx && audio[sfx]) audio[sfx]();
  showEventToast('教室', '大家注意到了动静…', 0);
  const seq = ++eventReqSeq;
  api('/api/event', { session_id: sessionId, event: desc }).then(res => {
    if (seq !== eventReqSeq) return;
    if (res.error) { eventToast.classList.add('hidden'); return; }
    sessionId = res.session_id;
    const npc = npcs[res.responder];
    if (!npc) { eventToast.classList.add('hidden'); return; }
    npc.faceTo(player.position);
    const line = (res.line || '……').trim();
    npc.guessExpression(line);
    showBubble(npc, line);
    showEventToast(npc.name, line);
  }).catch(e => {
    if (seq !== eventReqSeq) return;
    eventToast.classList.add('hidden');
    console.warn('event', e);
  });
}

// ---------- 对话 ----------
window.__startDialogue = startDialogue;
const OPENERS = {
  teacher_wang: '这位同学，你是哪个班的？怎么跑到我们教室来了？',
  li_ming: '我去，你谁啊？新来的？',
  zhang_xue: '同学你好，请问你找哪位？',
  chen_hao: '哟！新来的？要不要一起打球？',
  lin_qing: '……（抬头看了你一眼，又低头看书）',
  wang_fang: '你好呀，有什么事吗？',
  zhao_lei: '嘿哥们，新来的？想不想搞点事？',
  sun_jie: '啊？你好……我刚在看数学书。',
  zhou_min: '哇，你这件衣服好好看，哪买的？',
  wu_peng: '……（看了你一眼，没说话）',
};

function startDialogue(npc) {
  audio.click();
  dialogue.open(npc, player.position);
  npc.faceTo(player.position);
  npc.setExpression('neutral');
  dialogue.showOpening(OPENERS[npc.id] || '你好。');

  let lastUserText = '';

  dialogue.onSubmit = async (text) => {
    lastUserText = text;
    dialogue.setGenerating();
    const reqId = dialogue._requestId;
    npc.setExpression('thinking');
    if (streamChatPreview) {
      const current = () => reqId === dialogue._requestId && dialogue.currentNpc?.id === npc.id;
      await streamedChat.submit({session_id: sessionId, npc: npc.id, text}, {
        onDelta: delta => { if (current()) dialogue.showStreamDelta(delta); },
        onDone: result => {
          if (!current()) return;
          sessionId = result.session_id;
          npc.guessExpression(result.reply);
          dialogue.finishStream(result.reply);
        },
        onError: () => {
          if (!current()) return;
          dialogue.showError('（信号不太好，再试一次？）');
          dialogue.onRetry = () => dialogue.onSubmit(text);
        },
      });
      return;
    }
    try {
      const res = await api('/api/chat', { session_id: sessionId, npc: npc.id, text });
      if (reqId !== dialogue._requestId || dialogue.currentNpc?.id !== npc.id) return;
      sessionId = res.session_id;
      let reply = (res.reply || '').trim();
      // Clean up: reject empty / pure ellipsis
      if (!reply || /^[.。…\s]+$/.test(reply)) {
        reply = await _retryChat(npc.id, text, reqId);
      }
      if (reqId !== dialogue._requestId || dialogue.currentNpc?.id !== npc.id) return;
      npc.guessExpression(reply);
      dialogue.showReply(reply);
    } catch (e) {
      if (reqId !== dialogue._requestId) return;
      dialogue.showError('（信号不太好，再试一次？）');
      dialogue.onRetry = () => startDialogue(npc);
    }
  };
}

async function _retryChat(npcId, text, reqId) {
  try {
    const res = await api('/api/chat', { session_id: sessionId, npc: npcId, text });
    if (reqId !== dialogue._requestId) return '……';
    sessionId = res.session_id;
    const reply = (res.reply || '').trim();
    if (!reply || /^[.。…\s]+$/.test(reply)) {
      return '……（他似乎在思考，没有马上回答）';
    }
    return reply;
  } catch {
    return '……（他似乎在思考，没有马上回答）';
  }
}

// ---------- 交互 ----------
function doInteract() {
  if (!hovered) return;
  const ud = hovered.userData;

  if (ud.kind === 'npc') {
    const npc = npcs[ud.npcId];
    if (npc) startDialogue(npc);
    return;
  }

  switch (ud.kind) {
    case 'chair':
      if (ud.physics) {
        const b = ud.physics.body;
        b.wakeUp();
        const dir = player.forwardVector;
        b.applyImpulse(
          new CANNON.Vec3(dir.x*4, 1.2, dir.z*4),
          new CANNON.Vec3(0, 0.27, 0)
        );
        triggerEvent('玩家一脚踢翻了一把椅子，"哐当"一声巨响。', 'chairFall');
      }
      break;
    case 'desk': triggerEvent('玩家拉开一张课桌的抽屉，翻找里面的东西。', 'knock'); break;
    case 'blackboard': triggerEvent('玩家拿起粉笔在黑板上乱涂乱画。', 'knock'); break;
    case 'door':
      ud.open = !ud.open;
      hovered.rotation.y = ud.open ? Math.PI/2 : 0;
      triggerEvent(ud.open ? '玩家一把推开了教室门，门"砰"地撞到墙上。' : '玩家把教室门关上了。', 'knock');
      break;
    case 'podium': triggerEvent('玩家爬到讲台上翻老师的讲义。', 'knock'); break;
    case 'teacher_desk': triggerEvent('玩家趁老师不在翻讲桌上的教案。', 'knock'); break;
    case 'bookshelf': triggerEvent('玩家走到书架前一本一本抽出来翻。', 'knock'); break;
    case 'trash': triggerEvent('玩家一脚把垃圾桶踢翻，垃圾撒了一地。', 'knock'); break;
    case 'broom': triggerEvent('玩家抄起扫帚挥舞起来。', 'knock'); break;
    case 'window': triggerEvent('玩家走到窗边往外看。', null); break;
    case 'clock': triggerEvent('玩家抬头看了看墙上的钟。', null); break;
    case 'projector': triggerEvent('玩家摆弄投影仪，灯泡闪了闪。', 'knock'); break;
    case 'poster': triggerEvent('玩家盯着墙上的海报看了一会儿。', null); break;
    default: triggerEvent(`玩家${ud.label || '观察了教室里的东西'}。`, null);
  }
}

// ---------- 抓/扔 ----------
let grabbing = false;
canvas.addEventListener('mousedown', (e) => {
  if (player.isInputBlocked() || !player.locked) return;
  if (e.button !== 0 || !hovered) return;
  const ud = hovered.userData;
  if (ud.physics) {
    physics.grab(ud.physics);
    grabbing = true;
  }
});
window.addEventListener('mouseup', () => {
  if (grabbing && (player.isInputBlocked() || !player.locked)) {
    physics.release();
    grabbing = false;
    return;
  }
  if (grabbing) {
    const v = player.forwardVector.clone().multiplyScalar(5);
    v.y = 1;
    physics.release(new CANNON.Vec3(v.x, v.y, v.z));
    triggerEvent('玩家抓起一把椅子扔了出去，椅子撞在地上。', 'chairFall');
    grabbing = false;
  }
});

// ---------- 键盘 ----------
document.addEventListener('keydown', (e) => {
  if (relationshipPanel.active) {
    if (e.code === 'Escape') { player.keys = {}; relationshipPanel.close(); }
    return;
  }
  if (dialogue.active && document.activeElement === dialogue.input) return;
  if (player.isInputBlocked() || !player.locked) {
    if (e.code === "Escape" && dialogue.active) dialogue.close();
    return;
  }

  if (e.code === 'KeyE') { doInteract(); audio.startBGM(); }
  if (e.code === 'KeyT' || e.code === 'Enter') {
    audio.startBGM();
    if (hovered && hovered.userData.kind === 'npc') {
      startDialogue(npcs[hovered.userData.npcId]);
    } else if (!dialogue.active) {
      const p = player.position;
      let best = null, bd = Infinity;
      for (const id in npcs) {
        const d = npcs[id].group.position.distanceToSquared(p);
        if (d < bd) { bd = d; best = npcs[id]; }
      }
      if (best) startDialogue(best);
    }
  }
  if (e.code === 'Escape' && dialogue.active) dialogue.close();

  if (e.code === 'KeyM') {
    const m = audio.toggleMute();
    document.getElementById('mute-btn').textContent = m ? '🔇' : '🔊';
  }
});

function closeHelp() {
  document.getElementById('help-overlay').classList.add('hidden');
  player.keys = {};
  if (document.pointerLockElement) document.exitPointerLock();
  document.getElementById('help-btn').focus();
  audio.startBGM();
}
document.getElementById('help-close').addEventListener('click', closeHelp);
document.getElementById('help-overlay').addEventListener('keydown', e => {
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeHelp(); return; }
  if (e.key !== 'Tab') return;
  const root = document.getElementById('help-overlay');
  const controls = [...root.querySelectorAll('button')].filter(button => !button.disabled && !button.hidden);
  if (!controls.length) return;
  const index = controls.indexOf(document.activeElement);
  if (index < 0 || (e.shiftKey && index === 0) || (!e.shiftKey && index === controls.length - 1)) {
    e.preventDefault(); controls[e.shiftKey ? controls.length - 1 : 0].focus();
  }
});
document.getElementById('help-btn').addEventListener('click', () => {
  if (dialogue.active) dialogue.close();
  relationshipPanel.close();
  document.getElementById('help-overlay').classList.remove('hidden');
  player.keys = {};
  if (document.pointerLockElement) document.exitPointerLock();
  document.getElementById('help-close').focus();
});
document.getElementById('exit-btn').addEventListener('click', () => {
  if (dialogue.active) dialogue.close();
  relationshipPanel.close(); player.keys = {};
  streamedChat.cancel(); dialogue._requestId++; eventReqSeq++;
  clearSceneFeedback();
  if (document.pointerLockElement) document.exitPointerLock();
  document.getElementById('help-overlay').classList.add('hidden');
  document.getElementById('start-menu').classList.remove('hidden');
  document.getElementById('start-btn').focus();
});

document.getElementById('mute-btn').addEventListener('click', () => {
  const m = audio.toggleMute();
  document.getElementById('mute-btn').textContent = m ? '🔇' : '🔊';
});

// ---------- 开始菜单 ----------
document.getElementById('start-btn').addEventListener('click', () => {
  if (dialogue.active) dialogue.close();
  relationshipPanel.close();
  document.getElementById('help-overlay').classList.add('hidden');
  player.keys = {};
  document.getElementById('start-menu').classList.add('hidden');
  audio.startBGM();
  canvas.requestPointerLock();
});

// ---------- 主循环 ----------
const clock = new THREE.Clock();
async function init() {
  npcs = await buildAllNPCs(scene);
  window.__npcs = npcs;
  fetchState();
  // Do not pop a delayed modal over gameplay after the user has already pressed Start.
  if (!visualTour && !chairCheck) setTimeout(() => {
    if (document.getElementById('start-menu').classList.contains('hidden') || relationshipPanel.active || dialogue.active) return;
    player.keys = {};
    if (document.pointerLockElement) document.exitPointerLock();
    document.getElementById('help-overlay').classList.remove('hidden');
    document.getElementById('help-close').focus();
  }, 400);
}
init();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (!player.isInputBlocked()) player.update(dt);
  if (visualTour) visualTour(dt);
  pick();
  for (const id in npcs) npcs[id].update(dt);
  dialogue.update(dt);
  updateBubbles();
  if ((grabbing || physics.grabbed) && (player.isInputBlocked() || !player.locked)) {
    physics.release();
    grabbing = false;
  }
  physics.step(dt);

  if (grabbing && physics.grabbed) {
    const ahead = camera.position.clone().add(player.forwardVector.clone().multiplyScalar(1.5));
    ahead.y = camera.position.y;
    physics.moveGrabbed(ahead);
  }

  renderer.render(scene, camera);
  if (visualTour) visualTour.inspect(renderer);
}
animate();
