# 🎆 Fireworks · 烟花之夜

一个用 **React + Canvas** 手写的烟花互动网站，所有特效均由自研粒子引擎实现，零特效依赖。

🔗 **在线体验**：https://mojie12121.github.io/react-fireworks/

## ✨ 玩法

| 操作 | 效果 |
| --- | --- |
| 点击「放烟花」/ 按 `空格` | 随机放一发 |
| 点击「齐射」/ 按 `F` | 连发 16 发 |
| 点击「齐射 ×10」/ 按 `M` | 160 发分 11 波倾泻约 5 秒 |
| 点击画面任意位置 | 火箭从地面飞到点击处炸开 |
| 点击「自动」 | 自动循环放烟花 |
| 点击「音效」 | WebAudio 合成呼啸声与爆炸声（默认静音） |

## 🎇 特性

- 12 种弹型：sphere、chrysanthemum、ring、doubleRing、willow、kamuro、palm、crossette、heart、star、crackle、saturn
- 12 套调色板，30% 概率双色混搭
- Canvas 加色混合发光、长曝光拖尾、白热核心过渡与运动模糊
- 液态玻璃 UI、移动端响应式布局、`prefers-reduced-motion` 适配

## 🚀 本地开发

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # 产物在 dist/
npm run preview  # 预览构建产物
```

推送到 `main` 会通过 GitHub Actions 自动部署到 GitHub Pages（`base: './'`，适配项目子路径）。

## 🎛 控制台

页面暴露 `window.__fireworks`：

```js
__fireworks.launch(700, 200, { shape: 'heart' })
__fireworks.finale(20)
__fireworks.megaFinale()
__fireworks.setSound(true)
```

## 📄 License

MIT
