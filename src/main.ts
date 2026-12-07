import { $ } from './dom';
import { blankFrame, floodFill, frameDuration, lineCells, prevIndex, resizeFrame, swap, type Cell, type Frame } from './logic';

type Tool = 'pen' | 'eraser' | 'fill' | 'picker';

const canvas = $<HTMLCanvasElement>('canvas');
const ctx = canvas.getContext('2d')!;
const preview = $<HTMLCanvasElement>('preview');
const pctx = preview.getContext('2d')!;
const framesEl = $('frames');
const colorInput = $<HTMLInputElement>('color');
const fpsInput = $<HTMLInputElement>('fps');
const onion = $<HTMLInputElement>('onion');
const PALETTE = ['#000000', '#222034', '#45283c', '#663931', '#8f563b', '#df7126', '#d9a066', '#eec39a',
  '#fbf236', '#99e550', '#6abe30', '#37946e', '#4b692f', '#524b24', '#323c39', '#3f3f74',
  '#306082', '#5b6ee1', '#639bff', '#5fcde4', '#cbdbfc', '#ffffff', '#9badb7', '#847e87',
  '#696a6a', '#595652', '#76428a', '#ac3232', '#d95763', '#d77bba', '#8f974a', '#8a6f30'];
const CELL = 24;   // 内部解像度上の1マスのピクセル数

// ---- 状態（メモリのみ） ----
let N = 16;
let frames: Frame[] = [blankFrame(N)];
let cur = 0;
let tool: Tool = 'pen';
let color = '#222034';
let undoStack: { index: number; data: Frame }[] = [];
let playing = false, playIndex = 0, playTimer = 0;

// ---- 描画 ----
function resizeCanvas(): void {
  canvas.width = canvas.height = N * CELL;
  preview.width = preview.height = N;
}
function fillCells(c2d: CanvasRenderingContext2D, data: Frame, scale: number): void {
  data.forEach((c, i) => {
    if (!c) return;
    c2d.fillStyle = c;
    c2d.fillRect(i % N * scale, Math.floor(i / N) * scale, scale, scale);
  });
}
function drawEditor(): void {
  const S = N * CELL;
  // 透明部分の市松模様
  for (let y = 0; y < N * 2; y++) for (let x = 0; x < N * 2; x++) {
    ctx.fillStyle = (x + y) % 2 ? '#d8dbe0' : '#f3f4f6';
    ctx.fillRect(x * CELL / 2, y * CELL / 2, CELL / 2, CELL / 2);
  }
  if (onion.checked && frames.length > 1) {
    ctx.globalAlpha = .25;
    fillCells(ctx, frames[prevIndex(cur, frames.length)], CELL);
    ctx.globalAlpha = 1;
  }
  fillCells(ctx, frames[cur], CELL);
  ctx.strokeStyle = 'rgba(0,0,0,.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < N; i++) {
    ctx.moveTo(i * CELL + .5, 0); ctx.lineTo(i * CELL + .5, S);
    ctx.moveTo(0, i * CELL + .5); ctx.lineTo(S, i * CELL + .5);
  }
  ctx.stroke();
}
function paintFrame(c2d: CanvasRenderingContext2D, data: Frame): void {
  c2d.clearRect(0, 0, N, N);
  fillCells(c2d, data, 1);
}

