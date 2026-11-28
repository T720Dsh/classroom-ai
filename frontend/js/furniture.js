// Blender-authored classroom kit. Loaded once; callers clone per instance.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const KIT_URL = '/static/assets/models/classroom-kit.glb';
let kitCache = null;

function collect(root) {
  const out = {};
  root.traverse(o => { if (o.isMesh) out[o.name] = o; });
  return out;
}

export async function loadFurnitureKit(loader = new GLTFLoader()) {
  if (kitCache) return kitCache;
  const gltf = await new Promise((resolve, reject) =>
    loader.load(KIT_URL, resolve, undefined, reject));
  kitCache = { parts: collect(gltf.scene), source: gltf.scene };
  return kitCache;
}

function clonePart(kit, name, {castShadow = true} = {}) {
  const src = kit?.parts?.[name];
  if (!src) return null;
  const mesh = new THREE.Mesh(src.geometry, src.material);
  mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  return mesh;
}

// Places a kit part at a world position. Returns null when the kit lacks it,
// so callers fall back to their procedural geometry.
export function placePart(kit, name, position, rotationY = 0) {
  const mesh = clonePart(kit, name);
  if (!mesh) return null;
  mesh.position.set(position[0], position[1], position[2]);
  mesh.rotation.y = rotationY;
  return mesh;
}

export function placeGroup(kit, names, position, rotationY = 0) {
  const parts = names.map(n => clonePart(kit, n));
  if (parts.some(p => !p)) return null;
  const group = new THREE.Group();
  group.add(...parts);
  group.position.set(position[0], position[1], position[2]);
  group.rotation.y = rotationY;
  return { group, parts };
}

// Returns null when the kit is unavailable so callers fall back to procedural geometry.
export function buildDesk(kit, x, z) {
  const top = clonePart(kit, 'desk_top');
  const frame = clonePart(kit, 'desk_frame');
  if (!top || !frame) return null;
  const group = new THREE.Group();
  group.add(top, frame);
  group.position.set(x, 0, z);
  return { group, top, frame };
}

export function buildChair(kit, x, z) {
  const seat = clonePart(kit, 'chair_seat');
  const frame = clonePart(kit, 'chair_frame');
  if (!seat || !frame) return null;
  const visual = new THREE.Group();
  visual.add(seat, frame);
  // Chair group sits at seat height; the same -0.45 shift the procedural chair used.
  visual.position.y = -0.45;
  const group = new THREE.Group();
  group.add(visual);
  group.position.set(x, 0.45, z);
  // Invisible proxy keeps the backrest interactable without a second visible shell.
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.04),
    new THREE.MeshBasicMaterial({ visible: false }));
  back.position.set(0, 0.69, 0.19);
  back.rotation.x = -0.14;
  visual.add(back);
  return { group, seat, frame, back, visual };
}
