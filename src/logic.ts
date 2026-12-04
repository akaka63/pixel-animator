/** 1コマ分のマス目。左上から行ごとに並べた色（透明は null） */
export type Frame = (string | null)[];

export interface Cell { x: number; y: number }

export const blankFrame = (size: number): Frame => new Array<string | null>(size * size).fill(null);

/** ブレゼンハムのアルゴリズムで、2マスの間を結ぶマスを両端を含めて返す（素早く動かしても線が途切れないように） */
export function lineCells(a: Cell, b: Cell): Cell[] {
  const cells: Cell[] = [];
  let { x: x0, y: y0 } = a;
  const { x: x1, y: y1 } = b;
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    cells.push({ x: x0, y: y0 });
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
  return cells;
}

/** 塗りつぶし：(x, y) と同じ色でつながった上下左右のマスを color にした新しいコマを返す */
export function floodFill(frame: Frame, size: number, x: number, y: number, color: string | null): Frame {
  const target = frame[y * size + x];
  if (target === color) return frame;
  const out = [...frame];
  const stack: [number, number][] = [[x, y]];
  while (stack.length) {
    const [cx, cy] = stack.pop()!;
    if (cx < 0 || cy < 0 || cx >= size || cy >= size || out[cy * size + cx] !== target) continue;
    out[cy * size + cx] = color;
    stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
  }
  return out;
}

/** マス目の数を変える。左上を基準に、はみ出す部分は切り捨て、増えた部分は透明にする */
export function resizeFrame(frame: Frame, from: number, to: number): Frame {
  const out = blankFrame(to);
  const n = Math.min(from, to);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) out[y * to + x] = frame[y * from + x];
  return out;
}

/** 配列の index 番目を delta だけ移動した新しい配列（範囲外なら元のまま） */
export function swap<T>(list: T[], index: number, delta: number): T[] {
  const j = index + delta;
  if (j < 0 || j >= list.length) return list;
  const out = [...list];
  [out[index], out[j]] = [out[j], out[index]];
  return out;
}

/** 1コマの表示時間（ミリ秒） */
export const frameDuration = (fps: number): number => 1000 / fps;

/** 前のコマ（先頭なら最後のコマ）のインデックス。オニオンスキン表示に使う */
export const prevIndex = (index: number, count: number): number => (index - 1 + count) % count;
