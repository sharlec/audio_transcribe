# Audio Transcribe

A local web app for turning recordings into transcripts with [WhisperX](https://github.com/m-bain/whisperX). Drag in an audio or video file. The app transcribes it, works out which parts are Chinese and which are English, labels each speaker, and lets you read the transcript in the browser with synced playback or download it.

## Features

- **Chinese and English, including mixed recordings.** By default WhisperX detects the language once, from the first 30 seconds, and uses it for the whole file. In a mixed meeting that means English gets translated into Chinese or dropped. This app splits the speech into pieces of about 6 seconds, detects the language of each piece (choosing between zh and en), merges neighbouring pieces that share a language, and decodes and aligns each language on its own.
- **Speaker diarization.** Uses pyannote. You can rename speakers in the UI, and exported files use the new names.
- **Online view.** Clicking a sentence plays the audio from that point. During playback the current sentence is highlighted and the view follows it. The timeline is coloured by speaker. You can also search the transcript and change the playback speed.
- **Export.** Word (.docx), TXT, Markdown, SRT, WebVTT and JSON (with word-level timestamps). Including timestamps is optional.
- **Cleanup.** Collapses Whisper's repetition loops ("我需要出席，我需要出席，…") and converts traditional characters to simplified.
- **Task queue.** Upload several files at once and they are processed one at a time on the GPU. History is kept in `data/jobs/`, and jobs left unfinished when the server restarts are queued again.

## Quick start

```bash
uv venv -p 3.12 .venv
uv pip install -p .venv/bin/python -r requirements.txt
cp .env.example .env        # optional
./run.sh                    # http://localhost:8765
```

Requirements: `ffmpeg` and an NVIDIA GPU (8 GB is enough for `large-v3` with `BATCH_SIZE=8`). To run on CPU, set `DEVICE=cpu COMPUTE_TYPE=int8`.

Speaker diarization needs a HuggingFace token, and you have to accept the terms of [pyannote/speaker-diarization-community-1](https://huggingface.co/pyannote/speaker-diarization-community-1) first. Run `huggingface-cli login` once, or set `HF_TOKEN` in `.env`.

The first run downloads the Whisper, wav2vec2 alignment and pyannote models, about 5 GB in total.

## Command line

```bash
.venv/bin/python transcribe.py meeting.m4a --speakers 2 --formats txt,docx,srt
```

## Layout

```
app/
  engine.py     WhisperX pipeline: VAD → per-chunk language → decode → align → diarize
  jobs.py       job store (data/jobs/<id>/) + single GPU worker thread
  export.py     txt / md / srt / vtt / json / docx rendering
  textutil.py   repetition collapse, simplified Chinese
  main.py       FastAPI routes
  static/       front end (vanilla HTML/CSS/JS, no build step)
transcribe.py   CLI
```

## API

| Method | Path | |
|---|---|---|
| POST | `/api/jobs` | multipart: `file`, `language` (auto/zh/en), `diarize`, `min_speakers`, `max_speakers` |
| GET | `/api/jobs` | list jobs |
| GET | `/api/jobs/{id}` | job status, plus `result` once it is done |
| PATCH | `/api/jobs/{id}` | `{title, speaker_names}` |
| GET | `/api/jobs/{id}/export/{fmt}?timestamps=true` | download |
| GET | `/api/jobs/{id}/audio` | audio for playback |
| POST | `/api/jobs/{id}/retry` · DELETE `/api/jobs/{id}` | |
