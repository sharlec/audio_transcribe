"""WhisperX transcription engine.

Pipeline: VAD chunking -> per-chunk language detection (zh/en) -> batched
Whisper decoding grouped by language -> wav2vec2 alignment per language ->
pyannote speaker diarization.

Detecting the language per chunk (instead of once on the first 30 s, which is
what whisperx does by default) keeps English parts of a Chinese meeting in
English and vice versa.
"""

from __future__ import annotations

import gc
import logging
import os
import threading
from collections import Counter
from dataclasses import replace
from typing import Callable

import numpy as np

from .textutil import clean_text, to_simplified

log = logging.getLogger("engine")

SAMPLE_RATE = 16000

MODEL_NAME = os.getenv("WHISPER_MODEL", "large-v3")
DEVICE = os.getenv("DEVICE", "cuda")
COMPUTE_TYPE = os.getenv("COMPUTE_TYPE", "float16")
BATCH_SIZE = int(os.getenv("BATCH_SIZE", "8"))  # conservative for an 8 GB GPU
CHUNK_SIZE = int(os.getenv("CHUNK_SIZE", "30"))  # max seconds per Whisper window
FINE_CHUNK_SIZE = int(os.getenv("FINE_CHUNK_SIZE", "6"))  # granularity of language detection
CANDIDATE_LANGS = [x.strip() for x in os.getenv("CANDIDATE_LANGS", "zh,en").split(",") if x.strip()]
DIARIZE_MODELS = [
    m.strip()
    for m in os.getenv(
        "DIARIZE_MODELS", "pyannote/speaker-diarization-community-1,pyannote/speaker-diarization-3.1"
    ).split(",")
    if m.strip()
]
HF_TOKEN = os.getenv("HF_TOKEN") or None  # falls back to `huggingface-cli login` cache

INITIAL_PROMPTS = {
    # Nudges Whisper towards simplified characters with punctuation.
    "zh": "以下是普通话的句子，使用简体中文，并带有标点符号。",
    "en": None,
}

Progress = Callable[[str, float, str], None]  # (stage, fraction 0..1, message)


