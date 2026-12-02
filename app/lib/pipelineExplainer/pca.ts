/**
 * Small, deterministic PCA for the embedding map (design D5): centre the vectors, then find the top components by
 * power iteration with deflation, multiplying by XᵀX without forming the covariance matrix. Used only by the snapshot
 * CLI; the page reads the projected points from the snapshot.
 */
export function cosine(a: readonly number[], b: readonly number[]) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na === 0 || nb === 0 ? 0 : dot / Math.sqrt(na * nb);
}

function norm(v: number[]) {
  return Math.sqrt(v.reduce((sum, x) => sum + x * x, 0));
}

/** Deterministic pseudo-random start vector (mulberry32). */
function seeded(length: number, seed: number) {
  let state = seed >>> 0;
  const out: number[] = [];
  for (let i = 0; i < length; i += 1) {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    out.push(((t ^ (t >>> 14)) >>> 0) / 4294967296 - 0.5);
  }
  return out;
}

export interface PcaResult {
  mean: number[];
  components: number[][];
  /** Share of total variance each component explains. */
  explained: number[];
}

export function pca(vectors: readonly (readonly number[])[], count: number, iterations = 200, seed = 7): PcaResult {
  if (vectors.length < 2) throw new Error("PCA needs at least two vectors");
  const dims = vectors[0].length;
  const mean = new Array<number>(dims).fill(0);
  for (const v of vectors) for (let i = 0; i < dims; i += 1) mean[i] += v[i] / vectors.length;
  const centred = vectors.map((v) => v.map((x, i) => x - mean[i]));
  const totalVariance = centred.reduce((sum, v) => sum + v.reduce((s, x) => s + x * x, 0), 0);
  const components: number[][] = [];
  const explained: number[] = [];
  for (let c = 0; c < count; c += 1) {
    let v = seeded(dims, seed + c);
    let eigen = 0;
    for (let iter = 0; iter < iterations; iter += 1) {
      // w = Xᵀ (X v), then remove earlier components.
      const projections = centred.map((row) => row.reduce((sum, x, i) => sum + x * v[i], 0));
      const w = new Array<number>(dims).fill(0);
      centred.forEach((row, r) => {
        const p = projections[r];
        for (let i = 0; i < dims; i += 1) w[i] += row[i] * p;
      });
      for (const previous of components) {
        const dot = w.reduce((sum, x, i) => sum + x * previous[i], 0);
        for (let i = 0; i < dims; i += 1) w[i] -= dot * previous[i];
      }
      eigen = norm(w);
      if (eigen === 0) break;
      v = w.map((x) => x / eigen);
    }
    // Fix the sign so the largest-magnitude coordinate is positive, keeping the map stable across runs.
    const largest = v.reduce((best, x, i) => (Math.abs(x) > Math.abs(v[best]) ? i : best), 0);
    if (v[largest] < 0) v = v.map((x) => -x);
    components.push(v);
    explained.push(totalVariance === 0 ? 0 : eigen / totalVariance);
  }
  return { mean, components, explained };
}

export function project(vector: readonly number[], result: PcaResult, pick: [number, number] = [0, 1]): [number, number] {
  const coordinate = (component: number[]) => vector.reduce((sum, x, i) => sum + (x - result.mean[i]) * component[i], 0);
  return [coordinate(result.components[pick[0]]), coordinate(result.components[pick[1]])];
}
