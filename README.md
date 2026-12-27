<div align="center">

<img src="docs/assets/logo.svg" width="80" alt="logo" />

<h1>Transcribe Studio</h1>

<p><strong>拖入录音，拿回稿子。中文、英文、中英混说都行。</strong></p>

![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white)
![WhisperX](https://img.shields.io/badge/WhisperX-large--v3-E8633A?style=for-the-badge&logo=openai&logoColor=white)
![CUDA](https://img.shields.io/badge/CUDA-GPU-76B900?style=for-the-badge&logo=nvidia&logoColor=white)

**简体中文** · [English](docs/i18n/README.en.md)

</div>

## 截图

<table>
<tr>
<td width="50%"><p align="center"><strong>拖进来就开始</strong></p><img src="docs/assets/home.png" alt="上传页" /></td>
<td width="50%"><p align="center"><strong>边听边看，逐句高亮</strong></p><img src="docs/assets/transcript.png" alt="稿子页" /></td>
</tr>
<tr>
<td width="50%"><p align="center"><strong>实时进度</strong></p><img src="docs/assets/progress.png" alt="进度" /></td>
<td width="50%"><p align="center"><strong>深色模式与导出</strong></p><img src="docs/assets/transcript-dark.png" alt="深色模式" /></td>
</tr>
</table>

## 功能

- **中文 / 英文 / 中英混说**：每段约 6 秒的语音单独判断语言，中英来回切换的会议两种语言都能保留。
- **区分说话人**：自动识别不同的说话人，名字可以改，导出的文件会用新名字。
- **在线查看**：点任意一句就从那里开始播放，播放时当前句子会高亮，也可以搜索稿子内容。
- **下载**：Word、TXT、Markdown、SRT、VTT、JSON。
- **本地运行**：全部在自己的 GPU 上跑，不调用任何云端 API。

## 安装

需要 Python 3.12、`ffmpeg` 和一块 NVIDIA 显卡（8 GB 显存就够）。

```bash
git clone git@github.com:sharlec/audio_transcribe.git && cd audio_transcribe
uv venv -p 3.12 .venv
uv pip install -p .venv/bin/python -r requirements.txt
./run.sh        # 打开 http://localhost:8765
```

区分说话人需要 HuggingFace token：先在 [pyannote/speaker-diarization-community-1](https://huggingface.co/pyannote/speaker-diarization-community-1) 页面同意使用条款，然后运行一次 `huggingface-cli login`。第一次运行会下载约 5 GB 的模型。

## 使用指南

1. **上传**：打开 `http://localhost:8765`，把一个或多个音频 / 视频文件拖进页面。
2. **选择选项**（在上传之前设置）：
   - **语言**：选「自动识别」可以处理中文、英文和中英混说；如果已经知道是哪种语言，直接选「中文」或「English」。
   - **区分说话人**：可以开或关。知道有几个人说话的话，把人数设上，结果会更准。
3. **等待**：进度页会显示当前进行到哪一步。可以离开这个页面，所有任务都保存在左侧的历史记录里。
4. **查看和修改**：点任意一句可以听原声；点说话人名字（比如「说话人 1」）可以改名。
5. **下载**：点「下载」，选一种格式。菜单底部的开关控制稿子里带不带时间戳。

界面语言：左下角的「中 / EN」按钮可以切换中英文界面，默认中文。导出的稿子会跟随界面语言（比如「说话人 1」/「Speaker 1」）。

稿子页的快捷键：`空格` 播放 / 暂停，`←` / `→` 后退 / 前进 5 秒，搜索框里按 `Enter` 跳到下一个匹配。

不用界面、直接走命令行：

```bash
.venv/bin/python transcribe.py meeting.m4a --speakers 2 --formats txt,docx
```

其他可选设置（模型、GPU、端口）见 [`.env.example`](.env.example)。

## 已知问题

- 长中文录音转写比较慢（[#1](https://github.com/sharlec/audio_transcribe/issues/1)）。
- 还没有取消按钮，要停止正在运行的任务只能停掉服务。