// ---- コマ一覧 ----
function renderFrames(): void {
  $('frameCount').textContent = frames.length + 'コマ';
  framesEl.innerHTML = frames.map((_, i) =>
    `<div class="frame ${i === cur ? 'sel' : ''}" data-i="${i}"><canvas width="${N}" height="${N}"></canvas><span>${i + 1}</span></div>`).join('');
  framesEl.querySelectorAll('canvas').forEach((c, i) => paintFrame(c.getContext('2d')!, frames[i]));
  $<HTMLButtonElement>('fDel').disabled = frames.length <= 1;
  $<HTMLButtonElement>('fLeft').disabled = cur === 0;
  $<HTMLButtonElement>('fRight').disabled = cur === frames.length - 1;
}
function updateThumb(): void {
  const c = framesEl.querySelector<HTMLCanvasElement>(`[data-i="${cur}"] canvas`);
  if (c) paintFrame(c.getContext('2d')!, frames[cur]);
}
function refreshAll(): void {
  drawEditor();
  renderFrames();
  if (!playing) paintFrame(pctx, frames[cur]);
}
function select(i: number): void {
  cur = i;
  refreshAll();
  framesEl.querySelector('.sel')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

framesEl.addEventListener('click', e => {
  const f = (e.target as Element).closest<HTMLElement>('.frame');
  if (f) select(Number(f.dataset.i));
});
$('fAdd').onclick = () => { frames.splice(cur + 1, 0, blankFrame(N)); select(cur + 1); };
$('fDup').onclick = () => { frames.splice(cur + 1, 0, [...frames[cur]]); select(cur + 1); };
$('fDel').onclick = () => {
  if (frames.length <= 1) return;
  frames.splice(cur, 1);
  // 消したコマの履歴を捨て、後ろのコマの履歴はインデックスを詰める
  undoStack = undoStack.filter(u => u.index !== cur).map(u => ({ ...u, index: u.index > cur ? u.index - 1 : u.index }));
  select(Math.min(cur, frames.length - 1));
};
function moveFrame(d: -1 | 1): void {
  const j = cur + d;
  if (j < 0 || j >= frames.length) return;
  frames = swap(frames, cur, d);
  undoStack = undoStack.map(u => ({ ...u, index: u.index === cur ? j : u.index === j ? cur : u.index }));
  select(j);
}
$('fLeft').onclick = () => moveFrame(-1);
$('fRight').onclick = () => moveFrame(1);

// ---- 描画操作 ----
function cellAt(e: PointerEvent): Cell | null {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - r.left) / r.width * N), y = Math.floor((e.clientY - r.top) / r.height * N);
  return x >= 0 && y >= 0 && x < N && y < N ? { x, y } : null;
}
function pushUndo(): void {
  undoStack.push({ index: cur, data: [...frames[cur]] });
  if (undoStack.length > 100) undoStack.shift();
}
function paintCells(cells: Cell[]): void {
  const v = tool === 'eraser' ? null : color;
  for (const { x, y } of cells) frames[cur][y * N + x] = v;
}
function afterEdit(): void {
  drawEditor();
  updateThumb();
  if (!playing) paintFrame(pctx, frames[cur]);
}

let stroke: Cell | null = null;
canvas.addEventListener('pointerdown', e => {
  const c = cellAt(e);
  if (!c) return;
  if (tool === 'picker') {
    const v = frames[cur][c.y * N + c.x];
    if (v) setColor(v);
    return;
  }
  pushUndo();
  if (tool === 'fill') {
    frames[cur] = floodFill(frames[cur], N, c.x, c.y, color);
    afterEdit();
    return;
  }
  canvas.setPointerCapture(e.pointerId);
  stroke = c;
  paintCells([c]);
  afterEdit();
});
canvas.addEventListener('pointermove', e => {
  if (!stroke) return;
  const c = cellAt(e);
  if (!c || (c.x === stroke.x && c.y === stroke.y)) return;
  paintCells(lineCells(stroke, c));
  stroke = c;
  afterEdit();
});
const endStroke = () => { stroke = null; };
canvas.addEventListener('pointerup', endStroke);
canvas.addEventListener('pointercancel', endStroke);
canvas.addEventListener('contextmenu', e => e.preventDefault());

function undo(): void {
  const u = undoStack.pop();
  if (!u || !frames[u.index]) return;
  frames[u.index] = u.data;
  select(u.index);
}
$('undo').onclick = undo;
$('clear').onclick = () => { pushUndo(); frames[cur] = blankFrame(N); afterEdit(); };

