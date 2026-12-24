import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

// 只用來編譯 Vue 元件，其他版本由 tsc / ngc 處理
export default defineConfig({
  plugins: [vue()],
  build: {
    outDir: 'dist/vue',
    emptyOutDir: false,
    minify: false,
    target: 'es2022',
    lib: { entry: 'src/vue/index.ts', formats: ['es'], fileName: () => 'index.js' },
    rollupOptions: {
      external: ['vue', '../core/snow-engine.js'],
      makeAbsoluteExternalsRelative: false,
    },
  },
});
