@echo off
rem Double-click to start the local server and open the viewer.
cd /d "%~dp0"
set PORT=8765
start "" cmd /c "timeout /t 2 >nul & start http://localhost:%PORT%/"
where python >nul 2>nul && (python -m http.server %PORT%) || (py -m http.server %PORT%)
pause
