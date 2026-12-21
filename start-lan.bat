@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo 未检测到 Node.js。请先安装 Node.js 20 或更高版本后再运行本脚本。
  echo 下载地址：https://nodejs.org/
  echo.
  pause
  exit /b 1
)
echo 正在启动中国足球改革模拟器局域网服务...
start "" "http://127.0.0.1:4173/"
node server.js
pause
