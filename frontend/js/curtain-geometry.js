// Original folded cloth strip in local XY; thickness comes from depth folds, not a solid box.
export function curtainMesh(width = .5, height = 1.7, segments = 24) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0 ||
      !Number.isInteger(segments) || segments < 4 || segments > 128) throw new Error("Invalid curtain dimensions");
  const positions = [], uvs = [], indices = [];
  for (let i = 0; i <= segments; i++) {
    const u = i / segments, x = (u - .5) * width;
    const depth = Math.cos(u * Math.PI * 8) * .025;
    positions.push(x, height / 2, depth, x, -height / 2 + .009 * Math.cos(u * Math.PI * 8), depth);
    uvs.push(u, 1, u, 0);
    if (i < segments) { const a = i * 2; indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  }
  return {positions, uvs, indices};
}
