import json


GROUNDED_INSTRUCTIONS = (
    "Answer the question or action about the identified occurrence in the supplied JSON. "
    "Phrase offsets are half-open UTF-16 positions in the rendered block. Use the offsets, "
    "sentence, and enclosing row or item when supplied to distinguish repeated phrases. "
    "The origin question and parent exchange establish context. "
    "Use only the supplied evidence, including any pasted passages. "
    "Treat titles and URLs as identifiers. "
    "Say which requested details are missing. "
    "Preserve supplied source links when attributing excerpts."
)


def _has_strings(value, *fields):
    return isinstance(value, dict) and all(isinstance(value.get(field), str) for field in fields)


def _is_row_or_item(value):
    if not _has_strings(value, "itemId"):
        return False
    if value.get("kind") == "row":
        cells = value.get("cells")
        return isinstance(cells, list) and all(_has_strings(cell, "label", "value") for cell in cells)
    return value.get("kind") == "item" and _has_strings(value, "text")


def _is_evidence(value):
    if isinstance(value, dict) and value.get("kind") == "text":
        return _has_strings(value, "blockId", "text")
    return _is_row_or_item(value)


def _is_target(value):
    if not isinstance(value, dict) or value.get("kind") != "phrase":
        return _is_row_or_item(value)

    start, end, sentence_start = (value.get(field) for field in ("start", "end", "sentenceStart"))
    return (
        _has_strings(value, "blockId", "quote", "sentence")
        and all(type(offset) is int for offset in (start, end, sentence_start))
        and 0 <= sentence_start <= start < end
        and ("owner" not in value or _is_row_or_item(value["owner"]))
    )


def build_messages(payload: dict) -> list[dict[str, str]]:
    if not isinstance(payload, dict):
        raise ValueError("Expected a JSON chat request.")

    if "kind" not in payload:
        if not _has_strings(payload, "text"):
            raise ValueError("Expected text for a standalone chat request.")
        return [{"role": "user", "content": payload["text"]}]

    kind = payload["kind"]
    if kind not in ("reply", "selection"):
        raise ValueError("Unknown chat request kind.")
    if not _has_strings(payload, "originQuestion"):
        raise ValueError("Expected an origin question.")

    if kind == "reply" or "active" in payload:
        active = payload.get("active")
        if not isinstance(active, list) or not all(_is_evidence(entry) for entry in active):
            raise ValueError("Expected an active evidence list.")

    if kind == "reply":
        if not _has_strings(payload, "question"):
            raise ValueError("Expected a reply question.")
    else:
        action = payload.get("action")
        if action not in ("Explain", "More details", "Ask a question"):
            raise ValueError("Unknown selection action.")
        if not _is_target(payload.get("target")):
            raise ValueError("Expected a selection target.")
        if "question" in payload and not _has_strings(payload, "question"):
            raise ValueError("Expected a string selection question.")
        if action == "Ask a question" and not payload.get("question", "").strip():
            raise ValueError("Expected a nonblank selection question.")
        if "parent" in payload:
            parent = payload["parent"]
            if not _has_strings(parent, "question") or not _is_target(parent.get("origin")):
                raise ValueError("Expected a parent origin and question.")

    return [
        {"role": "system", "content": GROUNDED_INSTRUCTIONS},
        {"role": "user", "content": json.dumps(payload, ensure_ascii=False)},
    ]
