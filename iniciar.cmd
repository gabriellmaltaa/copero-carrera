@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Copero - Simulador de Carreira (copia local)
echo Iniciando o servidor local...
start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process 'http://127.0.0.1:5173/juegos/simulador-carrera'"
node server.mjs 5173
