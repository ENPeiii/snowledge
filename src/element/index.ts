import { createSnow, type SnowHandle, type SnowOptions } from '../core/snow-engine.js';

type Kind = 'number' | 'string' | 'boolean';

/** 屬性用 kebab-case，例如 surfaceSelector 對應 surface-selector */
const OPTIONS = {
  count: 'number',
  color: 'string',
  flakeColor: 'string',
  surfaceSelector: 'string',
  avoidSelector: 'string',
  pauseSelector: 'string',
  ground: 'boolean',
  groundDepth: 'number',
  maxDepth: 'number',
  initialDepth: 'number',
  growth: 'number',
  passThrough: 'number',
  fps: 'number',
  interactive: 'boolean',
  brushRadius: 'number',
} as const satisfies Record<keyof SnowOptions, Kind>;

const toAttribute = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

function parse(kind: Kind, value: string): number | string | boolean | undefined {
  if (kind === 'boolean') return value !== 'false';
  if (kind === 'string') return value;
  const number = Number(value);
  return value.trim() && Number.isFinite(number) ? number : undefined;
}

const CSS_TEXT = `
  :host { display: contents; }
  canvas { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 50; }
`;
let sheet: CSSStyleSheet | undefined;
function sharedSheet(): CSSStyleSheet {
  if (!sheet) {
    sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS_TEXT);
  }
  return sheet;
}

// 伺服器端沒有 HTMLElement，給空類別才不會在 import 時出錯
const Base = globalThis.HTMLElement ?? (class {} as typeof HTMLElement);

/**
 * <snow-ledge surface-selector=".snow-surface" avoid-selector="h1"></snow-ledge>
 */
export class SnowLedgeElement extends Base {
  static readonly observedAttributes = ['z-index', ...Object.keys(OPTIONS).map(toAttribute)];

  readonly #canvas: HTMLCanvasElement;
  #snow: SnowHandle | undefined;
  #queued = false;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.adoptedStyleSheets = [sharedSheet()];
    this.#canvas = document.createElement('canvas');
    this.#canvas.ariaHidden = 'true';
    root.append(this.#canvas);
  }

  connectedCallback(): void {
    this.#restart();
  }

  disconnectedCallback(): void {
    this.#stop();
  }

  /** 用 moveBefore() 搬移時不用重新開始 */
  connectedMoveCallback(): void {}

  attributeChangedCallback(name: string, before: string | null, after: string | null): void {
    if (before === after) return;
    if (name === 'z-index') {
      this.#canvas.style.zIndex = after ?? '';
      return;
    }
    // 一次改好幾個屬性時只重新啟動一次
    if (!this.#snow || this.#queued) return;
    this.#queued = true;
    queueMicrotask(() => {
      this.#queued = false;
      if (this.isConnected) this.#restart();
    });
  }

  /** 清掉所有積雪 */
  clear(): void {
    this.#snow?.clear();
  }

  #restart(): void {
    this.#stop();
    this.#snow = createSnow(this.#canvas, this.#readOptions());
  }

  #stop(): void {
    this.#snow?.destroy();
    this.#snow = undefined;
  }

  #readOptions(): SnowOptions {
    const entries = Object.entries(OPTIONS).flatMap(([name, kind]) => {
      const value = this.getAttribute(toAttribute(name));
      return value === null ? [] : [[name, parse(kind, value)] as const];
    });
    return Object.fromEntries(entries);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'snow-ledge': SnowLedgeElement;
  }
}

if (globalThis.customElements && !customElements.get('snow-ledge')) {
  customElements.define('snow-ledge', SnowLedgeElement);
}