class Engine:
    """Holds loaded models; one transcription at a time."""

    def __init__(self) -> None:
        self._asr = None
        self._diarizer = None
        self._diarizer_name: str | None = None
        self._lock = threading.Lock()

    # ------------------------------------------------------------------ models
    def _load_asr(self):
        if self._asr is None:
            import whisperx

            log.info("Loading Whisper %s on %s (%s)", MODEL_NAME, DEVICE, COMPUTE_TYPE)
            self._asr = whisperx.load_model(
                MODEL_NAME,
                DEVICE,
                compute_type=COMPUTE_TYPE,
                vad_options={"chunk_size": CHUNK_SIZE},
            )
        return self._asr

    def _load_diarizer(self):
        if self._diarizer is None:
            from whisperx.diarize import DiarizationPipeline

            errors = []
            for name in DIARIZE_MODELS:
                try:
                    log.info("Loading diarization model %s", name)
                    self._diarizer = DiarizationPipeline(model_name=name, token=HF_TOKEN, device=DEVICE)
                    self._diarizer_name = name
                    break
                except Exception as e:  # gated model not accepted, no token, ...
                    errors.append(f"{name}: {e}")
            if self._diarizer is None:
                raise RuntimeError("; ".join(errors))
        return self._diarizer

    @staticmethod
    def _free_cuda():
        gc.collect()
        try:
            import torch

            torch.cuda.empty_cache()
        except Exception:
            pass

    # -------------------------------------------------------------- pipeline
    def transcribe(
        self,
        audio_path: str,
        language: str = "auto",
        diarize: bool = True,
        min_speakers: int | None = None,
        max_speakers: int | None = None,
        progress: Progress | None = None,
    ) -> dict:
        with self._lock:
            return self._transcribe(audio_path, language, diarize, min_speakers, max_speakers, progress)

    def _transcribe(self, audio_path, language, diarize, min_speakers, max_speakers, progress):
        import whisperx

        report = progress or (lambda *a: None)
        warnings: list[str] = []

        report("load", 0.0, "加载模型")
        asr = self._load_asr()
        audio = whisperx.load_audio(audio_path)
        duration = len(audio) / SAMPLE_RATE

        # 1+2) VAD chunks with a language each
        report("vad", 0.0, "语音活动检测")
        auto = language in ("auto", "", None)
        # In auto mode, detect on short pieces first so that a chunk never
        # straddles a language switch (Whisper would silently drop the other
        # language), then merge same-language neighbours back up to CHUNK_SIZE.
        chunks = self._vad_chunks(asr, audio, FINE_CHUNK_SIZE if auto else CHUNK_SIZE)
        if not chunks:
            return {"segments": [], "languages": {}, "duration": duration, "warnings": ["未检测到语音"]}
        if auto:
            langs = self._detect_languages(asr, audio, chunks, lambda f: report("detect", f, "识别语言"))
            for c, lang in zip(chunks, langs):
                c["language"] = lang
            chunks = self._merge_same_language(chunks)
            log.info("Language chunks: %s", [(round(c["start"], 1), round(c["end"], 1), c["language"]) for c in chunks])
        else:
            for c in chunks:
                c["language"] = language

        # 3) decode, grouped by language
        segments = self._decode(asr, audio, chunks, lambda f: report("transcribe", f, "转写中"))

        # 4) alignment, one wav2vec2 model per language
        segments = self._align(audio, segments, warnings, lambda f: report("align", f, "时间戳对齐"))

        # 5) diarization
        if diarize:
            report("diarize", 0.0, "说话人分离")
            try:
                diarizer = self._load_diarizer()
                df = diarizer(audio, min_speakers=min_speakers, max_speakers=max_speakers)
                result = whisperx.assign_word_speakers(df, {"segments": segments})
                segments = result["segments"]
                self._fill_speakers(segments)
            except Exception as e:
                log.exception("Diarization failed")
                warnings.append(f"说话人分离失败：{e}")
            report("diarize", 1.0, "说话人分离")

        out = []
        for s in segments:
            text = s.get("text", "").strip()
            if not text:
                continue
            out.append(
                {
                    "start": round(float(s["start"]), 3),
                    "end": round(float(s["end"]), 3),
                    "text": text,
                    "language": s.get("language"),
                    "speaker": s.get("speaker"),
                    "words": [
                        {k: w[k] for k in ("word", "start", "end") if k in w}
                        for w in s.get("words", [])
                        if "start" in w
                    ],
                }
            )
        lang_secs = Counter()
        for s in out:
            lang_secs[s["language"]] += s["end"] - s["start"]
        self._free_cuda()
        return {
            "segments": out,
            "languages": {k: round(v, 1) for k, v in lang_secs.most_common()},
            "duration": round(duration, 2),
            "model": MODEL_NAME,
            "diarization_model": self._diarizer_name if diarize else None,
            "warnings": warnings,
        }

    # ----------------------------------------------------------------- steps
    @staticmethod
    def _merge_same_language(chunks):
        merged = []
        for c in chunks:
            p = merged[-1] if merged else None
            if p and p["language"] == c["language"] and c["end"] - p["start"] <= CHUNK_SIZE:
                p["end"] = c["end"]
            else:
                merged.append(dict(c))
        return merged

    @staticmethod
    def _vad_chunks(asr, audio, chunk_size):
        from whisperx.vads import Pyannote, Vad

        if isinstance(asr.vad_model, Vad):
            waveform = asr.vad_model.preprocess_audio(audio)
            merge_chunks = asr.vad_model.merge_chunks
        else:
            waveform = Pyannote.preprocess_audio(audio)
            merge_chunks = Pyannote.merge_chunks
        vad_segments = asr.vad_model({"waveform": waveform, "sample_rate": SAMPLE_RATE})
        merged = merge_chunks(
            vad_segments,
            chunk_size,
            onset=asr._vad_params["vad_onset"],
            offset=asr._vad_params["vad_offset"],
        )
        return [{"start": float(c["start"]), "end": float(c["end"])} for c in merged]

    @staticmethod
    def _slice(audio, c):
        return audio[int(c["start"] * SAMPLE_RATE) : int(c["end"] * SAMPLE_RATE)]

    def _detect_languages(self, asr, audio, chunks, report):
        """Language per chunk, restricted to CANDIDATE_LANGS, smoothed for short/unsure chunks."""
        cand = {f"<|{l}|>": l for l in CANDIDATE_LANGS}
        guesses: list[tuple[str, float]] = []
        bs = max(1, BATCH_SIZE)
        for i in range(0, len(chunks), bs):
            batch = chunks[i : i + bs]
            feats = np.stack([np.asarray(asr.preprocess({"inputs": self._slice(audio, c)})["inputs"], dtype=np.float32) for c in batch])
            enc = asr.model.encode(feats)
            for res in asr.model.model.detect_language(enc):
                probs = {cand[tok]: p for tok, p in res if tok in cand}
                if not probs:  # candidate list empty / unknown -> take whisper's top guess
                    tok, p = res[0]
                    guesses.append((tok[2:-2], p))
                    continue
                total = sum(probs.values()) or 1.0
                lang = max(probs, key=probs.get)
                guesses.append((lang, probs[lang] / total))
            report(min(1.0, (i + bs) / len(chunks)))

        # Dominant language weighted by speech duration.
        weight = Counter()
        for c, (lang, _) in zip(chunks, guesses):
            weight[lang] += c["end"] - c["start"]
        dominant = weight.most_common(1)[0][0]

        # Unsure pieces follow their neighbours (or the dominant language).
        langs = [g[0] for g in guesses]
        for i, (c, (lang, conf)) in enumerate(zip(chunks, guesses)):
            short = (c["end"] - c["start"]) < 2.0
            if conf >= 0.75 and not (short and conf < 0.9):
                continue
            prev = langs[i - 1] if i > 0 else None
            nxt = guesses[i + 1][0] if i + 1 < len(guesses) else None
            langs[i] = prev if prev and (prev == nxt or nxt is None) else (nxt if prev is None and nxt else dominant)
        return langs

    def _decode(self, asr, audio, chunks, report):
        from faster_whisper.tokenizer import Tokenizer

        base_options = asr.options
        done = 0
        segments = []
        by_lang: dict[str, list[int]] = {}
        for idx, c in enumerate(chunks):
            by_lang.setdefault(c["language"], []).append(idx)
        try:
            for lang, idxs in by_lang.items():
                asr.tokenizer = Tokenizer(
                    asr.model.hf_tokenizer, asr.model.model.is_multilingual, task="transcribe", language=lang
                )
                asr.options = replace(base_options, initial_prompt=INITIAL_PROMPTS.get(lang))
                data = ({"inputs": self._slice(audio, chunks[i])} for i in idxs)
                for i, out in zip(idxs, asr(data, batch_size=BATCH_SIZE, num_workers=0)):
                    text = out["text"]
                    if isinstance(text, list):
                        text = text[0]
                    text = clean_text(to_simplified(text) if lang == "zh" else text, lang)
                    segments.append({**chunks[i], "text": text})
                    done += 1
                    report(done / len(chunks))
        finally:
            asr.options = base_options
            asr.tokenizer = None
        segments.sort(key=lambda s: s["start"])
        return [s for s in segments if s["text"]]

    def _align(self, audio, segments, warnings, report):
        import whisperx

        langs = list(dict.fromkeys(s["language"] for s in segments))
        aligned = []
        for n, lang in enumerate(langs):
            group = [s for s in segments if s["language"] == lang]
            try:
                model, meta = whisperx.load_align_model(language_code=lang, device=DEVICE)
                res = whisperx.align(group, model, meta, audio, DEVICE, return_char_alignments=False)
                del model
                self._free_cuda()
                for s in res["segments"]:
                    s["language"] = lang
                    aligned.append(s)
            except Exception as e:
                log.exception("Alignment failed for %s", lang)
                warnings.append(f"{lang} 对齐失败，使用分块时间戳：{e}")
                aligned.extend(group)
            report((n + 1) / len(langs))
        aligned.sort(key=lambda s: s["start"])
        return [piece for s in aligned for piece in self._split_cjk_sentences(s)]

    @staticmethod
    def _split_cjk_sentences(seg):
        """whisperx's sentence splitter ignores 。！？, so split Chinese segments using char timestamps."""
        words = seg.get("words") or []
        if seg.get("language") != "zh" or "".join(w["word"] for w in words) != seg["text"]:
            return [seg]
        pieces, cur = [], []
        for i, w in enumerate(words):
            cur.append(w)
            if w["word"] in "。！？；!?;" and i < len(words) - 1:
                pieces.append(cur)
                cur = []
        if cur:
            pieces.append(cur)
        if len(pieces) == 1:
            return [seg]
        out = []
        for ws in pieces:
            timed = [w for w in ws if "start" in w]
            if not timed:  # nothing aligned: glue onto the previous sentence
                if out:
                    out[-1]["text"] += "".join(w["word"] for w in ws)
                    out[-1]["words"] += ws
                continue
            out.append({**seg, "start": timed[0]["start"], "end": timed[-1]["end"],
                        "text": "".join(w["word"] for w in ws), "words": ws})
        return out or [seg]

    @staticmethod
    def _fill_speakers(segments):
        """Segments with no overlapping diarization turn inherit their neighbour's speaker."""
        last = None
        for s in segments:
            if s.get("speaker"):
                last = s["speaker"]
            elif last:
                s["speaker"] = last
        nxt = None
        for s in reversed(segments):
            if s.get("speaker"):
                nxt = s["speaker"]
            elif nxt:
                s["speaker"] = nxt


engine = Engine()
