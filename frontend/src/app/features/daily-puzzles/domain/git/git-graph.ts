import { GitEngine } from './git-engine';

export interface GraphNode { id: string; lane: number; row: number; message: string; refs: string[]; head: boolean; }
export interface GraphEdge { from: string; to: string; x1: number; y1: number; x2: number; y2: number; }
export interface GraphLayout { nodes: GraphNode[]; edges: GraphEdge[]; lanes: number; }

/** Ordnet sichtbare Commits in Zeilen (neueste oben) und Spuren an, aehnlich "git log --graph". */
export function layoutGraph(g: GitEngine): GraphLayout {
  const s = g.state;
  const starts = [
    ...Object.values(s.branches), ...Object.values(s.tags), ...Object.values(s.tracking),
    ...(g.headCommit() ? [g.headCommit()!] : []),
  ];
  const visible = new Set<string>();
  for (const id of starts) for (const a of g.ancestors(id)) visible.add(a);
  const order = [...visible].sort((a, b) => s.commits[b].seq - s.commits[a].seq);
  const lanes: (string | null)[] = [];
  const laneOf = new Map<string, number>();
  const headId = g.headCommit();
  const nodes: GraphNode[] = [];
  order.forEach((id, row) => {
    let lane = lanes.indexOf(id);
    if (lane < 0) {
      lane = lanes.indexOf(null);
      if (lane < 0) { lane = lanes.length; lanes.push(null); }
    }
    for (let i = 0; i < lanes.length; i++) if (lanes[i] === id) lanes[i] = null;
    laneOf.set(id, lane);
    const parents = s.commits[id].parents;
    if (parents.length) {
      lanes[lane] = parents[0];
      for (const p of parents.slice(1)) {
        if (lanes.includes(p)) continue;
        let free = lanes.indexOf(null);
        if (free < 0) { free = lanes.length; lanes.push(null); }
        lanes[free] = p;
      }
    }
    nodes.push({ id, lane, row, message: s.commits[id].message.split('\n')[0], refs: g.refsAt(id), head: id === headId });
  });
  const rowOf = new Map(nodes.map(n => [n.id, n.row]));
  const edges: GraphEdge[] = [];
  for (const n of nodes) {
    for (const p of s.commits[n.id].parents) {
      if (!rowOf.has(p)) continue;
      edges.push({ from: n.id, to: p, x1: n.lane, y1: n.row, x2: laneOf.get(p)!, y2: rowOf.get(p)! });
    }
  }
  return { nodes, edges, lanes: Math.max(1, ...nodes.map(n => n.lane + 1)) };
}
