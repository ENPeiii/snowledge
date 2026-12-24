import { Component, ElementRef, afterRenderEffect, computed, input, viewChild } from '@angular/core';
import { createSnow, type SnowHandle, type SnowOptions } from '../core/snow-engine.js';

/**
 * <snow-ledge surfaceSelector=".snow-surface" avoidSelector="h1" />
 */
@Component({
  selector: 'snow-ledge',
  template: `<canvas #canvas aria-hidden="true" [style.z-index]="zIndex()"></canvas>`,
  styles: `
    canvas {
      position: fixed;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }
  `,
})
export class SnowLedge {
  readonly count = input<number>();
  readonly color = input<string>();
  readonly flakeColor = input<string>();
  readonly surfaceSelector = input<string>();
  readonly avoidSelector = input<string>();
  readonly pauseSelector = input<string>();
  readonly ground = input<boolean>();
  readonly groundDepth = input<number>();
  readonly maxDepth = input<number>();
  readonly initialDepth = input<number>();
  readonly growth = input<number>();
  readonly passThrough = input<number>();
  readonly fps = input<number>();
  readonly interactive = input<boolean>();
  readonly brushRadius = input<number>();
  readonly zIndex = input(50);

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  private readonly options = computed<SnowOptions>(() => ({
    count: this.count(),
    color: this.color(),
    flakeColor: this.flakeColor(),
    surfaceSelector: this.surfaceSelector(),
    avoidSelector: this.avoidSelector(),
    pauseSelector: this.pauseSelector(),
    ground: this.ground(),
    groundDepth: this.groundDepth(),
    maxDepth: this.maxDepth(),
    initialDepth: this.initialDepth(),
    growth: this.growth(),
    passThrough: this.passThrough(),
    fps: this.fps(),
    interactive: this.interactive(),
    brushRadius: this.brushRadius(),
  }));

  private snow?: SnowHandle;

  constructor() {
    // 只在瀏覽器執行；設定改變或元件銷毀時，會先跑 onCleanup
    afterRenderEffect({
      write: (onCleanup) => {
        const snow = createSnow(this.canvas().nativeElement, this.options());
        this.snow = snow;
        onCleanup(() => snow.destroy());
      },
    });
  }

  /** 清掉所有積雪 */
  clear(): void {
    this.snow?.clear();
  }
}
