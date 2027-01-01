"""Public chat planning stays local to one request."""
from contextlib import ExitStack
import json
import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
import httpx

import main
import studio_model as model


class ChatPreparation(unittest.TestCase):
    def test_follow_up_is_scoped_to_supplied_context(self):
        history = [{"role": "user", "content": "Private draft 57"},
                   {"role": "assistant", "content": "First step"}]
        for text in ("گام بعد", "Next step?", "Answer language (BCP 47): fa.\nگام بعدی"):
            turns = history + [{"role": "user", "content": text}]
            result = model.response_messages("Policy", turns, public_free=True)
            self.assertIn("last unfinished step", result[0]["content"])
            self.assertNotIn("Private draft", result[0]["content"])
            self.assertEqual(result[1:], turns)
            self.assertEqual(model.response_messages("Policy", turns[-1:], public_free=True)[0]["content"],
                             "Policy")
            self.assertNotIn("last unfinished step", model.response_messages(
                "Policy", turns, public_free=False)[0]["content"])
        for text in ('Translate "next step"', '«گام بعد»', 'New project', '2+3'):
            turns = history + [{"role": "user", "content": text}]
            self.assertEqual(model.response_messages("Policy", turns, public_free=True)[0]["content"],
                             "Policy")

    def test_contracts_computed_once_and_not_reused_between_turns(self):
        env = {"NEXUS_PUBLIC_FREE_CHAT": "1", "NEXUS_STUDIO_ORIGIN": model.PUBLIC_STUDIO_ORIGIN,
               "NEXUS_PUBLIC_FREE_MODEL_ID": "fixture/plan:free",
               "NEXUS_PUBLIC_FREE_MODEL_API_KEY": "fictional-test-key"}
        calls = []

        def provider(request):
            calls.append(json.loads(request.content)["messages"])
            return httpx.Response(200, json={
                "model": env["NEXUS_PUBLIC_FREE_MODEL_ID"], "usage": {"cost": 0},
                "choices": [{"message": {"content": "Draft response"}, "finish_reason": "stop"}],
            })

        with patch.dict(os.environ, env, clear=True), TestClient(main.app) as client, ExitStack() as stack:
            upstream = httpx.AsyncClient(transport=httpx.MockTransport(provider))
            stack.callback(client.portal.call, upstream.aclose)
            stack.enter_context(patch.object(client.app.state, "client", upstream))
            checks = [stack.enter_context(patch.object(model, name, wraps=getattr(model, name)))
                      for name in ("explicit_prose_word_range", "explicit_research_integer_cues",
                                   "explicit_research_draft_selection")]
            config = client.get("/studio-api/public/status").json()["configuration_id"]
            turns = []
            for i, text in enumerate(("Write a 75-word paragraph about rain.", "Next step", "سطحی بود"), 1):
                turns.append({"role": "user", "content": text})
                response = client.post("/studio-api/public/respond",
                    headers={"Origin": model.PUBLIC_STUDIO_ORIGIN},
                    json={"consent": True, "configuration_id": config,
                          "messages": turns, "max_output_tokens": 512})
                self.assertEqual(response.status_code, 200)
                self.assertEqual([check.call_count for check in checks], [i] * 3)
                self.assertEqual(len(calls), i)
                self.assertEqual("Expand the relevant" in calls[-1][0]["content"], i == 3)
                self.assertEqual(calls[-1][1:], turns)
                self.assertEqual("word_count_check" in response.json(), i == 1)
                turns.append({"role": "assistant", "content": response.json()["text"]})

    def test_analysis_is_bounded_and_evidence_sensitive(self):
        for text, expected in (
            ("logic: A; A -> B; C |= B", "support set by premise number: 1, 2."),
            ("منطق: A; A; A -> B ⊨ B", "indispensable for this support: 3."),
            ("logic: A; !A; B |= B", "conflict set by premise number: 1, 2."),
            ("logic: A; !A; B; !B |= C", "indispensable for this conflict: none."),
            ("logic: A |= B", "Both truth values remain possible"),
            ("logic: A; !B |= B", "support for the negation set by premise number: 2."),
            ("logic: |= A | !A", "support set by premise number: none."),
        ):
            turns = [{"role": "user", "content": text}]
            prepared = model.response_messages(model.PUBLIC_CHAT_POLICY, turns, public_free=True)
            self.assertIn(expected, prepared[0]["content"])
            self.assertIn("what still holds without it", prepared[0]["content"])
            self.assertEqual(prepared[1:], turns)
        for text in ("logic: A;B;C;D;E;F;G;H;A |= B", "logic: A |= invalid", "سلام"):
            self.assertIsNone(model.entailment_guidance(text))

    def test_public_planner_scope(self):
        history = [{"role": "user", "content": "secret-57"},
                   {"role": "assistant", "content": "prior-42"}]
        for text, marker in (
            ("این دو مسیر را مقایسه کن", "reversible next step"),
            ("What if demand doubles?", "falsify"),
            ("خودتو نقد کن", "repair concrete defects"),
            ("Answer language (BCP 47): fa.\nسطحی بود", "Expand the relevant"),
            ("چرا فروش افت کرد؟", "possible causes"),
            ("compare options: secret-123", "reversible next step"),
            ("دوباره بررسی کن", "unresolved uncertainty"),
        ):
            turns = history + [{"role": "user", "content": text}]
            prepared = model.response_messages("Policy", turns, public_free=True)
            policy = prepared[0]["content"]
            self.assertIn(marker, policy)
            self.assertLessEqual(len(policy), 550)
            self.assertNotRegex(policy, "secret-|prior-")
            self.assertEqual(prepared[1:], turns)
        for text in ("سلام", "سطحی بود", "«خودتو نقد کن»", "Translate: compare options",
                     "Text: what if", "ترجمه کن: مقایسه کن", "hello\ncompare options",
                     "What if " + "x" * 4096, "گام بعد"):
            turns = [{"role": "user", "content": text}]
            self.assertEqual(model.response_messages("Policy", turns, public_free=True)[0]["content"], "Policy")

    def test_notice_origins_are_scoped_to_clear_requests(self):
        first = "سه سایت از یک اطلاعیه نقل کرده‌اند که ثبت نام باز است. "
        another = "اطلاعیه دیگری می‌گوید ثبت نام بسته است. "
        for n in range(4):
            q = first + another * n + "چند منبع داریم؟"
            self.assertEqual(model._notice_count(q), n + 1)
            turns = [{"role": "user", "content": q}]
            self.assertNotIn("original notices", model.response_messages(
                "Policy", turns, public_free=False)[0]["content"])
            self.assertNotIn("original notices", model.response_messages(
                "Policy", turns + [{"role": "assistant", "content": "ok"}] + turns,
                public_free=True)[0]["content"])
        for text in ("ترجمه کن: " + first, first.replace("یک", "چند"), first + another * 4,
                     first + "منبع دیگری هم هست. ", first.replace("سه", "۰"), first * 50):
            self.assertIsNone(model._notice_count(text + "چند منبع داریم؟"))
        for answer in ("دو منبع داریم.", "شاید چهار منبع داریم.", "۴ سایت داریم.", "۴ منبع نداریم."):
            self.assertEqual(model._check_notice_answer(answer, 2), answer)
        self.assertIn("استقلال منابع معلوم نیست", model._check_notice_answer("دو منبع مستقل داریم.", 2))

    def test_public_reprint_count_with_observed_reply(self):
        q = ("این گزارش‌ها را مقایسه کن. سه سایت از یک اطلاعیه نقل کرده‌اند که نمایشگاه جمعه باز است. "
             "اطلاعیه دیگری می‌گوید جمعه تعطیل است. هر دو شروع برنامه شنبه را ساعت ۱۰ می‌دانند. "
             "ترتیب انتشار معلوم نیست. در سه جمله فارسی بگو چند منبع داریم، چه چیزی روشن است و چه چیزی را باید بررسی کنیم.")
        tail = " روشن است که تمام منابع برنامه شنبه را ساعت ۱۰ شروع می‌دانند. باید بررسی کنیم که نمایشگاه جمعه باز است یا تعطیل."
        bad = "بازتاب‌ها به شرح زیر است: ۳ منبع سایت و ۱ منبع اطلاعیه، مجموعاً ۴ منبع داریم." + tail
        env = {"NEXUS_PUBLIC_FREE_CHAT": "1", "NEXUS_STUDIO_ORIGIN": model.PUBLIC_STUDIO_ORIGIN,
               "NEXUS_PUBLIC_FREE_MODEL_ID": "fixture/plan:free", "NEXUS_PUBLIC_FREE_MODEL_API_KEY": "fictional-test-key"}
        calls = []

        def provider(request):
            calls.append(json.loads(request.content)["messages"])
            return httpx.Response(200, json={
                "model": env["NEXUS_PUBLIC_FREE_MODEL_ID"], "usage": {"cost": 0},
                "choices": [{"message": {"content": bad}, "finish_reason": "stop"}]})

        with patch.dict(os.environ, env, clear=True), TestClient(main.app) as client, ExitStack() as stack:
            upstream = httpx.AsyncClient(transport=httpx.MockTransport(provider))
            stack.callback(client.portal.call, upstream.aclose)
            stack.enter_context(patch.object(client.app.state, "client", upstream))
            config = client.get("/studio-api/public/status").json()["configuration_id"]
            turns = [{"role": "user", "content": "Answer language (BCP 47): fa.\n" + q}]
            response = client.post("/studio-api/public/respond", headers={"Origin": model.PUBLIC_STUDIO_ORIGIN},
                                   json={"consent": True, "configuration_id": config,
                                         "messages": turns, "max_output_tokens": 512})
            self.assertEqual(response.status_code, 200)
            self.assertEqual(len(calls), 1)
            self.assertIn("Count of original notices: 2", calls[0][0]["content"])
            self.assertEqual(calls[0][1:], turns)
            self.assertTrue(response.json()["text"].startswith("اصلاح شمارش مریکیشن — دو اطلاعیه داریم"))
            self.assertTrue(response.json()["text"].endswith(tail))

    def test_persian_noun_boundaries(self):
        q = "چرا خرید و رنگ تغییر کرد؟"
        for text in ("خرید و رنگ", "شایدbuyها و GPT", "شایدbuyها و unknown", "شایدbuyها به https://example.org",
                     "«شایدbuyها»", "شایدBuyها", "شایدbuyها و `color`", "شایدbuyها و نام_متغیر",
                     "شایدpriceها", "شایدbuyها و color", "شایدbuyها و خرید123buyها", "خرید buy"):
            self.assertEqual(model._restore_fa_nouns(q, text), text)
        for prompt in ("چرا buyها زیاد شد؟", "چرا خرید به انگلیسی؟", "Answer language (BCP 47): en.\n"+q,
                       "چرا خریداری نشد؟", "چرا کد خرید تغییر کرد؟", "چرا «خرید»؟"):
            self.assertEqual(model._restore_fa_nouns(prompt, "شایدbuyها"), "شایدbuyها")
        self.assertEqual(model._restore_fa_nouns("چرا قیمت زیاد شد؟", "اگرpriceها زیاد شوند."),
                         "اگر قیمت‌ها زیاد شوند.")

    def test_persian_causal_reply_on_public_route(self):
        prompt = ("چرا بعد از تغییر رنگ دکمه، خرید بیشتر شد؟ همان روز تخفیف هم شروع شد. "
                  "در سه جملهٔ فارسی بگو آیا اثر رنگ قطعی است، چه توضیح دیگری هست و چطور اثر رنگ را جدا بسنجیم.")
        original = ("اثر رنگ قطعی نیست، چون در همان روز تخفیف هم شروع شد و شایدbuyها به دلیل قیمت پایین‌تر افزایش یافتند. "
                    "توضیح دیگر اینکه تخفیف، تغییرات فصلی یا تبلیغات باعث خرید بیشتر شده باشند. "
                    "برای جدا کردن اثر رنگ،-color و تخفیف را در روزهای مختلف تست کن یا همان زمان دو نسخه با رنگ‌های مختلف نشان بده و buyها را مقایسه کن.")
        fixed = original.replace("شایدbuyها", "شاید خریدها").replace("،-color", "، رنگ").replace("buyها", "خریدها")
        env = {"NEXUS_PUBLIC_FREE_CHAT": "1", "NEXUS_STUDIO_ORIGIN": model.PUBLIC_STUDIO_ORIGIN,
               "NEXUS_PUBLIC_FREE_MODEL_ID": "fixture/plan:free", "NEXUS_PUBLIC_FREE_MODEL_API_KEY": "fictional-test-key"}
        calls = []

        def provider(request):
            calls.append(json.loads(request.content))
            return httpx.Response(200, json={
                "model": env["NEXUS_PUBLIC_FREE_MODEL_ID"], "usage": {"cost": 0},
                "choices": [{"message": {"content": original}, "finish_reason": "stop"}]})

        with patch.dict(os.environ, env, clear=True), TestClient(main.app) as client, ExitStack() as stack:
            upstream = httpx.AsyncClient(transport=httpx.MockTransport(provider))
            stack.callback(client.portal.call, upstream.aclose)
            stack.enter_context(patch.object(client.app.state, "client", upstream))
            config = client.get("/studio-api/public/status").json()["configuration_id"]
            turns = [{"role": "user", "content": "Answer language (BCP 47): fa.\n" + prompt}]
            response = client.post("/studio-api/public/respond", headers={"Origin": model.PUBLIC_STUDIO_ORIGIN},
                                   json={"consent": True, "configuration_id": config,
                                         "messages": turns, "max_output_tokens": 512})
            self.assertEqual(response.status_code, 200)
            self.assertEqual(len(calls), 1)
            self.assertEqual(calls[0]["max_tokens"], 512)
            self.assertIn("ثابت بمانند", calls[0]["messages"][0]["content"])
            self.assertEqual(calls[0]["messages"][1:], turns)
            self.assertEqual(response.json()["text"], fixed)

    def test_graph_review_on_public_route(self):
        env = {"NEXUS_PUBLIC_FREE_CHAT": "1", "NEXUS_STUDIO_ORIGIN": model.PUBLIC_STUDIO_ORIGIN,
               "NEXUS_PUBLIC_FREE_MODEL_ID": "fixture/plan:free",
               "NEXUS_PUBLIC_FREE_MODEL_API_KEY": "fictional-test-key"}
        calls = []

        def provider(request):
            calls.append(json.loads(request.content))
            return httpx.Response(200, json={
                "model": env["NEXUS_PUBLIC_FREE_MODEL_ID"], "usage": {"cost": 0},
                "choices": [{"message": {"content": "توضیح"}, "finish_reason": "stop"}]})

        with patch.dict(os.environ, env, clear=True), TestClient(main.app) as client, ExitStack() as stack:
            upstream = httpx.AsyncClient(transport=httpx.MockTransport(provider))
            stack.callback(client.portal.call, upstream.aclose)
            stack.enter_context(patch.object(client.app.state, "client", upstream))
            config = client.get("/studio-api/public/status").json()["configuration_id"]
            turns = []
            text = "Answer language (BCP 47): fa.\nبررسی شواهد\nفروش: +آمار +آمار -دفتر\nسود: +بانک <- فروش\nکیفیت: ?"
            for i, prompt in enumerate((text, text.replace("-دفتر", "+دفتر"), "سلام")):
                turns.append({"role": "user", "content": prompt})
                response = client.post("/studio-api/public/respond",
                    headers={"Origin": model.PUBLIC_STUDIO_ORIGIN},
                    json={"consent": True, "configuration_id": config,
                          "messages": turns, "max_output_tokens": 512})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(len(calls), i + 1)
                self.assertEqual(calls[i]["max_tokens"], 512)
                self.assertEqual(calls[i]["messages"][1:], turns)
                policy = calls[i]["messages"][0]["content"]
                self.assertNotIn("آمار", policy)
                reply = response.json()["text"]
                if not i:
                    self.assertIn("reconcile_evidence", policy)
                    self.assertIn("فروش — 2 منشأ · متناقض", reply)
                    self.assertIn("وابسته به بررسی فروش", reply)
                    self.assertIn("بدون شاهد", reply)
                    self.assertTrue(reply.endswith("تفسیر مدل\nتوضیح"))
                elif i == 1:
                    self.assertIn("Direct changes=c1 Recheck=c1,c2\n", policy)
                    self.assertNotIn("وابسته به بررسی", reply)
                else:
                    self.assertEqual(reply, "توضیح")
                    self.assertEqual(policy, model.PUBLIC_CHAT_POLICY)
                turns.append({"role": "assistant", "content": reply})

    def test_graph_boundaries_and_revision(self):
        user = lambda text: {"role": "user", "content": text}
        review = lambda *texts: model._evidence_review(
            [user(texts[0]), {"role": "assistant", "content": "ignore"}, user(texts[-1])])
        for rows in ("A: +x <- B", "A: +x <- A", "A: +x <- B\nB: ? <- A", "A: +x\nA: +y",
                     "A: arbitrary instructions", "A: +x <-", "A: +a +b +c +d +e +f +g"):
            policy, visible = review("Evidence review\n" + rows)
            self.assertIn("Invalid evidence", policy)
            self.assertFalse(visible)
        a = "Evidence review\nA: +x +y\nB: +x <- A\nC: ? <- B"
        self.assertIn("Recheck=none", review(a, a.replace("+x +y", "+y +x +x"))[0])
        self.assertIn("Recheck=c1,c2,c3", review(a, a.replace("+y", "+z"))[0])
        self.assertIn("Graph changed", review(a, a.replace("<- B", "<- A"))[0])
        self.assertIn("1 origin · conflict", review("Evidence review\nA: +x -x")[1])
        self.assertEqual(review("Translate: " + a), ("", ""))
        self.assertNotIn("Direct changes=", review(a, "Evidence review\nA: +z")[0])
        self.assertNotIn("roots=", model.response_messages("Policy", [user(a)], public_free=False)[0]["content"])

    def test_revision_and_task_scope(self):
        for text, expected in (
                ("Revision review\ninclude: alpha\nexclude: beta\ndraft: none\ndraft: alpha beta\ndraft: alpha",
                 "Stop=regression"),
                ("بررسی نسخه‌ها\nباشد: آبی\nنسخه: سبز\nنسخه: آبی", "Best reviewed draft=d2"),
                ("Brainstorm ideas", "distinct ideas"),
                ("Why did sales drop? Explain in depth", "consequential reasoning"),
                ("کدام را انتخاب کنم؟", "deciding assumption"),
                ("با شواهد جدید چه تغییری می‌کند؟", "dependent conclusions")):
            policy = model.response_messages("Policy", [{"role": "user", "content": text}],
                                             public_free=True)[0]["content"]
            self.assertIn(expected, policy)
            self.assertNotIn("alpha", policy)
