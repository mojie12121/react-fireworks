# 🎆 Fireworks · 烟花之夜

一个用 **React + Canvas** 手写的高质量烟花网站。点一下按钮，夜空就炸开了。

🔗 **在线体验**：https://mojie12121.github.io/react-fireworks/

> 全部特效都是自己写的 canvas 粒子引擎，**零特效依赖**（不引 tsparticles / fireworks-js），
> 页面里只有 React 本体。

## ✨ 玩法

| 操作 | 效果 |
| --- | --- |
| 点击「放烟花」/ 按 `空格` | 随机放一发，形状、配色、大小都随机 |
| 点击「齐射」/ 按 `F` | 十几发连发 |
| 点击「齐射 ×10」/ 按 `M` | 十倍火力：160 发分 11 波倾泻约 5 秒，铺满整片天空 |
| 点击画面任意位置 | 火箭从地面飞到你点的地方再炸开 |
| 点击「自动」 | 进入自动放烟花模式，循环不停 |
| 点击「音效」 | 打开 WebAudio 合成的呼啸声与爆炸声（默认静音） |

## 🎇 烟花种类

内置 10 种弹型，每次随机抽：

- **sphere / chrysanthemum** — 球形牡丹，密集射线带长拖尾
- **ring / doubleRing** — 单环、双色同心环
- **willow** — 金色垂柳，重力大、下坠感明显
- **palm** — 棕榈，少量粗壮射线
- **crossette** — 十字裂变，飞行中二次分裂成小环
- **heart** — 心形
- **star** — 五角星
- **crackle** — 雪片闪烁，尾段高频抖动闪烁

配色内置 10 套专业调色板（gold / crimson / ice / mint / violet / rose / amber / lime / silver / ocean），
30% 概率混用两套配色做出多色烟花。

## 🛠 技术要点

```
src/fireworks/engine.js   # 约 600 行的手写粒子引擎（无第三方库）
src/App.jsx               # React 外壳：按钮、HUD、指针交互
src/styles.css            # 毛玻璃 UI + 渐变夜空 + 星空
```

- **加色混合发光**：`globalCompositeOperation = 'lighter'` + 预渲染的径向渐变光斑贴图（按颜色缓存），
  比 `shadowBlur` 快一个数量级。
- **拖尾**：每帧用 `destination-out` 以低透明度擦除画布，历史帧自然衰减成长曝光拖尾；
  画布保持透明，底下的 CSS 夜空与星空依然可见。
- **运动模糊**：粒子从上一帧位置到当前位置画线段，高速粒子自带光轨。
- **性能**：粒子总量上限 5200（超级齐射期间临时提到 7600），负载超过 60% 自动降低后续爆炸的粒子预算；
  设备像素比上限 2；`dt` 上限 50ms 防止掉帧后瞬移。
- **音效**：WebAudio 现场合成——噪声带通过滤波模拟呼啸，低频正弦 + 噪声爆音模拟爆炸，不加载任何音频文件。
- **偏好适配**：`prefers-reduced-motion` 下关闭 UI 动画，移动端重排按钮布局。
- **UI**：液态玻璃按钮的视觉语言参考了 [Glisse](https://glisse.kelvinzhang.com/docs/components/button)——
  无色透明填充 + 1px 渐变描边高光（`mask-composite` 挖出的环）+ 斜向反光渐变，
  主操作与开关只靠玻璃透明度区分层级，图标统一为 1.6px 线性图标。

## 🚀 本地开发

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # 产物在 dist/
npm run preview  # 预览构建产物
```

## 📦 部署

已配置 GitHub Actions（`.github/workflows/deploy.yml`），推送到 `main` 自动构建并发布到 GitHub Pages。
`vite.config.js` 使用 `base: './'`，因此同时适用于 `用户名.github.io/repo/` 和根域名。

## 🎛 在控制台里玩

页面暴露了引擎实例，可以直接在 DevTools 里调用：

```js
__fireworks.launch()                                     // 随机一发
__fireworks.launch(700, 200, { shape: 'heart' })          // 指定位置 + 弹型
__fireworks.finale(20)                                    // 20 发齐射
__fireworks.megaFinale()                                  // 160 发超级齐射
__fireworks.burstAt(600, 300, { shape: 'star' })          // 直接炸开，不放火箭
__fireworks.auto = true                                   // 自动模式
__fireworks.setSound(true)                                // 开音效
```

## 📄 License

MIT
