# 光合作用 · Photosynthesis

**研究生《计算机视觉》课程期末作品** · 第一人称解谜游戏

你在一间被植物慢慢占据的维修室里醒来。镜头失焦，机械臂一动不动。闭上眼，刚才看到的光点还留在黑暗里。试着用一笔把它们连起来。

![维修室场景，藤蔓垂在圆窗前，机械臂旁的显示器仍亮着](src/game/room.jpg)

## 开始游戏

下载仓库并解压，在浏览器中打开 [docs/index.html](docs/index.html)。网页已内嵌场景图和脚本，可离线游玩，无需摄像头或安装依赖。

当前版本可连续体验序章《苏醒》和第一章《边界》。按住鼠标或手指画一笔，松开完成。进入《边界》后可拖动画面观察，用空格键或画面下方的眼睛按钮切换睁眼与闭眼。想再看一次线索，随时可以睁眼。

## 视觉是怎样恢复的

- **失焦与边缘**　两章用 Canvas 2D 处理同一张三维场景渲染图。图像先转为灰度，模糊程度决定可见的细节。第一章修复后，Sobel 算子分别计算水平和垂直方向的亮度变化，勾勒出物体轮廓。实现见 [edges.js](src/game/edges.js)。
- **笔迹与形状**　程序按照路径长度重新采样，对照预设形状检查覆盖范围、转角顺序和偏差。玩家可以从任意一端开始，轻微抖动也能被识别。实现见 [route.js](src/game/route.js)。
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
| `docs/index.html` | 序章与第一章连玩版，适用于 GitHub Pages |
| `dist/awakening.html`、`dist/boundary.html` | 两章各自的独立试玩页 |
| `dist/scene.html` | 使用 WebGL 2 的实时三维原型 |

`src/game/` 和 `src/scene/` 分别存放关卡与三维场景源码。`scripts/` 负责生成离线网页。修改关卡后运行 `npm run build:game`，将更新后的 `docs/index.html` 与源码一起提交。只修改三维原型时可运行 `npm run build:scene`。

## 测试与发布

`tests/` 使用 Playwright Core 驱动本机浏览器。默认使用 Microsoft Edge，安装了 Google Chrome 的环境也可以将环境变量 `BROWSER_CHANNEL` 设为 `chrome`。以下命令会先重新构建，再检查离线启动、手绘识别、视角保持、触屏交互及三维场景。

```powershell
npm test
```

使用 GitHub Pages 时，在仓库的 **Settings → Pages** 中选择 **Deploy from a branch**，分支选 `main`，目录选 `/docs`。网站只需该目录中的静态文件。
