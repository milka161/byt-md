@echo off
chcp 65001 >nul
cd /d "%~dp0"
title BYT-MD Bot
if not exist node_modules call npm install
:start
node index.js
rem 42 = .restart
if %errorlevel%==42 goto start
if errorlevel 1 pause
