"""Background grading for the local single-worker server. The result stays in the usual DB."""
import time,threading,re
from concurrent.futures import ThreadPoolExecutor
from services import Problem,progress_reporter

_lock=threading.Lock()
_jobs={}
_pool=ThreadPoolExecutor(max_workers=3,thread_name_prefix='grade')


def _work(job,run):
    def update(label):
        with _lock:
            job['label']=label
    ctx=progress_reporter.set(update)
    try:
        update('正在核对题面')
        result=run()
        change=dict(state='done',id=result['id'])
    except Problem as err:
        change=dict(state='failed',message=str(err))
    except Exception as err:
        print('Grading failed',type(err).__name__,flush=True)
        change=dict(state='failed',message='批改未完成。请检查输入，如有多道题可分题提交。')
    finally:
        progress_reporter.reset(ctx)
    with _lock:
        job.update(change,ended=time.monotonic())


def access(owner,ident,run=None):
    """The id is a browser-generated request id, scoped to the signed-in session."""
    if not isinstance(ident,str) or not re.fullmatch('[0-9a-f]{32}',ident):
        raise Problem('批改任务编号有误，请刷新。')
    t=time.monotonic()
    with _lock:
        for key,j in list(_jobs.items()):
            if j.get('ended',t)<t-3600:
                del _jobs[key]
        job=_jobs.get((owner,ident))
        if job is None:
            if not run:
                return dict(state='missing')
            active=[key[0] for key,j in _jobs.items() if j['state']=='running']
            if owner in active:
                raise Problem('已有一份作业正在批改，请等待完成后再提交。')
            if len(active)>=12:
                raise Problem('正在批改的作业较多，请稍后提交。')
            job=dict(start=t,state='running',label='等待批改')
            _jobs[(owner,ident)]=job
            _pool.submit(_work,job,run)
        return dict(state=job['state'],seconds=int(job.get('ended',t)-job['start']),
                    label=job['label'],id=job.get('id'),message=job.get('message'))
