"""Render a transcript into downloadable formats."""

from __future__ import annotations

import io
import json
import re

FORMATS = {
    "txt": ("text/plain; charset=utf-8", "txt"),
    "md": ("text/markdown; charset=utf-8", "md"),
    "srt": ("application/x-subrip; charset=utf-8", "srt"),
    "vtt": ("text/vtt; charset=utf-8", "vtt"),
    "json": ("application/json; charset=utf-8", "json"),
    "docx": ("application/vnd.openxmlformats-officedocument.wordprocessingml.document", "docx"),
}

L = {
    "zh": {"speaker": "说话人 {n}", "duration": "时长", "languages": "语言", "source": "来源", "colon": "：",
           "lang": {"zh": "中文", "en": "English"}},
    "en": {"speaker": "Speaker {n}", "duration": "Duration", "languages": "Languages", "source": "Source", "colon": ": ",
           "lang": {"zh": "Chinese", "en": "English"}},
}
_CJK = re.compile(r"[　-〿一-鿿＀-￯]")


def ts(sec: float, sep: str = ".", hours: bool = False, ms: bool = False) -> str:
    sec = max(0.0, sec)
    h, rem = divmod(int(sec), 3600)
    m, s = divmod(rem, 60)
    base = f"{h:02d}:{m:02d}:{s:02d}" if (h or hours) else f"{m:02d}:{s:02d}"
    return f"{base}{sep}{int(round((sec % 1) * 1000)) % 1000:03d}" if ms else base


def join_text(parts: list[str]) -> str:
    out = ""
    for p in parts:
        p = p.strip()
        if not p:
            continue
        if out and not (_CJK.search(out[-1]) and _CJK.search(p[0])):
            out += " "
        out += p
    return out


def speaker_label(spk: str | None, names: dict, order: list[str], lang: str = "zh") -> str:
    if not spk:
        return ""
    if names.get(spk):
        return names[spk]
    return L[lang]["speaker"].format(n=order.index(spk) + 1) if spk in order else spk


def paragraphs(segments: list[dict], max_gap: float = 3.0, max_len: float = 120.0) -> list[dict]:
    """Merge consecutive segments of the same speaker into readable paragraphs."""
    paras: list[dict] = []
    for s in segments:
        p = paras[-1] if paras else None
        if (
            p
            and p["speaker"] == s.get("speaker")
            and s["start"] - p["end"] <= max_gap
            and s["end"] - p["start"] <= max_len
        ):
            p["end"] = s["end"]
            p["parts"].append(s["text"])
        else:
            paras.append({"speaker": s.get("speaker"), "start": s["start"], "end": s["end"], "parts": [s["text"]]})
    for p in paras:
        p["text"] = join_text(p.pop("parts"))
    return paras


def render(fmt: str, meta: dict, result: dict, timestamps: bool = True, lang: str = "zh") -> bytes:
    lang = lang if lang in L else "zh"
    tr = L[lang]
    segs = result["segments"]
    names = meta.get("speaker_names") or {}
    order = meta.get("speakers") or []
    label = lambda s: speaker_label(s, names, order, lang)  # noqa: E731

    if fmt == "json":
        data = {
            "title": meta["title"],
            "filename": meta["filename"],
            "duration": result.get("duration"),
            "languages": result.get("languages"),
            "speakers": {s: label(s) for s in order},
            "segments": [{**s, "speaker_name": label(s.get("speaker")) or None} for s in segs],
        }
        return json.dumps(data, ensure_ascii=False, indent=2).encode("utf-8")

    if fmt in ("srt", "vtt"):
        lines = ["WEBVTT", ""] if fmt == "vtt" else []
        for i, s in enumerate(segs, 1):
            sep = "," if fmt == "srt" else "."
            if fmt == "srt":
                lines.append(str(i))
            lines.append(f"{ts(s['start'], sep, True, True)} --> {ts(s['end'], sep, True, True)}")
            who = label(s.get("speaker"))
            lines.append(f"{who}: {s['text']}" if who else s["text"])
            lines.append("")
        return "\n".join(lines).encode("utf-8")

    paras = paragraphs(segs)

    if fmt == "txt":
        lines = []
        for p in paras:
            head = " ".join(x for x in [f"[{ts(p['start'])}]" if timestamps else "", label(p["speaker"])] if x)
            lines.append(f"{head}{tr['colon']}{p['text']}" if label(p["speaker"]) else (f"{head} {p['text']}" if head else p["text"]))
            lines.append("")
        return "\n".join(lines).encode("utf-8")

    if fmt == "md":
        lines = [f"# {meta['title']}", ""]
        info = [f"{tr['duration']} {ts(result.get('duration') or 0)}"]
        if result.get("languages"):
            info.append(f"{tr['languages']} " + " / ".join(tr["lang"].get(l, l) for l in result["languages"]))
        lines += [f"> {' · '.join(info)}", ""]
        for p in paras:
            who = label(p["speaker"])
            stamp = f" `{ts(p['start'])}`" if timestamps else ""
            if who or stamp:
                lines.append(f"**{who}**{stamp}" if who else stamp.strip())
                lines.append("")
            lines += [p["text"], ""]
        return "\n".join(lines).encode("utf-8")

    if fmt == "docx":
        from docx import Document
        from docx.oxml.ns import qn
        from docx.shared import Pt, RGBColor

        doc = Document()
        style = doc.styles["Normal"]
        style.font.name = "Calibri"
        style.font.size = Pt(11)
        style.element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")
        doc.add_heading(meta["title"], level=1)
        sub = doc.add_paragraph()
        r = sub.add_run(f"{tr['duration']} {ts(result.get('duration') or 0)}    {tr['source']} {meta['filename']}")
        r.font.color.rgb = RGBColor(0x88, 0x88, 0x88)
        r.font.size = Pt(9)
        for p in paras:
            who = label(p["speaker"])
            if who or timestamps:
                h = doc.add_paragraph()
                if who:
                    h.add_run(who).bold = True
                if timestamps:
                    t = h.add_run(("  " if who else "") + ts(p["start"]))
                    t.font.color.rgb = RGBColor(0x99, 0x99, 0x99)
                    t.font.size = Pt(9)
                h.paragraph_format.space_after = Pt(0)
            doc.add_paragraph(p["text"])
        buf = io.BytesIO()
        doc.save(buf)
        return buf.getvalue()

    raise ValueError(fmt)
