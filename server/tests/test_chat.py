import json
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from app import KILO_MODEL, app


@patch("app.OpenAI")
class ChatTests(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()

    def post_chat(self, mock_openai, payload):
        create = mock_openai.return_value.chat.completions.create
        create.return_value = SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content="answer"))]
        )
        return self.client.post("/api/chat", json=payload), create

    def test_standalone_preserves_sdk_call_and_response(self, mock_openai):
        response, create = self.post_chat(mock_openai, {"text": "Hello"})

        create.assert_called_once_with(
            model=KILO_MODEL, messages=[{"role": "user", "content": "Hello"}]
        )
        self.assertEqual(response.get_json(), {"message": "answer"})

    def test_selection_preserves_pasted_evidence_and_answer_parent(self, mock_openai):
        row = {
            "kind": "row",
            "itemId": "origin-row",
            "cells": [
                {"label": "Source", "value": "[Title](https://example.com/source)"},
                {"label": "Source", "value": "Second source"},
            ],
        }
        payload = {
            "kind": "selection",
            "originQuestion": "Compare examples",
            "action": "Ask a question",
            "question": "Explain this reference\n\nPasted passage",
            "target": {
                "kind": "phrase",
                "blockId": "reply-block",
                "start": 11,
                "end": 17,
                "quote": "source",
                "sentence": "🔎 source, source.",
                "sentenceStart": 0,
                "owner": {"kind": "item", "itemId": "answer-item", "text": "🔎 source, source."},
            },
            "active": [row, {"kind": "text", "blockId": "summary", "text": "A summary."}],
            "parent": {"origin": row, "question": "Why?\n\nEarlier pasted passage"},
        }

        response, create = self.post_chat(mock_openai, payload)

        self.assertEqual(response.status_code, 200)
        messages = create.call_args.kwargs["messages"]
        self.assertEqual(messages[0]["role"], "system")
        self.assertIn("Say which requested details are missing.", messages[0]["content"])
        self.assertIn(
            "Preserve supplied source links when attributing excerpts.", messages[0]["content"]
        )
        self.assertEqual(messages[1]["role"], "user")
        self.assertEqual(json.loads(messages[1]["content"]), payload)

    def test_scoped_reply_accepts_empty_active_list(self, mock_openai):
        payload = {
            "kind": "reply",
            "originQuestion": "Compare examples",
            "question": "What do they have in common?",
            "active": [],
        }

        response, create = self.post_chat(mock_openai, payload)

        self.assertEqual(response.status_code, 200)
        messages = create.call_args.kwargs["messages"]
        self.assertEqual(json.loads(messages[1]["content"])["active"], [])

    def test_missing_target_or_blank_custom_question_returns_400(self, mock_openai):
        base = {"kind": "selection", "originQuestion": "Compare examples"}
        target = {"kind": "item", "itemId": "item", "text": "Example"}
        for fields in (
            {"action": "Explain"},
            {"action": "Ask a question", "target": target, "question": " \n "},
            {"action": "Explain", "target": {"kind": "item", "itemId": "item"}},
            {"action": "Explain", "target": target, "active": [{"kind": "text"}]},
        ):
            with self.subTest(fields=fields):
                response, _ = self.post_chat(mock_openai, {**base, **fields})

                self.assertEqual(response.status_code, 400)
                self.assertIn("error", response.get_json())
                mock_openai.assert_not_called()
