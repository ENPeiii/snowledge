import { createElementBlock, createPropsRestProxy, defineComponent, normalizeStyle, onWatcherCleanup, openBlock, shallowRef, useTemplateRef, watchEffect } from "vue";
import { createSnow } from "../core/snow-engine.js";
// src/vue/SnowLedge.vue
var SnowLedge_default = /*@__PURE__*/ defineComponent({
	__name: "SnowLedge",
	props: {
		zIndex: { default: 50 },
		count: {},
		color: {},
		flakeColor: {},
		groundDepth: {},
		pauseSelector: {},
		surfaceSelector: {},
		avoidSelector: {},
		ground: {
			type: Boolean,
			default: true
		},
		maxDepth: {},
		initialDepth: {},
		growth: {},
		passThrough: {},
		fps: {},
		interactive: {
			type: Boolean,
			default: true
		},
		brushRadius: {}
	},
	setup(__props, { expose: __expose }) {
		const options = createPropsRestProxy(__props, [
			"zIndex",
			"ground",
			"interactive"
		]);
		const canvas = useTemplateRef("canvas");
		const snow = shallowRef();
		watchEffect(() => {
			if (!canvas.value) return;
			const handle = createSnow(canvas.value, {
				...options,
				ground: __props.ground,
				interactive: __props.interactive
			});
			snow.value = handle;
			onWatcherCleanup(() => handle.destroy());
		}, { flush: "post" });
		__expose({ 
		/** 清掉所有積雪 */
clear: () => snow.value?.clear() });
		return (_ctx, _cache) => {
			return openBlock(), createElementBlock("canvas", {
				ref_key: "canvas",
				ref: canvas,
				"aria-hidden": "true",
				style: normalizeStyle({
					position: "fixed",
					inset: 0,
					width: "100%",
					height: "100%",
					pointerEvents: "none",
					zIndex: __props.zIndex
				})
			}, null, 4);
		};
	}
});
export { SnowLedge_default as SnowLedge };
