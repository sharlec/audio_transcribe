<div align="center">

<img src="docs/assets/logo.svg" width="80" alt="logo" />

<h1>Transcribe Studio</h1>

<p>基于 WhisperX 的本地语音转写工具，支持中文、英文及中英混合语音。</p>

![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white)
![WhisperX](https://img.shields.io/badge/WhisperX-large--v3-E8633A?style=for-the-badge&logo=openai&logoColor=white)
![CUDA](https://img.shields.io/badge/CUDA-GPU-76B900?style=for-the-badge&logo=nvidia&logoColor=white)

**简体中文** · [English](docs/i18n/README.en.md)

</div>

## 截图

<table>
<tr>
<td width="50%"><p align="center"><strong>上传页面</strong></p><img src="docs/assets/home.png" alt="上传页面" /></td>
<td width="50%"><p align="center"><strong>转写结果与音频回放</strong></p><img src="docs/assets/transcript.png" alt="转写结果" /></td>
</tr>
<tr>
<td width="50%"><p align="center"><strong>处理进度</strong></p><img src="docs/assets/progress.png" alt="处理进度" /></td>
<td width="50%"><p align="center"><strong>深色模式与导出</strong></p><img src="docs/assets/transcript-dark.png" alt="深色模式与导出" /></td>
</tr>
</table>

## 功能

- **多语言识别**：以约 6 秒的语音片段为单位检测语言（中文 / 英文），中英混合的录音按原语言分别转写。
- **说话人分离**：基于 pyannote 标注说话人，支持重命名，导出文件使用修改后的名称。
- **在线查看**：转写文本与音频时间轴对齐，支持点击句子定位播放、播放时高亮当前句、全文搜索。
- **导出格式**：DOCX、TXT、Markdown、SRT、WebVTT、JSON（含逐词时间戳）。
- **本地部署**：所有推理在本地 GPU 完成，不依赖云端服务。

## 安装

环境要求：

- Python 3.12
- ffmpeg
- NVIDIA GPU，显存 ≥ 8 GB（`large-v3`，`BATCH_SIZE=8`）

```bash
git clone git@github.com:sharlec/audio_transcribe.git && cd audio_transcribe
uv venv -p 3.12 .venv
uv pip install -p .venv/bin/python -r requirements.txt
./run.sh        # 默认地址 http://localhost:8765
```

说话人分离依赖 HuggingFace 上的 [pyannote/speaker-diarization-community-1](https://huggingface.co/pyannote/speaker-diarization-community-1)。使用前需在该页面接受使用条款，并通过 `huggingface-cli login` 或环境变量 `HF_TOKEN` 配置访问令牌。首次运行时会下载模型文件，约 5 GB。

## 使用说明

1. **上传**：访问 `http://localhost:8765`，将音频或视频文件拖入页面，或点击选择文件。支持多文件上传，任务按顺序排队处理。
2. **参数设置**（上传前）：
   - **语言**：`自动识别`（中文、英文及混合语音）、`中文` 或 `English`。
   - **说话人分离**：可开启或关闭；已知说话人数时指定人数可提高准确率。
3. **处理**：进度页显示当前阶段及完成比例。离开页面不影响处理，任务记录保存在左侧历史列表中。
4. **校对**：点击句子可从该位置播放；点击说话人名称可修改。
5. **导出**：点击 `下载` 并选择格式；可在菜单中设置文本格式是否包含时间戳。

**界面语言**：左下角 `中 / EN` 按钮切换界面语言，默认中文。导出文件中的标签（如“说话人 1” / “Speaker 1”）与界面语言一致。

**快捷键**（转写结果页）：

| 按键 | 功能 |
|---|---|
| `Space` | 播放 / 暂停 |
| `←` / `→` | 后退 / 前进 5 秒 |
| `Enter`（搜索框内） | 跳转到下一个匹配 |

**命令行**：

```bash
.venv/bin/python transcribe.py meeting.m4a --speakers 2 --formats txt,docx
```

模型、设备、端口等可选配置见 [`.env.example`](.env.example)。

## 已知问题

- 长时中文音频转写耗时偏长，详见 [#1](https://github.com/sharlec/audio_transcribe/issues/1)。
- 暂不支持取消正在运行的任务。
