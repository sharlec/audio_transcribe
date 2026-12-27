import re

try:
    from opencc import OpenCC

    _t2s = OpenCC("t2s")
except Exception:  # opencc is optional
    _t2s = None

# A phrase of 1-30 chars repeated 4+ times in a row is almost always a Whisper
# hallucination loop ("我需要出席,我需要出席,我需要出席,...").
_REPEAT = re.compile(r"(.{1,30}?)(?:[\s,，、。.]*\1){3,}", re.S)
_SPACES = re.compile(r"\s+")


def to_simplified(text: str) -> str:
    return _t2s.convert(text) if _t2s else text


def collapse_repeats(text: str) -> str:
    prev = None
    while prev != text:
        prev = text
        text = _REPEAT.sub(r"\1", text)
    return text


def clean_text(text: str, lang: str | None = None) -> str:
    text = _SPACES.sub(" ", text).strip()
    text = collapse_repeats(text)
    if lang == "zh":
        # Whisper sometimes emits ASCII punctuation in Chinese text.
        text = re.sub(r"(?<=[一-鿿]),(?=\s*[一-鿿])", "，", text)
        text = re.sub(r"(?<=[一-鿿])\?", "？", text)
        text = re.sub(r"(?<=[一-鿿])!", "！", text)
        text = re.sub(r"(?<=[一-鿿]) (?=[一-鿿])", "", text)
    return text
