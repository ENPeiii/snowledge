<script setup lang="ts">
import { onWatcherCleanup, shallowRef, useTemplateRef, watchEffect } from 'vue';
import { createSnow, type SnowHandle, type SnowOptions } from '../core/snow-engine.js';

interface Props extends SnowOptions {
  zIndex?: number;
}

// Vue 會把沒傳的布林值當成 false，所以預設開啟的要寫明
const { zIndex = 50, ground = true, interactive = true, ...options } = defineProps<Props>();

const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const snow = shallowRef<SnowHandle>();

// 屬性改變或元件卸載時，會先跑 onWatcherCleanup
watchEffect(
  () => {
    if (!canvas.value) return;
    const handle = createSnow(canvas.value, { ...options, ground, interactive });
    snow.value = handle;
    onWatcherCleanup(() => handle.destroy());
  },
  { flush: 'post' },
);

defineExpose({
  /** 清掉所有積雪 */
  clear: () => snow.value?.clear(),
});
</script>

<template>
  <canvas
    ref="canvas"
    aria-hidden="true"
    :style="{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex }"
  />
</template>
