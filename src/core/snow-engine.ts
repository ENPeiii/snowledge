/**
 * 下雪 + 積雪效果。純 Canvas 2D，沒有任何相依套件，React / Angular 共用。
 */
export interface SnowOptions {
  /** 雪花數量 */
  count?: number;
  /** 雪的顏色 */
  color?: string;
  /** 飄落雪花的顏色，沒給就跟 color 一樣 */
  flakeColor?: string;
  /** 視窗底部積雪的高度上限（px） */
  groundDepth?: number;
  /** 頁面上有這個元素時就停雪（CSS selector） */
  pauseSelector?: string;
  /** 會積雪的元素（CSS selector），雪堆在元素上緣 */
  surfaceSelector?: string;
  /** 不要被雪蓋到的元素（CSS selector） */
  avoidSelector?: string;
  /** 視窗底部是否積雪 */
  ground?: boolean;
  /** 積雪高度上限（px） */
  maxDepth?: number;
  /** 一開始就有的積雪高度（px） */
  initialDepth?: number;
  /** 每片雪花堆高的量（px），越大積越快 */
  growth?: number;
  /** 每秒最多畫幾幀 */
  fps?: number;
  /** 滑鼠（或手指）掃過時撥開積雪 */
  interactive?: boolean;
  /** 撥雪的範圍半徑（px） */
  brushRadius?: number;
}

export interface SnowHandle {
  /** 清掉所有積雪 */
  clear(): void;
  /** 停止動畫並移除所有監聽 */
  destroy(): void;
}

interface Flake {
  x: number;
  y: number;
  size: number;
  alpha: number;
  vy: number;
  phase: number;
  sway: number;
  spin: number;
  row: number;
}

/** 撥雪時濺出來的雪屑 */
interface Chip {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  row: number;
}

interface Pile {
  /** null 代表視窗底部 */
  el: Element | null;
  /** 模擬用的實際雪量 */
  heights: Float32Array;
  /** 畫面上的雪面：平滑過，並且慢慢追上 heights */
  shown: Float32Array;
  /** 讓每個雪堆的起伏不一樣 */
  seed: number;
  left: number;
  top: number;
  width: number;
  visible: boolean;
  /** 高度上限，可用 CSS 變數 --snow-depth 個別指定 */
  limit: number;
  /** 在視窗附近才需要每幀量位置 */
  near: boolean;
}

const DEFAULTS: Required<SnowOptions> = {
  count: 120,
  color: '#e9e9e8',
  flakeColor: '',
  groundDepth: 0,
  pauseSelector: '',
  surfaceSelector: '',
  avoidSelector: '',
  ground: true,
  maxDepth: 64,
  initialDepth: 0,
  growth: 0.8,
  fps: 30,
  interactive: true,
  brushRadius: 24,
};

const STEP = 4; // 積雪高度的取樣間距（px）
const BUMP = 10; // 一片雪花影響左右幾個取樣點，越寬雪丘越圓
const MAX_SLOPE = 0.55; // 超過這個坡度，雪會往低處滑
const SHOULDER = 34; // 雪堆兩端圓角的最大半徑（px）
const OVERHANG = 3; // 雪堆比元素左右各多凸出多少（px）
const EASE = 9; // 雪面追上實際雪量的速度，越小越柔
const TONES = 16; // 明暗分幾階
const GRAIN = 160; // 顆粒材質的邊長（px）
const LIGHT_SLANT = 0.7; // 明暗交界線的傾斜程度
const CELL = 10; // sprite 每格大小（CSS px）
const SHAPES = 12;
const ANGLES = 48;
const MAX_CHIPS = 250;
const CHIP_GRAVITY = 260; // px/s²
const RESCAN_MS = 500; // 多久重新找一次積雪 / 避開的元素

