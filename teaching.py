"""Publication boundary for teacher handouts and independent assessments."""
import re
import time
from datetime import datetime, timezone
from services import Problem


# Deliberately conservative. Unlabelled working can only be checked by the author.
ANSWER = re.compile(
    r'(?:^|[\s。；;]|(?=[【\[（(]))(?:[#>*\-]+\s*)?(?:\d+[.、）)]\s*)?'
    r'(?:[【\[（(]\s*(?:参考答案|标准答案|答案|解析|解答|详解|解题过程|解|答)\s*[】\]）)]'
    r'|(?:参考答案|标准答案|答案解析|解题过程|解题思路|参考解答|参考解法|答案|解析|详解|解答|解法[一二三\d]?|解|答|answer(?:s)?|solution(?:s)?)'
    r'[\s*]*?(?:[：:]|[是为]|(?=\s*$)))'
    r'|(?:参考答案|标准答案|答案|解析|解答|详解)\s*[：:]', re.I | re.M)


def require(condition, message):
    if not condition:
        raise Problem(message)


def check_stem(text):
    require(not ANSWER.search(text), '题面里可能还有答案或解析，请移到「教师参考答案」后再发布。')


def legacy(task):
    return bool(task.get('files') and not task.get('stemChecked') and not task.get('bankIds'))


def configure(task, data):
    mode = data.get('teachingMode', 'normal')
    require(mode in ('normal', 'exam'), '请选择普通作业或独立测验。')
    task['teachingMode'] = mode
    if mode == 'exam':
        try:
            due = datetime.strptime(task['due'], '%Y-%m-%dT%H:%M')
            offset = int(data.get('utcOffset', -480))
            require(-840 <= offset <= 840, '时区无效。')
            task['deadline'] = due.replace(tzinfo=timezone.utc).timestamp() + offset * 60
        except (ValueError, TypeError, OverflowError):
            raise Problem('请为独立测验设置截止时间。')
        require(task['deadline'] > time.time(), '测验截止时间必须晚于当前时间。')


def is_exam(task):
    return task.get('teachingMode') == 'exam'


def open_exam(task):
    return is_exam(task) and not task.get('ended') and time.time() < task['deadline']


def started(db, who):
    return {r[0] for r in db.execute('select task from exam_starts where student=?', (who,))}


def student_view(task, starts, submitted):
    # New teacher fields must stay private unless explicitly included here.
    result = {k:task[k] for k in (
        'id','title','subject','kind','created','due','personal','sourceId',
        'teachingMode','deadline','body','bankIds','quizRows','figures'
    ) if k in task}
    result['files'] = []
    if legacy(task):
        result.update(needsReview=True, body='老师正在核对题面，确认后即可作答。')
    if is_exam(task):
        active = open_exam(task)
        seen = task['id'] in starts
        done = task['id'] in submitted
        result.update(examClosed=not active, examStarted=seen, examRunning=active and seen and not done)
        if not done and not (active and seen):
            result.pop('figures', None)
            result.pop('bankIds', None)
            result.pop('quizRows', None)
            result['body'] = '开始后显示试题。' if active else '测验已结束。'
    return result


def check_attempt(db, task, student, attempts, *, teacher=False):
    require(not legacy(task), '请先由教师核对旧版附件题面。')
    if not is_exam(task):
        return
    require(open_exam(task), '测验已结束。')
    require(teacher or task['id'] in started(db, student), '请从「我的作业」开始测验。')
    require(not any(a['student']==student and a['task']==task['id'] for a in attempts),
            '独立测验只能提交一次。')


def guard_study(db, who, tasks, attempts, ids=()):
    """Only assigned exams may limit this student's practice, never another class."""
    active = [t for t in tasks if open_exam(t)]
    if not active:
        return
    pending = started(db, who) - {a['task'] for a in attempts if a['student']==who}
    for t in active:
        require(t['id'] not in pending, '正在独立测验，请先交卷或等待测验结束。')
        require(not set(ids).intersection(t.get('bankIds', [])), '此题正在用于独立测验，结束后可自主练习。')
