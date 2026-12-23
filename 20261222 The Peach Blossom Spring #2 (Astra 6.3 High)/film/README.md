# 桃花源记 · 一镜到底

电影版以渔人初遇桃花源为范围，长 96 秒。影片包含 2,304 帧，分辨率 1920 × 1080，24 fps。影片在村口结束，未演出留宿及寻路的后半篇。村民以静态图像呈现。保留的旧版 Three.js 互动作品有独立的内容与时长。

## 观看

上一级目录的「桃花源记 · 电影与制作手记.html」可单独复制，浏览器离线打开即可。它内嵌压缩版影片、原文字幕、制作手记和可导出的工程包。上一级的「桃花源记 · 一镜到底.mp4」为高码率版本，含可选简体中文软字幕。建议使用支持 H.264 / AAC 的播放器。

## 在 film 目录或解压后的工程目录重建

使用 Python 3.11 或更新版本、支持 OpenGL 3.3 的显卡和已加入 PATH 的 FFmpeg / FFprobe。首次安装依赖需要联网。完整重建会在上一级目录写入同名成片，建议先复制工程到空目录。

```
python -m pip install -r requirements.txt
python render.py -w 1024 --samples 2 --frames 5 15 34 46 57 72 89
python render.py -w 1920 --samples 12 --movie work/picture.mp4
python mix.py
python master.py
python publish.py
```

- scene.py 包含镜头曲线与场景。单位为米，Y 轴向上，Z 轴沿溪流前进。修改 scene.py 自动重建几何缓存；更换素材尺寸后也需重新生成 work/world.npz。
- render.py 与 GLSL 文件完成阴影、反射、体积散射、景深、调色与时间采样。渲染缓存和试片位于 work，发布文件不需要这个目录。
- assets 内的 PNG 由内置 ImageGen 生成。远山背景、桃树、竹林、房舍及人像按景深排列，与三维的山洞、地面、木舟、花枝、栏杆和粒子结合。生成提示见 art-direction.md。
- 配乐与三组立体声环境录音由 Sound 生成。mix.py 只剪辑、混合既有录音。
- text.json 包含章节和原文选句。master.py 生成 MP4 及网页压缩版，publish.py 将影片和重建资料嵌入 book.html 模板，输出独立文件。

