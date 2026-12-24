import * as i0 from "@angular/core";
/**
 * <snow-ledge surfaceSelector=".snow-surface" avoidSelector="h1" />
 */
export declare class SnowLedge {
    readonly count: import("@angular/core").InputSignal<number | undefined>;
    readonly color: import("@angular/core").InputSignal<string | undefined>;
    readonly flakeColor: import("@angular/core").InputSignal<string | undefined>;
    readonly surfaceSelector: import("@angular/core").InputSignal<string | undefined>;
    readonly avoidSelector: import("@angular/core").InputSignal<string | undefined>;
    readonly pauseSelector: import("@angular/core").InputSignal<string | undefined>;
    readonly ground: import("@angular/core").InputSignal<boolean | undefined>;
    readonly groundDepth: import("@angular/core").InputSignal<number | undefined>;
    readonly maxDepth: import("@angular/core").InputSignal<number | undefined>;
    readonly initialDepth: import("@angular/core").InputSignal<number | undefined>;
    readonly growth: import("@angular/core").InputSignal<number | undefined>;
    readonly passThrough: import("@angular/core").InputSignal<number | undefined>;
    readonly fps: import("@angular/core").InputSignal<number | undefined>;
    readonly interactive: import("@angular/core").InputSignal<boolean | undefined>;
    readonly brushRadius: import("@angular/core").InputSignal<number | undefined>;
    readonly zIndex: import("@angular/core").InputSignal<number>;
    private readonly canvas;
    private readonly options;
    private snow?;
    constructor();
    /** 清掉所有積雪 */
    clear(): void;
    static ɵfac: i0.ɵɵFactoryDeclaration<SnowLedge, never>;
    static ɵcmp: i0.ɵɵComponentDeclaration<SnowLedge, "snow-ledge", never, { "count": { "alias": "count"; "required": false; "isSignal": true; }; "color": { "alias": "color"; "required": false; "isSignal": true; }; "flakeColor": { "alias": "flakeColor"; "required": false; "isSignal": true; }; "surfaceSelector": { "alias": "surfaceSelector"; "required": false; "isSignal": true; }; "avoidSelector": { "alias": "avoidSelector"; "required": false; "isSignal": true; }; "pauseSelector": { "alias": "pauseSelector"; "required": false; "isSignal": true; }; "ground": { "alias": "ground"; "required": false; "isSignal": true; }; "groundDepth": { "alias": "groundDepth"; "required": false; "isSignal": true; }; "maxDepth": { "alias": "maxDepth"; "required": false; "isSignal": true; }; "initialDepth": { "alias": "initialDepth"; "required": false; "isSignal": true; }; "growth": { "alias": "growth"; "required": false; "isSignal": true; }; "passThrough": { "alias": "passThrough"; "required": false; "isSignal": true; }; "fps": { "alias": "fps"; "required": false; "isSignal": true; }; "interactive": { "alias": "interactive"; "required": false; "isSignal": true; }; "brushRadius": { "alias": "brushRadius"; "required": false; "isSignal": true; }; "zIndex": { "alias": "zIndex"; "required": false; "isSignal": true; }; }, {}, never, never, true, never>;
}
