@echo off
setlocal
cd /d "%~dp0"
set "ZHIYIN_HOST=0.0.0.0"
echo LAN mode shares this site over HTTP. Use only a trusted private network.
call Start.cmd