export function createSnow(canvas: HTMLCanvasElement, options: SnowOptions = {}): SnowHandle {
  const given = Object.entries(options).filter(([, value]) => value !== undefined);
  const o: Required<SnowOptions> = { ...DEFAULTS, ...Object.fromEntries(given) };

  const context = canvas.getContext('2d');
  if (!context) return { clear() {}, destroy() {} };
  const ctx = context;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let sprite: HTMLCanvasElement | null = null;
  const grains = makeGrains(ctx);
  let flakes: Flake[] = [];
  let piles: Pile[] = [];
  let avoid: Element[] = [];
  let chips: Chip[] = [];
  let pointer: { x: number; y: number; t: number } | null = null;
  let frame = 0;
  let last = 0;
  let lastScan = -Infinity;
  let paused = false;

  function resize(): void {
    width = window.innerWidth;
    height = window.innerHeight;
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!sprite || nextDpr !== dpr) sprite = makeSprite(o.flakeColor || o.color, nextDpr);
    dpr = nextDpr;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    lastScan = -Infinity;
  }

  /** 找出目前頁面上的積雪面，保留既有元素的積雪 */
  function scan(): void {
    const wanted: (Element | null)[] = o.surfaceSelector
      ? Array.from(document.querySelectorAll(o.surfaceSelector))
      : [];
    if (o.ground) wanted.push(null);
    const existing = new Map(piles.map((pile) => [pile.el, pile]));
    const orphans = piles.filter((pile) => pile.el && !pile.el.isConnected);
    const next = wanted.map((el): Pile => {
      const rect = el?.getBoundingClientRect();
      const near = !rect || (rect.bottom > -200 && rect.top < height + 200);
      const known = existing.get(el);
      if (known) {
        known.near = near;
        return known;
      }
      // 頁面重畫時元素會被換掉，位置一樣就把原本的雪接過來
      const twin = orphans.findIndex(
        (p) => rect && Math.abs(p.left - rect.left) < 2 && Math.abs(p.top - rect.top) < 2 && Math.abs(p.width - rect.width) < 2,
      );
      if (twin >= 0) return { ...orphans.splice(twin, 1)[0], el, near };
      const custom = el ? parseFloat(getComputedStyle(el).getPropertyValue('--snow-depth')) : NaN;
      return {
        el,
        heights: new Float32Array(0),
        shown: new Float32Array(0),
        seed: Math.random() * 100,
        left: 0,
        top: 0,
        width: 0,
        visible: false,
        limit: el ? (custom >= 0 ? custom : o.maxDepth) : o.groundDepth || o.maxDepth,
        near,
      };
    });
    piles = next;
    paused = !!o.pauseSelector && !!document.querySelector(o.pauseSelector);
    avoid = (o.avoidSelector ? Array.from(document.querySelectorAll(o.avoidSelector)) : []).filter((el) => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.bottom > -200 && rect.top < height + 200;
    });
  }

  /** 每幀更新位置，捲動或版面變動時雪堆才會跟著走 */
  function measure(pile: Pile): void {
    pile.visible = false;
    if (!pile.near || pile.limit <= 0) return;
    if (pile.el) {
      const rect = pile.el.getBoundingClientRect();
      pile.left = rect.left;
      pile.top = rect.top;
      pile.width = rect.width;
    } else {
      pile.left = 0;
      pile.top = height;
      pile.width = width;
    }
    pile.visible = pile.width > STEP * 4 && pile.top > 0 && pile.top - pile.limit <= height;
    if (!pile.visible) return;

    const size = Math.floor(pile.width / STEP) + 1;
    if (pile.heights.length !== size) {
      pile.heights = pile.heights.length
        ? resample(pile.heights, size)
        : initialHeights(size, Math.min(o.initialDepth, pile.limit * 0.6));
      settle(pile, 0, size - 1);
      pile.shown = surfaceOf(pile);
    }
  }

  /** 每個位置的高度上限：帶著緩緩的起伏，積滿時才不會是一條平線 */
  function limitAt(pile: Pile, i: number): number {
    const x = i * STEP;
    const wave = 0.76 + 0.18 * Math.sin(x * 0.012 + pile.seed) + 0.06 * Math.sin(x * 0.027 + pile.seed * 2);
    return pile.limit * wave;
  }

  /** 實際雪量 -> 要畫的雪面：抹平高頻，元素兩端收成圓肩 */
  function surfaceOf(pile: Pile): Float32Array {
    const surface = blur(pile.heights, 3, 3);
    if (!pile.el) return surface;
    const n = surface.length;
    for (let i = 0; i < n; i++) {
      const edge = Math.min(i, n - 1 - i) * STEP + OVERHANG;
      const radius = Math.max(8, Math.min(SHOULDER, surface[i]));
      const t = 1 - Math.min(1, edge / radius);
      surface[i] *= Math.sqrt(1 - t * t);
    }
    return surface;
  }

  function ease(pile: Pile, dt: number): void {
    const target = surfaceOf(pile);
    const k = 1 - Math.exp(-EASE * dt);
    for (let i = 0; i < target.length; i++) pile.shown[i] += (target[i] - pile.shown[i]) * k;
  }

  /** 太陡的地方往低處攤平 */
  function settle(pile: Pile, from: number, to: number): void {
    const h = pile.heights;
    const start = Math.max(0, from);
    const end = Math.min(h.length - 1, to);
    const maxDiff = MAX_SLOPE * STEP;
    for (let pass = 0; pass < 4; pass++) {
      for (let i = start; i < end; i++) {
        const diff = h[i] - h[i + 1];
        const excess = Math.abs(diff) - maxDiff;
        if (excess <= 0) continue;
        const move = (Math.sign(diff) * excess) / 2;
        h[i] -= move;
        h[i + 1] += move;
      }
    }
    for (let i = start; i <= end; i++) h[i] = Math.min(h[i], limitAt(pile, i));
  }

  function land(pile: Pile, x: number, size: number): void {
    const center = Math.round((x - pile.left) / STEP);
    for (let k = -BUMP; k <= BUMP; k++) {
      const i = center + k;
      if (i < 0 || i >= pile.heights.length) continue;
      const falloff = (1 + Math.cos((Math.PI * k) / (BUMP + 1))) / 2;
      const room = Math.max(0, 1 - pile.heights[i] / (limitAt(pile, i) || 1)); // 越接近上限長越慢
      pile.heights[i] += o.growth * (size / 5) * falloff * room;
    }
    settle(pile, center - BUMP * 4, center + BUMP * 4);
  }

  /** 這片雪花這一幀有沒有碰到哪個雪面 */
  function hit(x: number, fromY: number, toY: number): Pile | undefined {
    return piles.find((pile) => {
      if (!pile.visible || x < pile.left || x > pile.left + pile.width) return false;
      const i = Math.min(pile.heights.length - 1, Math.round((x - pile.left) / STEP));
      const surface = pile.top - pile.shown[i];
      return fromY <= surface && toY >= surface;
    });
  }

  /** 用一個圓形刷子在雪堆上挖過去，回傳挖掉的雪量（px²） */
  function carve(pile: Pile, x: number, y: number): number {
    const r = o.brushRadius;
    const h = pile.heights;
    const from = Math.max(0, Math.ceil((x - r - pile.left) / STEP));
    const to = Math.min(h.length - 1, Math.floor((x + r - pile.left) / STEP));
    let removed = 0;
    for (let i = from; i <= to; i++) {
      const dx = pile.left + i * STEP - x;
      const half = Math.sqrt(Math.max(0, r * r - dx * dx));
      if (y - half > pile.top) continue; // 刷子整個在雪堆下方
      const left = Math.max(0, pile.top - (y + half));
      if (left >= h[i]) continue;
      removed += (h[i] - left) * STEP;
      h[i] = left;
    }
    if (removed > 0) settle(pile, from - BUMP, to + BUMP);
    return removed;
  }

  function splash(x: number, y: number, vx: number, vy: number, removed: number): void {
    const amount = Math.min(9, Math.ceil(removed / 45), MAX_CHIPS - chips.length);
    for (let i = 0; i < amount; i++) {
      chips.push({
        x: x + (Math.random() - 0.5) * o.brushRadius * 1.4,
        y: y + (Math.random() - 0.5) * o.brushRadius,
        vx: vx * (0.05 + Math.random() * 0.15) + (Math.random() - 0.5) * 50,
        vy: vy * 0.1 - 20 - Math.random() * 60,
        size: 3 + Math.random() * 4,
        life: 0.7 + Math.random() * 0.7,
        row: Math.floor(Math.random() * SHAPES),
      });
    }
  }

  function onPointerMove(event: PointerEvent): void {
    if (reduced.matches || paused) return;
    const now = performance.now();
    const x = event.clientX;
    const y = event.clientY;
    const prev = pointer && now - pointer.t < 120 ? pointer : { x, y, t: now - 16 };
    pointer = { x, y, t: now };

    const seconds = Math.max(0.008, (now - prev.t) / 1000);
    const clamp = (v: number) => Math.max(-900, Math.min(900, v));
    const vx = clamp((x - prev.x) / seconds);
    const vy = clamp((y - prev.y) / seconds);

    // 滑很快時事件之間會有間隔，沿路補點才不會漏掃
    const steps = Math.max(1, Math.ceil(Math.hypot(x - prev.x, y - prev.y) / (o.brushRadius / 2)));
    for (let s = 1; s <= steps; s++) {
      const px = prev.x + ((x - prev.x) * s) / steps;
      const py = prev.y + ((y - prev.y) * s) / steps;
      for (const pile of piles) {
        if (!pile.visible) continue;
        const removed = carve(pile, px, py);
        if (removed > 2) splash(px, Math.min(py, pile.top), vx, vy, removed);
      }
    }
  }

  function drawChips(dt: number): void {
    const cell = CELL * dpr;
    chips = chips.filter((c) => (c.life -= dt) > 0 && c.y < height + CELL);
    for (const c of chips) {
      c.vy += CHIP_GRAVITY * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      const col = Math.floor(c.life * 30) % ANGLES;
      ctx.globalAlpha = Math.min(0.9, c.life * 1.6);
      ctx.drawImage(
        sprite!,
        col * cell, c.row * cell, cell, cell,
        c.x - c.size / 2, c.y - c.size / 2, c.size, c.size,
      );
    }
  }

  /** 雪堆輪廓，座標原點在元素左上角 */
  function outline(pile: Pile): Path2D {
    const h = pile.shown;
    const n = h.length;
    const w = pile.width;
    const xAt = (i: number) => (i === n - 1 ? w : i * STEP);
    const thick = (i: number) => Math.min(1, h[i] / 10); // 沒雪的地方不外凸、不垂下
    const lip = (i: number) =>
      pile.el ? thick(i) * (3 + 2 * Math.sin(i * STEP * 0.034 + pile.seed)) : 0;
    const outL = pile.el ? OVERHANG * thick(0) : 0;
    const outR = pile.el ? OVERHANG * thick(n - 1) : 0;

    const path = new Path2D();
    path.moveTo(-outL, 0);
    path.quadraticCurveTo(-outL, -h[0] * 0.7, 0, -h[0]);
    for (let i = 0; i < n - 1; i++) {
      path.quadraticCurveTo(xAt(i), -h[i], (xAt(i) + xAt(i + 1)) / 2, -(h[i] + h[i + 1]) / 2);
    }
    path.lineTo(w, -h[n - 1]);
    path.quadraticCurveTo(w + outR, -h[n - 1] * 0.7, w + outR, 0);
    path.quadraticCurveTo(w + outR, lip(n - 1), w, lip(n - 1));
    for (let i = n - 2; i >= 0; i--) path.lineTo(xAt(i), lip(i));
    path.quadraticCurveTo(-outL, lip(0), -outL, 0);
    path.closePath();
    return path;
  }

  function drawPile(pile: Pile): void {
    const path = outline(pile);
    ctx.save();
    ctx.translate(pile.left, pile.top);
    ctx.globalAlpha = 1;
    if (pile.el) {
      ctx.save();
      ctx.translate(0, 1.2); // 雪緣下方一道很淡的影子
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fill(path);
      ctx.restore();
    }
    ctx.fillStyle = o.color;
    ctx.fill(path);
    ctx.clip(path);
    drawTones(pile);
    ctx.restore();
  }

  /** 光從左上來：朝左的坡亮、朝右的坡暗，中間用顆粒疏密過渡 */
  function drawTones(pile: Pile): void {
    const broad = blur(pile.shown, 8, 2);
    const n = broad.length;
    const toneAt = (i: number): number => {
      const c = Math.max(0, Math.min(n - 1, i));
      const slope = (broad[Math.min(n - 1, c + 2)] - broad[Math.max(0, c - 2)]) / (STEP * 4);
      const drift = 0.16 * Math.sin(i * STEP * 0.016 + pile.seed * 3);
      const t = Math.max(0, Math.min(1, 0.52 - slope * 1.5 + drift));
      return Math.round(t * t * (3 - 2 * t) * (TONES - 1));
    };
    const up = pile.limit + 10;
    const down = 8;
    const first = -Math.ceil((up * LIGHT_SLANT) / STEP) - 2;
    const last = n + Math.ceil((down * LIGHT_SLANT) / STEP) + 2;

    let from = first;
    let tone = toneAt(first);
    for (let i = first + 1; i <= last; i++) {
      const next = i === last ? -1 : toneAt(i);
      if (next === tone) continue;
      const pattern = grains[tone];
      if (pattern) {
        const a = from * STEP;
        const b = i * STEP;
        ctx.fillStyle = pattern;
        ctx.beginPath();
        ctx.moveTo(a - down * LIGHT_SLANT, down);
        ctx.lineTo(b - down * LIGHT_SLANT, down);
        ctx.lineTo(b + up * LIGHT_SLANT, -up);
        ctx.lineTo(a + up * LIGHT_SLANT, -up);
        ctx.fill();
      }
      from = i;
      tone = next;
    }
  }

  function tick(now: number): void {
    frame = requestAnimationFrame(tick);
    const interval = 1000 / o.fps;
    if (now - last < interval - 2) return;
    const dt = Math.min((now - last) / 1000, 0.1); // 切回分頁時不要瞬間跳一大段
    last = now;

    if (now - lastScan > RESCAN_MS) {
      scan();
      lastScan = now;
    }
    if (paused) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    piles.forEach(measure);
    for (const pile of piles) if (pile.visible) ease(pile, dt);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    for (const f of flakes) {
      const fromY = f.y;
      f.y += f.vy * dt;
      f.x += Math.sin(now / 1500 + f.phase) * f.sway * dt;

      const pile = hit(f.x, fromY, f.y);
      if (pile) land(pile, f.x, f.size);
      if (pile || f.y > height + CELL) {
        f.y = -CELL;
        f.x = Math.random() * width;
        continue;
      }

      const turn = Math.floor((now / 1000) * f.spin + f.phase * 8);
      const col = ((turn % ANGLES) + ANGLES) % ANGLES;
      const cell = CELL * dpr;
      ctx.globalAlpha = f.alpha;
      ctx.drawImage(
        sprite!,
        col * cell, f.row * cell, cell, cell,
        f.x - f.size / 2, f.y - f.size / 2, f.size, f.size,
      );
    }

    for (const el of avoid) {
      const r = el.getBoundingClientRect();
      ctx.clearRect(r.left, r.top, r.width, r.height);
    }
    for (const pile of piles) if (pile.visible) drawPile(pile);
    drawChips(dt);
  }

  function start(): void {
    cancelAnimationFrame(frame);
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function stop(): void {
    cancelAnimationFrame(frame);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  // 使用者在系統設定開了「減少動態效果」就不下雪
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onMotionChange = () => (reduced.matches ? stop() : start());

  const rescan = () => {
    lastScan = -Infinity;
  };
  const watcher = new MutationObserver(rescan);
  watcher.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener('scroll', rescan, { passive: true });

  resize();
  flakes = Array.from({ length: o.count }, () => makeFlake(width, height));
  window.addEventListener('resize', resize);
  if (o.interactive) window.addEventListener('pointermove', onPointerMove, { passive: true });
  reduced.addEventListener('change', onMotionChange);
  onMotionChange();

  return {
    clear() {
      for (const pile of piles) pile.heights.fill(0);
    },
    destroy() {
      stop();
      watcher.disconnect();
      window.removeEventListener('scroll', rescan);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      reduced.removeEventListener('change', onMotionChange);
    },
  };
}

function makeFlake(width: number, height: number): Flake {
  const depth = Math.random(); // 0 遠、1 近：大小、透明度、速度一起變
  return {
    x: Math.random() * width,
    y: Math.random() * height,
    size: 3.8 + depth * 2.6,
    alpha: 0.4 + depth * 0.25,
    vy: 15 + depth * 19,
    phase: Math.random() * Math.PI * 2,
    sway: 3 + Math.random() * 6,
    spin: (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 3),
    row: Math.floor(Math.random() * SHAPES),
  };
}

function initialHeights(size: number, depth: number): Float32Array {
  const seed = Math.random() * 100;
  return Float32Array.from({ length: size }, (_, i) => {
    const wave = Math.sin(i * STEP * 0.012 + seed) * 0.4 + Math.sin(i * STEP * 0.027 + seed * 2) * 0.12;
    return depth * (1 + wave);
  });
}

/** 移動平均，重複幾次就接近高斯模糊 */
function blur(source: Float32Array, radius: number, passes: number): Float32Array {
  const n = source.length;
  let from = Float32Array.from(source);
  let to = new Float32Array(n);
  const at = (i: number) => from[Math.max(0, Math.min(n - 1, i))];
  for (let pass = 0; pass < passes; pass++) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) sum += at(k);
    for (let i = 0; i < n; i++) {
      to[i] = sum / (radius * 2 + 1);
      sum += at(i + radius + 1) - at(i - radius);
    }
    [from, to] = [to, from];
  }
  return from;
}

