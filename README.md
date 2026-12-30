# 光合作用 · Photosynthesis

**研究生《计算机视觉》课程期末作品** · 第一人称解谜游戏

黑暗里，八个光点围成一圈。试着用一笔把它们连起来，让机器人第一次睁开眼。随着视觉一点点恢复，你会看清这间正被植物占据的维修室，最后看见自己。

![维修室场景，藤蔓垂在圆窗前，机械臂旁的显示器仍亮着](src/game/room.jpg)

## 开始游戏

下载仓库并解压，在浏览器中打开 [docs/index.html](docs/index.html)。网页已内嵌场景图和脚本，可离线游玩，无需摄像头或安装依赖。

当前为八章可玩初稿。从《苏醒》开始，依次经历《边界》《明暗》《杂音》《萌芽》《流动》《重构》，最后抵达《新生》。修复完成后自动进入下一章。

- **绘制**：按住鼠标左键或用单指画一笔，松开完成。《边界》和《明暗》都可以直接在房间里画。《边界》留意阳光掠过玻璃的顺序；《明暗》看看水滴落下时，地上有什么在动、有什么没动。画对后，涟漪从实际松手处扩散，房间先显出轮廓，再恢复明暗。
- **探索**：滚轮或双指缩放；放大后按住右键拖动、双指平移或用方向键移动视野。全景下不能继续平移。按 `0` 恢复全景，按 `Esc` 重玩当前章节。
- **后续章节**：从《杂音》起，先点击或轻触房间里的线索，再沿原位置的残影绘制。《重构》需要切换三种视野，收齐三个片段后再绘制完整螺旋。

## 视觉是怎样恢复的

- **失焦与边缘**　八章用 Canvas 2D 处理同一张三维场景渲染图。图像先转为灰度，模糊程度决定可见的细节。第一章修复后，Sobel 算子分别计算水平和垂直方向的亮度变化，勾勒出物体轮廓。实现见 [edges.js](src/game/edges.js)。
- **笔迹与形状**　程序按照路径长度重新采样，对照预设形状检查覆盖范围、转角顺序和偏差。玩家可以从任意一端开始，轻微抖动也能被识别。实现见 [route.js](src/game/route.js) 和 [shapes.js](src/game/shapes.js)。
- **颜色与运动**　[vision.js](src/game/vision.js) 计算灰度、Gamma 和分色图层。[observe.js](src/game/observe.js) 用连续采样的平均值还原显示器信号。[motion.js](src/game/motion.js) 用色相筛选、帧差和连通区域追踪蝴蝶。复色使用原图已有的颜色，绘制目标是预设轮廓。
- **维修室**　独立的 [Three.js 场景原型](src/scene/) 用程序生成机械结构、植物与材质，并用 WebGL 渲染光影。连玩版沿用这间维修室的画面，实时三维原型可单独构建体验。

## 从源码构建

建议使用 Node.js 22 或更新版本，在仓库根目录运行。

```powershell
npm ci
```

```powershell
npm run build
```

| 入口 | 内容 |
| --- | --- |
| `docs/index.html` | 八章连玩版，适用于 GitHub Pages |
| `dist/awakening.html`、`dist/boundary.html` | 前两章的独立试玩页 |
| `dist/chapter-2.html` 至 `dist/chapter-7.html` | 后六章的独立试玩页 |
| `dist/scene.html` | 使用 WebGL 2 的实时三维原型 |

`src/game/` 和 `src/scene/` 分别存放关卡与三维场景源码。`scripts/` 负责生成离线网页。修改关卡后运行 `npm run build:game`，将更新后的 `docs/index.html` 与源码一起提交。只修改三维原型时可运行 `npm run build:scene`。

## 测试与发布

`tests/` 使用 Playwright Core 驱动本机浏览器。默认使用 Microsoft Edge，安装了 Google Chrome 的环境也可以将环境变量 `BROWSER_CHANNEL` 设为 `chrome`。以下命令会先重新构建，再检查八章离线连玩、手绘识别、视角保持、模拟触控、噪声衰减、复色、残影收集、擦镜结局和三维场景。

```powershell
npm test
```

使用 GitHub Pages 时，在仓库的 **Settings → Pages** 中选择 **Deploy from a branch**，分支选 `main`，目录选 `/docs`。网站只需该目录中的静态文件。
