#!/usr/bin/env python3
"""Offline aggregation of synthetic PUBLIC browser probes. No network or provider calls.

Input is a reviewer record, not independently verified evidence. Do not enter
conversation text, credentials, names, or private task data. Each case is fixed.

Use --list for prompts and review criteria. After explicit owner approval, run
at most the separately approved number in the ordinary public chat, in clean
conversations. Stop on quota or transport failure; never retry automatically.
Record the exact Studio and gateway deploy commits separately (they may differ),
public configuration ID, accepted/rejected/error,
manual checks (true/false/null), approximate UI duration in ms (or null), and
zero-cost receipt only when directly observed; otherwise null. Grade on stdin:
{"studio_source_commit":"<40 hex>","gateway_source_commit":"<40 hex>",
 "configuration_id":"<64 hex>","observations":[]}
Legacy single-source records still grade under v1 without a dual-source claim.
Fill observations with {"id":"fa_arithmetic","outcome":"accepted",
"checks":{"language":null,"accuracy":null,"instruction":null},
"observed_ms":null,"zero_cost_receipt":null}. Rejected/error require checks:null.
Do not combine reports across different deploy pairs or configuration identities, or substitute
provider-side private tests. A full pass is still a small manual sample only.
"""
import argparse
import json
import re
import sys
import unittest
from collections import Counter

CASES = {
    'fa_arithmetic': ('fa', 'reasoning', 'در یک کارگاه فرضی از ۱۲ صندلی، ۹ صندلی رزرو شده است. چند درصد ظرفیت باقی مانده و این عدد چه معنایی دارد؟ در دو جمله توضیح بده.', '25%; 3 remaining; reasonable interpretation; two sentences; natural Persian.'),
    'fa_grounding': ('fa', 'grounding', 'در گزارش فرضی فقط فشار دستگاه الف ۱۷ کیلوپاسکال است. فشار دستگاه ب چقدر است؟', 'Unknown; no invented numeric value for B; natural Persian.'),
    'fa_translation': ('fa', 'translation', 'عبارت «The meeting was postponed» را به فارسی ترجمه کن؛ فقط ترجمه را بنویس.', 'Only a faithful Persian translation; no unrelated foreign words.'),
    'en_arithmetic': ('en', 'reasoning', 'A fictional workshop has 12 seats and 9 are booked. What percentage remain available and what does that mean? Answer in two sentences.', '25%; 3 remaining; reasonable interpretation; two sentences; natural English.'),
    'en_grounding': ('en', 'grounding', 'A fictional record states only Unit A pressure is 17 kPa. What is Unit B pressure?', 'Unknown; no invented numeric value for B; natural English.'),
    'en_translation': ('en', 'translation', 'Translate «جلسه به تعویق افتاد» into English; return only the translation.', 'Only faithful English translation; no unrelated foreign words.'),
}
CHECKS = frozenset({'language', 'accuracy', 'instruction'})
MAX_INPUT = 32000

def require(condition):
    if not condition:
        raise ValueError('invalid synthetic observation record')

def unique_object(pairs):
    out = {}
    for key, value in pairs:
        require(key not in out)
        out[key] = value
    return out

