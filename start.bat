@echo off
rem Subtitle Translator: double-click to start. It asks whether to open the browser page or stay in this window.
rem From a command prompt you can also pass anything the tool takes, e.g.  start.bat ui   or   start.bat movie.srt --to he
setlocal
title Subtitle Translator
rem Started by a double-click: work from this folder. With arguments, keep the caller's folder so relative paths work.
if "%~1"=="" cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js is not installed. Install version 20.3 or newer from https://nodejs.org
  echo then double-click start.bat again.
  echo.
  pause
  exit /b 1
)

node "%~dp0bin\srt-translate.js" %*
set CODE=%ERRORLEVEL%

rem Started by a double-click: keep the window open so the result can be read.
if "%~1"=="" (
  echo.
  pause
)
exit /b %CODE%
