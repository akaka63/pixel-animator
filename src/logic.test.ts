import { describe, expect, it } from 'vitest';
import { blankFrame, floodFill, frameDuration, lineCells, prevIndex, resizeFrame, swap } from './logic';

describe('lineCells', () => {
  it('両端を含めて間のマスを返す', () => {
    expect(lineCells({ x: 0, y: 0 }, { x: 3, y: 0 })).toEqual([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }]);
  });
  it('斜めの線は途切れない', () => {
    const cells = lineCells({ x: 0, y: 0 }, { x: 5, y: 2 });
    expect(cells[0]).toEqual({ x: 0, y: 0 });
    expect(cells.at(-1)).toEqual({ x: 5, y: 2 });
    for (let i = 1; i < cells.length; i++) {
      expect(Math.abs(cells[i].x - cells[i - 1].x)).toBeLessThanOrEqual(1);
      expect(Math.abs(cells[i].y - cells[i - 1].y)).toBeLessThanOrEqual(1);
    }
  });
  it('逆向きでも動く', () => {
    expect(lineCells({ x: 2, y: 2 }, { x: 0, y: 0 })).toHaveLength(3);
  });
  it('同じマスなら1つだけ', () => {
    expect(lineCells({ x: 1, y: 1 }, { x: 1, y: 1 })).toEqual([{ x: 1, y: 1 }]);
  });
});

describe('floodFill', () => {
  // 3×3、中央の縦線で左右に仕切る
  const R = '#f00';
  const base = [null, R, null, null, R, null, null, R, null];
  it('つながった同じ色の範囲だけを塗る', () => {
    const out = floodFill(base, 3, 0, 0, '#00f');
    expect(out).toEqual(['#00f', R, null, '#00f', R, null, '#00f', R, null]);
  });
  it('元の配列は変更しない', () => {
    floodFill(base, 3, 0, 0, '#00f');
    expect(base[0]).toBeNull();
  });
  it('同じ色で塗っても変わらない', () => {
    expect(floodFill(base, 3, 1, 1, R)).toBe(base);
  });
  it('透明（null）で塗る＝その範囲を消せる', () => {
    expect(floodFill(base, 3, 1, 0, null).every(c => c === null)).toBe(true);
  });
});

describe('resizeFrame', () => {
  const f = ['a', 'b', 'c', 'd']; // 2×2
  it('拡大すると右・下に透明が増える', () => {
    expect(resizeFrame(f, 2, 3)).toEqual(['a', 'b', null, 'c', 'd', null, null, null, null]);
  });
  it('縮小すると左上を残す', () => {
    expect(resizeFrame(f, 2, 1)).toEqual(['a']);
  });
});

describe('その他', () => {
  it('blankFrame は透明のマスを size×size 個作る', () => {
    expect(blankFrame(4)).toHaveLength(16);
    expect(blankFrame(4).every(c => c === null)).toBe(true);
  });
  it('swap は範囲外なら元の配列を返す', () => {
    const a = [1, 2, 3];
    expect(swap(a, 1, 1)).toEqual([1, 3, 2]);
    expect(swap(a, 0, -1)).toBe(a);
  });
  it('frameDuration は fps からミリ秒を求める', () => {
    expect(frameDuration(4)).toBe(250);
  });
  it('prevIndex は先頭で最後に戻る', () => {
    expect(prevIndex(0, 3)).toBe(2);
    expect(prevIndex(2, 3)).toBe(1);
  });
});
