import { type SnowOptions } from '../core/snow-engine.js';
export interface SnowLedgeProps extends SnowOptions {
    zIndex?: number;
}
/**
 * <SnowLedge surfaceSelector=".card" avoidSelector="h1" />
 */
export declare function SnowLedge({ zIndex, ...options }: SnowLedgeProps): import("react").JSX.Element;
