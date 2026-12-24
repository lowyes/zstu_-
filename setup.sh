#!/usr/bin/env bash
# 知因 3.0 — 首次安装（Linux/macOS）。Windows 用 Setup.cmd。
set -e
cd "$(dirname "$0")"

PY="${PY:-python3}"
if ! "$PY" -c 'import venv' >/dev/null 2>&1; then
  if [ -x "$HOME/miniconda3/bin/python" ]; then PY="$HOME/miniconda3/bin/python"; fi
fi

if [ ! -x .venv/bin/python ]; then
  "$PY" -m venv .venv
fi

.venv/bin/python -m pip install --disable-pip-version-check -q --upgrade pip || true
if ! .venv/bin/python -m pip install --disable-pip-version-check -q -r requirements.txt; then
  echo "默认源不可用，改用清华镜像重试…" >&2
  .venv/bin/python -m pip install --disable-pip-version-check -q \
    -i https://pypi.tuna.tsinghua.edu.cn/simple -r requirements.txt
fi

mkdir -p .local
chmod 700 .local 2>/dev/null || true
.venv/bin/python -m py_compile app.py services.py checking.py bank.py courses.py \
  learning.py library_search.py lesson.py mentors.py keys.py demo.py verify_math.py
echo "安装完成。配置密钥：./setkeys.sh；启动：./run.sh"
