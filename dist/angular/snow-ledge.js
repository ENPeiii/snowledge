import { Component, afterRenderEffect, computed, input, viewChild } from '@angular/core';
import { createSnow } from '../core/snow-engine.js';
import * as i0 from "@angular/core";
/**
 * <snow-ledge surfaceSelector=".snow-surface" avoidSelector="h1" />
 */
export class SnowLedge {
    count = input(/* @ts-ignore */
    ...(ngDevMode ? [undefined, { debugName: "count" }] : /* istanbul ignore next */ []));
    color = input(/* @ts-ignore */
    ...(ngDevMode ? [undefined, { debugName: "color" }] : /* istanbul ignore next */ []));
    flakeColor = input(/* @ts-ignore */
    ...(ngDevMode ? [undefined, { debugName: "flakeColor" }] : /* istanbul ignore next */ []));
    surfaceSelector = input(/* @ts-ignore */
    ...(ngDevMode ? [undefined, { debugName: "surfaceSelector" }] : /* istanbul ignore next */ []));
    avoidSelector = input(/* @ts-ignore */
    ...(ngDevMode ? [undefined, { debugName: "avoidSelector" }] : /* istanbul ignore next */ []));
    pauseSelector = input(/* @ts-ignore */
    ...(ngDevMode ? [undefined, { debugName: "pauseSelector" }] : /* istanbul ignore next */ []));
    ground = input(/* @ts-ignore */
    ...(ngDevMode ? [undefined, { debugName: "ground" }] : /* istanbul ignore next */ []));
    groundDepth = input(/* @ts-ignore */
    ...(ngDevMode ? [undefined, { debugName: "groundDepth" }] : /* istanbul ignore next */ []));
    maxDepth = input(/* @ts-ignore */
    ...(ngDevMode ? [undefined, { debugName: "maxDepth" }] : /* istanbul ignore next */ []));
    initialDepth = input(/* @ts-ignore */
    ...(ngDevMode ? [undefined, { debugName: "initialDepth" }] : /* istanbul ignore next */ []));
    growth = input(/* @ts-ignore */
    ...(ngDevMode ? [undefined, { debugName: "growth" }] : /* istanbul ignore next */ []));
    passThrough = input(/* @ts-ignore */
    ...(ngDevMode ? [undefined, { debugName: "passThrough" }] : /* istanbul ignore next */ []));
    fps = input(/* @ts-ignore */
    ...(ngDevMode ? [undefined, { debugName: "fps" }] : /* istanbul ignore next */ []));
    interactive = input(/* @ts-ignore */
    ...(ngDevMode ? [undefined, { debugName: "interactive" }] : /* istanbul ignore next */ []));
    brushRadius = input(/* @ts-ignore */
    ...(ngDevMode ? [undefined, { debugName: "brushRadius" }] : /* istanbul ignore next */ []));
    zIndex = input(50, /* @ts-ignore */
    ...(ngDevMode ? [{ debugName: "zIndex" }] : /* istanbul ignore next */ []));
    canvas = viewChild.required('canvas', /* @ts-ignore */
    ...(ngDevMode ? [{ debugName: "canvas" }] : /* istanbul ignore next */ []));
    options = computed(() => ({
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
    }), /* @ts-ignore */
    ...(ngDevMode ? [{ debugName: "options" }] : /* istanbul ignore next */ []));
    snow;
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
    clear() {
        this.snow?.clear();
    }
    static ɵfac = i0.ɵɵngDeclareFactory({ minVersion: "12.0.0", version: "22.3.4", ngImport: i0, type: SnowLedge, deps: [], target: i0.ɵɵFactoryTarget.Component });
    static ɵcmp = i0.ɵɵngDeclareComponent({ minVersion: "17.2.0", version: "22.3.4", type: SnowLedge, isStandalone: true, selector: "snow-ledge", inputs: { count: { classPropertyName: "count", publicName: "count", isSignal: true, isRequired: false, transformFunction: null }, color: { classPropertyName: "color", publicName: "color", isSignal: true, isRequired: false, transformFunction: null }, flakeColor: { classPropertyName: "flakeColor", publicName: "flakeColor", isSignal: true, isRequired: false, transformFunction: null }, surfaceSelector: { classPropertyName: "surfaceSelector", publicName: "surfaceSelector", isSignal: true, isRequired: false, transformFunction: null }, avoidSelector: { classPropertyName: "avoidSelector", publicName: "avoidSelector", isSignal: true, isRequired: false, transformFunction: null }, pauseSelector: { classPropertyName: "pauseSelector", publicName: "pauseSelector", isSignal: true, isRequired: false, transformFunction: null }, ground: { classPropertyName: "ground", publicName: "ground", isSignal: true, isRequired: false, transformFunction: null }, groundDepth: { classPropertyName: "groundDepth", publicName: "groundDepth", isSignal: true, isRequired: false, transformFunction: null }, maxDepth: { classPropertyName: "maxDepth", publicName: "maxDepth", isSignal: true, isRequired: false, transformFunction: null }, initialDepth: { classPropertyName: "initialDepth", publicName: "initialDepth", isSignal: true, isRequired: false, transformFunction: null }, growth: { classPropertyName: "growth", publicName: "growth", isSignal: true, isRequired: false, transformFunction: null }, passThrough: { classPropertyName: "passThrough", publicName: "passThrough", isSignal: true, isRequired: false, transformFunction: null }, fps: { classPropertyName: "fps", publicName: "fps", isSignal: true, isRequired: false, transformFunction: null }, interactive: { classPropertyName: "interactive", publicName: "interactive", isSignal: true, isRequired: false, transformFunction: null }, brushRadius: { classPropertyName: "brushRadius", publicName: "brushRadius", isSignal: true, isRequired: false, transformFunction: null }, zIndex: { classPropertyName: "zIndex", publicName: "zIndex", isSignal: true, isRequired: false, transformFunction: null } }, viewQueries: [{ propertyName: "canvas", first: true, predicate: ["canvas"], descendants: true, isSignal: true }], ngImport: i0, template: `<canvas #canvas aria-hidden="true" [style.z-index]="zIndex()"></canvas>`, isInline: true, styles: ["\n    canvas {\n      position: fixed;\n      inset: 0;\n      width: 100%;\n      height: 100%;\n      pointer-events: none;\n    }\n  "] });
}
i0.ɵɵngDeclareClassMetadata({ minVersion: "12.0.0", version: "22.3.4", ngImport: i0, type: SnowLedge, decorators: [{
            type: Component,
            args: [{ selector: 'snow-ledge', template: `<canvas #canvas aria-hidden="true" [style.z-index]="zIndex()"></canvas>`, styles: ["\n    canvas {\n      position: fixed;\n      inset: 0;\n      width: 100%;\n      height: 100%;\n      pointer-events: none;\n    }\n  "] }]
        }], ctorParameters: () => [], propDecorators: { count: [{ type: i0.Input, args: [{ isSignal: true, alias: "count", required: false }] }], color: [{ type: i0.Input, args: [{ isSignal: true, alias: "color", required: false }] }], flakeColor: [{ type: i0.Input, args: [{ isSignal: true, alias: "flakeColor", required: false }] }], surfaceSelector: [{ type: i0.Input, args: [{ isSignal: true, alias: "surfaceSelector", required: false }] }], avoidSelector: [{ type: i0.Input, args: [{ isSignal: true, alias: "avoidSelector", required: false }] }], pauseSelector: [{ type: i0.Input, args: [{ isSignal: true, alias: "pauseSelector", required: false }] }], ground: [{ type: i0.Input, args: [{ isSignal: true, alias: "ground", required: false }] }], groundDepth: [{ type: i0.Input, args: [{ isSignal: true, alias: "groundDepth", required: false }] }], maxDepth: [{ type: i0.Input, args: [{ isSignal: true, alias: "maxDepth", required: false }] }], initialDepth: [{ type: i0.Input, args: [{ isSignal: true, alias: "initialDepth", required: false }] }], growth: [{ type: i0.Input, args: [{ isSignal: true, alias: "growth", required: false }] }], passThrough: [{ type: i0.Input, args: [{ isSignal: true, alias: "passThrough", required: false }] }], fps: [{ type: i0.Input, args: [{ isSignal: true, alias: "fps", required: false }] }], interactive: [{ type: i0.Input, args: [{ isSignal: true, alias: "interactive", required: false }] }], brushRadius: [{ type: i0.Input, args: [{ isSignal: true, alias: "brushRadius", required: false }] }], zIndex: [{ type: i0.Input, args: [{ isSignal: true, alias: "zIndex", required: false }] }], canvas: [{ type: i0.ViewChild, args: ['canvas', { isSignal: true }] }] } });
