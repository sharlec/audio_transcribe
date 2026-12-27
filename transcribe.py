"""Command-line transcription without the web UI.

    .venv/bin/python transcribe.py meeting.m4a [more files...] --speakers 2 --formats txt,docx
"""

import argparse
import json
import logging
from pathlib import Path

from app import export
from app.engine import engine


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("files", nargs="+", type=Path)
    ap.add_argument("--language", default="auto", choices=["auto", "zh", "en"])
    ap.add_argument("--no-diarize", action="store_true")
    ap.add_argument("--speakers", type=int, help="exact number of speakers, if known")
    ap.add_argument("--formats", default="txt,json", help=f"comma separated: {','.join(export.FORMATS)}")
    ap.add_argument("--no-timestamps", action="store_true")
    args = ap.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s: %(message)s")

    for f in args.files:
        print(f"\n=== {f}")
        res = engine.transcribe(
            str(f),
            language=args.language,
            diarize=not args.no_diarize,
            min_speakers=args.speakers,
            max_speakers=args.speakers,
            progress=lambda stage, frac, msg: print(f"  {msg} {frac:.0%}", end="\r", flush=True),
        )
        speakers = list(dict.fromkeys(s["speaker"] for s in res["segments"] if s.get("speaker")))
        meta = {"title": f.stem, "filename": f.name, "speakers": speakers, "speaker_names": {}}
        for fmt in args.formats.split(","):
            out = f.with_suffix("." + export.FORMATS[fmt.strip()][1])
            out.write_bytes(export.render(fmt.strip(), meta, res, timestamps=not args.no_timestamps))
            print(f"\n  -> {out}")
        print("  languages:", json.dumps(res["languages"]), " warnings:", res["warnings"])


if __name__ == "__main__":
    main()
