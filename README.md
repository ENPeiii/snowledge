# snowledge

下雪、積雪、滑鼠撥雪效果，提供 Angular、React、Vue 元件與 Web Component。純 Canvas 2D，沒有執行期相依套件。

**[線上展示](https://enpeiii.github.io/snowledge/)**

- 雪花落在指定元素的上緣會慢慢堆高，滑鼠掃過會撥開
- 不會擋住點擊
- 系統開啟「減少動態效果」時自動停用

## 安裝

```bash
npm install @enpeiii/snowledge
```

| 引入路徑 | 需要 |
|---|---|
| `@enpeiii/snowledge/angular` | Angular 22 以上 |
| `@enpeiii/snowledge/react` | React 18 以上 |
| `@enpeiii/snowledge/vue` | Vue 3.5 以上 |
| `@enpeiii/snowledge/element` | 不需要框架 |

## Angular

```ts
import { SnowLedge } from '@enpeiii/snowledge/angular';

@Component({
  selector: 'app-root',
  imports: [SnowLedge],
  template: `
    <snow-ledge surfaceSelector=".snow-surface" avoidSelector="h1, button" />
    <div class="snow-surface">這張卡片會積雪</div>
  `,
})
export class App {}
```

## React

```tsx
import { SnowLedge } from '@enpeiii/snowledge/react';

export default function App() {
  return (
    <>
      <SnowLedge surfaceSelector=".snow-surface" avoidSelector="h1, button" />
      <div className="snow-surface">這張卡片會積雪</div>
    </>
  );
}
```

## Vue

```vue
<script setup lang="ts">
import { SnowLedge } from '@enpeiii/snowledge/vue';
</script>

<template>
  <SnowLedge surface-selector=".snow-surface" avoid-selector="h1, button" />
  <div class="snow-surface">這張卡片會積雪</div>
</template>
```

## Web Component

import 之後就會註冊 `<snow-ledge>` 標籤：

```ts
import '@enpeiii/snowledge/element';
```

```html
<snow-ledge surface-selector=".snow-surface" avoid-selector="h1, button"></snow-ledge>
<div class="snow-surface">這張卡片會積雪</div>
```

沒有打包工具的純 HTML 頁面，可以直接從 CDN 載入：

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@enpeiii/snowledge/dist/element/index.js"></script>
```

屬性一律用 kebab-case，要關掉的布林值寫成 `ground="false"`。改屬性會自動套用。

整個畫面只要放一個 `SnowLedge`，它會搜尋整個頁面。Web Component 內部（shadow DOM）的元素搜尋不到。

## 讓下層元素也積雪

雪花預設會積在最先碰到的元素上，正下方的元素就接不到雪。設定 `passThrough` 讓一部分雪花穿過去：

```html
<snow-ledge surface-selector=".snow-surface" pass-through="0.5"></snow-ledge>
```

每碰到一個元素就重新決定一次，所以 `0.5` 代表最上層接到一半，第二層再接到剩下的一半。穿過所有元素的雪花會落在視窗底部。

## 清掉積雪

呼叫 `clear()`：Angular 用 `viewChild`、Vue 用 template ref 取得元件後呼叫，Web Component 直接在元素上呼叫。React 版沒有這個方法。

## 屬性

| 屬性 | 預設 | 說明 |
|---|---|---|
| `surfaceSelector` | 無 | 會積雪的元素（CSS selector） |
| `avoidSelector` | 無 | 飄雪不要蓋到的元素 |
| `pauseSelector` | 無 | 頁面上有這個元素時停雪 |
| `count` | `120` | 雪花數量 |
| `color` | `#e9e9e8` | 雪的顏色 |
| `flakeColor` | 同 `color` | 飄落雪花的顏色 |
| `ground` | `true` | 視窗底部是否積雪 |
| `groundDepth` | 同 `maxDepth` | 視窗底部的積雪上限（px） |
| `maxDepth` | `64` | 積雪高度上限（px） |
| `initialDepth` | `0` | 一開始的積雪高度（px） |
| `growth` | `0.8` | 積雪速度，越大越快 |
| `passThrough` | `0` | 雪花穿過元素、落到下層的機率（0 到 1） |
| `fps` | `30` | 每秒最多幾幀 |
| `interactive` | `true` | 滑鼠掃過是否撥雪 |
| `brushRadius` | `24` | 撥雪範圍半徑（px） |
| `zIndex` | `50` | 圖層順序 |

個別元素的積雪高度用 CSS 變數指定：

```css
.search-box { --snow-depth: 12px; }
```

## 開發

```bash
npm install
npm run compile
```

改完 `src` 要重新執行 `npm run compile`，並把 `dist` 一起提交。

展示頁在 `demo/index.html`，推到 `main` 後會由 GitHub Actions 自動部署。在本機看的話，它會讀取 `dist`，要用本機伺服器開，直接點兩下檔案不會下雪：

```bash
npx serve .
```

然後打開 `http://localhost:3000/demo/`。

編譯指令刻意不叫 `build`：npm 從 git 安裝時，看到 `build` 會把所有開發工具一起裝進來。

### 發布新版

1. 執行 `npm version minor`（小修正用 `patch`），再執行 `git push --follow-tags`
2. 在 GitHub 用那個 tag 建立 Release，GitHub Actions 會自動發布到 npm

## 致謝

外觀靈感來自 Claude 首頁的下雪效果，程式碼是獨立實作的。

## 授權

[MIT](LICENSE)
