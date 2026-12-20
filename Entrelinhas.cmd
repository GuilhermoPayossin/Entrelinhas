@echo off
setlocal
cd /d "%~dp0"
echo Entrelinhas
echo Abra http://127.0.0.1:4186/ no navegador.
echo Mantenha esta janela aberta enquanto estiver usando o arquivo.
node local/server.mjs
if errorlevel 1 pause
