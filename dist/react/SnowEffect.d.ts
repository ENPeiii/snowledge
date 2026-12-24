import { type SnowOptions } from '../core/snow-engine.js';
export interface SnowEffectProps extends SnowOptions {
    zIndex?: number;
}
/**
 * <SnowEffect surfaceSelector=".card" avoidSelector="h1" />
 */
export declare function SnowEffect({ zIndex, ...options }: SnowEffectProps): import("react").JSX.Element;
