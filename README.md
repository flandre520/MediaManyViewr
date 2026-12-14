# MediaManyViewr

<img src="src-tauri/icons/128x128.png" width="88" alt="MediaManyViewr 图标" align="right">

MediaManyViewr 是一款本地图片和视频浏览器。把文件夹拖进窗口，就能在同一个瀑布流里浏览子目录中的图片、动图和视频。卡片按原始宽高比排列，可同时预览多个视频。

## 下载与安装

打开 [GitHub Releases](https://github.com/flandre520/MediaManyViewr/releases/latest)，在 Assets 中选择 Windows x64 版本。

- **直接运行**：下载 `MediaManyViewr.exe`，双击启动。
- **安装到电脑**：下载文件名以 `-setup.exe` 结尾的安装包，按向导安装。

运行应用需要 Microsoft Edge WebView2 Runtime。

## 使用方法

1. 点击「选择文件夹」或将文件夹拖入窗口。首次体验可以打开仓库里的 [test-images](test-images)。
2. 用「全部类型 / 图片 / 视频」筛选内容，动图归入「图片」。可以同时按文件名搜索，再按名称、路径或大小排序。
3. 将鼠标悬停在视频上，可暂停、拖动进度、静音或调节单个视频的音量。点击画面可放大查看，并按筛选后的顺序翻页。
4. 点击「展开」可统一调节瀑布流音量、全部静音，或暂停和恢复预览。拖动顶部应用名称或路径区域可移动窗口。

视频默认静音循环播放。画面进入可视区域时开始加载，完全滚出后释放资源，重新进入时从头播放。打开大图查看器时，后台预览会停止。选择「全部暂停」后，新滚入的卡片也会保持暂停。

## 快捷键

应用窗口获得焦点时可使用以下快捷键。

| 快捷键 | 操作 |
| --- | --- |
| Alt + W / Alt + E | 瀑布流音量增加 / 减少 5 个百分点，范围为 0%～100% |
| Alt + A / Alt + S | 全部暂停 / 恢复可见视频的播放 |
| Ctrl + 滚轮 | 调整卡片大小 |
| Ctrl + 加号 / Ctrl + 减号 | 放大 / 缩小卡片 |
| Ctrl + 0 | 恢复 100% 大小 |
| ← / → | 在大图查看器中切换上一项 / 下一项。视频控件获得焦点时，方向键由播放器处理 |
| Esc | 关闭大图查看器或收起「展开」菜单 |

## 媒体格式

| 类型 | 扫描的扩展名 |
| --- | --- |
| 图片 | PNG、JPG、JPEG、GIF、WebP、BMP、SVG、AVIF、ICO |
| 视频 | MP4、M4V、WebM、MOV |

应用会识别 GIF、动态 WebP 和使用 .png 扩展名的 APNG。视频通过系统 WebView 解码，实际播放能力取决于文件里的音视频编码。Windows 上已用 H.264 的 MP4、M4V、MOV 样片和 VP9 的 WebM 样片验证播放。

## 从源码运行

项目使用 Tauri 2、Rust、TypeScript 和 Vite。Windows 开发环境需要 Node.js 与 npm、Rust 的 MSVC 工具链、Visual Studio C++ 生成工具、Windows SDK 和 WebView2。

```sh
git clone https://github.com/flandre520/MediaManyViewr.git
cd MediaManyViewr
npm ci
npm run tauri -- dev
```

文件夹扫描和窗口控制依赖 Tauri 桌面环境。使用上面的开发命令可同时启动 Vite 和桌面窗口。

### 验证和构建

| 命令 | 用途 |
| --- | --- |
| `npm run build` | 检查 TypeScript 类型并构建前端 |
| `cargo test --manifest-path src-tauri/Cargo.toml --lib` | 测试媒体分类与动图识别 |
| `npm run tauri -- build` | 构建桌面应用和安装包 |

默认 Windows 构建生成的可执行文件位于 `src-tauri/target/release/MediaManyViewr.exe`，安装包位于 `src-tauri/target/release/bundle/`。

## 代码导航

- [Rust 扫描入口](src-tauri/src/lib.rs) 负责递归遍历文件夹并授权访问本地资源。[媒体识别](src-tauri/src/media_info.rs) 负责扩展名分类和动图检测。
- [前端入口](src/main.ts) 连接窗口、文件夹选择、拖放和快捷键。
- [瀑布流](src/gallery.ts) 处理筛选、排序、布局以及可见视频的加载和释放。[预览控件](src/preview-controls.ts) 负责单个视频的进度和音量。
- [大图查看器](src/lightbox.ts) 负责混合媒体翻页、视频播放和文件定位。

## 许可证

[MIT](LICENSE)
