@echo off
rem Updates commits.js and days.js from git history. Double-click to run.
cd /d "%~dp0"
where python >nul 2>nul
if %errorlevel%==0 (
    python update_journal.py
) else (
    py -3 update_journal.py
)
echo.
pause
