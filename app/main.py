from __future__ import annotations

import logging
import os
import shutil
import tempfile
from pathlib import Path
from urllib.parse import quote

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from . import export
from .jobs import DATA_DIR, get_store

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

STATIC = Path(__file__).parent / "static"
MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "2048"))

app = FastAPI(title="Audio Transcribe")


@app.on_event("startup")
def _startup() -> None:
    get_store()


def _job_or_404(jid: str) -> dict:
    m = get_store().get(jid)
    if not m:
        raise HTTPException(404, "任务不存在")
    return m


@app.get("/api/system")
def system():
    from . import engine as eng

    info = {"model": eng.MODEL_NAME, "device": eng.DEVICE, "languages": eng.CANDIDATE_LANGS, "gpu": None}
    try:
        import torch

        if torch.cuda.is_available():
            info["gpu"] = torch.cuda.get_device_name(0)
    except Exception:
        pass
    return info


@app.get("/api/jobs")
def list_jobs():
    return get_store().list()


@app.post("/api/jobs")
async def create_job(
    file: UploadFile = File(...),
    language: str = Form("auto"),
    diarize: bool = Form(True),
    min_speakers: int | None = Form(None),
    max_speakers: int | None = Form(None),
):
    if language not in ("auto", "zh", "en"):
        raise HTTPException(400, "language 只能是 auto / zh / en")
    tmp = tempfile.NamedTemporaryFile(delete=False, dir=DATA_DIR, suffix=".upload")
    size = 0
    try:
        while chunk := await file.read(1 << 20):
            size += len(chunk)
            if size > MAX_UPLOAD_MB << 20:
                raise HTTPException(413, f"文件超过 {MAX_UPLOAD_MB} MB")
            tmp.write(chunk)
        tmp.close()
        opts = {
            "language": language,
            "diarize": diarize,
            "min_speakers": min_speakers or None,
            "max_speakers": max_speakers or None,
        }
        return get_store().create(file.filename or "audio", Path(tmp.name), opts)
    finally:
        tmp.close()
        if os.path.exists(tmp.name):
            os.unlink(tmp.name)


@app.get("/api/jobs/{jid}")
def get_job(jid: str):
    m = _job_or_404(jid)
    if m["status"] == "done":
        m["result"] = get_store().result(jid)
    return m


class JobPatch(BaseModel):
    title: str | None = None
    speaker_names: dict[str, str] | None = None


@app.patch("/api/jobs/{jid}")
def patch_job(jid: str, body: JobPatch):
    _job_or_404(jid)
    return get_store().patch(jid, title=body.title, speaker_names=body.speaker_names)


@app.post("/api/jobs/{jid}/retry")
def retry_job(jid: str):
    m = _job_or_404(jid)
    if m["status"] != "error":
        raise HTTPException(400, "只有失败的任务可以重试")
    return get_store().retry(jid)


@app.delete("/api/jobs/{jid}")
def delete_job(jid: str):
    _job_or_404(jid)
    if not get_store().delete(jid):
        raise HTTPException(409, "任务正在运行，无法删除")
    return {"ok": True}


@app.get("/api/jobs/{jid}/audio")
def job_audio(jid: str):
    _job_or_404(jid)
    p = get_store().audio_path(jid)
    if not p or not p.exists():
        raise HTTPException(404)
    return FileResponse(p)


@app.get("/api/jobs/{jid}/export/{fmt}")
def export_job(jid: str, fmt: str, timestamps: bool = True, lang: str = "zh"):
    m = _job_or_404(jid)
    if fmt not in export.FORMATS:
        raise HTTPException(400, f"不支持的格式：{fmt}")
    res = get_store().result(jid)
    if not res:
        raise HTTPException(409, "转写尚未完成")
    mime, ext = export.FORMATS[fmt]
    body = export.render(fmt, m, res, timestamps=timestamps, lang=lang)
    name = quote(f"{m['title']}.{ext}")
    return Response(body, media_type=mime, headers={"Content-Disposition": f"attachment; filename*=UTF-8''{name}"})


@app.get("/")
def index():
    return FileResponse(STATIC / "index.html", headers={"Cache-Control": "no-cache"})


app.mount("/static", StaticFiles(directory=STATIC), name="static")