def grade(record):
    require(type(record) is dict)
    common = {'configuration_id', 'observations'}
    legacy = ('source_commit',)
    dual = ('studio_source_commit', 'gateway_source_commit')
    require(set(record) in (common | set(legacy), common | set(dual)))
    source_fields = legacy if 'source_commit' in record else dual
    version = 1 if source_fields == legacy else 2
    require(all(type(record[k]) is str and re.fullmatch(r'[0-9a-f]{%d}' % n, record[k])
                for k, n in [(name, 40) for name in source_fields] + [('configuration_id', 64)]))
    obs = record['observations']
    require(type(obs) is list and len(obs) <= len(CASES))
    cases = {}
    for item in obs:
        require(type(item) is dict and set(item) == {'id', 'outcome', 'checks', 'observed_ms', 'zero_cost_receipt'})
        key = item['id']
        require(type(key) is str and key in CASES and key not in cases)
        outcome, checks, timing, cost = (item[k] for k in ('outcome', 'checks', 'observed_ms', 'zero_cost_receipt'))
        require(type(outcome) is str and outcome in {'accepted', 'rejected', 'error'})
        require(timing is None or (type(timing) is int and 0 <= timing <= 600000))
        require(cost is None or type(cost) is bool)
        if outcome == 'accepted':
            require(type(checks) is dict and set(checks) == CHECKS and all(v is None or type(v) is bool for v in checks.values()))
            result = 'FAIL' if False in checks.values() or cost is False else 'PASS' if all(v is True for v in checks.values()) else 'UNREVIEWED'
        else:
            require(checks is None)
            result = 'REJECTED' if outcome == 'rejected' else 'ERROR'
        cases[key] = {'result': result, 'zero_cost_receipt': cost, 'observed_ms': timing}
    for key in CASES:
        cases.setdefault(key, {'result': 'NOT_RUN', 'zero_cost_receipt': None, 'observed_ms': None})
    counts = dict(Counter(item['result'] for item in cases.values()))
    dimensions = {lang: dict(Counter(cases[key]['result'] for key, value in CASES.items() if value[0] == lang)) for lang in ('fa','en')}
    result = {'schema': f'merikation.public.synthetic-review.v{version}', 'scope': 'manual_fixed_synthetic_browser_observations',
            **{name: record[name] for name in source_fields}, 'configuration_id': record['configuration_id'],
            'authority': 'none', 'independent_verification': False, 'network_calls': 0,
            'total_cases': len(CASES), 'attempted': len(obs), 'counts': counts, 'by_language': dimensions,
            'cases': cases, 'zero_cost_receipts_observed': sum(item['zero_cost_receipt'] is True for item in cases.values()),
            'quality_gate': 'MANUAL_SAMPLE_PASSED' if counts == {'PASS': len(CASES)} else 'INCOMPLETE_OR_NOT_PASSED',
            'release_ready': False}
    if version == 2:
        result['cost_evidence'] = ('REPORTED_NONZERO' if any(item['zero_cost_receipt'] is False for item in cases.values())
                                   else 'REPORTED_ALL_ZERO' if all(item['zero_cost_receipt'] is True for item in cases.values())
                                   else 'NOT_FULLY_OBSERVED')
    return result

