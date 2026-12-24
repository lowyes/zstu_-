#!/usr/bin/env bash
# 知因 3.0 — 在本机保存 AI STORE / PaddleOCR 凭据（0600，仅当前用户可读）。
set -e
umask 077
D="${XDG_CONFIG_HOME:-$HOME/.config}/zhiyin"
mkdir -p "$D"
chmod 700 "$D"

ask() {
  local label="$1" path="$2" value
  read -r -s -p "$label（直接回车跳过）: " value
  echo
  [ -n "$value" ] || return 0
  printf '%s' "$value" > "$path"
  chmod 600 "$path"
  echo "已保存 $path"
}

ask "AI STORE API Key" "$D/aistore.key"
ask "PaddleOCR Token" "$D/paddleocr.token"
echo "运行 ./run.sh 启动。"
