"""Fixed JSON-stdio analysis worker. Run with python3 -I; never evaluate input."""
import collections
import json
import sys

MAX_INPUT_BYTES = 256 * 1024
MAX_TEXT_BYTES = 64 * 1024


def is_cjk(character):
    point = ord(character)
    return 0x3400 <= point <= 0x9FFF or 0x20000 <= point <= 0x2FA1F


def tokenize(text):
    words = []
    current = []

    def flush():
        if current:
            value = "".join(current).strip("_'-")
            if value:
                words.append(value)
            current.clear()

    for character in text.casefold():
        if is_cjk(character):
            flush()
            words.append(character)
        elif character.isalnum() or (character in "_'-" and current):
            current.append(character)
        else:
            flush()
    flush()
    return words


def analyze(data):
    if not isinstance(data, dict) or set(data) != {"text"} or not isinstance(data["text"], str):
        raise ValueError("Input must contain only text")
    text = data["text"]
    if len(text.encode("utf-8")) > MAX_TEXT_BYTES:
        raise ValueError("Input text exceeds the fixed limit")
    words = tokenize(text)
    counts = collections.Counter(words)
    top_words = sorted(counts.items(), key=lambda item: (-item[1], item[0]))[:20]
    return {
        "characters": len(text),
        "nonWhitespaceCharacters": sum(not character.isspace() for character in text),
        "bytes": len(text.encode("utf-8")),
        "lines": len(text.splitlines()) if text else 0,
        "wordCount": len(words),
        "uniqueWords": len(counts),
        "topWords": [
            {"word": word[:80] + ("…" if len(word) > 80 else ""), "count": count}
            for word, count in top_words
        ],
        "tokenizer": "Unicode word groups and single CJK characters",
        "pythonVersion": sys.version.split()[0],
    }


def main():
    try:
        raw = sys.stdin.buffer.read(MAX_INPUT_BYTES + 1)
        if len(raw) > MAX_INPUT_BYTES:
            raise ValueError("Input JSON exceeds the fixed limit")
        result = analyze(json.loads(raw.decode("utf-8")))
        sys.stdout.write(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n")
        sys.stdout.flush()
    except (ValueError, UnicodeError, TypeError):
        sys.stderr.write("Fixed analysis worker rejected invalid input.\n")
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