/** 顆粒材質：同一張雜訊取不同門檻，階與階之間才接得起來 */
function makeGrains(ctx: CanvasRenderingContext2D): (CanvasPattern | null)[] {
  const noise = Float32Array.from({ length: GRAIN * GRAIN }, () => Math.random());
  return Array.from({ length: TONES }, (_, tone) => {
    if (tone === 0) return null;
    const density = tone / (TONES - 1);
    const tile = document.createElement('canvas');
    tile.width = tile.height = GRAIN;
    const g = tile.getContext('2d')!;
    const image = g.createImageData(GRAIN, GRAIN);
    noise.forEach((value, i) => {
      const alpha = Math.max(0, Math.min(1, (density - value) * 3 + 0.15 * density));
      image.data.set([78, 78, 80, alpha * 24], i * 4);
    });
    g.putImageData(image, 0, 0);
    return ctx.createPattern(tile, 'repeat');
  });
}

function resample(old: Float32Array, size: number): Float32Array {
  return Float32Array.from({ length: size }, (_, i) => {
    const at = (i / Math.max(1, size - 1)) * (old.length - 1);
    const lo = Math.floor(at);
    const hi = Math.min(old.length - 1, lo + 1);
    return old[lo] + (old[hi] - old[lo]) * (at - lo);
  });
}

/** 預先畫好 12 種形狀 x 48 個翻轉角度，之後每幀只要 drawImage */
function makeSprite(color: string, dpr: number): HTMLCanvasElement {
  const sheet = document.createElement('canvas');
  sheet.width = ANGLES * CELL * dpr;
  sheet.height = SHAPES * CELL * dpr;
  const g = sheet.getContext('2d')!;
  g.scale(dpr, dpr);
  g.fillStyle = color;

  for (let row = 0; row < SHAPES; row++) {
    const corners = 5 + Math.floor(Math.random() * 3);
    const radii = Array.from({ length: corners }, () => 1.8 + Math.random() * 2.4);
    for (let col = 0; col < ANGLES; col++) {
      const angle = (col / ANGLES) * Math.PI * 2;
      g.save();
      g.translate((col + 0.5) * CELL, (row + 0.5) * CELL);
      g.rotate(angle);
      g.scale(1, 0.4 + 0.45 * Math.abs(Math.cos(angle))); // 壓扁一點，看起來像在翻
      g.beginPath();
      radii.forEach((r, i) => {
        const a = (i / corners) * Math.PI * 2;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      });
      g.closePath();
      g.fill();
      g.restore();
    }
  }
  return sheet;
}
