"""Streaming and background grading. No credentials or internet connection needed."""
import json
import time
import unittest
from unittest.mock import Mock
import threading
import requests
import services as svc
import grading_jobs


class GradingTests(unittest.TestCase):
    def stream(self,fragments,finish='stop',done=True):
        response=Mock(headers={'Content-Type':'text/event-stream; charset=utf-8'})
        def chunks(**_):
            yield b': ping'
            for f in fragments:
                yield b'data: '+json.dumps({'choices':[{'delta':f}]}).encode()
            if finish:
                yield b'data: '+json.dumps({'choices':[{'delta':{},'finish_reason':finish}]}).encode()
            if done:yield b'data: [DONE]'
        response.iter_lines=chunks
        return response

    def test_sse(self):
        msg=[]
        token=svc.progress_reporter.set(msg.append)
        try:
            output=svc.model_text(self.stream([{'reasoning_content':'not public'},{'content':'首段'},{'content':'结果'}]))
        finally:svc.progress_reporter.reset(token)
        self.assertEqual(output,'首段结果')
        self.assertEqual(len(msg),2)
        self.assertNotIn('not public',str(msg))
        response=Mock(headers={'Content-Type':'application/json'})
        response.json.return_value=dict(choices=[dict(message=dict(content="hello"))])
        self.assertEqual(svc.model_text(response),'hello')

    def test_incomplete(self):
        for answer in [self.stream([{'content':'partial'}],None,False),
                       self.stream([{'content':'partial'}],'length'),self.stream([])]:
            with self.assertRaises(svc.Problem):svc.model_text(answer)

    def test_timeout(self):
        for url,app in [(svc.LLM,'AI STORE'),(svc.OCR,'PaddleOCR')]:
            session=Mock()
            session.request.side_effect=requests.ReadTimeout("private info")
            with self.assertRaisesRegex(svc.Problem,app+'.*超时') as ctx:svc.http(session,'POST',url)
            self.assertNotIn('private info',str(ctx.exception))
            self.assertEqual(session.request.call_count,1)
        stream=self.stream([])
        stream.iter_lines=Mock(side_effect=requests.ConnectionError('Read timed out'))
        with self.assertRaisesRegex(svc.Problem,'AI STORE.*超时'):svc.model_text(stream)

    def test_deduplication_and_privacy(self):
        key='b'*32
        event=threading.Event()
        def work():
            event.wait(timeout=4)
            return dict(id='result')
        run=Mock(side_effect=work)
        try:
            self.assertEqual(grading_jobs.access('one',key,run)['state'],'running')
            self.assertEqual(grading_jobs.access('one',key,run)['state'],'running')
            self.assertEqual(grading_jobs.access('two',key)['state'],'missing')
            with self.assertRaises(svc.Problem):grading_jobs.access('one','a'*32,run)
        finally:event.set()
        for _ in range(100):
            job=grading_jobs.access('one',key)
            if job['state']=='done':break
            time.sleep(.01)
        self.assertEqual(job['id'],'result')
        self.assertEqual(grading_jobs.access('one',key,run)['state'],'done')
        run.assert_called_once()
