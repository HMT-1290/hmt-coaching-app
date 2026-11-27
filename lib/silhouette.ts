/** Silhouette humaine de face (viewBox 0 0 120 240), construite à partir de facteurs de mensurations (1 = départ). */
export type Shape = { chest: number; waist: number; hips: number; thigh: number; arm: number };

type P = [number, number];
const CX = 60;
const clamp = (f: number) => Math.max(0.7, Math.min(1.35, f));

/** Courbe lisse passant par tous les points (Catmull-Rom → Bézier). */
function smooth(pts: P[], closed = false): string {
  const p = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < p.length - 2; i++) {
    const [p0, p1, p2, p3] = [p[i - 1], p[i], p[i + 1], p[i + 2]];
    const c1: P = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: P = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d + (closed ? ' Z' : '');
}

const mirror = (pts: P[]): P[] => pts.map(([x, y]) => [2 * CX - x, y] as P).reverse();

export function silhouette(s: Shape) {
  const ch = clamp(s.chest);
  const wa = clamp(s.waist);
  const hi = clamp(s.hips);
  const th = clamp(s.thigh);
  const ar = clamp(s.arm);

  // Demi-largeurs
  const shoulder = 22 * (0.6 + 0.4 * ch);
  const chest = 17 * ch;
  const waist = 13 * wa;
  const hips = 18 * hi;
  const thighOut = 16.5 * (0.55 + 0.45 * th) + (hips - 18) * 0.5;

  // Côté droit : du cou jusqu'au pied, puis intérieur de la jambe jusqu'à l'entrejambe
  const right: P[] = [
    [CX + 5, 40],
    [CX + 6, 45],
    [CX + shoulder - 6, 50],
    [CX + shoulder, 55],
    [CX + shoulder - 1, 63],
    [CX + chest, 74],
    [CX + chest - 1.5, 86],
    [CX + waist, 102],
    [CX + (waist + hips) / 2 + 0.5, 114],
    [CX + hips, 126],
    [CX + hips - 0.5, 136],
    [CX + thighOut, 152],
    [CX + 12.5, 172],
    [CX + 11, 184],
    [CX + 12, 200],
    [CX + 9.5, 216],
    [CX + 7.5, 226],
    [CX + 11, 233],
    [CX + 6, 235],
    [CX + 3, 229],
    [CX + 3.5, 214],
    [CX + 3, 198],
    [CX + 3.5, 184],
    [CX + 3, 166],
    [CX + 1.5, 146],
    [CX, 141],
  ];
  const body = smooth([...right, ...mirror(right).slice(1)], true);

  // Bras droit (légèrement écarté du corps)
  const a = 6.2 * ar; // épaisseur du haut du bras
  const ax = CX + shoulder - 1;
  const armR: P[] = [
    [ax - 2, 54],
    [ax + 3, 56],
    [ax + 3 + a * 0.55, 70],
    [ax + 5 + a * 0.35, 90],
    [ax + 7.5, 106],
    [ax + 9, 120],
    [ax + 10, 128],
    [ax + 7, 134],
    [ax + 4.5, 128],
    [ax + 3.5, 116],
    [ax + 2, 104],
    [ax + 1 - a * 0.15, 90],
    [ax - 1.5 - a * 0.25, 72],
    [ax - 4, 62],
  ];
  const armRight = smooth(armR, true);
  const armLeft = smooth(mirror(armR), true);

  return { body, armRight, armLeft, head: { cx: CX, cy: 25, rx: 10.5, ry: 13 } };
}
