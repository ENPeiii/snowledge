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
    /** 雪花穿過元素、繼續往下落的機率，0 是全部積在最上層，1 是全部穿過去 */
    passThrough?: number;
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
export declare function createSnow(canvas: HTMLCanvasElement, options?: SnowOptions): SnowHandle;
