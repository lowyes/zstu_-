"""管理员后台：独立密钥登录、概览、用户、备份、日志。"""
import hashlib
import hmac
import os
import platform
import secrets
import shutil
import sqlite3
import sys
import time
from collections import Counter
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit

from services import Problem, LLM, MODEL, MAX_MODEL
from keys import STATE, ROOT
import bank

TOKEN_TTL = 8 * 3600
STARTED = time.time()


def _key_paths():
    return [STATE / 'admin.key', Path.home() / '.config' / 'zhiyin' / 'admin.key']


def key_source():
    for env in ('ZHIYIN_ADMIN_KEY', 'ADMIN_KEY'):
        if os.getenv(env, '').strip():
            return 'env:' + env
    for path in _key_paths():
        try:
            if path.is_file() and path.read_text('utf-8').strip():
                return str(path)
        except OSError:
            pass
    return ''


def admin_key(create=False):
    for env in ('ZHIYIN_ADMIN_KEY', 'ADMIN_KEY'):
        value = os.getenv(env, '').strip()
        if value:
            return value
    for path in _key_paths():
        try:
            if path.is_file():
                value = path.read_text('utf-8').strip()
                if value:
                    return value
        except OSError:
            pass
    if not create:
        raise Problem('后台尚未配置管理员密钥。')
    path = _key_paths()[0]
    path.parent.mkdir(parents=True, exist_ok=True)
    value = secrets.token_urlsafe(24)
    path.write_text(value + '\n', encoding='utf-8')
    try:
        os.chmod(path, 0o600)
    except OSError:
        pass
    return value


def init(db):
    db.execute("""create table if not exists admin_log(
        id integer primary key autoincrement,
        ts text not null,
        action text not null,
        detail text not null default ''
    )""")
    try:
        admin_key(create=True)
    except Exception:
        pass


def _check(cond, message):
    if not cond:
        raise Problem(message)


def _sign(message):
    return hmac.new(admin_key(create=True).encode('utf-8'), message.encode('utf-8'), hashlib.sha256).hexdigest()


def issue_token():
    exp = int(time.time()) + TOKEN_TTL
    message = str(exp)
    return message + '.' + _sign(message)


def check_token(token):
    try:
        message, signature = str(token or '').split('.', 1)
        if not hmac.compare_digest(signature, _sign(message)):
            return False
        return int(message) > int(time.time())
    except Exception:
        return False


def log(db, action, detail=''):
    db.execute(
        "insert into admin_log(ts,action,detail) values(?,?,?)",
        (datetime.now().isoformat(timespec='seconds'), str(action)[:80], str(detail)[:500])
    )


def _count(db, sql, params=()):
    return int((db.execute(sql, params).fetchone() or [0])[0] or 0)


def _file_size(path):
    try:
        return Path(path).stat().st_size if Path(path).is_file() else 0
    except OSError:
        return 0


def _backup_dir(db_path):
    return Path(db_path).parent / 'backups'


def _backup_list(db_path):
    folder = _backup_dir(db_path)
    items = []
    if folder.is_dir():
        for path in sorted(folder.glob('zhiyin-pro-*.sqlite3'), key=lambda p: p.stat().st_mtime, reverse=True):
            try:
                stat = path.stat()
                items.append(dict(name=path.name, size=stat.st_size,
                                  mtime=datetime.fromtimestamp(stat.st_mtime).isoformat(timespec='seconds')))
            except OSError:
                continue
    return items


def _logs(db, limit=100):
    try:
        return [dict(id=r['id'], ts=r['ts'], action=r['action'], detail=r['detail'])
                for r in db.execute("select id,ts,action,detail from admin_log order by id desc limit ?", (int(limit),))]
    except sqlite3.Error:
        return []


def _ocr_configured():
    return bool(
        os.getenv('PADDLEOCR_TOKEN', '').strip()
        or (STATE / 'paddleocr.dpapi').is_file()
        or (Path.home() / '.config' / 'zhiyin' / 'paddleocr.token').is_file()
    )


def _llm_configured():
    return bool(
        os.getenv('LLM_API_KEY', '').strip()
        or os.getenv('AISTORE_API_KEY', '').strip()
        or (STATE / 'aistore.dpapi').is_file()
        or (Path.home() / '.config' / 'zhiyin' / 'deepseek.key').is_file()
        or (Path.home() / '.config' / 'zhiyin' / 'aistore.key').is_file()
    )


