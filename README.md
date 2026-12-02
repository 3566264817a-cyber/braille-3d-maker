<p align="center"><img src="./docs/assets/cover.jpg" alt="Braille3DMaker Cover" width="100%" /></p>

# 触见工坊 · Braille3DMaker

**用 ¥2 成本的桌面 3D 打印机，替代 ¥30,000 的盲文压纹机，让每一位视障学生都能用指尖“看见”数学、几何与科学之美。**

> **Open-Source WCAG 2.2 AAA Tactile STEM & Braille 3D Aid Generator** — 100% in-browser TypeScript mesh compiler following the international **Marburg Medium** spherical-dome Braille standard. Export watertight **Binary `.stl`**, dual-color **OPC `.3mf`**, and **spoken teaching walkthrough cards** in one click.

---

## 为什么做这个项目？（Why Braille3DMaker?）

在传统视障教育中，一台专业盲文图形压纹机（Tactile Graphics Embosser）往往售价 **¥20,000 – ¥40,000**，且压印在纸上的凸起容易在反复触摸后扁平磨损。对于中学数学函数、立体几何、高中化学晶体结构以及大学材料科学片晶结构，视障同学长期缺少清晰、立体、耐摸的教具。

**Braille3DMaker（触见工坊）** 把这一切带进了浏览器：
- **零成本门槛**：无需安装 CAD 软件，打开网页即可选模板或输入数学公式，10 秒导出可打印文件；
- **¥1.8 的公益成本**：一块 `130 × 95 mm` 教具仅耗材约 `14g PLA`（成本约 ¥1.5～¥2.2），普通家用桌面 FDM 3D 打印机 45 分钟即可打印完成；
- **兼顾全盲与低视力**：支持「哑光黑底板 + 2.0 mm 停顿换象牙白耗材」双色打印方案，触觉清晰且视觉高对比度防眩光。

---

## 核心特性（Key Features）

### 1. 严格遵循国际 Marburg Medium 圆顶盲文规范
- **点间距**：`2.5 mm` | **字胞中心距**：`6.0 mm` | **行距**：`10.0 mm`
- **圆润球顶凸点**：直径 `1.5 mm`、高度 `0.6 mm` 的光滑半球顶，长久摸读不扎手；
- **多体系支持**：内置英文 UEB 盲文、基础 Nemeth 数学盲文（`+ - = x y ^ 2 sin cos π ()`）与常用中文数学术语转写；
- **触觉方向切角**：右上角默认 `6.5 mm` 切角，全盲学生摸角即可一秒辨别教具正反方向。

### 2. 四大 STEM 触觉编译引擎 + 26 款免调参精选教具
- **📐 数学函数 (`function`)**：内置安全无 `eval` 数学表达式解析器（支持 `sin(x)`、`x^2 - 1`、`exp(-x^2)`、`cos(2*x)` 等），自动生成带坐标轴、刻度点、极值点与对比曲线的立体触觉板；
- **🔺 几何图形 (`geometry`)**：勾股定理、单位圆与正弦投影、黄金矩形、椭圆双焦点、圆周角、抛物线焦点；
- **💎 晶体与化学 (`crystal`)**：简单立方 SC、体心立方 BCC、面心立方 FCC、苯环共轭骨架、高分子链折叠片晶、金刚石 sp³、石墨烯、NaCl；
- **📊 触觉统计图 (`bar_chart`)**：自由增删数据柱条，实时调节指尖分辨沟槽间距。

### 3. 8mm 指尖触觉分辨力体检与一键自动重排
- 自动扫描盲文区域、凸起曲线、坐标轴与柱条之间的最小间隙；
- 凡发现 `< 2.5 mm` 易导致 8mm 指腹误触粘连的过窄沟槽，自动在 **3D X 光体检模式** 下用红光球与 Ø8mm 指尖参照环标出；
- 点击 **「✨ 一键自动拉宽间距（安全重排）」** 自动扩板或调整布局直至体检通过。

### 4. 电影级 3D 工作室预览与真正的 WCAG AAA 无障碍
- Three.js `RoomEnvironment` + `PMREMGenerator` 物理级光影，一键切换：**单色原样** / **黑白双色换料（含 Z=2.0mm 停顿层光环）** / **8mm 指尖体检 X 光**；
- 完整 `aria-label`、`aria-live="polite"` 读屏器自动播报（适配 NVDA / VoiceOver）、高对比度模式（黑底黄字 21:1）、大字号模式、全键盘焦点高亮；
- 内置 **Web Speech API 一键语音朗读当前教具摸图导览** + 语速调节；
- 支持中英文一键切换。

---

## 本地运行与测试（Local Development）

```bash
# 安装依赖
npm ci

# 启动开发服务器
npm run dev

# 类型检查 + Vitest 几何与盲文单元测试 + 生产构建
npm run typecheck && npm test && npm run build
```

---

## 单喷头双色打印建议（Single-Extruder Dual-Color Recipe）

1. 将导出的 **`.3mf`** 或 **`.stl`** 载入 Bambu Studio / PrusaSlicer / Cura，平放热床、无需支撑；
2. 层高推荐 **`0.20 mm`**，填充 `15%`；
3. 第 `1–10` 层（`0.0 – 2.0 mm`）使用 **哑光黑色 PLA** 打印底板；
4. 在切片软件中于 **第 11 层（`Z = 2.0 mm`）** 插入 **暂停 / 换料（M600）**，更换为 **象牙白 PLA** 继续打印凸起图形与盲文点。

---

## 开源协议（License）

本项目采用 [MIT License](./LICENSE) 开源。欢迎全球无障碍教育工作者、特教学校老师、创客与开发者自由使用、打印分享与贡献更多学科模板！


## 📸 界面预览

![双色触觉板](./docs/assets/demo-dual-color.png)

![8mm 指尖体检 X 光](./docs/assets/demo-xray-audit.png)
