export type DiffOp = { type: 'same' | 'add' | 'del'; text: string; oldNo?: number; newNo?: number };

/** Line diff based on the longest common subsequence (Myers-like quality, O(n*m) bounded). */
export function diffLines(before: string, after: string): DiffOp[] {
  const a = before.split('\n');
  const b = after.split('\n');
  // Trim common prefix/suffix to keep the LCS table small.
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length - 1;
  let endB = b.length - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) { endA--; endB--; }
  const midA = a.slice(start, endA + 1);
  const midB = b.slice(start, endB + 1);
  const ops: DiffOp[] = [];
  for (let i = 0; i < start; i++) ops.push({ type: 'same', text: a[i], oldNo: i + 1, newNo: i + 1 });

  const n = midA.length;
  const m = midB.length;
  if (n * m > 4_000_000) {
    midA.forEach((text, i) => ops.push({ type: 'del', text, oldNo: start + i + 1 }));
    midB.forEach((text, i) => ops.push({ type: 'add', text, newNo: start + i + 1 }));
  } else {
    const table: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        table[i][j] = midA[i] === midB[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (midA[i] === midB[j]) { ops.push({ type: 'same', text: midA[i], oldNo: start + i + 1, newNo: start + j + 1 }); i++; j++; }
      else if (table[i + 1][j] >= table[i][j + 1]) { ops.push({ type: 'del', text: midA[i], oldNo: start + i + 1 }); i++; }
      else { ops.push({ type: 'add', text: midB[j], newNo: start + j + 1 }); j++; }
    }
    while (i < n) { ops.push({ type: 'del', text: midA[i], oldNo: start + i + 1 }); i++; }
    while (j < m) { ops.push({ type: 'add', text: midB[j], newNo: start + j + 1 }); j++; }
  }
  const offsetA = endA + 1;
  const offsetB = endB + 1;
  for (let k = 0; k < a.length - offsetA; k++) ops.push({ type: 'same', text: a[offsetA + k], oldNo: offsetA + k + 1, newNo: offsetB + k + 1 });
  return ops;
}

export function diffStats(ops: DiffOp[]) {
  let added = 0;
  let removed = 0;
  for (const op of ops) { if (op.type === 'add') added++; else if (op.type === 'del') removed++; }
  return { added, removed };
}

export type DiffChunk = { type: 'ops'; ops: DiffOp[] } | { type: 'gap'; count: number };

/** Collapse long runs of unchanged lines, keeping `context` lines around each change. */
export function collapseDiff(ops: DiffOp[], context = 3): DiffChunk[] {
  const keep = new Array(ops.length).fill(false);
  ops.forEach((op, idx) => {
    if (op.type === 'same') return;
    for (let k = Math.max(0, idx - context); k <= Math.min(ops.length - 1, idx + context); k++) keep[k] = true;
  });
  const chunks: DiffChunk[] = [];
  let buffer: DiffOp[] = [];
  let gap = 0;
  ops.forEach((op, idx) => {
    if (keep[idx]) {
      if (gap) { chunks.push({ type: 'gap', count: gap }); gap = 0; }
      buffer.push(op);
    } else {
      if (buffer.length) { chunks.push({ type: 'ops', ops: buffer }); buffer = []; }
      gap++;
    }
  });
  if (buffer.length) chunks.push({ type: 'ops', ops: buffer });
  if (gap) chunks.push({ type: 'gap', count: gap });
  return chunks;
}