def overview(db, db_path):
    roles = {r[0]: int(r[1]) for r in db.execute("select role,count(*) from people group by role")}
    docs = {r[0]: int(r[1]) for r in db.execute("select kind,count(*) from docs group by kind")}
    try:
        scan_count, scan_bytes, scan_errors = db.execute(
            "select count(*),coalesce(sum(length(raw)),0),coalesce(sum(case when state='error' then 1 else 0 end),0) from scans"
        ).fetchone()
    except sqlite3.Error:
        scan_count = scan_bytes = scan_errors = 0
    catalog = bank.catalog()
    subjects = Counter(r.get('subject') or '未分类' for r in catalog)
    personal_questions = docs.get('question', 0) + docs.get('questions', 0)
    db_path = Path(db_path)
    disk = shutil.disk_usage(str(db_path.parent))
    db_size = sum(_file_size(str(db_path) + suffix) for suffix in ('', '-wal', '-shm'))
    backups = _backup_list(db_path)
    try:
        llm_host = urlsplit(LLM).hostname or ''
    except Exception:
        llm_host = ''
    return dict(
        users=dict(total=sum(roles.values()), teachers=roles.get('teacher', 0), students=roles.get('student', 0),
                   demo=_count(db, "select count(*) from people where room='demo'")),
        content=dict(tasks=docs.get('task', 0), attempts=docs.get('attempt', 0),
                     questions=len(catalog) + personal_questions, catalog=len(catalog),
                     personal_questions=personal_questions,
                     high_math=sum(1 for r in catalog if r.get('subject') == '高等数学'),
                     personal_bank=_count(db, "select count(*) from docs where kind='question' and room like 'personal_%'")),
        scans=dict(total=int(scan_count or 0), bytes=int(scan_bytes or 0), errors=int(scan_errors or 0)),
        storage=dict(db_path=str(db_path), db_bytes=db_size, data_dir=str(db_path.parent),
                     disk_total=disk.total, disk_used=disk.used, disk_free=disk.free,
                     backup_dir=str(_backup_dir(db_path)), backups=len(backups)),
        subjects=[dict(subject=name, count=count) for name, count in subjects.most_common()],
        config=dict(llm_configured=_llm_configured(), llm_model=os.getenv('LLM_MODEL') or MODEL,
                    llm_max_model=os.getenv('LLM_MAX_MODEL') or MAX_MODEL, llm_host=llm_host,
                    ocr_configured=_ocr_configured(), admin_key_source=key_source()),
        system=dict(server_time=datetime.now().isoformat(timespec='seconds'),
                    uptime_seconds=int(time.time() - STARTED), python=sys.version.split()[0],
                    platform=platform.platform()),
        logs=_logs(db, 12),
        backups=_backup_list(db_path)[:10]
    )


def users(db, query=''):
    query = str(query or '').strip()
    sql = """select id,name,login,role,classname,room,mode,
             case when coalesce(hash,'')!='' then 1 else 0 end as secure
             from people"""
    params = []
    if query:
        sql += " where lower(name) like ? or lower(login) like ? or lower(classname) like ? or lower(id) like ?"
        like = '%' + query.lower() + '%'
        params = [like, like, like, like]
    sql += " order by case role when 'teacher' then 0 else 1 end, room, name limit 500"
    items = []
    for row in db.execute(sql, params):
        item = dict(row)
        item['secure'] = bool(item['secure'])
        item['demo'] = item['room'] == 'demo'
        items.append(item)
    return dict(items=items, total=_count(db, "select count(*) from people"))


def reset_password(db, data):
    person_id = str(data.get('id') or '').strip()
    row = db.execute("select * from people where id=?", (person_id,)).fetchone()
    _check(row, '用户不存在。')
    _check(row['room'] != 'demo', '演示账号不支持在这里重置密码。')
    password = str(data.get('password') or '')
    _check(8 <= len(password) <= 150, '密码长度需要 8 到 150 位。')
    digest = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), person_id.encode('utf-8'), 250000).hex()
    db.execute("update people set hash=? where id=?", (digest, person_id))
    db.execute("delete from sessions where person=?", (person_id,))
    log(db, '重置密码', f"{row['name']} ({row['login'] or row['id']})")
    return dict(ok=True)


def create_backup(db, db_path):
    db_path = Path(db_path)
    folder = _backup_dir(db_path)
    folder.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime('%Y%m%d-%H%M%S')
    target = folder / f'zhiyin-pro-{stamp}.sqlite3'
    index = 1
    while target.exists():
        target = folder / f'zhiyin-pro-{stamp}-{index}.sqlite3'
        index += 1
    source = sqlite3.connect(str(db_path))
    dest = sqlite3.connect(str(target))
    try:
        source.backup(dest)
    finally:
        dest.close()
        source.close()
    try:
        os.chmod(target, 0o600)
    except OSError:
        pass
    log(db, '创建数据库备份', target.name)
    stat = target.stat()
    return dict(name=target.name, size=stat.st_size,
                mtime=datetime.fromtimestamp(stat.st_mtime).isoformat(timespec='seconds'))


def api(db, action, data, token, db_path):
    init(db)
    data = data if isinstance(data, dict) else {}
    if action == 'admin_login':
        supplied = str(data.get('key') or '').strip()
        expected = admin_key(create=True)
        if not supplied or not hmac.compare_digest(supplied, expected):
            time.sleep(0.35)
            raise Problem('管理员密钥不正确。')
        log(db, '登录后台', '')
        return dict(token=issue_token(), ttl=TOKEN_TTL, key_source=key_source())
    if not check_token(token):
        raise Problem('管理员登录已过期，请重新登录。')
    if action == 'admin_overview':
        return overview(db, db_path)
    if action == 'admin_users':
        return users(db, data.get('q', ''))
    if action == 'admin_reset_password':
        return reset_password(db, data)
    if action == 'admin_backups':
        return dict(items=_backup_list(db_path), backup_dir=str(_backup_dir(db_path)))
    if action == 'admin_backup':
        return create_backup(db, db_path)
    if action == 'admin_logs':
        return dict(items=_logs(db, 200))
    if action == 'admin_config':
        return overview(db, db_path)['config']
    raise Problem('未知的后台操作。')
