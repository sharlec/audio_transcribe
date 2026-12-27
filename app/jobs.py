"""Job store (one directory per job under DATA_DIR) and a single GPU worker thread."""

from __future__ import annotations

import json
import logging
import os
import queue
import shutil
import subprocess
import threading
import time
import traceback
import uuid
from pathlib import Path

log = logging.getLogger("jobs")

DATA_DIR = Path(os.getenv("DATA_DIR", Path(__file__).resolve().parent.parent / "data")) / "jobs"
DATA_DIR.mkdir(parents=True, exist_ok=True)

# Formats every mainstream browser can play natively; others get an m4a copy.
BROWSER_PLAYABLE = {".mp3", ".m4a", ".aac", ".wav", ".ogg", ".oga", ".opus", ".webm", ".flac", ".mp4"}

# Rough share of total runtime per stage, used for the overall progress bar.
STAGES = [("load", 0.04), ("vad", 0.04), ("detect", 0.07), ("transcribe", 0.55), ("align", 0.15), ("diarize", 0.15)]


def _now() -> float:
    return round(time.time(), 3)


def _write_json(path: Path, data) -> None:
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)


def probe_duration(path: Path) -> float | None:
    try:
        out = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
            capture_output=True, text=True, timeout=60,
        )
        return round(float(out.stdout.strip()), 2)
    except Exception:
        return None


