# snow-effect

下雪、積雪、滑鼠撥雪效果，提供 Angular 與 React 元件。純 Canvas 2D，沒有執行期相依套件。

- 雪花落在指定元素的上緣會慢慢堆高，滑鼠掃過會撥開
- 不會擋住點擊
- 系統開啟「減少動態效果」時自動停用

## 安裝

```bash
npm install github:ENPeiii/snow-effect
```

需要 Angular 22 以上，或 React 18 以上。

## Angular

```ts
import { SnowEffect } from '@enpeiii/snow-effect/angular';

@Component({
  selector: 'app-root',
  imports: [SnowEffect],
  template: `
    <app-snow-effect surfaceSelector=".snow-surface" avoidSelector="h1, button" />
    <div class="snow-surface">這張卡片會積雪</div>
  `,
})
export class App {}
```

## React

```tsx
import { SnowEffect } from '@enpeiii/snow-effect/react';

export default function App() {
  return (
    <>
      <SnowEffect surfaceSelector=".snow-surface" avoidSelector="h1, button" />
      <div className="snow-surface">這張卡片會積雪</div>
    </>
  );
}
```

整個畫面只要放一個 `SnowEffect`，它會搜尋整個頁面。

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
npm run build
```

其他專案是直接從 GitHub 安裝 `dist`，所以改完 `src` 要重新 build，並把 `dist` 一起提交。

`demo/index.html` 可以直接用瀏覽器打開看效果。
