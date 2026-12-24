
"""Offline regression tests for the 3.4 integration. No real model calls."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

import checking
import services


class Combined(unittest.TestCase):
    def test_complete_question(self):
        self.assertTrue(checking._question_match(r"求 $\sin x$ 的导数", "1、求 sin x 的导数\n答：cos x"))
        self.assertFalse(checking._question_match(r"求 $x^2$ 在 $x=1$ 的值",r"求 $x^2$ 在 $x=2$ 的值"))
        self.assertFalse(checking._question_match(r"(x+1)*2",r"x+1*2"))
        self.assertFalse(checking._present('3','13'))

    def test_structured_solution(self):
        answer = dict(num='1',question='求定积分',answer='1',status='需订正',skill='定积分',
                      cause='公式误用',solution='结果为 1/2',diagnosis='回顾幂函数积分公式。',
                      final='1',suggestion='注意常数',steps=[dict(title='计算原函数',
                      formula_latex='x^2',status='wrong',feedback='漏除以2')])
        with patch.object(services,'llm',return_value=json.dumps(dict(items=[answer],summary='核对上下限'))):
            items,_=services.grade(dict(subject='高等数学',body='求定积分',reference=''),'作答：1',[],{})
        self.assertEqual(items[0]['steps'][0]['feedback'],'漏除以2')
        self.assertEqual(items[0]['suggestion'],'注意常数')

    def test_accounts_and_mobile(self):
        with tempfile.TemporaryDirectory() as tmp:
            env=dict(os.environ,ZHIYIN_DB=str(Path(tmp)/'test.sqlite3'),ZHIYIN_DATA=tmp,ZHIYIN_HOST='127.0.0.1')
            subprocess.run([sys.executable,'-B','-X','utf8','-c',ACCOUNT_TEST],env=env,
                           cwd=Path(__file__).resolve().parent,check=True,timeout=55)


ACCOUNT_TEST="""
import base64, os
from pathlib import Path
from unittest.mock import patch
os.environ['ZHIYIN_ADMIN_KEY']='test-admin-key'
import app, services
assert app.DB==Path(os.environ['ZHIYIN_DB'])
def refuse(action, data, token=''):
    try: app.api(action,data,token)
    except app.Problem:return
    raise AssertionError(action)
student=app.api('demo',{},'')['token']
teacher=app.api('demo',{'teacher':True},'')['token']
assert not app.LAN
with patch.object(app,'LAN','192.168.1.10'):
    qr=app.api('mobile_start',{'remaining':2},student)
assert qr['qr'].startswith('data:image/svg+xml;base64,') and '192.168.1.10' in qr['lan_url']
code={'token':qr['token']}
file=dict(code,data=base64.b64encode(Path('static/zhiyin-logo.png').read_bytes()).decode())
with patch.object(app.pool,'submit') as queue:
    first=app.api('mobile_upload',file,'')
    assert queue.call_count==1
    refuse('mobile_status',code,teacher)
    refuse('mobile_stop',code,teacher)
    assert app.api('mobile_status',code,student)['scans'][0]['id']==first['id']
    app.api('mobile_stop',code,student)
    refuse('mobile_upload',file)
    assert queue.call_count==1
with patch.object(services,'llm',return_value='测试回复'):
    app.api('chat',{'text':'仅学生可见的提问'},student)
    app.api('chat',{'text':'仅教师可见的提问'},teacher)
for who,label in ((student,'仅学生'),(teacher,'仅教师')):
    history=app.api('state',{},who)['chats']
    assert len(history)==1 and history[0]['question'].startswith(label)

has_pack = app.calc.PACK.exists()
if has_pack:
    # 扫码原题没有标准答案时，不走离线判分，由 AI 独立生成参考解法。
    calls=[]
    def fake_grade(task,answer,history,correction,mode):
        calls.append(task)
        return [dict(num='1',question='扫描原题',answer=answer,final='',status='待核',cause='其他',skill='函数',
                     diagnosis='需核对',solution='AI 生成的参考解法',steps=[])],'待核'
    with patch.object(app,'grade',side_effect=fake_grade):
        result=app.api('submit',{'answer':'1','matchChoice':'calc:sh001'},student)
    assert len(calls)==1 and not calls[0].get('reference') and calls[0].get('sourceId')=='sh001'
    attempt=next(a for a in app.api('state',{},student)['attempts'] if a['id']==result['id'])
    assert attempt['items'][0]['solution']=='AI 生成的参考解法' and attempt['items'][0]['status']=='待核'
    # 带程序核算答案的原题仍可离线直接核对，不触发模型。
    with patch.object(app,'grade',side_effect=AssertionError('不应调用模型')):
        result=app.api('submit',{'answer':'求极限 lim x→1 ln x/(x-1)\\n作答：1'},student)
    attempt=next(a for a in app.api('state',{},student)['attempts'] if a['id']==result['id'])
    assert attempt['items'][0]['status']=='正确' and attempt['items'][0]['bankId']=='sh288'

# 后台管理：独立密钥登录、概览、用户、重置密码、数据库备份、日志和权限隔离。
refuse('admin_overview',{},'')
refuse('admin_login',{'key':'wrong-key'})
admin=app.api('admin_login',{'key':'test-admin-key'},'')
admin_token=admin['token']
assert admin['ttl']>0
overview=app.api('admin_overview',{},admin_token)
assert overview['users']['total']>=6 and overview['content']['catalog']==(2815 if has_pack else 1855)
users=app.api('admin_users',{},admin_token)['items']
assert any(u['name']=='陈老师' for u in users) and not any('hash' in u for u in users)
created=app.api('register',{'login':'admintest','password':'12345678','name':'后台测试','role':'student'},'')
admin_users=app.api('admin_users',{'q':'admintest'},admin_token)['items']
target=next(u for u in admin_users if u['login']=='admintest')
app.api('admin_reset_password',{'id':target['id'],'password':'87654321'},admin_token)
refuse('state',{},created['token'])
assert app.api('login',{'login':'admintest','password':'87654321'},'')['token']
backup=app.api('admin_backup',{},admin_token)
assert backup['name'].endswith('.sqlite3') and backup['size']>0
assert app.api('admin_backups',{},admin_token)['items'][0]['name']==backup['name']
assert any(x['action']=='创建数据库备份' for x in app.api('admin_logs',{},admin_token)['items'])
refuse('admin_users',{},student)
"""

if __name__=='__main__':
    unittest.main()
