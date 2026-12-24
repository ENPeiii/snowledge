const DEFAULTS = {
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
    passThrough: 0,
    fps: 30,
    interactive: true,
    brushRadius: 24,
};
const STEP = 4; // 積雪高度的取樣間距（px）
const BUMP = 10; // 一片雪花影響左右幾個取樣點，越寬雪丘越圓
const MAX_SLOPE = 0.55; // 超過這個坡度，雪會往低處滑
const SHOULDER = 34; // 雪堆兩端圓角的最大半徑（px）
const OVERHANG = 3; // 雪堆比元素左右各多凸出多少（px）
const CLING = 0.87; // 圓角彎到多陡雪就積不住（弧度，約 50 度）
const EASE = 9; // 雪面追上實際雪量的速度，越小越柔
const FEATHER = [[2.8, 0.07], [2, 0.11], [1.3, 0.17], [0.65, 0.28]]; // 輪廓羽化：[往外幾 px, 透明度]
const TONES = 16; // 明暗分幾階
const GRAIN = 160; // 顆粒材質的邊長（px）
const LIGHT_SLANT = 0.7; // 明暗交界線的傾斜程度
const CELL = 10; // sprite 每格大小（CSS px）
const SHAPES = 12;
const ANGLES = 48;
const MAX_CHIPS = 250;
const CHIP_GRAVITY = 260; // px/s²
const OVERSCAN = 240; // 積雪畫布比視窗上下各多畫多少，捲動時邊緣才不會空白（px）
const SCROLL_SETTLE_MS = 150; // 捲動停止多久後恢復原本的幀數
const RESCAN_MS = 500; // 多久重新找一次積雪 / 避開的元素
export function createSnow(canvas, options = {}) {
    const given = Object.entries(options).filter(([, value]) => value !== undefined);
    const o = { ...DEFAULTS, ...Object.fromEntries(given) };
    const context = canvas.getContext('2d');
    if (!context)
        return { clear() { }, destroy() { } };
    const ctx = context;
    // 元素上的積雪畫在這張會跟著頁面捲動的畫布。瀏覽器捲動時不會等 JS，
    // 如果全畫在固定的畫布上，雪會慢一拍，看起來像懸空
    const bank = document.createElement('canvas');
    const bankCtx = bank.getContext('2d');
    bank.ariaHidden = 'true';
    bank.style.cssText =
        'position:absolute;inset:auto;left:0;top:0;max-width:none;max-height:none;margin:0;pointer-events:none;display:none';
    /** 目前要畫到哪一張 */
    let out = ctx;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let sprite = null;
    const grains = makeGrains(ctx);
    let flakes = [];
    let piles = [];
    let avoid = [];
    let chips = [];
    let pointer = null;
    let frame = 0;
    let last = 0;
    let lastScan = -Infinity;
    let paused = false;
    let lastScroll = -Infinity;
    function resize() {
        // 用 canvas 實際顯示的大小：window.innerWidth 會把捲軸也算進去，雪會歪掉
        const nextWidth = canvas.clientWidth || window.innerWidth;
        const nextHeight = canvas.clientHeight || window.innerHeight;
        const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
        if (sprite && nextWidth === width && nextHeight === height && nextDpr === dpr)
            return;
        width = nextWidth;
        height = nextHeight;
        if (!sprite || nextDpr !== dpr)
            sprite = makeSprite(o.flakeColor || o.color, nextDpr);
        dpr = nextDpr;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        bank.width = canvas.width;
        bank.height = Math.round((height + OVERSCAN * 2) * dpr);
        bank.style.width = `${width}px`;
        bank.style.height = `${height + OVERSCAN * 2}px`;
        lastScan = -Infinity;
    }
    /** 找出目前頁面上的積雪面，保留既有元素的積雪 */
    function scan() {
        const wanted = o.surfaceSelector
            ? Array.from(document.querySelectorAll(o.surfaceSelector))
            : [];
        if (o.ground)
            wanted.push(null);
        const existing = new Map(piles.map((pile) => [pile.el, pile]));
        const orphans = piles.filter((pile) => pile.el && !pile.el.isConnected);
        const next = wanted.map((el) => {
            const rect = el?.getBoundingClientRect();
            const near = !rect || (rect.bottom > -OVERSCAN * 2 && rect.top < height + OVERSCAN * 2);
            const corners = el && rect && near ? cornersOf(el, rect) : SQUARE;
            const known = existing.get(el);
            if (known) {
                known.near = near;
                if (near)
                    known.corners = corners;
                return known;
            }
            // 頁面重畫時元素會被換掉，位置一樣就把原本的雪接過來
            const twin = orphans.findIndex((p) => rect && Math.abs(p.left - rect.left) < 2 && Math.abs(p.top - rect.top) < 2 && Math.abs(p.width - rect.width) < 2);
            if (twin >= 0)
                return { ...orphans.splice(twin, 1)[0], el, near, corners, scrolls: !!el && scrollsWithPage(el) };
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
                corners,
                scrolls: !!el && scrollsWithPage(el),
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
    function measure(pile) {
        pile.visible = false;
        if (!pile.near || pile.limit <= 0)
            return;
        if (pile.el) {
            const rect = pile.el.getBoundingClientRect();
            pile.left = rect.left;
            pile.top = rect.top;
            pile.width = rect.width;
        }
        else {
            pile.left = 0;
            pile.top = height;
            pile.width = width;
        }
        const spare = pile.scrolls ? OVERSCAN : 0;
        pile.visible = pile.width > STEP * 4 && pile.top > -spare && pile.top - pile.limit <= height + spare;
        if (!pile.visible)
            return;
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
    function limitAt(pile, i) {
        const x = i * STEP;
        const wave = 0.76 + 0.18 * Math.sin(x * 0.012 + pile.seed) + 0.06 * Math.sin(x * 0.027 + pile.seed * 2);
        return pile.limit * wave;
    }
    /** 實際雪量 -> 要畫的雪面：抹平高頻，元素兩端收成圓肩 */
    function surfaceOf(pile) {
        const surface = blur(pile.heights, 3, 3);
        if (!pile.el)
            return surface;
        const n = surface.length;
        const [start, end] = spanOf(pile);
        for (let i = 0; i < n; i++) {
            const x = i === n - 1 ? pile.width : i * STEP;
            const edge = Math.max(0, Math.min(x - start, end - x)) + OVERHANG;
            const radius = Math.max(8, Math.min(SHOULDER, surface[i]));
            const t = 1 - Math.min(1, edge / radius);
            surface[i] *= Math.sqrt(1 - t * t);
        }
        return surface;
    }
    function ease(pile, dt) {
        const target = surfaceOf(pile);
        const k = 1 - Math.exp(-EASE * dt);
        for (let i = 0; i < target.length; i++)
            pile.shown[i] += (target[i] - pile.shown[i]) * k;
    }
    /** 太陡的地方往低處攤平 */
    function settle(pile, from, to) {
        const h = pile.heights;
        const start = Math.max(0, from);
        const end = Math.min(h.length - 1, to);
        const maxDiff = MAX_SLOPE * STEP;
        for (let pass = 0; pass < 4; pass++) {
            for (let i = start; i < end; i++) {
                const diff = h[i] - h[i + 1];
                const excess = Math.abs(diff) - maxDiff;
                if (excess <= 0)
                    continue;
                const move = (Math.sign(diff) * excess) / 2;
                h[i] -= move;
                h[i + 1] += move;
            }
        }
        for (let i = start; i <= end; i++)
            h[i] = Math.min(h[i], limitAt(pile, i));
    }
    function land(pile, x, size) {
        const center = Math.round((x - pile.left) / STEP);
        for (let k = -BUMP; k <= BUMP; k++) {
            const i = center + k;
            if (i < 0 || i >= pile.heights.length)
                continue;
            const falloff = (1 + Math.cos((Math.PI * k) / (BUMP + 1))) / 2;
            const room = Math.max(0, 1 - pile.heights[i] / (limitAt(pile, i) || 1)); // 越接近上限長越慢
            pile.heights[i] += o.growth * (size / 5) * falloff * room;
        }
        settle(pile, center - BUMP * 4, center + BUMP * 4);
    }
    /** 這片雪花這一幀落在哪個雪面。每碰到一個元素就決定一次要不要穿過去，視窗底部一定會接住 */
    function hit(x, fromY, toY) {
        return piles.find((pile) => {
            if (!pile.visible)
                return false;
            const [start, end] = spanOf(pile);
            if (x < pile.left + start || x > pile.left + end)
                return false;
            const i = Math.min(pile.heights.length - 1, Math.round((x - pile.left) / STEP));
            const surface = pile.top + dropAt(pile, x - pile.left) - pile.shown[i];
            return fromY <= surface && toY > surface && (!pile.el || Math.random() >= o.passThrough);
        });
    }
    /** 用一個圓形刷子在雪堆上挖過去，回傳挖掉的雪量（px²） */
    function carve(pile, x, y) {
        const r = o.brushRadius;
        const h = pile.heights;
        const from = Math.max(0, Math.ceil((x - r - pile.left) / STEP));
        const to = Math.min(h.length - 1, Math.floor((x + r - pile.left) / STEP));
        let removed = 0;
        for (let i = from; i <= to; i++) {
            const dx = pile.left + i * STEP - x;
            const half = Math.sqrt(Math.max(0, r * r - dx * dx));
            const base = pile.top + dropAt(pile, i * STEP);
            if (y - half > base)
                continue; // 刷子整個在雪堆下方
            const left = Math.max(0, base - (y + half));
            if (left >= h[i])
                continue;
            removed += (h[i] - left) * STEP;
            h[i] = left;
        }
        if (removed > 0)
            settle(pile, from - BUMP, to + BUMP);
        return removed;
    }
    function splash(x, y, vx, vy, removed) {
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
    function onPointerMove(event) {
        if (reduced.matches || paused)
            return;
        const now = performance.now();
        const x = event.clientX;
        const y = event.clientY;
        const prev = pointer && now - pointer.t < 120 ? pointer : { x, y, t: now - 16 };
        pointer = { x, y, t: now };
        const seconds = Math.max(0.008, (now - prev.t) / 1000);
        const clamp = (v) => Math.max(-900, Math.min(900, v));
        const vx = clamp((x - prev.x) / seconds);
        const vy = clamp((y - prev.y) / seconds);
        // 滑很快時事件之間會有間隔，沿路補點才不會漏掃
        const steps = Math.max(1, Math.ceil(Math.hypot(x - prev.x, y - prev.y) / (o.brushRadius / 2)));
        for (let s = 1; s <= steps; s++) {
            const px = prev.x + ((x - prev.x) * s) / steps;
            const py = prev.y + ((y - prev.y) * s) / steps;
            for (const pile of piles) {
                if (!pile.visible)
                    continue;
                const removed = carve(pile, px, py);
                if (removed > 2)
                    splash(px, Math.min(py, pile.top), vx, vy, removed);
            }
        }
    }
    function drawChips(dt) {
        const cell = CELL * dpr;
        chips = chips.filter((c) => (c.life -= dt) > 0 && c.y < height + CELL);
        for (const c of chips) {
            c.vy += CHIP_GRAVITY * dt;
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            const col = Math.floor(c.life * 30) % ANGLES;
            ctx.globalAlpha = Math.min(0.9, c.life * 1.6);
            ctx.drawImage(sprite, col * cell, c.row * cell, cell, cell, c.x - c.size / 2, c.y - c.size / 2, c.size, c.size);
        }
    }
    /** 雪堆輪廓，座標原點在元素左上角。底邊貼著元素上緣，遇到圓角就跟著彎 */
    function outline(pile) {
        const h = pile.shown;
        const n = h.length;
        const [start, end] = spanOf(pile);
        const base = (x) => dropAt(pile, x);
        const depth = (x) => {
            const at = Math.min(n - 1, x / STEP);
            const lo = Math.floor(at);
            return h[lo] + (h[Math.min(n - 1, lo + 1)] - h[lo]) * (at - lo);
        };
        // 雪越薄，外凸和垂下就越少，邊緣才會慢慢收掉
        const thick = (x) => {
            const t = Math.min(1, depth(x) / 16);
            return t * t * (3 - 2 * t);
        };
        const lip = (x) => {
            if (!pile.el)
                return 0;
            const corner = x < pile.width / 2 ? pile.corners[0] : pile.corners[1];
            const bend = corner.y ? Math.min(1, base(x) / (corner.y * (1 - Math.cos(CLING)))) : 0;
            // 幾種不同長度的波疊起來，才不會像規律的波浪
            const wave = 1.9 +
                1.3 * Math.sin(x * 0.031 + pile.seed) +
                0.45 * Math.sin(x * 0.083 + pile.seed * 2.3) +
                0.12 * Math.sin(x * 0.21 + pile.seed * 4.1);
            return thick(x) * Math.max(0.3, wave) * (1 - 0.6 * bend); // 越彎垂得越少
        };
        const outL = pile.el ? OVERHANG * thick(start) : 0;
        const outR = pile.el ? OVERHANG * thick(end) : 0;
        const xs = [start];
        for (let i = 1; i < n - 1; i++)
            if (i * STEP > start + 1 && i * STEP < end - 1)
                xs.push(i * STEP);
        xs.push(end);
        const spread = (x) => Math.min(1, depth(x) / 9); // 雪越薄羽化越窄，撥光的地方才不會留下一條線
        /** 沿著雪堆描一圈，grow 是往外多擴幾 px */
        const trace = (grow) => {
            const top = (x) => base(x) - depth(x) - grow * spread(x);
            const bottom = (x) => base(x) + lip(x) + grow * spread(x);
            const left = start - outL - grow * spread(start);
            const right = end + outR + grow * spread(end);
            const path = new Path2D();
            path.moveTo(left, base(start));
            path.quadraticCurveTo(left, base(start) - depth(start) * 0.7, start, top(start));
            for (let i = 0; i < xs.length - 1; i++) {
                path.quadraticCurveTo(xs[i], top(xs[i]), (xs[i] + xs[i + 1]) / 2, (top(xs[i]) + top(xs[i + 1])) / 2);
            }
            path.lineTo(end, top(end));
            path.quadraticCurveTo(right, base(end) - depth(end) * 0.7, right, base(end));
            path.quadraticCurveTo(right, bottom(end), end, bottom(end));
            for (let i = xs.length - 1; i > 0; i--) {
                // 圓角的地方多取幾點，底邊才會貼著弧線
                const curved = base(xs[i]) > 0 || base(xs[i - 1]) > 0;
                const parts = curved ? STEP : 1;
                for (let k = 1; k <= parts; k++) {
                    const x = xs[i] + ((xs[i - 1] - xs[i]) * k) / parts;
                    path.lineTo(x, bottom(x));
                }
            }
            path.quadraticCurveTo(left, bottom(start), left, base(start));
            path.closePath();
            return path;
        };
        // 雪和元素接觸的那條邊，以及邊緣灑出來的碎雪
        const under = new Path2D();
        const powder = new Path2D();
        if (pile.el) {
            under.moveTo(start - outL, base(start));
            for (let x = start; x < end; x += STEP)
                under.lineTo(x, base(x) + lip(x));
            under.lineTo(end + outR, base(end));
            for (let x = start + 2; x < end - 2; x += 3) {
                const roll = Math.abs(Math.sin(x * 12.9898 + pile.seed * 78.233) * 43758.5453) % 1;
                const cluster = 0.5 + 0.5 * Math.sin(x * 0.047 + pile.seed * 3.1); // 一叢一叢的，不要平均分布
                if (roll > 0.42 * cluster * cluster * Math.min(1, depth(x) / 6))
                    continue;
                const drop = (roll * 37) % 1;
                const size = 0.35 + ((roll * 91) % 1) * 0.45;
                const y = base(x) + lip(x) + drop * drop * 3;
                powder.moveTo(x + size, y);
                powder.arc(x, y, size, 0, Math.PI * 2);
            }
        }
        return { shape: trace(0), halos: FEATHER.map(([grow]) => trace(grow)), under, powder };
    }
    /** 把積雪畫布移到視窗附近，回傳它左上角在視窗裡的位置 */
    function placeBank() {
        const own = piles.filter((pile) => pile.visible && pile.scrolls);
        if (!own.length) {
            bank.style.display = 'none';
            return null;
        }
        if (canvas.parentNode && bank.previousSibling !== canvas)
            canvas.after(bank);
        bank.style.display = 'block';
        bank.style.zIndex = getComputedStyle(canvas).zIndex;
        const rect = bank.getBoundingClientRect();
        const size = height + OVERSCAN * 2;
        // 底邊不能超過最下面那堆雪，不然會把頁面撐高
        const lowest = Math.max(...own.map((pile) => pile.top + 8 + Math.max(pile.corners[0].y, pile.corners[1].y)));
        const covers = rect.top <= -OVERSCAN / 3 && rect.top + size >= Math.min(height + OVERSCAN / 3, lowest);
        if (covers && rect.top + size <= lowest + 1 && Math.abs(rect.left) < 0.5)
            return { x: rect.left, y: rect.top };
        const y = Math.min(-OVERSCAN, lowest - size);
        bank.style.top = `${parseFloat(bank.style.top) + y - rect.top}px`;
        bank.style.left = `${parseFloat(bank.style.left) - rect.left}px`;
        const moved = bank.getBoundingClientRect();
        return { x: moved.left, y: moved.top };
    }
    /** 雪面幾乎沒變就沿用上次的輪廓，多數雪堆大部分時間都是靜止的 */
    function traceOf(pile) {
        const { shown, width: w, traced } = pile;
        const corners = pile.corners.map((c) => `${c.x},${c.y}`).join();
        const same = traced?.width === w &&
            traced.corners === corners &&
            traced.shown.length === shown.length &&
            shown.every((h, i) => Math.abs(h - traced.shown[i]) < 0.06);
        if (same)
            return traced;
        const tones = blur(shown.map((h, i) => h - dropAt(pile, i * STEP)), 8, 2);
        return (pile.traced = { lines: outline(pile), tones, shown: Float32Array.from(shown), width: w, corners });
    }
    function drawPile(pile) {
        const { lines, tones } = traceOf(pile);
        const { shape, halos, under, powder } = lines;
        out.save();
        out.translate(pile.left, pile.top);
        out.globalAlpha = 1;
        if (pile.el) {
            // 雪落在元素上的影子：越往下越淡，沒有明顯的邊線
            out.fillStyle = 'rgba(0, 0, 0, 0.02)';
            for (const offset of [2, 3.5, 5.2, 7]) {
                out.save();
                out.translate(offset * 0.25, offset);
                out.fill(shape);
                out.restore();
            }
        }
        // 輪廓往外羽化幾層，邊緣才不會像剪出來的
        out.fillStyle = o.color;
        halos.forEach((halo, i) => {
            out.globalAlpha = FEATHER[i][1];
            out.fill(halo);
        });
        out.globalAlpha = 1;
        out.fill(shape);
        out.globalAlpha = 0.45;
        out.fill(powder);
        out.globalAlpha = 1;
        out.clip(shape);
        drawTones(pile, tones);
        if (pile.el) {
            // 靠近底邊慢慢變暗，看起來才有厚度
            out.strokeStyle = 'rgba(62, 74, 92, 0.024)';
            for (const width of [12, 8, 5, 2.5]) {
                out.lineWidth = width;
                out.stroke(under);
            }
        }
        out.restore();
    }
    /** 光從左上來：朝左的坡亮、朝右的坡暗，中間用顆粒疏密過渡 */
    function drawTones(pile, broad) {
        const n = broad.length;
        const toneAt = (i) => {
            const c = Math.max(0, Math.min(n - 1, i));
            const slope = (broad[Math.min(n - 1, c + 2)] - broad[Math.max(0, c - 2)]) / (STEP * 4);
            const drift = 0.16 * Math.sin(i * STEP * 0.016 + pile.seed * 3);
            const t = Math.max(0, Math.min(1, 0.52 - slope * 1.5 + drift));
            return Math.round(t * t * (3 - 2 * t) * (TONES - 1));
        };
        const up = pile.limit + 10;
        const down = 8 + Math.max(...pile.corners.map((c) => c.y * (1 - Math.cos(CLING))));
        const first = -Math.ceil((up * LIGHT_SLANT) / STEP) - 2;
        const last = n + Math.ceil((down * LIGHT_SLANT) / STEP) + 2;
        let from = first;
        let tone = toneAt(first);
        for (let i = first + 1; i <= last; i++) {
            const next = i === last ? -1 : toneAt(i);
            if (next === tone)
                continue;
            const pattern = grains[tone];
            if (pattern) {
                const a = from * STEP;
                const b = i * STEP;
                out.fillStyle = pattern;
                out.beginPath();
                out.moveTo(a - down * LIGHT_SLANT, down);
                out.lineTo(b - down * LIGHT_SLANT, down);
                out.lineTo(b + up * LIGHT_SLANT, -up);
                out.lineTo(a + up * LIGHT_SLANT, -up);
                out.fill();
            }
            from = i;
            tone = next;
        }
    }
    function tick(now) {
        frame = requestAnimationFrame(tick);
        const interval = 1000 / o.fps;
        // 捲動中不限幀數，固定在視窗上的雪（底部、固定列）才跟得緊
        if (now - last < interval - 2 && now - lastScroll > SCROLL_SETTLE_MS)
            return;
        const dt = Math.min((now - last) / 1000, 0.1); // 切回分頁時不要瞬間跳一大段
        last = now;
        if (now - lastScan > RESCAN_MS) {
            scan();
            lastScan = now;
        }
        if (paused) {
            wipe();
            return;
        }
        piles.forEach(measure);
        for (const pile of piles)
            if (pile.visible)
                ease(pile, dt);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);
        for (const f of flakes) {
            const fromY = f.y;
            f.y += f.vy * dt;
            f.x += Math.sin(now / 1500 + f.phase) * f.sway * dt;
            const pile = hit(f.x, fromY, f.y);
            if (pile)
                land(pile, f.x, f.size);
            if (pile || f.y > height + CELL) {
                f.y = -CELL;
                f.x = Math.random() * width;
                continue;
            }
            const turn = Math.floor((now / 1000) * f.spin + f.phase * 8);
            const col = ((turn % ANGLES) + ANGLES) % ANGLES;
            const cell = CELL * dpr;
            ctx.globalAlpha = f.alpha;
            ctx.drawImage(sprite, col * cell, f.row * cell, cell, cell, f.x - f.size / 2, f.y - f.size / 2, f.size, f.size);
        }
        for (const el of avoid) {
            const r = el.getBoundingClientRect();
            ctx.clearRect(r.left, r.top, r.width, r.height);
        }
        const at = placeBank();
        if (at) {
            bankCtx.setTransform(1, 0, 0, 1, 0, 0);
            bankCtx.clearRect(0, 0, bank.width, bank.height);
            bankCtx.setTransform(dpr, 0, 0, dpr, -at.x * dpr, -at.y * dpr);
        }
        for (const pile of piles) {
            if (!pile.visible)
                continue;
            out = pile.scrolls ? bankCtx : ctx;
            drawPile(pile);
        }
        drawChips(dt);
    }
    function wipe() {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        bank.style.display = 'none';
    }
    function start() {
        cancelAnimationFrame(frame);
        last = performance.now();
        frame = requestAnimationFrame(tick);
    }
    function stop() {
        cancelAnimationFrame(frame);
        wipe();
    }
    // 使用者在系統設定開了「減少動態效果」就不下雪
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionChange = () => (reduced.matches ? stop() : start());
    const rescan = () => {
        lastScan = -Infinity;
    };
    const watcher = new MutationObserver(rescan);
    watcher.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    const onScroll = () => {
        lastScroll = performance.now();
        rescan();
    };
    // capture 才收得到內層捲動區塊的事件
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    resize();
    flakes = Array.from({ length: o.count }, () => makeFlake(width, height));
    window.addEventListener('resize', resize);
    // 捲軸出現或消失時不會觸發 window 的 resize
    const sizeWatcher = new ResizeObserver(resize);
    sizeWatcher.observe(canvas);
    if (o.interactive)
        window.addEventListener('pointermove', onPointerMove, { passive: true });
    reduced.addEventListener('change', onMotionChange);
    onMotionChange();
    return {
        clear() {
            for (const pile of piles)
                pile.heights.fill(0);
        },
        destroy() {
            stop();
            watcher.disconnect();
            window.removeEventListener('scroll', onScroll, { capture: true });
            bank.remove();
            sizeWatcher.disconnect();
            window.removeEventListener('resize', resize);
            window.removeEventListener('pointermove', onPointerMove);
            reduced.removeEventListener('change', onMotionChange);
        },
    };
}
/** 元素會不會跟著整個頁面一起捲動 */
function scrollsWithPage(el) {
    let node = el;
    while (node && node !== document.body && node !== document.documentElement) {
        const { position, overflowY } = getComputedStyle(node);
        if (position === 'fixed' || position === 'sticky')
            return false;
        if (node !== el && /auto|scroll/.test(overflowY) && node.scrollHeight > node.clientHeight + 1)
            return false;
        const root = node.getRootNode();
        node = node.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
    }
    return true;
}
const SQUARE = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
/** 讀元素左上、右上的圓角。半徑加起來超過邊長時照 CSS 規則等比縮小（例如 9999px 的膠囊） */
function cornersOf(el, rect) {
    const style = getComputedStyle(el);
    const read = (value) => {
        const [h, v = h] = value.split(' ');
        const px = (part, side) => (parseFloat(part) || 0) * (part.endsWith('%') ? side / 100 : 1);
        return { x: px(h, rect.width), y: px(v, rect.height) };
    };
    const tl = read(style.borderTopLeftRadius);
    const tr = read(style.borderTopRightRadius);
    const bl = read(style.borderBottomLeftRadius);
    const br = read(style.borderBottomRightRadius);
    const fit = Math.min(1, rect.width / (tl.x + tr.x || 1), rect.width / (bl.x + br.x || 1), rect.height / (tl.y + bl.y || 1), rect.height / (tr.y + br.y || 1));
    // 有一個方向是 0 就是直角
    const scale = (c) => (c.x > 0 && c.y > 0 ? { x: c.x * fit, y: c.y * fit } : SQUARE[0]);
    return [scale(tl), scale(tr)];
}
/** 積得住雪的範圍 [起點, 終點]，圓角太陡的那一段不算 */
function spanOf(pile) {
    const cut = 1 - Math.sin(CLING);
    return [pile.corners[0].x * cut, pile.width - pile.corners[1].x * cut];
}
/** 元素上緣在 x 的位置比頂端低多少，只有圓角的範圍內大於 0 */
function dropAt(pile, x) {
    const [l, r] = pile.corners;
    const [corner, into] = x < l.x ? [l, l.x - x] : x > pile.width - r.x ? [r, x - (pile.width - r.x)] : [null, 0];
    if (!corner)
        return 0;
    const t = Math.min(1, into / corner.x);
    return corner.y * (1 - Math.sqrt(1 - t * t));
}
function makeFlake(width, height) {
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
function initialHeights(size, depth) {
    const seed = Math.random() * 100;
    return Float32Array.from({ length: size }, (_, i) => {
        const wave = Math.sin(i * STEP * 0.012 + seed) * 0.4 + Math.sin(i * STEP * 0.027 + seed * 2) * 0.12;
        return depth * (1 + wave);
    });
}
/** 移動平均，重複幾次就接近高斯模糊 */
function blur(source, radius, passes) {
    const n = source.length;
    let from = Float32Array.from(source);
    let to = new Float32Array(n);
    const at = (i) => from[Math.max(0, Math.min(n - 1, i))];
    for (let pass = 0; pass < passes; pass++) {
        let sum = 0;
        for (let k = -radius; k <= radius; k++)
            sum += at(k);
        for (let i = 0; i < n; i++) {
            to[i] = sum / (radius * 2 + 1);
            sum += at(i + radius + 1) - at(i - radius);
        }
        [from, to] = [to, from];
    }
    return from;
}
/** 顆粒材質：同一張雜訊取不同門檻，階與階之間才接得起來 */
function makeGrains(ctx) {
    const noise = Float32Array.from({ length: GRAIN * GRAIN }, () => Math.random());
    return Array.from({ length: TONES }, (_, tone) => {
        if (tone === 0)
            return null;
        const density = tone / (TONES - 1);
        const tile = document.createElement('canvas');
        tile.width = tile.height = GRAIN;
        const g = tile.getContext('2d');
        const image = g.createImageData(GRAIN, GRAIN);
        noise.forEach((value, i) => {
            const alpha = Math.max(0, Math.min(1, (density - value) * 3 + 0.15 * density));
            image.data.set([78, 78, 80, alpha * 17], i * 4);
        });
        g.putImageData(image, 0, 0);
        return ctx.createPattern(tile, 'repeat');
    });
}
function resample(old, size) {
    return Float32Array.from({ length: size }, (_, i) => {
        const at = (i / Math.max(1, size - 1)) * (old.length - 1);
        const lo = Math.floor(at);
        const hi = Math.min(old.length - 1, lo + 1);
        return old[lo] + (old[hi] - old[lo]) * (at - lo);
    });
}
/** 預先畫好 12 種形狀 x 48 個翻轉角度，之後每幀只要 drawImage */
function makeSprite(color, dpr) {
    const sheet = document.createElement('canvas');
    sheet.width = ANGLES * CELL * dpr;
    sheet.height = SHAPES * CELL * dpr;
    const g = sheet.getContext('2d');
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
