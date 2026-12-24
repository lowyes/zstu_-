#!/usr/bin/env bash
# 知因 · 大学学习空间 3.4 — Linux 启动脚本（Windows 用 Start.cmd）
set -e
cd "$(dirname "$0")"

PY="${PY:-.venv/bin/python}"
if [ ! -x "$PY" ]; then PY="${FALLBACK_PY:-python3}"; fi
if [ ! -x "$PY" ] && [ -x "$HOME/miniconda3/bin/python" ]; then PY="$HOME/miniconda3/bin/python"; fi

export ZHIYIN_DATA="${ZHIYIN_DATA:-$PWD/.local}"
mkdir -p "$ZHIYIN_DATA"
if [ "$ZHIYIN_DATA" = "$PWD/.local" ]; then chmod 700 "$ZHIYIN_DATA"; fi

export ZHIYIN_DB="${ZHIYIN_DB:-$ZHIYIN_DATA/zhiyin-pro.sqlite3}"
export ZHIYIN_PORT="${ZHIYIN_PORT:-8767}"
# 默认仅本机。手机访问时显式运行：ZHIYIN_HOST=0.0.0.0 ./run.sh
export ZHIYIN_HOST="${ZHIYIN_HOST:-127.0.0.1}"

export PYTHONUTF8=1
# 复用本机已保存的凭据（0600 文件），不写入源码或日志。
keyfile() {
  [ -n "$1" ] && return 0
  [ -s "$2" ] || return 0
  cat "$2"
}
if [ -z "$AISTORE_API_KEY" ]; then
  AISTORE_API_KEY="$(keyfile "$AISTORE_API_KEY" "${XDG_CONFIG_HOME:-$HOME/.config}/zhiyin/aistore.key")"
  [ -n "$AISTORE_API_KEY" ] && export AISTORE_API_KEY
fi
if [ -z "$PADDLEOCR_TOKEN" ]; then
  PADDLEOCR_TOKEN="$(keyfile "$PADDLEOCR_TOKEN" "${XDG_CONFIG_HOME:-$HOME/.config}/zhiyin/paddleocr.token")"
  [ -n "$PADDLEOCR_TOKEN" ] && export PADDLEOCR_TOKEN
fi
# 可选：DeepSeek 模型（存在 deepseek.key 时优先使用，否则回退 AI STORE / Qwen）
if [ -z "$LLM_API_KEY" ] && [ -z "$LLM_API_URL" ]; then
  LLM_API_KEY="$(keyfile "$LLM_API_KEY" "${XDG_CONFIG_HOME:-$HOME/.config}/zhiyin/deepseek.key")"
  [ -n "$LLM_API_KEY" ] && export LLM_API_KEY
fi
if [ -n "$LLM_API_KEY" ]; then
  export LLM_API_URL="${LLM_API_URL:-https://api.deepseek.com/chat/completions}"
  export LLM_MODEL="${LLM_MODEL:-deepseek-flash}"
  export LLM_MAX_MODEL="${LLM_MAX_MODEL:-deepseek-v4-pro}"
fi

IP=""
if [ "$ZHIYIN_HOST" != "127.0.0.1" ] && [ "$ZHIYIN_HOST" != "localhost" ]; then
  IP="$(hostname -I 2>/dev/null | tr ' ' '\n' | grep -E '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$' | grep -vE '^(127\.|169\.254\.|198\.18\.|198\.19\.)' | head -1 || true)"
  if [ -z "$IP" ]; then
    IP="$(ip route get 1.1.1.1 2>/dev/null | grep -oP 'src \K[0-9.]+' | head -1 || true)"
  fi
  [ -n "$IP" ] && export ZHIYIN_HOSTS="${ZHIYIN_HOSTS:-$IP}"
fi

if [ -z "$LLM_API_KEY" ] && [ -z "$AISTORE_API_KEY" ] && [ ! -f "$ZHIYIN_DATA/aistore.dpapi" ]; then
  echo "提示：未设置 AISTORE_API_KEY，AI 批改与学伴不可用。" >&2
fi
if [ -z "$PADDLEOCR_TOKEN" ] && [ ! -f "$ZHIYIN_DATA/paddleocr.dpapi" ]; then
  echo "提示：未设置 PADDLEOCR_TOKEN，图片识别不可用（可手动录入）。" >&2
fi

exec "$PY" -B -X utf8 app.py "$@"
