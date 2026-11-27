// Blender-authored character meshes. Falls back to procedural geometry if loading fails.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { characterStyle } from './character-style.js?v=1';

const BASE = {student:'/static/assets/models/student-base.glb', teacher:'/static/assets/models/teacher.glb'};
let caches = null;

function tint(root, id, def) {
  const style = characterStyle(id);
  const hairColor = new THREE.Color(def.role === 'teacher' ? 0x51494b : style.hair);
  const uniformColor = new THREE.Color(def.shirt);
  const pantsColor = new THREE.Color(def.pants);
  root.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = false;
    // Clone per instance: NPCs of one base must not share material state.
    o.material = o.material.clone();
    const n = o.name;
    if (n.startsWith('hair') || n.startsWith('brow')) o.material.color.copy(hairColor);
    else if (n.startsWith('iris')) o.material.color.setHex(style.iris);
    else if (n.startsWith('torso') || n.startsWith('arm') || n.startsWith('collar'))
      o.material.color.copy(n.startsWith('collar') ? new THREE.Color(0x52739e) : uniformColor);
    else if (n.startsWith('leg') || n.startsWith('skirt')) o.material.color.copy(pantsColor);
    else if (n.startsWith('shoe')) o.material.color.setHex(0x2b2f36);
  });
  return {hairColor, uniformColor, pantsColor};
}

// Union the Blender parts into one skeleton-free group; no external rigging needed.
export async function loadCharacterBases(loader = new GLTFLoader()) {
  if (caches) return caches;
  const load = url => new Promise((resolve, reject) => loader.load(url, g => resolve(g.scene), undefined, reject));
  const [student, teacher] = await Promise.all([load(BASE.student), load(BASE.teacher)]);
  caches = {student, teacher};
  return caches;
}

export function buildCharacter(root, def) {
  const source = caches?.[def.role === 'teacher' ? 'teacher' : 'student'];
  if (!source) return null;
  const model = source.clone(true);
  tint(model, def.id, def);
  return model;
}

export function findPart(model, name) {
  let found = null;
  model.traverse(o => { if (!found && o.name === name) found = o; });
  return found;
}
