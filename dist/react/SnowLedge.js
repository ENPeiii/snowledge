'use client';
import { jsx as _jsx } from "react/jsx-runtime";
import { useEffect, useRef } from 'react';
import { createSnow } from '../core/snow-engine.js';
const baseStyle = {
    position: 'fixed',
    inset: 0,
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
};
/**
 * <SnowLedge surfaceSelector=".snow-surface" avoidSelector="h1" />
 */
export function SnowLedge({ zIndex = 50, ...options }) {
    const canvasRef = useRef(null);
    const key = JSON.stringify(options); // 內容真的變了才重新啟動
    useEffect(() => {
        if (!canvasRef.current)
            return;
        const snow = createSnow(canvasRef.current, JSON.parse(key));
        return () => snow.destroy();
    }, [key]);
    return _jsx("canvas", { ref: canvasRef, "aria-hidden": "true", style: { ...baseStyle, zIndex } });
}