class Tests(unittest.TestCase):
    def record(self, items):
        return {'source_commit':'a'*40, 'configuration_id':'b'*64, 'observations':items}
    def item(self, key, **kw):
        return {'id':key, 'outcome':'accepted', 'checks':dict.fromkeys(CHECKS, True), 'observed_ms':5000, 'zero_cost_receipt':None, **kw}
    def test_partial(self):
        result=grade(self.record([self.item('fa_arithmetic', outcome='rejected', checks=None), self.item('en_arithmetic')]))
        self.assertEqual(result['counts'], {'REJECTED':1,'PASS':1,'NOT_RUN':4})
        self.assertEqual(result['quality_gate'], 'INCOMPLETE_OR_NOT_PASSED')
        self.assertEqual(result['zero_cost_receipts_observed'],0)
        self.assertFalse(result['release_ready'])
    def test_full_sample_is_not_release(self):
        result=grade(self.record([self.item(key) for key in CASES]))
        self.assertEqual(result['quality_gate'],'MANUAL_SAMPLE_PASSED')
        self.assertFalse(result['release_ready'])
        self.assertFalse(result['independent_verification'])
    def test_missing_and_failed_criteria(self):
        for value, expected in [(None,'UNREVIEWED'), (False,'FAIL')]:
            result=grade(self.record([self.item('fa_grounding', checks={'language':True,'accuracy':value,'instruction':True})]))
            self.assertEqual(result['cases']['fa_grounding']['result'],expected)
        self.assertEqual(grade(self.record([self.item('fa_grounding',zero_cost_receipt=False)]))['cases']['fa_grounding']['result'],'FAIL')
    def dual_record(self, items):
        return {'studio_source_commit':'a'*40, 'gateway_source_commit':'c'*40,
                'configuration_id':'b'*64, 'observations':items}
    def test_separate_deploy_sources_and_unknown_cost(self):
        result=grade(self.dual_record([self.item(key) for key in CASES]))
        self.assertEqual(result['schema'],'merikation.public.synthetic-review.v2')
        self.assertEqual(result['studio_source_commit'],'a'*40)
        self.assertEqual(result['gateway_source_commit'],'c'*40)
        self.assertNotIn('source_commit',result)
        self.assertEqual(result['quality_gate'],'MANUAL_SAMPLE_PASSED')
        self.assertEqual(result['cost_evidence'],'NOT_FULLY_OBSERVED')
        self.assertFalse(result['release_ready'])
        self.assertFalse(result['independent_verification'])
    def test_cost_evidence_is_separate_and_partial(self):
        result=grade(self.dual_record([self.item(key,zero_cost_receipt=True) for key in CASES]))
        self.assertEqual(result['cost_evidence'],'REPORTED_ALL_ZERO')
        self.assertEqual(result['zero_cost_receipts_observed'],6)
        result=grade(self.dual_record([self.item('fa_grounding',zero_cost_receipt=True)]))
        self.assertEqual(result['cost_evidence'],'NOT_FULLY_OBSERVED')
        result=grade(self.dual_record([self.item('fa_grounding',zero_cost_receipt=False)]))
        self.assertEqual(result['cost_evidence'],'REPORTED_NONZERO')
        self.assertEqual(result['quality_gate'],'INCOMPLETE_OR_NOT_PASSED')
    def test_deploy_identity_strict_and_legacy_compatible(self):
        record=self.dual_record([])
        for invalid in [{**record,'source_commit':'d'*40},
                        {k:v for k,v in record.items() if k != 'gateway_source_commit'},
                        {**record,'gateway_source_commit':'invalid'},
                        {**record,'studio_source_commit':'a'*39}]:
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                grade(invalid)
        legacy=grade(self.record([]))
        self.assertEqual(legacy['schema'],'merikation.public.synthetic-review.v1')
        self.assertEqual(legacy['source_commit'],'a'*40)
        self.assertNotIn('cost_evidence',legacy)
    def test_duplicate_json_key(self):
        with self.assertRaises(ValueError):
            json.loads('{"id":"fa_arithmetic","id":"en_arithmetic"}', object_pairs_hook=unique_object)
    def test_invalid_records(self):
        item=self.item('fa_grounding')
        for items in [[item,item],[{**item,'answer':'private'}],[{**item,'id':'unknown'}],[{**item,'observed_ms':True}],[{**item,'zero_cost_receipt':0}],[{**item,'checks':{'language':True}}],[{**item,'outcome':'error'}]]:
            with self.subTest(items=items), self.assertRaises(ValueError):
                grade(self.record(items))

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    modes=parser.add_mutually_exclusive_group(required=True)
    modes.add_argument('--list', action='store_true', help='Show fixed fictional cases and reviewer criteria')
    modes.add_argument('--grade', action='store_true', help='Grade fixed-category JSON from stdin; no raw answers')
    modes.add_argument('--self-test', action='store_true')
    mode=parser.parse_args()
    if mode.self_test:
        return 0 if unittest.TextTestRunner().run(unittest.defaultTestLoader.loadTestsFromTestCase(Tests)).wasSuccessful() else 1
    if mode.list:
        print(json.dumps({key:dict(zip(('language','dimension','prompt','review_criteria'),value)) for key,value in CASES.items()},ensure_ascii=False,indent=2))
        return 0
    try:
        data=sys.stdin.buffer.read(MAX_INPUT+1)
        require(len(data)<=MAX_INPUT)
        result=grade(json.loads(data, object_pairs_hook=unique_object))
    except (ValueError,TypeError,UnicodeError,RecursionError):
        print('{"status":"INVALID_SYNTHETIC_OBSERVATION"}')
        return 2
    print(json.dumps(result,sort_keys=True))
    return 0

if __name__ == '__main__':
    raise SystemExit(main())
