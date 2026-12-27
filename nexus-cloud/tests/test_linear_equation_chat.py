"""Bounded linear equation grounding must not grant model verification."""
import json
import os
import unittest
from unittest.mock import patch
import httpx
from fastapi.testclient import TestClient
import main
import studio_model as model
from linear_equation import linear_guidance
from test_propositional_chat import ENV, WRAPPER


class LinearEquationChatTests(unittest.TestCase):
    def test_scoped_guidance(self):
        for public in (True, False):
            for text, expected in (
                ('algebra: 3x=1', 'unique real solution x = 1/3.'),
                ('جبر: x=x', 'every real x is a solution.'),
                ('algebra: x=x+1', 'no real solution.'),
                ('algebra: x*x=4', None),
                ('Translate algebra: x=1', None),
                ('logic: A |= A', None),
            ):
                turns = [{'role':'user','content':text}]
                messages = model.response_messages('fixture policy', turns, public_free=public)
                self.assertEqual(messages[1:], turns)
                if expected:
                    self.assertIn('Exact linear equation result: '+expected, messages[0]['content'])
                else:
                    self.assertNotIn('Exact linear equation result:', messages[0]['content'])
            turns = [{'role':'user','content':'Translate my next message'},
                     {'role':'assistant','content':'OK'}, {'role':'user','content':'algebra: x=1'}]
            self.assertNotIn('Exact linear equation result:', model.response_messages('fixture', turns, public_free=public)[0]['content'])
        self.assertIsNone(linear_guidance('algebra: x*x=4'))

    def test_wrapper(self):
        for prefix in (WRAPPER, 'Answer language (BCP 47): fa.\n'):
            turns = [{'role':'user','content':prefix+'جبر: ۲x=۷'}]
            self.assertIn('x = 7/2.', model.response_messages('fixture', turns, public_free=True)[0]['content'])
            self.assertNotIn('Exact linear equation result:', model.response_messages('fixture', turns, public_free=False)[0]['content'])
            for unwanted in ('Translate:\n'+turns[0]['content'],prefix+turns[0]['content'],turns[0]['content']+' please'):
                self.assertNotIn('Exact linear equation result:', model.response_messages('fixture',[{'role':'user','content':unwanted}],public_free=True)[0]['content'])

    def test_one_mocked_call_preserves_receipt_authority(self):
        for public in (True,False):
            calls=[]
            turns=[{'role':'user','content':(WRAPPER if public else '')+'algebra: 3x=1'}]
            def provider(request):
                calls.append(json.loads(request.content))
                reply={'choices':[{'message':{'content':'x = 2'},'finish_reason':'stop'}]}
                if public:
                    reply.update(model=ENV['NEXUS_PUBLIC_FREE_MODEL_ID'],usage={'cost':0})
                return httpx.Response(200,json=reply)
            with patch.dict(os.environ, ENV, clear=True), TestClient(main.app) as client:
                original=client.app.state.client
                upstream=httpx.AsyncClient(transport=httpx.MockTransport(provider))
                client.app.state.client=upstream
                try:
                    route='/studio-api/public' if public else '/studio-api'
                    headers={'Origin':model.PUBLIC_STUDIO_ORIGIN} if public else {'Authorization':'Bearer '+ENV['NEXUS_STUDIO_TOKEN']}
                    status=client.get(route+'/status',headers=headers).json()
                    response=client.post(route+'/respond',json={'consent':True,'configuration_id':status['configuration_id'],'messages':turns,'max_output_tokens':128},headers=headers)
                    self.assertEqual(response.status_code,200,response.text)
                    reply=response.json()
                    self.assertEqual(reply['origin'],'model')
                    self.assertEqual(reply['text'],'x = 2')
                    self.assertFalse(reply['independent_verification'])
                    self.assertFalse(reply['semantic_review_performed'])
                finally:
                    client.portal.call(upstream.aclose)
                    client.app.state.client=original
            self.assertEqual(len(calls),1)
            self.assertIn('unique real solution x = 1/3.',calls[0]['messages'][0]['content'])
            self.assertEqual(calls[0]['messages'][1:],turns)
            if public:
                self.assertEqual(calls[0]['max_tokens'],128)
                self.assertEqual(calls[0]['provider'],{'max_price':{'prompt':0,'completion':0,'request':0},'allow_fallbacks':False})
            else:
                self.assertEqual(calls[0]['max_completion_tokens'],128)
