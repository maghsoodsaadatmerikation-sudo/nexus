"""Regression cases for ambiguous and failed provider replies, with no network."""
import unittest
import json
from types import SimpleNamespace

import anyio
import httpx

from studio_model import response_frames, ModelAnswerStream, accepted_anthropic_answer, accepted_buffered_answer


ANSWER = b'{"choices":[{"message":{"content":"draft"},"finish_reason":"stop"}]}'
EVENT = b'data: {"choices":[{"index":0,"delta":{"content":"draft"},"finish_reason":"stop"}]}\n\n'
DONE = b'data: [DONE]\n\n'
ANTHROPIC = (b'{"type":"message","role":"assistant","stop_reason":"end_turn",'
             b'"content":[{"type":"text","text":"draft"}]}')


class ProviderEnvelopes(unittest.TestCase):
    def test_buffered_ambiguity(self):
        for raw in (
            ANSWER.replace(b'"draft"', b'"first","content":"draft"'),
            ANSWER.replace(b'"message"', b'"index":false,"message"'),
            ANSWER.replace(b'"message"', b'"index":1,"message"'),
            ANSWER.replace(b'"choices"', b'"error":{"code":503},"choices"'),
            ANSWER.replace(b'"choices"', b'"score":NaN,"choices"'),
            ANSWER.replace(b'"choices"', b'"score":1e999999999999999999999,"choices"'),
        ):
            with self.subTest(raw=raw), self.assertRaises(ValueError):
                accepted_buffered_answer(raw)

    def test_anthropic_ambiguity(self):
        for raw in (ANTHROPIC.replace(b'"draft"', b'"first","text":"draft"'),
                    ANTHROPIC.replace(b'"type":"message"', b'"error":{},"type":"message"')):
            with self.subTest(raw=raw), self.assertRaises(ValueError):
                accepted_anthropic_answer(raw)

    def test_invalid_stream_never_completes(self):
        for wire in (
            EVENT.replace(b'"draft"', b'"first","content":"draft"'),
            EVENT.replace(b'"index":0', b'"index":false'),
            EVENT + b'data: {"choices":[],"error":{"code":503}}\n\n',
            EVENT.replace(b'"choices"', b'"error":{},"choices"'),
        ):
            stream = ModelAnswerStream()
            with self.subTest(wire=wire):
                with self.assertRaises(ValueError):
                    list(stream.feed(wire + DONE))
                self.assertFalse(stream.finished)

    def test_valid_replies_and_fragmented_usage_tail(self):
        self.assertEqual(accepted_buffered_answer(ANSWER), ("draft", False))
        self.assertEqual(accepted_anthropic_answer(ANTHROPIC), ("draft", False))
        stream = ModelAnswerStream()
        wire = EVENT + b'data: {"choices":[],"usage":{"cost":0.0},"error":null}\n\n' + DONE
        self.assertEqual([s for b in wire for s in stream.feed(bytes([b]))], ["draft"])
        self.assertTrue(stream.finished)

    def test_late_error_releases_capacity_and_emits_no_done(self):
        async def exercise():
            wire = EVENT + b'data: {"choices":[],"error":{"message":"private"}}\n\n' + DONE
            transport = httpx.MockTransport(lambda _: httpx.Response(
                200, headers={"content-type": "text/event-stream"}, content=wire,
            ))
            limiter = anyio.CapacityLimiter(1)
            async with httpx.AsyncClient(transport=transport) as client:
                state = SimpleNamespace(client=client, model_limiter=limiter)
                request = SimpleNamespace(app=SimpleNamespace(state=state))
                frames = [json.loads(frame) async for frame in response_frames(
                    request, "https://provider.example/chat", {}, {"model": "fixture"},
                )]
                self.assertEqual(frames, [
                    {"type": "delta", "text": "draft"},
                    {"type": "error", "reason": "incomplete"},
                ])
                self.assertEqual(limiter.borrowed_tokens, 0)

        anyio.run(exercise)
