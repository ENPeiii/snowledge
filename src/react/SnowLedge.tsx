'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import { createSnow, type SnowOptions } from '../core/snow-engine.js';

export interface SnowLedgeProps extends SnowOptions {
  zIndex?: number;
}

const baseStyle: CSSProperties = {
  position: 'fixed',
  inset: 0,
  width: '100%',
  height: '100%',
  pointerEvents: 'none',
};

/**
 * <SnowLedge surfaceSelector=".snow-surface" avoidSelector="h1" />
 */
export function SnowLedge({ zIndex = 50, ...options }: SnowLedgeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const key = JSON.stringify(options); // 內容真的變了才重新啟動

  useEffect(() => {
    if (!canvasRef.current) return;
    const snow = createSnow(canvasRef.current, JSON.parse(key) as SnowOptions);
    return () => snow.destroy();
  }, [key]);

  return <canvas ref={canvasRef} aria-hidden="true" style={{ ...baseStyle, zIndex }} />;
}
