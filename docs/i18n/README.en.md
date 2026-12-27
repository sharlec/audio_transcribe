<div align="center">

<img src="../assets/logo.svg" width="80" alt="logo" />

<h1>Transcribe Studio</h1>

<p><strong>Drop in a recording, get back a transcript. Chinese, English, or both.</strong></p>

![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white)
![WhisperX](https://img.shields.io/badge/WhisperX-large--v3-E8633A?style=for-the-badge&logo=openai&logoColor=white)
![CUDA](https://img.shields.io/badge/CUDA-GPU-76B900?style=for-the-badge&logo=nvidia&logoColor=white)

[简体中文](../../README.md) · **English**

</div>

## Screenshots

<table>
<tr>
<td width="50%"><p align="center"><strong>Drag &amp; drop to start</strong></p><img src="../assets/home.png" alt="Upload page" /></td>
<td width="50%"><p align="center"><strong>Read along with synced playback</strong></p><img src="../assets/transcript.png" alt="Transcript view" /></td>
</tr>
<tr>
<td width="50%"><p align="center"><strong>Live progress</strong></p><img src="../assets/progress.png" alt="Progress view" /></td>
<td width="50%"><p align="center"><strong>Dark mode &amp; export</strong></p><img src="../assets/transcript-dark.png" alt="Dark mode with export menu" /></td>
</tr>
</table>

## Features

- **Chinese / English / mixed.** The language is detected for every ~6 s piece of speech, so meetings that switch between 中文 and English keep both languages.
- **Speaker labels.** Speakers are identified automatically, and you can rename them. Exported files use the new names.
- **Online view.** Click a sentence to play from that point. The current sentence is highlighted during playback. You can also search the transcript.
- **Downloads.** Word, TXT, Markdown, SRT, VTT and JSON.
- **Runs locally.** Everything runs on your own GPU. No cloud API is used.

## Installation

You need Python 3.12, `ffmpeg`, and an NVIDIA GPU (8 GB is enough).

```bash
git clone git@github.com:sharlec/audio_transcribe.git && cd audio_transcribe
uv venv -p 3.12 .venv
uv pip install -p .venv/bin/python -r requirements.txt
./run.sh        # open http://localhost:8765
```

Speaker labels need a HuggingFace token. Accept the terms of [pyannote/speaker-diarization-community-1](https://huggingface.co/pyannote/speaker-diarization-community-1), then run `huggingface-cli login` once. The first job downloads about 5 GB of models.

## How to Use

1. **Upload.** Open `http://localhost:8765` and drag one or more audio or video files onto the page.
2. **Choose options** (before uploading):
   - **Language**: *Auto* handles Chinese, English, and mixed recordings. Pick 中文 or English if you already know the language.
   - **Speakers**: turn speaker labels on or off. If you know how many people are speaking, set the number. This improves accuracy.
3. **Wait.** The progress page shows each stage. You can leave the page; every job stays in the sidebar history.
4. **Read and fix.** Click any sentence to hear it. Click a speaker's name (for example "说话人 1") to rename them.
5. **Download.** Click **Download** and pick a format. Use the switch at the bottom of the menu to include or leave out timestamps.

UI language: use the 中 / EN switch in the bottom-left corner. The default is Chinese. Exports follow the UI language (for example "说话人 1" or "Speaker 1").

Shortcuts on the transcript page: `Space` play/pause, `←` / `→` skip back/forward 5 s, `Enter` in the search box jumps to the next match.

Command line, without the UI:

```bash
.venv/bin/python transcribe.py meeting.m4a --speakers 2 --formats txt,docx
```

Optional settings (model, GPU, port) are listed in [`.env.example`](../../.env.example).

## Known Issues

- Long Chinese recordings are slow to transcribe ([#1](https://github.com/sharlec/audio_transcribe/issues/1)).
- There is no cancel button yet. To stop a running job, stop the server.
