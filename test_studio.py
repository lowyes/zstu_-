"""Run the real API against disposable data only. No provider calls."""
import os
import secrets
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


class StudioTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.folder = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.folder.cleanup)
        db = str(Path(cls.folder.name) / 'test.sqlite3')
        with patch.dict(os.environ, {'ZHIYIN_DB': db}):
            import app
            if app.DB != Path(db):
                raise RuntimeError('Please run this suite in its own Python interpreter.')
            cls.api = staticmethod(app.api)
            cls.problem = app.Problem

    def setUp(self):
        def register(role='student', room=''):
            return self.api('register', dict(role=role, login=secrets.token_hex(8),
                            password=secrets.token_urlsafe(20), name='测试', classname='测试班', room=room), '')['token']
        self.teacher = register('teacher')
        self.student = register(room=self.api('state', {}, self.teacher)['code'])
        self.course = '计算成像与光电系统课程设计专题'
        self.info = dict(name=self.course, stage='研究生', area='电子与光电')
        self.subject = self.api('studioCourse', self.info, self.teacher)
        self.header = '知识点,题型,难度,题干,答案,解析\n'
        self.question = '采样,数值,基础,2 Hz 采样的周期为多少秒？,1/2,周期是频率的倒数。'

    def state(self, user):
        return self.api('state', {}, user)['studio']

    def batch(self, body):
        return self.api('studioQuestions', dict(subject=self.course, stage='研究生',
                                                csv=self.header + body), self.teacher)

    def test_import_validation_and_privacy(self):
        with self.assertRaises(self.problem):
            self.batch(self.question + '\n' + self.question)
        with self.assertRaises(self.problem):
            self.batch(self.question + '\n采样,数值,基础,第二题,1/0,解析')
        self.assertEqual(self.state(self.teacher)['personalBank'], [])
        self.batch(self.question + '\n求根,多解,进阶,x²=1 的解为？,"1,-1",两根互为相反数。')
        bank = self.state(self.teacher)['personalBank']
        self.assertEqual(len(bank), 2)
        self.assertEqual(self.state(self.student)['personalBank'], [])
        self.assertNotIn('key', bank[0])
        self.assertNotIn('why', bank[0])
        with self.assertRaises(self.problem):
            self.api('quiz', dict(ids=[bank[0]['id']], answers=['1']), self.student)

    def test_project_isolation_and_revision(self):
        p = self.api('studioProject', dict(title='相机标定', subjects=[self.course],
                     steps='采样\n复核'), self.teacher)
        self.assertEqual(self.state(self.student)['projects'], [])
        d = dict(id=p['id'], rev=p['rev'], step=p['steps'][0]['id'])
        with self.assertRaises(self.problem):
            self.api('studioToggle', d, self.student)
        self.api('studioToggle', d, self.teacher)
        with self.assertRaises(self.problem):
            self.api('studioToggle', d, self.teacher)
        with self.assertRaises(self.problem):
            self.api('studioDrop', dict(kind='subject', id=self.subject['id']), self.teacher)
        self.assertTrue(self.state(self.teacher)['projects'][0]['steps'][0]['done'])

    def test_names_and_private_profile(self):
        call=self.api
        state=lambda user:call('state',{},user)
        info=dict(login='小',password='12345678',role='student')
        u=call('register',info,'')['token']
        self.assertEqual(state(call('login',info,'')['token'])['me']['name'],'小')
        with self.assertRaises(self.problem):call('register',info,'')
        with self.assertRaises(self.problem):call('register',dict(info,login='  '),'')
        code=state(self.teacher)['code']
        with self.assertRaises(self.problem):call('mentor_class',dict(code=code),u)
        call('mentor_class',dict(code=code,realName='学生实名'),u)
        roster=next(r for r in state(self.teacher)['people'] if r['id']==state(u)['me']['id'])
        self.assertEqual((roster['name'],roster['nickname']),('学生实名','小'))
        self.assertNotIn('学生实名',str(state(self.student)))
        call('identity',dict(realName='修改后'),u)
        self.assertEqual(state(u)['me']['realName'],'修改后')

    def test_mentor_identity(self):
        info=dict(login='博',realName='郑雪',password='12345678',role='student')
        u=self.api('register',info,'')['token']
        code=self.api('state',{},self.teacher)['connection']['profile']['code']
        self.api('mentor_request',dict(code=code),u)
        request=self.api('state',{},self.teacher)['connection']['pending'][0]
        self.assertEqual(request['name'],'郑雪')
        self.assertEqual(request['nickname'],'博')

    def test_private_scans_and_legacy(self):
        import app, base64, io
        from types import SimpleNamespace
        from PIL import Image
        def fetch(key,user):
            return app.photo(SimpleNamespace(path_params={'key':key},headers={'X-Session':user})).status_code
        with patch.object(app.pool,'submit'):
            files=[self.api('scan',dict(data=base64.b64encode(b).decode()),self.teacher)['id']
                   for b in (b'%PDF-1.4\nanswer',Path('static/zhiyin-logo.png').read_bytes())]
        task=dict(title='第一节',subject='高等数学',kind='作业',body='求函数的极限',files=files,reference='绝密解析')
        with self.assertRaises(self.problem):self.api('create',task,self.teacher)
        task.update(confirmed=True)
        for suffix in ['\n答案：ABC','【解析】详见图','\nSolution: hidden','\n解：过程','\n**参考答案**：3']:
            with self.assertRaises(self.problem):self.api('create',dict(task,body=task['body']+suffix),self.teacher)
        with self.assertRaises(self.problem):self.api('create',dict(task,figures=files),self.teacher)
        b=io.BytesIO()
        Image.new('RGB',(60,60),'white').save(b,'JPEG')
        fid=self.api('illustration',dict(data=base64.b64encode(b.getvalue()).decode()),self.teacher)['id']
        self.assertEqual(fetch(fid,self.student),403)
        key=self.api('create',dict(task,figures=[fid]),self.teacher)['id']
        self.assertEqual(fetch(fid,self.student),200)
        view=self.api('state',{},self.student)['tasks'][0]
        self.assertEqual(view['body'],task['body'])
        self.assertNotIn('绝密解析',str(view))
        for f in files:
            self.assertNotIn(f,str(view))
            self.assertEqual(fetch(f,self.student),403)
            self.assertEqual(fetch(f,self.teacher),200)
            with self.assertRaises(self.problem):self.api('ocr',dict(id=f),self.student)
        with app.conn() as db:
            room=app.auth(db,self.teacher)['room']
            old=app.get(db,room,'task',key)
            old.pop('stemChecked')
            old.update(body='题目和过去的解析一起被识别了',id='old')
            app.save(db,room,'task',old)
        self.assertNotIn('过去的解析',str(self.api('state',{},self.student)))
        with self.assertRaises(self.problem):self.api('submit',dict(task='old',answer='1'),self.student)
        fix=dict(id='old',body='新题面',confirmed=True)
        with self.assertRaises(self.problem):self.api('approveStem',fix,self.student)
        self.api('approveStem',fix,self.teacher)
        view=self.api('state',{},self.student)
        self.assertIn('新题面',str(view))
        self.assertNotIn('过去的解析',str(view))

    def test_independent_assessment(self):
        import app
        call=self.api
        s,t=self.student,self.teacher
        qid = 'sh288' if app.calc.PACK.exists() else 'fraction-1'
        sample=dict(subject=app.bank.BANK[qid]['subject'],body='组卷',title='课堂测验',bankIds=[qid],teachingMode='exam')
        with self.assertRaises(self.problem):call('create',dict(sample,due='2010-01-01T00:00'),t)
        data=call('create',dict(sample,due='2099-01-01T00:00'),t)
        key=data['id']
        view=lambda:next(x for x in call('state',{},s)['tasks'] if x['id']==key)
        self.assertNotIn('bankIds',view())
        paper=dict(task=key,answers=['1'])
        practice=dict(ids=[qid],answers=['1'])
        with self.assertRaises(self.problem):call('quiz',paper,s)
        with self.assertRaises(self.problem):call('quiz',practice,s)
        call('startExam',data,s)
        self.assertTrue(view()['examRunning'])
        with patch.object(app,'tutor',side_effect=AssertionError),patch.object(app,'grade',side_effect=AssertionError):
            with self.assertRaises(self.problem):call('chat',dict(text='提问'),s)
            with self.assertRaises(self.problem):call('submit',dict(answer='自主练习'),s)
        take=call('quiz',paper,s)
        self.assertFalse(view()['examRunning'])
        with self.assertRaises(self.problem):call('quiz',paper,s)
        with self.assertRaises(self.problem):call('submit',dict(task=key,answer='再次提交'),s)
        with self.assertRaises(self.problem):call('quiz',practice,s)
        self.assertEqual(call('state',{},s)['attempts'][0]['items'],[])
        review=dict(take,items=[{}],summary='示例反馈',publish=True)
        with self.assertRaises(self.problem):call('review',review,t)
        with self.assertRaises(self.problem):call('endExam',data,s)
        call('endExam',data,t)
        call('review',review,t)
        self.assertEqual(call('state',{},s)['attempts'][0]['summary'],'示例反馈')
        self.assertTrue(call('quiz',practice,s)['id'])

    def test_publication_snapshot(self):
        self.batch(self.question)
        q = self.state(self.teacher)['personalBank'][0]
        t = self.api('create', dict(subject=self.course, title='随堂练习', body='练习',
                                    bankIds=[q['id']]), self.teacher)
        self.api('studioDrop', dict(kind='question', id=q['id']), self.teacher)
        task = self.api('state', {}, self.student)['tasks'][0]
        for name in ['reference', 'answerRows']:
            self.assertNotIn(name, task)
        self.assertNotIn('key', task['quizRows'][0])
        self.assertNotIn('why', task['quizRows'][0])
        self.api('quiz', dict(task=t['id'], answers=['0.5']), self.student)
        self.assertEqual(self.api('state', {}, self.student)['attempts'][0]['items'], [])
        self.assertEqual(self.api('state', {}, self.teacher)['attempts'][0]['items'][0]['points'], 1)


if __name__ == '__main__':
    unittest.main()