class JobStore:
    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._meta: dict[str, dict] = {}
        self._queue: "queue.Queue[str]" = queue.Queue()
        for d in DATA_DIR.iterdir():
            mp = d / "meta.json"
            if mp.exists():
                try:
                    self._meta[d.name] = json.loads(mp.read_text(encoding="utf-8"))
                except Exception:
                    log.warning("Skipping unreadable job %s", d.name)
        # Jobs interrupted by a restart are queued again.
        for jid, m in sorted(self._meta.items(), key=lambda kv: kv[1]["created_at"]):
            if m["status"] in ("queued", "running"):
                self._update(jid, status="queued", stage="queued", progress=0.0, message="排队中")
                self._queue.put(jid)
        threading.Thread(target=self._worker, daemon=True, name="transcribe-worker").start()

    # ------------------------------------------------------------- accessors
    def dir(self, jid: str) -> Path:
        return DATA_DIR / jid

    def get(self, jid: str) -> dict | None:
        with self._lock:
            m = self._meta.get(jid)
            return dict(m) if m else None

    def list(self) -> list[dict]:
        with self._lock:
            jobs = [dict(m) for m in self._meta.values()]
        jobs.sort(key=lambda m: m["created_at"], reverse=True)
        for m in jobs:
            m["queue_position"] = self._queue_position(m["id"]) if m["status"] == "queued" else None
        return jobs

    def result(self, jid: str) -> dict | None:
        p = self.dir(jid) / "result.json"
        return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None

    def audio_path(self, jid: str) -> Path | None:
        m = self.get(jid)
        if not m:
            return None
        d = self.dir(jid)
        return d / (m.get("playback_file") or m["audio_file"])

    def _queue_position(self, jid: str) -> int | None:
        with self._queue.mutex:
            items = list(self._queue.queue)
        return items.index(jid) + 1 if jid in items else None

    # ------------------------------------------------------------- mutations
    def _update(self, jid: str, **fields) -> dict:
        with self._lock:
            m = self._meta[jid]
            m.update(fields, updated_at=_now())
            _write_json(self.dir(jid) / "meta.json", m)
            return dict(m)

    def create(self, filename: str, src: Path, options: dict) -> dict:
        jid = time.strftime("%Y%m%d-%H%M%S-") + uuid.uuid4().hex[:6]
        d = self.dir(jid)
        d.mkdir(parents=True)
        ext = Path(filename).suffix.lower() or ".bin"
        audio_file = "source" + ext
        shutil.move(str(src), d / audio_file)
        meta = {
            "id": jid,
            "title": Path(filename).stem,
            "filename": filename,
            "audio_file": audio_file,
            "playback_file": None,
            "size": (d / audio_file).stat().st_size,
            "duration": probe_duration(d / audio_file),
            "options": options,
            "status": "queued",
            "stage": "queued",
            "progress": 0.0,
            "message": "排队中",
            "error": None,
            "languages": None,
            "speakers": [],
            "speaker_names": {},
            "segment_count": 0,
            "created_at": _now(),
            "updated_at": _now(),
            "started_at": None,
            "finished_at": None,
        }
        with self._lock:
            self._meta[jid] = meta
            _write_json(d / "meta.json", meta)
        self._queue.put(jid)
        return dict(meta)

    def patch(self, jid: str, title: str | None = None, speaker_names: dict | None = None) -> dict:
        fields = {}
        if title is not None:
            fields["title"] = title.strip() or self.get(jid)["title"]
        if speaker_names is not None:
            fields["speaker_names"] = {k: v.strip() for k, v in speaker_names.items() if v and v.strip()}
        return self._update(jid, **fields)

    def delete(self, jid: str) -> bool:
        with self._lock:
            m = self._meta.get(jid)
            if not m or m["status"] == "running":
                return False
            del self._meta[jid]
        shutil.rmtree(self.dir(jid), ignore_errors=True)
        return True

    def retry(self, jid: str) -> dict:
        m = self._update(jid, status="queued", stage="queued", progress=0.0, message="排队中", error=None)
        self._queue.put(jid)
        return m

    # ---------------------------------------------------------------- worker
    def _progress_cb(self, jid: str):
        offsets, acc = {}, 0.0
        for name, share in STAGES:
            offsets[name] = (acc, share)
            acc += share
        last = [0.0]

        def cb(stage: str, frac: float, message: str):
            base, share = offsets.get(stage, (0.0, 0.0))
            overall = min(0.99, base + share * max(0.0, min(1.0, frac)))
            if stage != self._meta[jid].get("stage") or overall - last[0] >= 0.005:
                last[0] = overall
                self._update(jid, stage=stage, progress=round(overall, 4), message=message)

        return cb

    def _ensure_playback(self, jid: str) -> None:
        m = self.get(jid)
        src = self.dir(jid) / m["audio_file"]
        if src.suffix.lower() in BROWSER_PLAYABLE:
            return
        dst = self.dir(jid) / "playback.m4a"
        r = subprocess.run(
            ["ffmpeg", "-y", "-v", "error", "-i", str(src), "-vn", "-c:a", "aac", "-b:a", "96k", str(dst)],
            capture_output=True, text=True,
        )
        if r.returncode == 0:
            self._update(jid, playback_file=dst.name)

    def _worker(self) -> None:
        from .engine import engine

        while True:
            jid = self._queue.get()
            m = self.get(jid)
            if not m or m["status"] != "queued":
                continue
            self._update(jid, status="running", stage="load", progress=0.0, message="加载模型", started_at=_now())
            try:
                self._ensure_playback(jid)
                opts = m["options"]
                res = engine.transcribe(
                    str(self.dir(jid) / m["audio_file"]),
                    language=opts.get("language", "auto"),
                    diarize=opts.get("diarize", True),
                    min_speakers=opts.get("min_speakers"),
                    max_speakers=opts.get("max_speakers"),
                    progress=self._progress_cb(jid),
                )
                _write_json(self.dir(jid) / "result.json", res)
                speakers = list(dict.fromkeys(s["speaker"] for s in res["segments"] if s.get("speaker")))
                self._update(
                    jid,
                    status="done",
                    stage="done",
                    progress=1.0,
                    message="完成",
                    languages=res["languages"],
                    speakers=speakers,
                    segment_count=len(res["segments"]),
                    duration=m.get("duration") or res["duration"],
                    warnings=res.get("warnings", []),
                    finished_at=_now(),
                )
            except Exception as e:
                log.exception("Job %s failed", jid)
                self._update(
                    jid, status="error", message="失败", error=f"{type(e).__name__}: {e}",
                    traceback=traceback.format_exc()[-4000:], finished_at=_now(),
                )


store: JobStore | None = None


def get_store() -> JobStore:
    global store
    if store is None:
        store = JobStore()
    return store