// ---- ツール・色 ----
function setTool(t: Tool): void {
  tool = t;
  document.querySelectorAll<HTMLElement>('[data-tool]').forEach(b => b.classList.toggle('active', b.dataset.tool === t));
}
document.querySelectorAll<HTMLElement>('[data-tool]').forEach(b => b.onclick = () => setTool(b.dataset.tool as Tool));

function setColor(c: string): void {
  color = c.toLowerCase();
  colorInput.value = color;
  $('colorHex').textContent = color;
  document.querySelectorAll<HTMLElement>('#palette button').forEach(b => b.classList.toggle('sel', b.dataset.c === color));
  if (tool === 'eraser' || tool === 'picker') setTool('pen');
}
$('palette').innerHTML = PALETTE.map(c => `<button data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('');
$('palette').addEventListener('click', e => {
  const c = (e.target as HTMLElement).dataset.c;
  if (c) setColor(c);
});
colorInput.addEventListener('input', () => setColor(colorInput.value));
onion.addEventListener('change', drawEditor);

$<HTMLSelectElement>('size').addEventListener('change', e => {
  const next = Number((e.target as HTMLSelectElement).value);
  frames = frames.map(f => resizeFrame(f, N, next));
  N = next;
  undoStack = [];
  resizeCanvas();
  refreshAll();
});

// ---- 再生 ----
const fps = () => Number(fpsInput.value);
fpsInput.addEventListener('input', () => {
  $('fpsLabel').textContent = `${fps()} コマ/秒（1コマ ${Math.round(frameDuration(fps()))} ms）`;
});
fpsInput.dispatchEvent(new Event('input'));

function play(): void {
  playing = true;
  playIndex = 0;
  $('play').textContent = '■ 停止';
  step();
}
function step(): void {
  if (!playing) return;
  if (playIndex >= frames.length) playIndex = 0;
  paintFrame(pctx, frames[playIndex]);
  framesEl.querySelectorAll('.frame').forEach((f, i) => f.classList.toggle('playing', i === playIndex));
  playIndex = (playIndex + 1) % frames.length;
  // 毎コマ fps を読み直すので、再生中に速度を変えてもすぐ反映される
  playTimer = window.setTimeout(step, frameDuration(fps()));
}
function stop(): void {
  playing = false;
  clearTimeout(playTimer);
  $('play').textContent = '▶ 再生';
  framesEl.querySelectorAll('.frame.playing').forEach(f => f.classList.remove('playing'));
  paintFrame(pctx, frames[cur]);
}
const togglePlay = () => (playing ? stop() : play());
$('play').onclick = togglePlay;

document.addEventListener('keydown', e => {
  if ((e.target as Element).matches?.('input, textarea, select')) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const tools: Record<string, Tool> = { b: 'pen', p: 'pen', e: 'eraser', g: 'fill', i: 'picker' };
  const t = tools[e.key.toLowerCase()];
  if (t) setTool(t);
  else if (e.key === 'ArrowLeft' && cur > 0) select(cur - 1);
  else if (e.key === 'ArrowRight' && cur < frames.length - 1) select(cur + 1);
  else if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
});

resizeCanvas();
setColor(color);
refreshAll();

$('exportSheet').onclick = () => {
  const sheet = document.createElement('canvas');
  const columns = Math.min(frames.length, 8);
  sheet.width = columns * N;
  sheet.height = Math.ceil(frames.length / columns) * N;
  const output = sheet.getContext('2d');
  if (!output) return alert('書き出し用のキャンバスを作成できませんでした。');
  frames.forEach((frame, i) => {
    output.save();
    output.translate((i % columns) * N, Math.floor(i / columns) * N);
    fillCells(output, frame, 1);
    output.restore();
  });
  sheet.toBlob(blob => {
    if (!blob) return alert('このシートをPNGに変換できませんでした。');
    const href = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), { href, download: 'spritesheet.png' }).click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  });
};
