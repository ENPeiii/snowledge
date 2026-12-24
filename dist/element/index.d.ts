declare const Base: {
    new (): HTMLElement;
    prototype: HTMLElement;
};
/**
 * <snow-effect surface-selector=".card" avoid-selector="h1"></snow-effect>
 */
export declare class SnowEffectElement extends Base {
    #private;
    static readonly observedAttributes: string[];
    constructor();
    connectedCallback(): void;
    disconnectedCallback(): void;
    /** 用 moveBefore() 搬移時不用重新開始 */
    connectedMoveCallback(): void;
    attributeChangedCallback(name: string, before: string | null, after: string | null): void;
    /** 清掉所有積雪 */
    clear(): void;
}
declare global {
    interface HTMLElementTagNameMap {
        'snow-effect': SnowEffectElement;
    }
}
export {};
