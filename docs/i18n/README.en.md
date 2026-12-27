<div align="center">

<img src="../assets/logo.svg" width="80" alt="logo" />

<h1>Transcribe Studio</h1>

<p>A self-hosted speech transcription tool built on WhisperX. It handles Chinese, English, and mixed Chinese–English speech.</p>

![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white)
![WhisperX](https://img.shields.io/badge/WhisperX-large--v3-E8633A?style=for-the-badge&logo=openai&logoColor=white)
![CUDA](https://img.shields.io/badge/CUDA-GPU-76B900?style=for-the-badge&logo=nvidia&logoColor=white)

[简体中文](../../README.md) · **English**

</div>

## Screenshots

<table>
<tr>
<td width="50%"><p align="center"><strong>Upload</strong></p><img src="../assets/home.png" alt="Upload page" /></td>
<td width="50%"><p align="center"><strong>Transcript with audio playback</strong></p><img src="../assets/transcript.png" alt="Transcript view" /></td>
</tr>
<tr>
<td width="50%"><p align="center"><strong>Processing status</strong></p><img src="../assets/progress.png" alt="Processing status" /></td>
<td width="50%"><p align="center"><strong>Dark mode and export</strong></p><img src="../assets/transcript-dark.png" alt="Dark mode and export" /></td>
</tr>
</table>

## Features

- **Language identification**: Detects the language (Chinese or English) for each speech segment of about 6 s. Code-switched recordings are transcribed in the languages that were actually spoken.
- **Speaker diarization**: Labels speakers using pyannote. Speakers can be renamed, and exports use the updated names.
- **Transcript viewer**: Text is aligned to the audio timeline. Click a sentence to play from that point; the current sentence is highlighted during playback. Full-text search is available.
- **Export formats**: DOCX, TXT, Markdown, SRT, WebVTT, and JSON (with word-level timestamps).
- **Local deployment**: All inference runs on a local GPU; no cloud services are required.

## Installation

Requirements:

- Python 3.12
- ffmpeg
- NVIDIA GPU with at least 8 GB of VRAM (for `large-v3` with `BATCH_SIZE=8`)

```bash
git clone git@github.com:sharlec/audio_transcribe.git && cd audio_transcribe
uv venv -p 3.12 .venv
uv pip install -p .venv/bin/python -r requirements.txt
./run.sh        # serves http://localhost:8765 by default
```

Speaker diarization uses [pyannote/speaker-diarization-community-1](https://huggingface.co/pyannote/speaker-diarization-community-1) from HuggingFace. Before first use, accept the model terms on that page and provide an access token, either with `huggingface-cli login` or the `HF_TOKEN` environment variable. The first run downloads about 5 GB of model files.

## Usage

1. **Upload**: Open `http://localhost:8765`, then drag audio or video files onto the page or click to select them. You can upload several files at once; jobs are queued and processed in order.
2. **Options** (set before uploading):
   - **Language**: `Auto` (Chinese, English, or mixed), `中文`, or `English`.
   - **Speaker diarization**: On or off. If you know the number of speakers, specifying it improves accuracy.
3. **Processing**: The progress page shows the current stage and percentage complete. Leaving the page does not interrupt processing, and every job is listed in the sidebar history.
4. **Review**: Click a sentence to play from that point. Click a speaker name to rename it.
5. **Export**: Click `Download` and choose a format. The menu also controls whether text formats include timestamps.

**UI language**: Use the `中 / EN` switch in the bottom-left corner. The default is Chinese. Labels in exported files (for example "说话人 1" or "Speaker 1") follow the UI language.

**Keyboard shortcuts** (transcript page):

| Key | Action |
|---|---|
| `Space` | Play / pause |
| `←` / `→` | Seek back / forward 5 s |
| `Enter` (in the search box) | Go to the next match |

**Command line**:

```bash
.venv/bin/python transcribe.py meeting.m4a --speakers 2 --formats txt,docx
```

Optional settings such as model, device, and port are listed in [`.env.example`](../../.env.example).

## Known Issues

- Long Chinese recordings take a long time to transcribe. See [#1](https://github.com/sharlec/audio_transcribe/issues/1).
- A running job cannot be cancelled yet.
