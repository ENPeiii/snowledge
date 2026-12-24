import { type SnowOptions } from '../core/snow-engine.js';
interface Props extends SnowOptions {
    zIndex?: number;
}
declare const __VLS_export: import("vue").DefineComponent<Props, {
    /** 清掉所有積雪 */
    clear: () => void | undefined;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<Props> & Readonly<{}>, {
    ground: boolean;
    interactive: boolean;
    zIndex: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
