// Verifies the Blender character GLBs actually load in a real browser.
// Requires a disposable local server and an isolated Chrome CDP endpoint.
const debugURL = process.env.CLASSROOM_CDP_URL || 'http://127.0.0.1:9333';
const gameURL = process.env.CLASSROOM_GAME_URL || 'http://127.0.0.1:8093/';
for (const u of [debugURL, gameURL]) if (!['localhost','127.0.0.1'].includes(new URL(u).hostname)) throw Error('Local only');
const pages = await (await fetch(new URL('/json', debugURL), {signal: AbortSignal.timeout(5000)})).json();
const page = pages.find(p => p.type === 'page' && p.url.startsWith(gameURL));
if (!page) throw Error('Open gameURL in an isolated test Chrome first');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); pending.get(m.id)?.(m); pending.delete(m.id); };
const warnings = [];
async function send(method, params = {}) {
  const key = ++id;
  const r = await new Promise((res, rej) => { const t = setTimeout(() => rej(Error('timeout ' + method)), 30000); pending.set(key, m => { clearTimeout(t); res(m); }); ws.send(JSON.stringify({id: key, method, params})); });
  if (r.error || r.result?.exceptionDetails) throw Error(JSON.stringify(r).slice(0, 400));
  return r.result;
}
async function evaluate(fn) { return (await send('Runtime.evaluate', {expression: '(' + fn.toString() + ')()', awaitPromise: true, returnByValue: true})).result.value; }
try {
  const stats = await evaluate(async () => {
    const end = Date.now() + 25000;
    while (!window.__npcs || Object.keys(window.__npcs).length < 10) {
      if (Date.now() > end) throw Error('NPCs not ready');
      await new Promise(r => setTimeout(r, 100));
    }
    let meshes = 0, tris = 0;
    window.__scene.traverse(o => {
      if (!o.isMesh) return;
      meshes++;
      const g = o.geometry;
      if (g) tris += (g.index ? g.index.count : g.attributes.position?.count || 0) / 3;
    });
    const sample = window.__npcs.li_ming;
    const named = [];
    sample.group.traverse(o => { if (o.name) named.push(o.name); });
    return {
      npcs: Object.keys(window.__npcs).length,
      meshes, tris: Math.round(tris),
      usesGLB: named.includes('mouth') && named.includes('brow_L') && named.includes('torso'),
      mouthPresent: !!sample.mouth, browCount: sample.brows.length,
      sampleParts: named.filter(n => ['torso','head','hair','mouth','brow_L','iris_L','skirt','shoe_L'].includes(n)).sort(),
    };
  });
  console.log('scene ' + JSON.stringify(stats));
  if (!stats.usesGLB) throw Error('Blender meshes were not used (fallback active)');
  const expr = await evaluate(() => {
    const npc = window.__npcs.li_ming;
    const before = {x: npc.mouth.scale.x, y: npc.mouth.scale.y};
    npc.setExpression('happy');
    const happy = {x: npc.mouth.scale.x, y: npc.mouth.scale.y};
    npc.setExpression('neutral');
    return {before, happy, changed: happy.x !== before.x || happy.y !== before.y};
  });
  console.log('expression ' + JSON.stringify(expr));
  if (!expr.changed) throw Error('setExpression had no visible effect');
  const kit = await evaluate(() => {
    const names = [];
    window.__scene.traverse(o => { if (o.isMesh && o.name) names.push(o.name); });
    const deskTops = names.filter(n => n === 'desk_top').length;
    const chairSeats = names.filter(n => n === 'chair_seat').length;
    // Chairs must stay grabbable: physics handle lives on the seat mesh userData.
    let seatWithPhysics = 0, chairInteract = 0;
    window.__scene.traverse(o => {
      if (o.isMesh && o.name === 'chair_seat') {
        if (o.userData.physics) seatWithPhysics++;
        if (o.userData.interactive && o.userData.kind === 'chair') chairInteract++;
      }
    });
    let boardInteract = 0, teacherInteract = 0;
    window.__scene.traverse(o => {
      if (o.isMesh && o.name === 'board_face' && o.userData.kind === 'blackboard') boardInteract++;
      if (o.isMesh && o.name === 'teacher_desk' && o.userData.kind === 'teacher_desk') teacherInteract++;
    });
    const windowFrames = names.filter(n => n === 'window_frame').length;
    const lights = names.filter(n => n === 'light_shell').length;
    return {kitLoaded: !!window.__furnitureKitLoaded, deskTops, chairSeats, seatWithPhysics, chairInteract, boardInteract, teacherInteract, windowFrames, lights,
            pickables: window.__room?.pickables?.length ?? null};
  });
  console.log('furniture ' + JSON.stringify(kit));
  if (!kit.kitLoaded) throw Error('furniture kit not loaded');
  if (kit.deskTops !== 30 || kit.chairSeats !== 30) throw Error('expected 30 desks/chairs from kit');
  if (kit.seatWithPhysics !== 30 || kit.chairInteract !== 30) throw Error('chair physics/interaction contract broken');
  if (kit.boardInteract !== 1 || kit.teacherInteract !== 1) throw Error('blackboard/teacher desk interaction contract broken');
  if (kit.windowFrames !== 3 || kit.lights !== 6) throw Error('expected 3 window frames and 6 ceiling lights from kit');
  console.log('RESULT PASS');
} finally { ws.close(); }